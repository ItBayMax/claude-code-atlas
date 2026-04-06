# 14. Ink 框架深度分析

## 概述

Claude Code 使用了一个深度定制的 Ink 终端 UI 框架 fork（`src/ink/`，96 个文件）。这个 fork 在标准 Ink 基础上增加了全屏渲染、鼠标事件处理、文本选择、搜索高亮等高级终端 UI 功能。

## 架构层次

```
ink/
├── components/       # 基础 UI 组件（Box, Text, Newline 等）
├── events/           # 事件系统（鼠标、键盘、焦点、终端）
├── hooks/            # Ink 专用 Hooks
├── layout/           # Yoga Flexbox 布局引擎集成
├── termio/           # 终端 I/O 抽象层（ANSI/CSI/DEC 序列）
├── reconciler.ts     # React Reconciler 自定义实现
├── renderer.ts       # 终端渲染引擎
├── render.ts         # 公共渲染 API
└── opqueue.ts        # 输出队列（渲染批处理）
```

## 核心子系统

### 1. React Reconciler（reconciler.ts）

Ink 的核心是自定义 React Reconciler 实现，它让 React 组件树渲染到终端而非 DOM。

**关键机制：**
- **Fiber Host Config**：实现了 React Reconciler 的宿主配置接口
- **Element 类型**：`box`、`text`、`newline`、`raw` 四种终端元素
- **Commit 阶段**：组件树变更后触发 Yoga 布局计算 → 终端输出
- **批处理更新**：通过 `opqueue` 合并多次渲染，避免闪烁

```typescript
// 简化的 Reconciler 工作流
reconciler.updateContainer(element, container)
  → prepareUpdate(oldProps, newProps)  // 计算差异
  → commitUpdate(instance, update)      // 应用变更
  → scheduleRender()                    // 触发重绘
```

### 2. Yoga 布局引擎（layout/）

使用 Facebook 的 Yoga 引擎计算 Flexbox 布局，映射到终端的行列网格。

**关键文件：**
- `layout.ts` - 布局计算入口
- `measure-text.ts` - 文本测量（CJK 字符宽度处理）
- `apply-styles.ts` - CSS 样式到 Yoga 属性映射

**特性：**
- 支持 `flexDirection`、`flexWrap`、`alignItems`、`justifyContent` 等
- `width`/`height` 支持 `auto`、固定值、百分比
- 正确处理 CJK 双宽字符、Emoji 宽度
- `padding`/`margin`/`border` 完整支持

### 3. 终端 I/O（termio/）

底层终端输入/输出抽象，处理原始模式、ANSI 转义序列。

**关键功能：**
- **Raw Mode**：禁用终端默认按键处理，直接捕获按键事件
- **CSI 序列解析**：解析鼠标事件（SGR 1006）、焦点事件等
- **DEC 私有模式**：设置替代屏幕缓冲区、鼠标追踪模式
- **输出优化**：差量渲染，只更新变化的终端区域

```
终端事件流：
  Terminal stdin → Parser → EventDispatcher → React Event → Component
```

### 4. 事件系统（events/）

提供统一的终端事件接口，兼容鼠标、键盘、焦点、终端 resize。

**事件类型：**
- `KeyEvent` - 键盘输入（包含 key、shift/meta/ctrl 修饰）
- `MouseEvent` - 鼠标事件（位置、按钮、滚轮、移动）
- `FocusEvent` - 终端获得/失去焦点
- `ResizeEvent` - 终端窗口大小变化
- `SignalEvent` - 系统信号（SIGINT、SIGTERM 等）

### 5. 渲染引擎（renderer.ts）

将 React 组件树 + Yoga 布局结果转换为终端输出。

**渲染流程：**
1. 遍历 Fiber 树
2. 获取每个节点的 Yoga 布局结果（位置、尺寸）
3. 生成终端输出字符串（ANSI 颜色码、定位序列）
4. 差量计算：与上次输出比较，只输出变化部分
5. 通过 `stdout.write()` 写入终端

**优化策略：**
- **差量渲染**：只更新变化的行/列，避免全屏重绘
- **批处理**：多个更新合并为一次渲染
- **光标缓存**：跟踪光标位置，减少不必要的移动序列

## 自定义 Fork 增强功能

相比标准 Ink，Claude Code 的 fork 增加了以下关键功能：

### 全屏渲染模式

标准 Ink 只支持追加式输出（类似 console.log），而 Claude Code 的 fork 支持：
- **替代屏幕缓冲区**：使用 `?1049h` 切换到全屏模式
- **固定区域渲染**：REPL 界面固定在终端中，不会滚动
- **虚拟滚动**：消息列表使用虚拟滚动，支持大量消息

### 鼠标与选择支持

- **鼠标追踪**：SGR 1006 模式，支持精确的鼠标位置和按钮状态
- **文本选择**：集成系统剪贴板，支持终端内文本选择复制
- **点击交互**：按钮、链接可点击

### 搜索高亮

- 在终端输出中搜索文本
- 高亮匹配结果
- 导航到下一个/上一个匹配

### 性能优化

- **选择性渲染**：只重绘标记为 dirty 的组件
- **布局缓存**：Yoga 布局结果缓存，避免重复计算
- **输出节流**：限制渲染频率，避免 CPU 占用过高

## 与 React 的集成

```
React 组件树
    ↓
React Reconciler (reconciler.ts)
    ↓
Ink Fiber 树 (Box/Text 元素)
    ↓
Yoga 布局计算 (layout/)
    ↓
终端输出渲染 (renderer.ts)
    ↓
ANSI 序列输出 (termio/)
    ↓
终端显示
```

Ink 使用 React 的 `createReconciler()` API 创建自定义渲染器，使得：
- `useState`/`useEffect` 等 React Hooks 正常工作
- 组件生命周期与 DOM 版 React 一致
- `useSyncExternalStore` 用于订阅终端事件

## 关键设计模式

| 模式 | 应用 |
|------|------|
| Reconciler 模式 | 自定义 React 渲染器 |
| 适配器模式 | 终端能力检测与适配 |
| 观察者模式 | 事件订阅/发布 |
| 批处理模式 | 渲染合并优化 |
| 差量算法 | 最小化终端输出 |

## 性能考量

1. **终端刷新率**：限制在 ~30fps，避免过度渲染
2. **大列表优化**：虚拟滚动只渲染可见区域
3. **CJK 字符**：正确计算双宽字符，避免布局错位
4. **差量渲染**：仅更新变化的屏幕区域

## 总结

Ink 框架是 Claude Code 终端 UI 的基础。通过自定义 React Reconciler，它让开发者使用熟悉的 React 组件模型来构建终端界面。深度定制的 fork 提供了全屏渲染、鼠标交互等高级功能，使得 Claude Code 拥有了接近 Web 应用的终端 UI 体验。

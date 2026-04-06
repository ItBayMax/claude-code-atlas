# 07 - UI 组件系统

## 目录

1. [UI 架构概述](#1-ui-架构概述)
2. [组件层级树](#2-组件层级树)
3. [屏幕组件](#3-屏幕组件)
4. [核心布局组件](#4-核心布局组件)
5. [消息渲染系统](#5-消息渲染系统)
6. [工具使用 UI 组件](#6-工具使用-ui-组件)
7. [权限对话框](#7-权限对话框)
8. [输入系统](#8-输入系统)
9. [设计与主题系统](#9-设计与主题系统)

---

## 1. UI 架构概述

Claude Code 的 UI 构建在 **React + 自定义 Ink fork** 之上。`components/` 目录包含 **389 个文件**，`ink/` 目录包含 **96 个文件**。

**核心特点：**
- 全屏渲染（非追加模式）
- 虚拟滚动（大量消息高性能）
- Vim 模式输入
- 主题支持
- React 组件模型

---

## 2. 组件层级树

```
AppStateProvider (状态提供者)
  │
  ├── REPL.tsx (主屏幕)
  │     │
  │     ├── FullscreenLayout.tsx (全屏布局)
  │     │     │
  │     │     ├── Header Area
  │     │     │     └── 模型指示器、状态栏、会话信息
  │     │     │
  │     │     ├── Main Area
  │     │     │     └── VirtualMessageList.tsx
  │     │     │           └── MessageRow.tsx
  │     │     │                 └── Message.tsx
  │     │     │                       └── MessageModel.tsx
  │     │     │                             └── MessageResponse.tsx
  │     │     │
  │     │     ├── Input Area
  │     │     │     └── PromptInput/
  │     │     │           ├── TextInput.tsx
  │     │     │           └── VimTextInput.tsx
  │     │     │
  │     │     └── Footer Area
  │     │           └── StatusLine.tsx, 任务指示器
  │     │
  │     └── Overlays
  │           ├── Dialogs (权限、配置)
  │           ├── Search (全局搜索)
  │           └── Help (帮助面板)
  │
  └── Context Providers
        ├── MailboxProvider (Agent 消息)
        └── VoiceProvider (语音模式)
```

---

## 3. 屏幕组件

**源文件：** `src/screens/`

| 屏幕 | 文件 | 功能 |
|------|------|------|
| **REPL** | `REPL.tsx` | 主交互界面，管理查询生命周期 |
| **Doctor** | `Doctor.tsx` | 诊断检查 UI |
| **Resume** | `ResumeConversation.tsx` | 会话恢复选择器 |

---

## 4. 核心布局组件

| 组件 | 文件 | 功能 |
|------|------|------|
| FullscreenLayout | `FullscreenLayout.tsx` | 终端全屏布局管理 |
| VirtualMessageList | `VirtualMessageList.tsx` | 虚拟滚动消息列表 |
| OffscreenFreeze | `OffscreenFreeze.tsx` | 冻结离屏组件提升性能 |

---

## 5. 消息渲染系统

消息渲染链：`Message.tsx → MessageModel.tsx → MessageResponse.tsx`

| 组件 | 功能 |
|------|------|
| `Message.tsx` | 消息容器 |
| `MessageModel.tsx` | 模型感知渲染 |
| `MessageResponse.tsx` | 响应内容显示 |
| `MessageRow.tsx` | 行布局 + 时间戳 |
| `Markdown.tsx` | 终端 Markdown 渲染 |
| `MarkdownTable.tsx` | 表格渲染 |
| `CompactSummary.tsx` | 压缩摘要显示 |
| `HighlightedCode.tsx` | 语法高亮代码 |

---

## 6. 工具使用 UI 组件

每个工具定义自定义 React 渲染器（7 个渲染方法）：

| 渲染器 | 用途 |
|--------|------|
| ToolUseLoader | 加载状态指示 |
| FileEditToolDiff | 文件编辑差异显示 |
| BashModeProgress | Bash 命令进度 |
| AgentProgressLine | Agent 任务进度 |
| NotebookEditToolUseRejectedMessage | Notebook 拒绝显示 |
| FallbackToolUseErrorMessage | 默认错误显示 |
| FallbackToolUseRejectedMessage | 默认拒绝显示 |

---

## 7. 权限对话框

| 对话框 | 功能 |
|--------|------|
| AutoModeOptInDialog | 自动模式同意 |
| BypassPermissionsModeDialog | 绕过权限确认 |
| TrustDialog | 工作区信任 |
| MCPServerApprovalDialog | MCP 服务器审批 |
| CostThresholdDialog | 成本警告 |
| InvalidConfigDialog | 配置错误显示 |
| BridgeDialog | Bridge 连接 |

---

## 8. 输入系统

`PromptInput/` 目录 (17 文件)：

- 完整的提示输入系统
- 自动完成与建议
- 历史记录导航
- 粘贴处理
- 附件拖放
- 搜索框

---

## 9. 设计与主题系统

| 组件 | 功能 |
|------|------|
| ThemePicker | 主题选择器 |
| ModelPicker | 模型选择器 |
| EffortIndicator | 努力等级指示 |
| ConfigurableShortcutHint | 快捷键提示 |
| design-system/ | 基础组件库 |

---

**交叉引用：**
- Ink 框架 → 详见 [14-ink-framework.md](14-ink-framework.md)
- 状态管理 → 详见 [06-state-management.md](06-state-management.md)
- Hooks 系统 → 详见 [08-hooks-system.md](08-hooks-system.md)

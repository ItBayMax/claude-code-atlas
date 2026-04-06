# 08 - Hooks 系统

## 目录

1. [Hooks 架构概述（双系统）](#1-hooks-架构概述双系统)
2. [React Hooks 目录（80+）](#2-react-hooks-目录)
3. [Agent Hook 生命周期 (utils/hooks/)](#3-agent-hook-生命周期)
4. [Hook 配置与注册](#4-hook-配置与注册)
5. [Hook 事件系统](#5-hook-事件系统)

---

## 1. Hooks 架构概述（双系统）

Claude Code 有两个独立的 Hook 系统：

| 系统 | 位置 | 用途 | 文件数 |
|------|------|------|--------|
| React Hooks | `src/hooks/` | UI 状态与行为管理 | 104 |
| Agent Hooks | `src/utils/hooks/` | 工具生命周期钩子 | 16 |

---

## 2. React Hooks 目录

### 状态管理 Hooks
| Hook | 功能 |
|------|------|
| `useSettings` | 读取设置 |
| `useSettingsChange` | 响应设置变更 |
| `useMainLoopModel` | 当前模型追踪 |
| `useMemoryUsage` | 内存使用监控 |

### 工具/权限 Hooks
| Hook | 功能 |
|------|------|
| `useCanUseTool` | 工具权限检查 |
| `useMergedTools` | 合并内置 + MCP 工具 |
| `useMergedCommands` | 合并内置 + 插件命令 |
| `useMergedClients` | 合并 MCP 客户端 |

### IDE 集成 Hooks
| Hook | 功能 |
|------|------|
| `useIDEIntegration` | VS Code/JetBrains 连接 |
| `useIdeConnectionStatus` | IDE 连接状态 |
| `useIdeSelection` | IDE 选择追踪 |

### 任务/Agent Hooks
| Hook | 功能 |
|------|------|
| `useTasksV2` | 任务列表集成 |
| `useBackgroundTaskNavigation` | 后台任务导航 |
| `useSwarmInitialization` | Swarm 初始化 |

### Bridge/通信 Hooks
| Hook | 功能 |
|------|------|
| `useReplBridge` | REPL Bridge 状态 |
| `useMailboxBridge` | 邮箱消息路由 |
| `useInboxPoller` | 收件箱轮询 |

### 输入/UI Hooks
| Hook | 功能 |
|------|------|
| `useTextInput` | 文本输入管理 |
| `useVimInput` | Vim 模式输入 |
| `useTerminalSize` | 终端大小追踪 |
| `useVirtualScroll` | 虚拟滚动 |

---

## 3. Agent Hook 生命周期

**源文件：** `src/utils/hooks/`

### Hook 事件类型

| 事件 | 触发时机 |
|------|----------|
| `PreToolUse` | 工具执行前（可审批/阻止/修改） |
| `PostToolUse` | 工具成功执行后 |
| `PostToolUseFailure` | 工具执行失败后 |
| `UserPromptSubmit` | 用户提交提示时 |
| `SessionStart` | 会话初始化 |
| `SessionEnd` | 会话终止 |
| `PreCompact` | 上下文压缩前 |
| `PostCompact` | 上下文压缩后 |
| `Stop` | Agent 轮次完成 |
| `SubagentStart/Stop` | 子 Agent 生命周期 |
| `TaskCreated/Completed` | 任务生命周期 |
| `FileChanged` | 文件系统变更 |
| `ConfigChange` | 设置变更 |

### Hook 执行引擎

```
AsyncHookRegistry.ts
  │
  ├── 注册 Hook（带超时管理）
  ├── 按事件类型匹配
  └── 异步执行 Hook
        ├── execAgentHook.ts  → Shell 命令执行
        ├── execHttpHook.ts   → HTTP 请求执行
        └── execPromptHook.ts → 提示注入执行
```

### Hook 决策

```typescript
type HookDecision = {
  decision?: 'approve' | 'block'     // 权限覆盖
  updatedInput?: object               // 输入修改
  additionalContext?: string           // 注入上下文
  continue?: boolean                  // 是否继续（false = 停止 Agent）
}
```

---

## 4. Hook 配置与注册

| 注册方式 | 文件 |
|----------|------|
| Settings JSON | `hooksSettings.ts` |
| Plugin Hook Matcher | `registerFrontmatterHooks.ts` |
| Skill Hooks | `registerSkillHooks.ts` |
| SDK Callback | 直接注册 |

---

## 5. Hook 事件系统

```typescript
// 全局开关
setAllHookEventsEnabled(enabled: boolean)

// SDK 事件队列集成
hookEvents.ts → 事件类型定义与分发
```

---

**交叉引用：**
- 工具系统 → 详见 [02-tool-system.md](02-tool-system.md) §9
- 状态管理 → 详见 [06-state-management.md](06-state-management.md)
- UI 组件 → 详见 [07-ui-components.md](07-ui-components.md)

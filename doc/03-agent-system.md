# 03 - Agent 系统与任务编排

## 目录

1. [Agent 架构概述](#1-agent-架构概述)
2. [AgentTool 与 Agent 定义](#2-agenttool-与-agent-定义)
3. [Agent 执行流程 (runAgent)](#3-agent-执行流程-runagent)
4. [Fork 子 Agent 与缓存安全](#4-fork-子-agent-与缓存安全)
5. [任务类型与生命周期](#5-任务类型与生命周期)
6. [Agent 间通信](#6-agent-间通信)
7. [Agent 记忆系统](#7-agent-记忆系统)
8. [远程 Agent](#8-远程-agent)
9. [Agent Swarm 与团队](#9-agent-swarm-与团队)
10. [进程内 Teammate](#10-进程内-teammate)
11. [内置 Agent 类型](#11-内置-agent-类型)

---

## 1. Agent 架构概述

Claude Code 的 Agent 系统基于 **递归 query() 调用**，每次 Agent 执行本质上是一个独立的查询循环实例。

**核心原理：Agent = 隔离上下文的递归 query()**

```
主线程 (main thread)
  │
  ├── AgentTool.call()
  │     │
  │     ├── 注册任务到 AppState.tasks
  │     ├── 创建子 Agent 上下文 (createSubagentContext)
  │     │     ├── 独立的 AbortController
  │     │     ├── 独立的消息数组
  │     │     ├── 独立的文件状态缓存
  │     │     └── 过滤后的工具池
  │     │
  │     ├── 递归调用 query()
  │     │     └── 新的 while(true) 循环
  │     │           ├── API 调用
  │     │           ├── 工具使用
  │     │           └── 结果收集
  │     │
  │     └── 提取结果并清理
  │
  └── 子 Agent 可递归生成更多子 Agent
```

**执行模式：**
| 模式 | 特点 | 场景 |
|------|------|------|
| **同步** | 阻塞父会话，内联执行 | 默认模式 |
| **异步** | 后台执行，完成时发送通知 | `run_in_background: true` |
| **Fork** | 继承完整对话上下文，缓存共享 | 启用 fork 特性时 |
| **Worktree** | 隔离工作目录 | `isolation: 'worktree'` |

---

## 2. AgentTool 与 Agent 定义

### AgentTool 接口

**源文件：** `src/tools/AgentTool/AgentTool.tsx`

```typescript
// 输入 Schema
AgentToolInput = {
  description: string        // 3-5 词任务描述
  prompt: string             // 任务内容
  subagent_type?: string     // Agent 定义类型
  model?: string             // 模型覆盖 (sonnet/opus/haiku)
  run_in_background?: boolean
  name?: string              // 多 Agent 寻址名
  isolation?: 'worktree' | 'remote'
  cwd?: string               // 工作目录覆盖
}
```

### Agent 定义体系

```typescript
// 基础定义（所有 Agent 共享）
BaseAgentDefinition = {
  agentType: string
  whenToUse: string
  tools?: string[]
  disallowedTools?: string[]
  skills?: string[]
  mcpServers?: object
  hooks?: object
  color?: string
  model?: string
  effort?: string
  permissionMode?: string
  maxTurns?: number
  memory?: object
  isolation?: string
}

// 内置定义（编译进二进制）
BuiltInAgentDefinition = BaseAgentDefinition & {
  source: 'built-in'
  getSystemPrompt(context): string
}

// 自定义定义（从文件加载）
CustomAgentDefinition = BaseAgentDefinition & {
  getSystemPrompt(): string
  source: SettingSource
}
```

### Agent 发现机制

**源文件：** `src/tools/AgentTool/loadAgentsDir.ts`

```
Agent 发现路径:
1. 内置定义 (builtInAgents.ts)          → 硬编码
2. 用户/项目设置 (.claude/agents/*.md)  → YAML frontmatter + Markdown
3. 插件 Agent                           → 已安装插件
4. 托管设置 (企业策略)                   → 企业管理
```

**Markdown Agent 文件格式：**
```markdown
---
description: 代码审查专家
tools: ["Bash", "Read", "Grep"]
model: sonnet
effort: high
maxTurns: 20
---

你是一位专业的代码审查 Agent...
```

---

## 3. Agent 执行流程 (runAgent)

**源文件：** `src/tools/AgentTool/runAgent.ts`

```
runAgent(params)
  │
  ├── 1. createSubagentContext(parentContext)
  │     ├── 克隆父上下文
  │     ├── 创建子 AbortController（链接到父）
  │     ├── 新消息数组（或继承的 fork 消息）
  │     ├── 克隆文件状态缓存
  │     └── 设置 agentId/agentType
  │
  ├── 2. 系统提示组装
  │     ├── 默认系统提示
  │     ├── 环境详情注入
  │     └── Agent 特定提示
  │
  ├── 3. 工具池组装
  │     ├── assembleToolPool() → 过滤后工具
  │     ├── 移除 AgentTool（防止无限递归？或限制深度）
  │     └── MCP 客户端连接
  │
  ├── 4. 递归 query() 调用
  │     ├── QueryParams 设置
  │     ├── 新的 while(true) 循环
  │     └── 消息收集与累加
  │
  ├── 5. 结果提取
  │     ├── extractPartialResult() → 部分结果
  │     ├── finalizeAgentTool() → 最终结果
  │     └── classifyHandoffIfNeeded() → 交接分类
  │
  └── 6. 清理
        ├── 清除 Agent 转录子目录
        ├── 取消注册 Perfetto 追踪
        └── 释放资源
```

---

## 4. Fork 子 Agent 与缓存安全

**源文件：** `src/tools/AgentTool/forkSubagent.ts`, `src/utils/forkedAgent.ts`

Fork 模式的核心目标是 **提示缓存共享**：

```typescript
// 缓存安全参数
CacheSafeParams = {
  renderedSystemPrompt: Uint8Array  // 冻结的父系统提示字节
  // 用于 API 端提示缓存命中
}

// Fork vs Spawn
┌──────────────────────────────────────────────┐
│           Spawn (标准模式)                     │
│  子 Agent 获得全新上下文，无缓存共享            │
│  适合独立任务                                  │
├──────────────────────────────────────────────┤
│           Fork (缓存共享模式)                  │
│  子 Agent 继承完整对话 + 系统提示               │
│  系统提示字节冻结 → API 端缓存命中              │
│  工具池 = 父工具池 (tools: ['*'])              │
│  权限模式 = bubble（提升到父级）                │
│  模型 = inherit（继承父模型）                   │
│  所有 spawn 都是异步的                          │
└──────────────────────────────────────────────┘
```

---

## 5. 任务类型与生命周期

### 任务状态机

```
pending ──→ running ──→ completed
  │            │
  │            ├──→ failed
  │            └──→ killed
  │
  └──→ killed (超时/用户取消)
```

### 任务实现

**源文件：** `src/tasks/`

| 任务类型 | 实现文件 | 大小 | 描述 |
|----------|----------|------|------|
| LocalShellTask | `LocalShellTask/` | 65KB | 后台 Shell 进程管理 |
| LocalAgentTask | `LocalAgentTask/` | 82KB | 本地 Agent 子进程管理 |
| RemoteAgentTask | `RemoteAgentTask/` | 124KB | 远程 CCR 环境上的 Agent |
| InProcessTeammateTask | `InProcessTeammateTask/` | - | 进程内 Teammate |
| DreamTask | `DreamTask/` | - | 后台规划/摘要任务 |

### 任务 ID 生成

```typescript
// 类型前缀 + 8 位随机字母数字
// b = bash, a = agent, r = remote, t = teammate, w = workflow, m = monitor, d = dream
// 例: a7k3m9x2 → Agent 任务
```

### 任务输出

- 输出写入磁盘：`getTaskOutputPath(id)`
- 流式写入 + 偏移量追踪
- 完成后延迟清理（`PANEL_GRACE_MS`）

---

## 6. Agent 间通信

### SendMessageTool

```typescript
SendMessageToolInput = {
  recipient: string    // Agent 名称（从 agentNameRegistry 查找）
  message: string      // 消息内容
}
```

### 通信架构

```
Agent A                    Agent B
  │                          │
  ├── SendMessageTool ──────→│
  │   (通过 agentNameRegistry │
  │    查找目标 Agent ID)     │
  │                          │
  │←── Task Notification ───┤
  │    (任务完成通知)          │
```

### 消息路由

- `AppState.agentNameRegistry`：`Map<string, AgentId>` 名称→ID 映射
- `src/context/mailbox.tsx`：`MailboxProvider` 消息投递
- `src/utils/swarm/teammateMailbox.ts`：邮箱实现

---

## 7. Agent 记忆系统

### 记忆层次

```
会话记忆 (Session Memory)
  └── services/SessionMemory/sessionMemory.ts
      ├── MEMORY.md 文件
      ├── Fork 子 Agent 后台提取
      └── 阈值触发更新

项目记忆 (Project Memory)
  └── CLAUDE.md 文件系统
      ├── 从 CWD 向上查找
      ├── 自动注入系统提示
      └── 支持嵌套记忆文件

团队记忆 (Team Memory)
  └── `src/utils/swarm/teamMemoryOps.ts`
      ├── 跨 Agent 共享
      └── 团队记忆同步

Agent 记忆 (Agent Memory)
  └── `src/tools/AgentTool/agentMemory.ts`
      ├── 每 Agent 独立
      └── 状态快照 (`src/tools/AgentTool/agentMemorySnapshot.ts`)
```

---

## 8. 远程 Agent

**源文件：** `src/tasks/RemoteAgentTask/`

远程 Agent 在 CCR（Claude Code Remote）环境中执行：

```
本地 AgentTool
  │
  ├── checkRemoteAgentEligibility()  → 能力验证
  ├── registerRemoteAgentTask()      → 远程注册
  │
  ▼
远程 CCR 环境
  │
  ├── 创建远程会话
  ├── 生成 Session URL
  ├── 进度追踪
  └── teleportToRemote() → 会话迁移
```

---

## 9. Agent Swarm 与团队

### 团队管理工具

```typescript
// TeamCreateTool - 动态创建团队
TeamCreateInput = {
  name: string
  agents: AgentConfig[]
}

// TeamDeleteTool - 解散团队
TeamDeleteInput = {
  teamId: string
}
```

### Swarm 架构

**源文件：** `src/utils/swarm/`, `src/tools/shared/spawnMultiAgent.ts`

```
Swarm 架构:
┌─────────────────────────────┐
│      Team Leader            │
│  (主 Agent/协调者)           │
├──────────┬──────────────────┤
│ Worker 1 │ Worker 2 │ ...   │
│(独立上下文)│(独立上下文)│       │
│ tmux pane │ tmux pane │       │
│ 或进程内   │ 或进程内   │       │
└──────────┴──────────┘

后端选项:
├── Tmux 后端: 每个 Worker 一个 tmux pane
└── 进程内后端: 共享进程，不同 Agent 上下文
```

### 关键文件

| 文件 | 功能 |
|------|------|
| `src/tools/shared/spawnMultiAgent.ts` | 共享生成逻辑 |
| `backends/` | 后端检测与注册 |
| `src/utils/swarm/teamHelpers.ts` | 团队文件管理 |
| `src/utils/swarm/inProcessRunner.ts` | 进程内执行 |
| `src/utils/swarm/reconnection.ts` | 断线恢复 |
| `src/ink/constants.ts` | Swarm 会话命名 |

---

## 10. 进程内 Teammate

**源文件：** `src/tasks/InProcessTeammateTask/`

进程内 Teammate 在同一进程中运行，通过共享 AppState 通信：

```
进程内 Teammate 特点:
├── 共享进程空间（无 IPC 开销）
├── 共享 AppState.tasks（直接状态访问）
├── 邮箱消息路由
├── 转录可被用户查看 (preserveToolUseResults)
└── `src/utils/swarm/spawnInProcess.ts` 生命周期管理
```

---

## 11. 内置 Agent 类型

**源文件：** `src/tools/AgentTool/builtInAgents.ts`, `src/tools/AgentTool/built-in/`

| Agent | 文件 | 用途 | 特点 |
|-------|------|------|------|
| GENERAL_PURPOSE | `src/tools/AgentTool/built-in/generalPurposeAgent.ts` | 通用任务 | 默认 Agent，全工具 |
| EXPLORE_AGENT | `src/tools/AgentTool/built-in/exploreAgent.ts` | 代码探索 | 只读，快速 |
| PLAN_AGENT | `src/tools/AgentTool/built-in/planAgent.ts` | 规划分析 | 高层思考，不执行 |
| VERIFICATION_AGENT | `src/tools/AgentTool/built-in/verificationAgent.ts` | 验证检查 | 只读，检查变更 |
| CLAUDE_CODE_GUIDE_AGENT | `src/tools/AgentTool/built-in/claudeCodeGuideAgent.ts` | 使用指南 | 文档查找 |
| STATUSLINE_SETUP_AGENT | `src/tools/AgentTool/built-in/statuslineSetup.ts` | 状态栏配置 | 配置任务 |
| FORK_AGENT | `src/tools/AgentTool/forkSubagent.ts` | Fork 子 Agent | 继承工具池，bubble 权限 |

---

**交叉引用：**
- Tool 接口 → 详见 [01-core-abstractions.md](01-core-abstractions.md) §1
- 工具执行管线 → 详见 [02-tool-system.md](02-tool-system.md) §4
- 状态管理 → 详见 [06-state-management.md](06-state-management.md)
- Bridge 远程 → 详见 [10-bridge-protocol.md](10-bridge-protocol.md)
- Agent 框架设计 → 详见 [15-agent-framework-design.md](15-agent-framework-design.md)
- 多 Agent 架构 → 详见 [16-multi-agent-architecture.md](16-multi-agent-architecture.md)

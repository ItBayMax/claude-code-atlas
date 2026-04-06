# 16. 多 Agent 架构分析

## 概述

Claude Code 的多 Agent 架构是其最复杂的子系统之一。它支持从简单的工具委派到完整的协调者-Worker 模式，以及跨进程的远程 Agent 协作。本文深入分析多 Agent 的生成、通信、协调和生命周期管理。

## Agent 类型分类

### 1. 内置 Agent（Built-in Agents）

Claude Code 预定义了多种专用 Agent，每种有不同的角色和工具池：

**定义位置**：`src/tools/AgentTool/builtInAgents.ts`

| Agent | 用途 | 工具池 | 模式 |
|-------|------|--------|------|
| General Agent | 通用任务代理 | 全部工具（受限） | 单 Agent |
| Coordinator | 任务协调者 | Agent, Task, TaskStop, Read | 协调者模式 |
| Worker | 任务执行者 | Bash, Read, Edit, Glob, Grep, ... | Worker 模式 |
| Planner | 计划制定 | Read, Glob, Grep, ... | 只读分析 |
| Verifier | 验证检查 | Read, Glob, Grep, Bash(只读) | 只读验证 |

### 2. 自定义 Agent

用户可以通过 system prompt 定义新的 Agent 角色：
- 自定义工具池
- 自定义 system prompt
- 自定义权限边界

### 3. 远程 Agent

通过 Bridge 协议，Agent 可以运行在不同进程中：
- `RemoteAgentTask` - 远程 Agent 任务
- `InProcessTeammateTask` - 进程内 Teammate

## Agent 生命周期

```
1. 触发
   LLM 返回 AgentTool 调用
     ↓
2. 注册
   创建 Task 实例，注册到 AppState.tasks
   分配唯一 ID（task_xxx 格式）
     ↓
3. 上下文创建
   forkSubagent() 创建隔离的子 Agent 上下文
   复制父上下文的基础设置
   设置独立的工具池和权限
     ↓
4. 工具池组装
   assembleToolPool() 按 Agent 定义过滤工具
   移除不允许的工具
   注入 SendMessageTool（如启用）
     ↓
5. 执行
   在子上下文中递归调用 query()
   query() 进入新的 ReAct 循环
   子 Agent 独立思考和行动
     ↓
6. 结果收集
   提取子 Agent 的最终文本输出
   更新 Task 状态为 completed/failed
   将结果返回给父 Agent
     ↓
7. 清理
   移除 Task 注册
   释放子上下文资源
```

## 核心组件

### AgentTool（src/tools/AgentTool/）

**文件结构**：
```
AgentTool/
├── AgentTool.tsx       # 主入口，工具定义和渲染
├── runAgent.ts         # Agent 执行逻辑
├── forkSubagent.ts     # 子 Agent 上下文创建
├── builtInAgents.ts    # 内置 Agent 定义
└── types.ts            # 类型定义
```

**AgentTool.call() 流程**：
```typescript
async *call(input, context) {
  // 1. 解析 Agent 配置
  const agentDef = resolveAgent(input.agentType)

  // 2. 创建 Task
  const task = registerTask({
    type: agentDef.type,
    status: 'running',
    parentTaskId: context.currentTaskId
  })

  // 3. 创建子上下文
  const subContext = forkSubagent(context, agentDef)

  // 4. 过滤工具池
  const toolPool = filterTools(context.tools, agentDef.allowedTools)

  // 5. 递归 query()
  yield* query(subContext, toolPool, agentDef.systemPrompt)

  // 6. 提取结果
  const result = extractResult(subContext)
  task.updateStatus('completed', result)
}
```

### forkSubagent（src/tools/AgentTool/forkSubagent.ts）

创建子 Agent 的隔离上下文：

```typescript
function forkSubagent(parent, agentDef) {
  return {
    // 继承基础配置
    sessionId: parent.sessionId,
    model: agentDef.model || parent.model,

    // 隔离状态
    messages: [],                    // 空消息历史
    abortSignal: new AbortController(), // 独立的中断信号

    // 自定义设置
    systemPrompt: agentDef.systemPrompt,
    maxTokens: agentDef.maxTokens,

    // 权限继承
    permissionManager: parent.permissionManager.fork(),
  }
}
```

### Task 系统（src/Task.ts）

Task 是 Agent 执行的追踪单元：

```typescript
// Task ID 生成
function generateTaskId(type: TaskType): TaskId {
  const prefix = { agent: 'task', shell: 'shell', remote: 'remote' }
  return `${prefix[type]}_${nanoid()}`
}

// Task 状态机
type TaskStatus =
  | 'pending'     // 等待执行
  | 'running'     // 执行中
  | 'completed'   // 已完成
  | 'failed'      // 失败
  | 'cancelled'   // 被取消
```

## 协调者模式（Coordinator Pattern）

### 架构图

```
                    ┌─────────────┐
                    │   用户请求    │
                    └──────┬──────┘
                           ↓
                    ┌─────────────┐
                    │  Coordinator │  ← 单个 Agent
                    │  (协调者)    │
                    └──────┬──────┘
                    ┌──────┼──────┐
                    ↓      ↓      ↓
              ┌─────┐ ┌─────┐ ┌─────┐
              │Worker│ │Worker│ │Worker│  ← 多个 Worker
              │  1   │ │  2   │ │  3   │
              └──┬──┘ └──┬──┘ └──┬──┘
                 │       │       │
                 ↓       ↓       ↓
              结果聚合 → 协调者决策 → 最终输出
```

### 协调者工具池

**协调者（Coordinator）可用的工具**：
- `Agent` - 生成新 Worker
- `Task` - 查看任务状态
- `TaskStop` - 停止 Worker
- `Read` - 读取文件（用于理解上下文）

**Worker 可用的工具**：
- `Bash` - 执行命令
- `Read` - 读取文件
- `Edit` - 编辑文件
- `Glob` - 文件搜索
- `Grep` - 内容搜索
- `Write` - 写入文件

### 协调流程

```
1. 协调者分析用户请求
2. 将任务分解为子任务
3. 为每个子任务生成 Worker Agent
   - 指定 system prompt（角色描述）
   - 指定可用工具
   - 指定任务描述
4. 监控 Worker 进度
   - Task 工具查看状态
   - TaskStop 终止卡住的 Worker
5. 收集 Worker 结果
6. 聚合结果，形成最终响应
```

## Agent 间通信

### SendMessageTool

Agent 间通过 `SendMessageTool` 进行消息传递：

```typescript
// Agent A 向 Agent B 发送消息
yield* sendMessageTool.call({
  recipient: 'agent_task_xxx',
  message: '请检查 src/main.tsx 是否有类型错误',
  priority: 'normal'
})

// Agent B 在下一轮迭代中收到消息
// 消息通过 Mailbox 系统路由
```

### Mailbox 系统

```typescript
// MailboxProvider 提供 React Context 级别的消息管理
interface Mailbox {
  send(recipient: string, message: Message): void
  receive(): Message[]
  subscribe(callback: (msg: Message) => void): Unsubscribe
}
```

### 消息路由

```
Agent A → SendMessageTool → AppState.mailbox → Agent B 的 query 循环
```

消息作为系统消息注入到目标 Agent 的对话历史中，在下一轮 LLM 调用时被处理。

## 远程 Agent

### 架构

```
本地进程                          远程进程
┌──────────┐                    ┌──────────┐
│  Parent   │ ←── WebSocket ──→ │  Remote   │
│  Agent    │     Bridge        │  Agent    │
└──────────┘                    └──────────┘
```

### RemoteAgentTask

```typescript
class RemoteAgentTask {
  // 在远程进程中执行 Agent
  // 通过 Bridge 协议通信
  // 支持流式结果返回

  async execute() {
    const bridge = connectToRemote(sessionId)
    const taskId = bridge.spawnAgent(this.config)
    return bridge.streamResults(taskId)
  }
}
```

### Bridge 协议消息

```typescript
// 远程 Agent 控制消息
type BridgeMessage =
  | { type: 'spawn_agent', config: AgentConfig }
  | { type: 'agent_result', taskId: string, result: string }
  | { type: 'agent_progress', taskId: string, progress: Progress }
  | { type: 'agent_error', taskId: string, error: string }
```

## 资源管理

### Token 预算

每个 Agent 有独立的 Token 预算：

```typescript
// 父 Agent 分配 Token 预算给子 Agent
const budget = calculateSubAgentBudget(parentBudget, {
  maxRatio: 0.7,           // 子 Agent 最多使用父预算的 70%
  reserveForParent: 10000, // 为父 Agent 保留的 token
})
```

### 上下文压缩

子 Agent 的上下文压缩管线独立运行：

```
子 Agent 的消息历史增长
  → 接近 Token 限制
  → Snip（裁剪旧工具结果）
  → MicroCompact（定向移除）
  → ContextCollapse（上下文折叠）
  → AutoCompact（Fork 子 Agent 生成摘要）
```

### 错误恢复

```
子 Agent 执行失败
  → 捕获错误
  → 更新 Task 状态为 failed
  → 将错误信息返回给父 Agent
  → 父 Agent 决定：重试 / 换策略 / 报告用户
```

## 并发控制

### 工具分区执行

```typescript
// 工具调用分为两类
const [concurrent, exclusive] = partitionToolCalls(toolCalls)

// 并发安全工具并行执行
await Promise.all(concurrent.map(tc => executeTool(tc)))

// 排他工具串行执行
for (const tc of exclusive) {
  await executeTool(tc)
}
```

### Agent 并发限制

- 同一时刻最多 N 个活跃 Worker
- 每个 Worker 有独立的超时控制
- 协调者使用 Task 工具监控所有 Worker

## 安全边界

### 子 Agent 权限沙箱

```
父 Agent 权限
  → fork() → 子 Agent 权限（可能更严格）
    → fork() → 孙 Agent 权限（进一步限制）
```

每层 fork 可以：
- 缩小工具池
- 添加额外限制
- 不能扩大权限范围

### 资源限制

| 资源 | 限制机制 |
|------|----------|
| Token 使用 | 预算分配 |
| 执行时间 | 超时控制 |
| 递归深度 | 最大嵌套层级 |
| 文件系统 | 权限白名单 |
| 网络访问 | Bash 安全检查 |

## Swarm 模式（设计方向）

Claude Code 的 `src/utils/swarm/` 提供了 Swarm 模式的基础设施：

```
Swarm 架构提案：
┌─────────────────────────┐
│      Swarm Manager       │
│  (任务队列 + 负载均衡)    │
└────────────┬────────────┘
        ┌────┼────┐
        ↓    ↓    ↓
     Agent  Agent  Agent
       1      2      3
   (同构/异构 Worker 池)
```

特点：
- 同构 Worker 池（所有 Agent 能力相同）
- 异构 Worker 池（不同 Agent 有不同专长）
- 动态扩缩容
- 任务窃取（idle Worker 主动获取任务）

## 总结

Claude Code 的多 Agent 架构展现了以下核心设计思想：

1. **递归即组合**：通过递归 `query()` 实现任意深度的 Agent 嵌套，无需特殊的组合机制
2. **工具池即能力**：Agent 的能力完全由其工具池定义，通过工具过滤实现角色分化
3. **上下文即隔离**：每个 Agent 的上下文是独立的，通过 `forkSubagent()` 创建沙箱
4. **渐进式复杂度**：从单 Agent → 子 Agent → 协调者模式 → 远程 Agent，按需升级
5. **统一抽象**：无论本地还是远程、单 Agent 还是多 Agent，都使用相同的 Tool 接口和 query 循环

这种设计使得 Claude Code 能够处理从简单的文件编辑到复杂的多 Agent 协作等各种场景，同时保持代码的简洁和一致性。

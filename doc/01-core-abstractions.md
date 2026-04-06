# 01 - Claude Code 源码分析：核心抽象

## 目录

- [1. Tool 结构化类型](#1-tool-结构化类型)
- [2. buildTool() 构建器模式](#2-buildtool-构建器模式)
- [3. Task 系统](#3-task-系统)
- [4. QueryEngine 类](#4-queryengine-类)
- [5. query() 核心循环](#5-query-核心循环)
- [6. 消息类型系统](#6-消息类型系统)
- [7. ToolUseContext 上下文对象](#7-toolusecontext-上下文对象)
- [8. Store 模式](#8-store-模式)
- [9. Signal 事件系统](#9-signal-事件系统)
- [10. 交叉引用](#10-交叉引用)

---

## 1. Tool 结构化类型

**文件位置**: `src/Tool.ts`

Tool 是 Claude Code 中最核心的抽象。它是一个纯 TypeScript `type`（不是 `class`），定义了工具的完整接口契约。

### 1.1 类型签名

```typescript
type Tool<
  Input extends AnyObject = AnyObject,   // Zod schema 类型
  Output = unknown,                       // 输出类型
  P extends ToolProgressData = ToolProgressData,  // 进度类型
> = {
  // 核心方法
  name: string
  aliases?: string[]
  searchHint?: string
  inputSchema: Input
  inputJSONSchema?: ToolInputJSONSchema    // MCP 工具可用 JSON Schema
  outputSchema?: z.ZodType<unknown>
  maxResultSizeChars: number

  // 核心执行
  call(args, context, canUseTool, parentMessage, onProgress?): Promise<ToolResult<Output>>
  description(input, options): Promise<string>
  prompt(options): Promise<string>

  // 行为标记
  isEnabled(): boolean
  isConcurrencySafe(input): boolean
  isReadOnly(input): boolean
  isDestructive?(input): boolean
  isMcp?: boolean
  isLsp?: boolean
  readonly shouldDefer?: boolean
  readonly alwaysLoad?: boolean
  readonly strict?: boolean
  interruptBehavior?(): 'cancel' | 'block'
  requiresUserInteraction?(): boolean

  // 权限系统
  validateInput?(input, context): Promise<ValidationResult>
  checkPermissions(input, context): Promise<PermissionResult>
  getPath?(input): string
  preparePermissionMatcher?(input): Promise<(pattern: string) => boolean>

  // 渲染系统（7 个渲染方法）
  renderToolUseMessage(input, options): React.ReactNode
  renderToolResultMessage?(content, progress, options): React.ReactNode
  renderToolUseProgressMessage?(progress, options): React.ReactNode
  renderToolUseQueuedMessage?(): React.ReactNode
  renderToolUseRejectedMessage?(input, options): React.ReactNode
  renderToolUseErrorMessage?(result, options): React.ReactNode
  renderGroupedToolUse?(toolUses, options): React.ReactNode | null

  // 其他
  userFacingName(input): string
  userFacingNameBackgroundColor?(input): keyof Theme | undefined
  getToolUseSummary?(input): string | null
  getActivityDescription?(input): string | null
  isSearchOrReadCommand?(input): { isSearch: boolean; isRead: boolean; isList?: boolean }
  isTransparentWrapper?(): boolean
  isResultTruncated?(output): boolean
  renderToolUseTag?(input): React.ReactNode
  extractSearchText?(output): string
  toAutoClassifierInput(input): unknown
  backfillObservableInput?(input): void
  mapToolResultToToolResultBlockParam(content, toolUseID): ToolResultBlockParam
  mcpInfo?: { serverName: string; toolName: string }
}
```

### 1.2 设计要点

1. **泛型参数**：`Tool<Input, Output, Progress>` 三层泛型确保类型安全
   - `Input`：Zod schema，用于验证和推断工具输入类型
   - `Output`：工具返回数据类型
   - `Progress`：进度消息类型（如 `BashProgress`, `AgentToolProgress`）

2. **约 30 个方法/属性**：覆盖执行、权限、渲染、搜索等全部生命周期

3. **结构化类型 vs 继承**：不使用 class 继承，任何满足签名的对象都是一个 Tool。这使得可以用对象字面量、工厂函数或任意方式构造工具

4. **Tools 集合类型**：
   ```typescript
   type Tools = readonly Tool[]
   ```
   使用 `readonly` 标记防止意外修改

### 1.3 工具查找辅助

```typescript
// 按名称或别名查找工具
function findToolByName(tools: Tools, name: string): Tool | undefined

// 检查工具是否匹配名称（包括别名）
function toolMatchesName(tool: { name: string; aliases?: string[] }, name: string): boolean
```

---

## 2. buildTool() 构建器模式

**文件位置**: `src/Tool.ts` 第 706-792 行

### 2.1 设计动机

由于 Tool 类型包含约 30 个方法，每个工具实现都需填写所有方法是冗余的。`buildTool()` 为常用的方法提供安全默认值，工具只需实现自己关心的方法。

### 2.2 默认值策略

```typescript
const TOOL_DEFAULTS = {
  isEnabled:            () => true,                    // 默认启用
  isConcurrencySafe:    (_input?: unknown) => false,   // 默认不安全（保守策略）
  isReadOnly:           (_input?: unknown) => false,   // 默认非只读（保守策略）
  isDestructive:        (_input?: unknown) => false,   // 默认非破坏性
  checkPermissions:     (input, _ctx?) =>              // 默认允许，交给通用权限系统
    Promise.resolve({ behavior: 'allow', updatedInput: input }),
  toAutoClassifierInput: (_input?: unknown) => '',     // 默认跳过分类器
  userFacingName:       (_input?: unknown) => '',      // 默认空（buildTool 中被覆盖为 name）
}
```

**保守原则**（fail-closed）：
- `isConcurrencySafe` 默认 `false`：不确定就不同时运行
- `isReadOnly` 默认 `false`：不确定就当作写操作
- `checkPermissions` 默认 `allow`：将权限决策交给通用权限系统

### 2.3 类型系统

```typescript
// ToolDef：与 Tool 相同但默认方法可选
type ToolDef<Input, Output, P> =
  Omit<Tool<Input, Output, P>, DefaultableToolKeys> &
  Partial<Pick<Tool<Input, Output, P>, DefaultableToolKeys>>

// BuiltTool：类型级别的展开，确保返回完整 Tool
type BuiltTool<D> = Omit<D, DefaultableToolKeys> & {
  [K in DefaultableToolKeys]-?: K extends keyof D
    ? undefined extends D[K] ? ToolDefaults[K] : D[K]
    : ToolDefaults[K]
}

// 构建函数
function buildTool<D extends AnyToolDef>(def: D): BuiltTool<D> {
  return {
    ...TOOL_DEFAULTS,
    userFacingName: () => def.name,  // userFacingName 特殊处理，默认返回工具名
    ...def,                          // 工具定义覆盖默认值
  } as BuiltTool<D>
}
```

### 2.4 使用示例

```typescript
// 工具定义只需关注核心逻辑
const MyTool = buildTool({
  name: 'my_tool',
  inputSchema: z.object({ path: z.string() }),
  maxResultSizeChars: 50000,
  async call(args, context) { /* ... */ },
  async description(input, options) { /* ... */ },
  async prompt(options) { /* ... */ },
  isReadOnly(input) { return true },           // 覆盖默认值
  mapToolResultToToolResultBlockParam(content, id) { /* ... */ },
  renderToolUseMessage(input, options) { /* ... */ },
  // isEnabled, isConcurrencySafe, checkPermissions 等自动获得默认值
})
```

---

## 3. Task 系统

**文件位置**: `src/Task.ts`

Task 系统管理后台/异步任务的执行。

### 3.1 TaskType 类型

```typescript
type TaskType =
  | 'local_bash'           // 本地 Shell 命令
  | 'local_agent'          // 本地子代理
  | 'remote_agent'         // 远程代理
  | 'in_process_teammate'  // 进程内队友
  | 'local_workflow'       // 本地工作流
  | 'monitor_mcp'          // MCP 监控
  | 'dream'                // 梦境（后台思考）
```

### 3.2 TaskStatus 生命周期

```
pending --> running --> completed
                   |-> failed
                   |-> killed
```

```typescript
type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'killed'

function isTerminalTaskStatus(status: TaskStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'killed'
}
```

### 3.3 Task 接口

```typescript
type Task = {
  name: string
  type: TaskType
  kill(taskId: string, setAppState: SetAppState): Promise<void>
}
```

Task 接口极度精简 -- 只有一个 `kill` 方法。这是有意为之的设计：spawn/render 从未以多态方式调用（已在 PR #22546 中移除），所有 Task 实现通过 `getTaskByType` 查表分发。

### 3.4 Task ID 生成

Task ID 使用前缀 + 随机字符的方案：

```typescript
// 前缀映射
const TASK_ID_PREFIXES = {
  local_bash: 'b',
  local_agent: 'a',
  remote_agent: 'r',
  in_process_teammate: 't',
  local_workflow: 'w',
  monitor_mcp: 'm',
  dream: 'd',
}

// 格式: {prefix}{8位随机字母数字}，如 "a3k9f2x1"
function generateTaskId(type: TaskType): string
```

36^8 约 2.8 万亿种组合，足以抵抗暴力符号链接攻击。

### 3.5 TaskStateBase

所有任务状态共享的基础字段：

```typescript
type TaskStateBase = {
  id: string
  type: TaskType
  status: TaskStatus
  description: string
  toolUseId?: string
  startTime: number
  endTime?: number
  totalPausedMs?: number
  outputFile: string        // 任务输出文件路径
  outputOffset: number      // 输出读取偏移
  notified: boolean         // 是否已通知用户
}
```

---

## 4. QueryEngine 类

**文件位置**: `src/QueryEngine.ts`

QueryEngine 是会话生命周期管理器。每个对话（conversation）一个实例。

### 4.1 核心职责

1. 管理会话消息（`mutableMessages`）
2. 跟踪权限拒绝记录（`permissionDenials`）
3. 累积 API 使用量（`totalUsage`）
4. 管理文件读取缓存（`readFileState`）
5. 维护技能发现状态（`discoveredSkillNames`）

### 4.2 关键属性

```typescript
class QueryEngine {
  private config: QueryEngineConfig
  private mutableMessages: Message[]           // 会话消息（可变）
  private abortController: AbortController     // 中断控制器
  private permissionDenials: SDKPermissionDenial[]
  private totalUsage: NonNullableUsage         // 累积 API 使用量
  private readFileState: FileStateCache        // 文件状态缓存
  private discoveredSkillNames: Set<string>    // 技能发现追踪
  private loadedNestedMemoryPaths: Set<string> // 嵌套记忆路径去重
}
```

### 4.3 submitMessage() 方法

```typescript
async *submitMessage(
  prompt: string | ContentBlockParam[],
  options?: { uuid?: string; isMeta?: boolean },
): AsyncGenerator<SDKMessage, void, unknown>
```

这是 QueryEngine 的核心方法，流程如下：

1. **初始化**：清空技能发现状态，设置工作目录
2. **权限包装**：用 `wrappedCanUseTool` 包装 `canUseTool`，跟踪权限拒绝
3. **系统提示构建**：`fetchSystemPromptParts()` -> 组装完整系统提示
4. **用户输入处理**：`processUserInput()` 解析斜杠命令、附件等
5. **会话持久化**：`recordTranscript()` 写入会话记录
6. **进入查询循环**：`for await (const message of query({...}))`
7. **消息分发**：根据消息类型（assistant/user/progress/stream_event/attachment/system）分发处理
8. **预算检查**：每条消息后检查 USD 预算、结构化输出重试限制
9. **结果生成**：最终 yield `result` 类型的 SDK 消息

### 4.4 ask() 便捷函数

```typescript
async function* ask({...}): AsyncGenerator<SDKMessage, void, unknown>
```

`ask()` 是 `QueryEngine` 的一次性使用包装器，用于简单场景（如 print 模式）。

### 4.5 QueryEngineConfig

```typescript
type QueryEngineConfig = {
  cwd: string
  tools: Tools
  commands: Command[]
  mcpClients: MCPServerConnection[]
  agents: AgentDefinition[]
  canUseTool: CanUseToolFn
  getAppState: () => AppState
  setAppState: (f: (prev: AppState) => AppState) => void
  initialMessages?: Message[]
  readFileCache: FileStateCache
  // ... 可选配置项
  maxTurns?: number
  maxBudgetUsd?: number
  taskBudget?: { total: number }
  jsonSchema?: Record<string, unknown>
  // ... 高级功能
  snipReplay?: (yieldedSystemMsg, store) => { messages; executed } | undefined
}
```

---

## 5. query() 核心循环

**文件位置**: `src/query.ts`

`query()` 是 Claude Code 的核心状态机，以 `AsyncGenerator` 形式实现了一个 `while(true)` 循环。

### 5.1 函数签名

```typescript
async function* query(params: QueryParams): AsyncGenerator<
  | StreamEvent
  | RequestStartEvent
  | Message
  | TombstoneMessage
  | ToolUseSummaryMessage,
  Terminal
>
```

### 5.2 状态定义

```typescript
type State = {
  messages: Message[]
  toolUseContext: ToolUseContext
  autoCompactTracking: AutoCompactTrackingState | undefined
  maxOutputTokensRecoveryCount: number
  hasAttemptedReactiveCompact: boolean
  maxOutputTokensOverride: number | undefined
  pendingToolUseSummary: Promise<ToolUseSummaryMessage | null> | undefined
  stopHookActive: boolean | undefined
  turnCount: number
  transition: Continue | undefined       // 上一次循环继续的原因
}
```

### 5.3 状态机流程图

```
+--> [开始循环迭代]
|         |
|         v
|    解构 State
|         |
|         v
|    技能发现预取 (skillPrefetch)
|         |
|         v
|    yield { type: 'stream_request_start' }
|         |
|         v
|    初始化 queryTracking (链式追踪)
|         |
|         v
|    获取 compact 边界后消息
|         |
|         v
|    applyToolResultBudget (工具结果预算)
|         |
|         v
|    snipCompact (历史裁剪) [feature gated]
|         |
|         v
|    microCompact (微压缩)
|         |
|         v
|    contextCollapse (上下文折叠) [feature gated]
|         |
|         v
|    autoCompact (自动压缩)
|         |
|         v
|    检查阻塞限制 (blocking_limit)
|         |
|         v
|    +-- API Streaming 循环 ---+
|    |  deps.callModel()       |
|    |  yield StreamEvent      |
|    |  收集 tool_use blocks    |
|    |  处理 streaming fallback |
|    +------------------------+
|         |
|         v
|    检查中止信号
|    |
|    +-- 已中止 --> yield 中断消息 --> return { reason: 'aborted_*' }
|         |
|         v (未中止)
|    yield 待处理的 ToolUseSummary
|         |
|         v
|    +-- 无 tool_use (needsFollowUp=false) --+
|    |                                        |
|    |  检查 prompt-too-long 恢复             |
|    |  检查 max-output-tokens 恢复           |
|    |  执行 stop hooks                       |
|    |  检查 token budget                     |
|    |                                        |
|    +---> return { reason: 'completed' }     |
|         |                                   |
|         v (有 tool_use)                     |
|    工具执行                                 |
|    (StreamingToolExecutor 或 runTools)       |
|         |
|         v
|    处理附件 (getAttachmentMessages)
|    处理记忆预取
|    处理技能预取
|    刷新 MCP 工具
|    检查 maxTurns
|         |
|         v
|    更新 State, turnCount++
|         |
+---------+ (continue while(true))
```

### 5.4 循环继续原因（Transition Reasons）

每次循环通过 `state = next; continue` 继续时，会记录 `transition` 原因：

| 原因 | 说明 |
|------|------|
| `next_turn` | 正常下一轮（工具执行完成） |
| `max_output_tokens_recovery` | 输出 token 达上限，注入恢复消息继续 |
| `max_output_tokens_escalate` | 输出 token 达上限，提升到 64k 重试 |
| `stop_hook_blocking` | Stop hook 返回阻止错误，重试 |
| `reactive_compact_retry` | 响应式压缩后重试 |
| `collapse_drain_retry` | 上下文折叠回收后重试 |
| `token_budget_continuation` | Token 预算内继续 |

### 5.5 退出原因（Terminal Reasons）

| 原因 | 说明 |
|------|------|
| `completed` | 正常完成 |
| `aborted_streaming` | 流式传输中被用户中止 |
| `aborted_tools` | 工具执行中被用户中止 |
| `blocking_limit` | Token 数达到硬阻塞限制 |
| `prompt_too_long` | 提示过长且无法恢复 |
| `image_error` | 图片大小错误 |
| `model_error` | 模型运行时错误 |
| `stop_hook_prevented` | Stop hook 阻止了继续 |
| `hook_stopped` | Hook 停止了继续 |
| `max_turns` | 达到最大轮次 |

### 5.6 压缩管道

query 循环中的压缩管道按顺序执行：

1. **applyToolResultBudget** -- 工具结果大小预算
2. **snipCompact** -- 历史裁剪（移除旧的已完成工具调用）
3. **microCompact** -- 微压缩（缓存编辑，替换旧工具结果）
4. **contextCollapse** -- 上下文折叠（分层摘要）
5. **autoCompact** -- 自动压缩（完整的上下文摘要）

每一层都独立工作，前一层释放的 token 会被后一层的阈值计算考虑。

---

## 6. 消息类型系统

消息系统使用可辨识联合（discriminated unions）设计。

### 6.1 Message 联合类型

```typescript
type Message =
  | AssistantMessage
  | UserMessage
  | SystemMessage
  | ProgressMessage
  | AttachmentMessage
  | StreamEvent
  | RequestStartEvent
  | ToolUseSummaryMessage
  | TombstoneMessage
```

### 6.2 核心消息类型

#### AssistantMessage
```typescript
type AssistantMessage = {
  type: 'assistant'
  message: {
    role: 'assistant'
    content: ContentBlock[]    // text, tool_use, thinking, redacted_thinking
    usage?: Usage
    stop_reason?: string
  }
  uuid: string
  timestamp: number
  isApiErrorMessage?: boolean
  apiError?: string
  // ...
}
```

#### UserMessage
```typescript
type UserMessage = {
  type: 'user'
  message: {
    role: 'user'
    content: string | ContentBlockParam[]   // text, tool_result, image
  }
  uuid: string
  timestamp: number
  toolUseResult?: string
  sourceToolAssistantUUID?: string
  isMeta?: boolean
  // ...
}
```

#### SystemMessage
```typescript
type SystemMessage = {
  type: 'system'
  subtype: 'compact_boundary' | 'api_error' | 'local_command' | string
  content?: string
  uuid: string
  timestamp: number
  compactMetadata?: CompactMetadata
  // ...
}
```

#### ProgressMessage
```typescript
type ProgressMessage<P = ToolProgressData> = {
  type: 'progress'
  data: P
  toolUseID: string
  // ...
}
```

#### AttachmentMessage
```typescript
type AttachmentMessage = {
  type: 'attachment'
  attachment: {
    type: 'edited_text_file' | 'queued_command' | 'structured_output'
      | 'max_turns_reached' | 'hook_stopped_continuation' | ...
    // ... 附件特定数据
  }
  uuid: string
  timestamp: number
}
```

### 6.3 工具进度类型

```typescript
type ToolProgressData =
  | BashProgress           // Bash 命令进度
  | AgentToolProgress      // 代理工具进度
  | MCPProgress            // MCP 工具进度
  | REPLToolProgress       // REPL 工具进度
  | SkillToolProgress      // 技能工具进度
  | TaskOutputProgress     // 任务输出进度
  | WebSearchProgress      // Web 搜索进度
```

---

## 7. ToolUseContext 上下文对象

**文件位置**: `src/Tool.ts` 第 158-300 行

ToolUseContext 是一个"上帝对象"（monolithic context object），包含工具执行所需的全部依赖。它通过 30+ 个字段注入所有依赖。

### 7.1 字段分类

```typescript
type ToolUseContext = {
  // === 配置选项 ===
  options: {
    commands: Command[]
    tools: Tools
    mcpClients: MCPServerConnection[]
    mcpResources: Record<string, ServerResource[]>
    agentDefinitions: AgentDefinitionsResult
    debug: boolean
    verbose: boolean
    mainLoopModel: string
    thinkingConfig: ThinkingConfig
    isNonInteractiveSession: boolean
    maxBudgetUsd?: number
    customSystemPrompt?: string
    appendSystemPrompt?: string
    refreshTools?: () => Tools
  }

  // === 核心基础设施 ===
  abortController: AbortController
  messages: Message[]
  readFileState: FileStateCache

  // === 状态管理 ===
  getAppState(): AppState
  setAppState(f: (prev: AppState) => AppState): void
  setAppStateForTasks?: (f: (prev: AppState) => AppState) => void

  // === UI 回调 ===
  setToolJSX?: SetToolJSXFn
  addNotification?: (notif: Notification) => void
  sendOSNotification?: (opts) => void
  appendSystemMessage?: (msg) => void
  openMessageSelector?: () => void
  setStreamMode?: (mode: SpinnerMode) => void

  // === 状态追踪 ===
  setInProgressToolUseIDs: (f: (prev: Set<string>) => Set<string>) => void
  setHasInterruptibleToolInProgress?: (v: boolean) => void
  setResponseLength: (f: (prev: number) => number) => void
  setSDKStatus?: (status: SDKStatus) => void
  updateFileHistoryState: (updater) => void
  updateAttributionState: (updater) => void
  setConversationId?: (id: UUID) => void

  // === 代理相关 ===
  agentId?: AgentId
  agentType?: string
  toolUseId?: string
  queryTracking?: QueryChainTracking

  // === 记忆与技能 ===
  nestedMemoryAttachmentTriggers?: Set<string>
  loadedNestedMemoryPaths?: Set<string>
  dynamicSkillDirTriggers?: Set<string>
  discoveredSkillNames?: Set<string>

  // === 权限相关 ===
  userModified?: boolean
  requireCanUseTool?: boolean
  localDenialTracking?: DenialTrackingState

  // === 压缩相关 ===
  contentReplacementState?: ContentReplacementState
  renderedSystemPrompt?: SystemPrompt
  onCompactProgress?: (event: CompactProgressEvent) => void

  // === 交互相关 ===
  requestPrompt?: (sourceName, toolInputSummary?) => (request) => Promise<PromptResponse>
  handleElicitation?: (serverName, params, signal) => Promise<ElicitResult>

  // === 标记 ===
  preserveToolUseResults?: boolean
  criticalSystemReminder_EXPERIMENTAL?: string

  // === 其他 ===
  fileReadingLimits?: { maxTokens?: number; maxSizeBytes?: number }
  globLimits?: { maxResults?: number }
  toolDecisions?: Map<string, { source: string; decision: string; timestamp: number }>
  pushApiMetricsEntry?: (ttftMs: number) => void
}
```

### 7.2 子代理上下文隔离

当创建子代理时，`createSubagentContext()` 会克隆或替换部分字段：

- `messages`：使用子代理独立的消息列表
- `setAppState`：对异步代理变为 no-op
- `setAppStateForTasks`：始终传递到根 Store
- `agentId`：设置子代理 ID
- `localDenialTracking`：独立的拒绝追踪

---

## 8. Store 模式

**文件位置**: `src/state/store.ts`

Claude Code 实现了一个极简的响应式 Store 模式，类似 Redux 但更轻量。

### 8.1 类型定义

```typescript
type Store<T> = {
  getState: () => T
  setState: (updater: (prev: T) => T) => void
  subscribe: (listener: () => void) => () => void  // 返回取消订阅函数
}
```

### 8.2 createStore 工厂函数

```typescript
function createStore<T>(
  initialState: T,
  onChange?: OnChange<T>,   // 可选的变化回调
): Store<T> {
  let state = initialState
  const listeners = new Set<Listener>()

  return {
    getState: () => state,

    setState: (updater) => {
      const prev = state
      const next = updater(prev)
      if (Object.is(next, prev)) return    // 引用相等则跳过
      state = next
      onChange?.({ newState: next, oldState: prev })
      for (const listener of listeners) listener()
    },

    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
```

### 8.3 设计特点

1. **不可变更新**：`setState` 接受 updater 函数，通过 `Object.is` 检测变化
2. **发布-订阅**：通过 `subscribe` 注册监听器，状态变化时自动通知
3. **变化回调**：可选的 `onChange` 用于调试/日志
4. **无中间件**：比 Redux 简单，没有 reducer/action/middleware 概念

### 8.4 AppState

`AppState` 是应用的主状态类型，由 `src/state/AppState.tsx` 定义，通过 `createStore` 创建：

```typescript
// src/state/AppStateStore.ts
const appStateStore = createStore<AppState>(initialAppState)
```

---

## 9. Signal 事件系统

**文件位置**: `src/utils/signal.ts`

Claude Code 实现了一个基于 Signal 的事件系统，用于轻量级响应式编程。

### 9.1 createSignal 工厂

```typescript
function createSignal<T>(initialValue: T): {
  get(): T
  set(value: T): void
  subscribe(listener: (value: T) => void): () => void
}
```

### 9.2 在 bootstrap/state.ts 中的使用

全局状态中的 Signal 用于：

- 会话 ID 追踪
- Token 预算管理
- 性能计数器
- 特性标记缓存

Signal 的优势：
- 零依赖（不依赖 React）
- 可在任意上下文中使用（包括非 React 的工具代码）
- 轻量级订阅/取消

---

## 10. 交叉引用

| 文档 | 相关章节 |
|------|----------|
| [00-overview.md](./00-overview.md) | 第 3 节：高层架构图 |
| [02-tool-system.md](./02-tool-system.md) | 第 2 节：Tool 注册与工具目录 |
| [03-agent-system.md](./03-agent-system.md) | 第 4 节：Task 类型与生命周期 |
| [05-services-layer.md](./05-services-layer.md) | 第 2 节：Compact 服务（压缩管道详解） |

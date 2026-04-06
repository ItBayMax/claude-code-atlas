# 06 - 状态管理体系深度分析

> Claude Code 源码分析系列文档 - 第六篇
> 版本：1.0 | 最后更新：2026-04-04

---

## 目录

- [1. 概述](#1-概述)
- [2. 两层状态架构](#2-两层状态架构)
- [3. 第一层：全局单例状态 (bootstrap/state.ts)](#3-第一层全局单例状态-bootstrapstatets)
  - [3.1 架构设计](#31-架构设计)
  - [3.2 进程身份状态](#32-进程身份状态)
  - [3.3 成本追踪状态](#33-成本追踪状态)
  - [3.4 模型设置状态](#34-模型设置状态)
  - [3.5 遥测状态](#35-遥测状态)
  - [3.6 Agent 状态](#36-agent-状态)
  - [3.7 功能开关与缓存](#37-功能开关与缓存)
  - [3.8 调试与安全状态](#38-调试与安全状态)
  - [3.9 访问器模式详解](#39-访问器模式详解)
- [4. 第二层：响应式存储 (state/)](#4-第二层响应式存储-state)
  - [4.1 createStore 实现](#41-createstore-实现)
  - [4.2 AppState 类型定义](#42-appstate-类型定义)
  - [4.3 DeepImmutable 与任务例外](#43-deepimmutable-与任务例外)
- [5. React 集成](#5-react-集成)
  - [5.1 AppStateProvider](#51-appstateprovider)
  - [5.2 useAppState Hook](#52-useappstate-hook)
  - [5.3 useSetAppState Hook](#53-usesetappstate-hook)
  - [5.4 React Compiler 优化](#54-react-compiler-优化)
- [6. 状态选择器与观察者](#6-状态选择器与观察者)
- [7. 权限状态详解](#7-权限状态详解)
- [8. MCP/Plugin/Bridge 状态](#8-mcppluginbridge-状态)
- [9. 任务状态管理](#9-任务状态管理)
- [10. 推测状态管理](#10-推测状态管理)
- [11. 状态变更模式](#11-状态变更模式)
- [12. 跨文档引用](#12-跨文档引用)

---

## 1. 概述

Claude Code 的状态管理系统采用精心设计的**两层架构**，将进程级全局配置与会话级 UI 状态清晰分离。这种分层策略确保了：

1. **关注点分离**：进程级数据（成本、遥测、会话 ID）与 UI 级数据（视图状态、权限上下文）独立管理
2. **性能优化**：全局单例避免不必要的 React 重渲染；响应式存储仅通知受影响的组件
3. **可测试性**：两层状态均可独立重置（`resetStateForTests()` / `getDefaultAppState()`）
4. **并发安全**：不可变更新模式配合 `Object.is` 相等性检查防止竞态条件

```
┌─────────────────────────────────────────────────────────┐
│                    Claude Code 进程                      │
│                                                         │
│  ┌───────────────────────────────────────────────────┐  │
│  │   第一层：全局单例 (bootstrap/state.ts)             │  │
│  │   - 模块级 const STATE: State                      │  │
│  │   - Getter/Setter 函数导出                         │  │
│  │   - 进程生命周期内持久                              │  │
│  │   - 不触发 React 渲染                              │  │
│  └───────────────────────────────────────────────────┘  │
│                                                         │
│  ┌───────────────────────────────────────────────────┐  │
│  │   第二层：响应式存储 (state/store.ts)               │  │
│  │   - createStore<T>() 泛型存储                       │  │
│  │   - AppState 类型（~80个字段）                     │  │
│  │   - 不可变更新 + 监听器通知                         │  │
│  │   - 通过 useSyncExternalStore 集成 React           │  │
│  └───────────────────────────────────────────────────┘  │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## 2. 两层状态架构

| 特性 | 全局单例 (`src/bootstrap/state.ts`) | 响应式存储 (`src/state/store.ts`) |
|------|------|------|
| **文件** | `src/bootstrap/state.ts` (1,758行) | `src/state/store.ts` (35行) |
| **定义位置** | `src/state/AppStateStore.ts` (569行) | |
| **创建方式** | `getInitialState()` → 模块级 `const STATE` | `createStore(initialState, onChange)` |
| **更新方式** | 直接赋值 `STATE.field = value` | `store.setState(prev => ({...prev, field}))` |
| **访问方式** | `getField()` / `setField(value)` | `store.getState()` / `useAppState(selector)` |
| **响应性** | 无（不触发 UI 更新） | 有（React 组件自动重渲染） |
| **不可变性** | 可变（直接修改） | 不可变（每次更新创建新对象） |
| **生命周期** | 进程生命周期 | 会话生命周期 |
| **重置** | `resetStateForTests()` | `getDefaultAppState()` |
| **适用数据** | session ID、成本、遥测、模型配置 | UI 状态、权限上下文、MCP、插件 |

---

## 3. 第一层：全局单例状态 (bootstrap/state.ts)

### 3.1 架构设计

`src/bootstrap/state.ts` 是整个 Claude Code 的导入依赖图叶子节点——它不导入任何其他业务模块（仅有 `randomUUID` 用于生成 session ID）。这种设计确保了：

- **零循环依赖风险**：作为 DAG 叶子，所有模块都可以安全导入它
- **启动时初始化**：`const STATE: State = getInitialState()` 在模块加载时即完成初始化
- **严格的添加审查**：文件头部有醒目注释 `DO NOT ADD MORE STATE HERE - BE JUDICIOUS WITH GLOBAL STATE`

```typescript
// bootstrap/state.ts 核心结构

type State = {
  // 进程身份
  originalCwd: string
  projectRoot: string
  sessionId: SessionId
  parentSessionId: SessionId | undefined
  // ... 约100个字段
}

const STATE: State = getInitialState()

// Getter 函数
export function getSessionId(): SessionId { return STATE.sessionId }
export function getTotalCostUSD(): number { return STATE.totalCostUSD }

// Setter 函数
export function setCwdState(cwd: string): void { STATE.cwd = cwd.normalize('NFC') }
export function addToTotalCostState(cost: number, ...): void { STATE.totalCostUSD += cost }
```

### 3.2 进程身份状态

| 字段 | 类型 | 说明 |
|------|------|------|
| `originalCwd` | `string` | 进程启动时的工作目录（规范化 NFC） |
| `projectRoot` | `string` | 稳定的项目根目录（不受 mid-session worktree 影响） |
| `cwd` | `string` | 当前工作目录（可由 EnterWorktreeTool 修改） |
| `sessionId` | `SessionId` | 当前会话 UUID（可由 `regenerateSessionId()` 重新生成） |
| `parentSessionId` | `SessionId \| undefined` | 父会话 ID（用于 plan mode → implementation 追踪） |
| `sessionProjectDir` | `string \| null` | 会话文件所在目录（null 时从 originalCwd 推导） |
| `isInteractive` | `boolean` | 是否为交互式会话 |
| `isRemoteMode` | `boolean` | 是否为远程模式（`--remote` 标志） |
| `clientType` | `string` | 客户端类型（默认 `'cli'`） |
| `sessionSource` | `string \| undefined` | 会话来源标识 |

**关键操作：**

```typescript
// 原子性会话切换
export function switchSession(sessionId: SessionId, projectDir: string | null): void {
  STATE.planSlugCache.delete(STATE.sessionId)  // 清理旧缓存
  STATE.sessionId = sessionId
  STATE.sessionProjectDir = projectDir
  sessionSwitched.emit(sessionId)  // 通知订阅者
}

// 会话 ID 重新生成（支持设置父会话）
export function regenerateSessionId(options: { setCurrentAsParent?: boolean }): SessionId {
  if (options.setCurrentAsParent) {
    STATE.parentSessionId = STATE.sessionId
  }
  STATE.sessionId = randomUUID() as SessionId
  STATE.sessionProjectDir = null
  return STATE.sessionId
}
```

### 3.3 成本追踪状态

成本追踪是全局单例的核心功能之一，覆盖了 API 调用成本、时间统计、代码行数等多个维度：

| 字段 | 类型 | 说明 |
|------|------|------|
| `totalCostUSD` | `number` | 累计总成本（美元） |
| `totalAPIDuration` | `number` | API 总耗时（含重试） |
| `totalAPIDurationWithoutRetries` | `number` | API 总耗时（不含重试） |
| `totalToolDuration` | `number` | 工具执行总耗时 |
| `totalLinesAdded` | `number` | 添加的总行数 |
| `totalLinesRemoved` | `number` | 删除的总行数 |
| `modelUsage` | `{ [modelName: string]: ModelUsage }` | 按模型的用量明细 |
| `hasUnknownModelCost` | `boolean` | 是否存在未知模型的成本 |
| `startTime` | `number` | 会话开始时间戳 |
| `lastInteractionTime` | `number` | 最后交互时间（惰性更新） |

**Turn 级别的精细追踪：**

```typescript
// 每轮的工具执行统计
turnHookDurationMs: number        // Hook 执行时间
turnToolDurationMs: number        // 工具执行时间
turnClassifierDurationMs: number  // 分类器执行时间
turnToolCount: number             // 工具调用次数
turnHookCount: number             // Hook 调用次数
turnClassifierCount: number       // 分类器调用次数
```

**Token 预算管理：**

```typescript
let outputTokensAtTurnStart = 0
let currentTurnTokenBudget: number | null = null
let budgetContinuationCount = 0

export function snapshotOutputTokensForTurn(budget: number | null): void {
  outputTokensAtTurnStart = getTotalOutputTokens()
  currentTurnTokenBudget = budget
  budgetContinuationCount = 0
}
```

### 3.4 模型设置状态

| 字段 | 类型 | 说明 |
|------|------|------|
| `mainLoopModelOverride` | `ModelSetting \| undefined` | `--model` CLI 标志或用户配置覆盖 |
| `initialMainLoopModel` | `ModelSetting` | 初始主循环模型 |
| `modelStrings` | `ModelStrings \| null` | 模型字符串（名称、ID 等） |
| `sdkBetas` | `string[] \| undefined` | SDK 提供的 beta 标志 |
| `mainThreadAgentType` | `string \| undefined` | 主线程 agent 类型 |

### 3.5 遥测状态

遥测状态使用 OpenTelemetry 标准接口，包含多个计数器：

| 字段 | 类型 | 说明 |
|------|------|------|
| `meter` | `Meter \| null` | OpenTelemetry Meter 实例 |
| `sessionCounter` | `AttributedCounter \| null` | 会话计数器 |
| `locCounter` | `AttributedCounter \| null` | 代码行数计数器 |
| `prCounter` | `AttributedCounter \| null` | PR 计数器 |
| `commitCounter` | `AttributedCounter \| null` | 提交计数器 |
| `costCounter` | `AttributedCounter \| null` | 成本计数器 |
| `tokenCounter` | `AttributedCounter \| null` | Token 计数器 |
| `codeEditToolDecisionCounter` | `AttributedCounter \| null` | 代码编辑决策计数器 |
| `activeTimeCounter` | `AttributedCounter \| null` | 活跃时间计数器 |
| `statsStore` | `{ observe(name, value) } \| null` | 统计存储 |
| `loggerProvider` | `LoggerProvider \| null` | 日志 Provider |
| `eventLogger` | `Logger \| null` | 事件日志器 |
| `meterProvider` | `MeterProvider \| null` | Meter Provider |
| `tracerProvider` | `BasicTracerProvider \| null` | Tracer Provider |

### 3.6 Agent 状态

| 字段 | 类型 | 说明 |
|------|------|------|
| `agentColorMap` | `Map<string, AgentColorName>` | Agent ID → 颜色映射 |
| `agentColorIndex` | `number` | 颜色分配索引 |
| `registeredHooks` | `Partial<Record<HookEvent, RegisteredHookMatcher[]>> \| null` | 注册的 Hook |
| `invokedSkills` | `Map<string, {...}>` | 已调用的 Skills（跨压缩保持） |
| `mainThreadAgentType` | `string \| undefined` | 主线程 Agent 类型 |
| `sessionCronTasks` | `SessionCronTask[]` | 会话级定时任务 |
| `sessionCreatedTeams` | `Set<string>` | 本会话创建的 Teams |

### 3.7 功能开关与缓存

| 字段 | 类型 | 说明 |
|------|------|------|
| `kairosActive` | `boolean` | Kairos 功能是否激活 |
| `strictToolResultPairing` | `boolean` | 严格工具结果配对模式 |
| `userMsgOptIn` | `boolean` | 用户消息选项 |
| `sdkAgentProgressSummariesEnabled` | `boolean` | SDK Agent 进度摘要 |
| `promptCache1hAllowlist` | `string[] \| null` | 1小时缓存白名单 |
| `promptCache1hEligible` | `boolean \| null` | 1小时缓存资格 |
| `afkModeHeaderLatched` | `boolean \| null` | AFK 模式头部锁定 |
| `fastModeHeaderLatched` | `boolean \| null` | 快速模式头部锁定 |
| `cacheEditingHeaderLatched` | `boolean \| null` | 缓存编辑头部锁定 |
| `thinkingClearLatched` | `boolean \| null` | 思考清除锁定 |
| `systemPromptSectionCache` | `Map<string, string \| null>` | 系统提示词段缓存 |
| `planSlugCache` | `Map<string, string>` | Plan slug 缓存 |

**缓存锁定机制（Sticky Latches）：**

缓存锁定机制是为了避免在会话中途切换功能时破坏 prompt cache。一旦某个 beta header 首次被发送，它就会被"锁定"（latch），后续的开关操作不会改变 header 的发送状态：

```
首次启用 auto mode → afkModeHeaderLatched = true
用户关闭 auto mode → header 仍然发送（保持缓存一致性）
用户重新启用 → 无需重新发送 header
```

### 3.8 调试与安全状态

| 字段 | 类型 | 说明 |
|------|------|------|
| `lastAPIRequest` | `BetaMessageStreamParams \| null` | 最后的 API 请求（用于 bug 报告） |
| `lastAPIRequestMessages` | `BetaMessageStreamParams['messages'] \| null` | 最后的 API 消息 |
| `lastClassifierRequests` | `unknown[] \| null` | 最后的分类器请求 |
| `inMemoryErrorLog` | `Array<{error, timestamp}>` | 内存错误日志 |
| `cachedClaudeMdContent` | `string \| null` | CLAUDE.md 内容缓存 |
| `sessionBypassPermissionsMode` | `boolean` | 会话级绕过权限模式 |
| `sessionTrustAccepted` | `boolean` | 会话级信任确认 |
| `sessionPersistenceDisabled` | `boolean` | 禁用会话持久化 |
| `scheduledTasksEnabled` | `boolean` | 定时任务是否启用 |
| `allowedChannels` | `ChannelEntry[]` | 允许的频道 |
| `promptId` | `string \| null` | 当前提示词 ID |
| `lastMainRequestId` | `string \| undefined` | 最后的主请求 ID |
| `lastApiCompletionTimestamp` | `number \| null` | 最后 API 完成时间 |
| `pendingPostCompaction` | `boolean` | 压缩后待处理标志 |

### 3.9 访问器模式详解

全局单例使用经典的 **Getter/Setter 模式**，为每个状态字段提供独立的访问函数：

```typescript
// 简单 Getter
export function getSessionId(): SessionId { return STATE.sessionId }
export function getOriginalCwd(): string { return STATE.originalCwd }
export function getTotalCostUSD(): number { return STATE.totalCostUSD }

// 简单 Setter
export function setCwdState(cwd: string): void { STATE.cwd = cwd.normalize('NFC') }
export function setMainLoopModelOverride(model: ModelSetting | undefined): void {
  STATE.mainLoopModelOverride = model
}

// 累加器
export function addToTotalCostState(cost: number, modelUsage: ModelUsage, model: string): void {
  STATE.modelUsage[model] = modelUsage
  STATE.totalCostUSD += cost
}
export function addToToolDuration(duration: number): void {
  STATE.totalToolDuration += duration
  STATE.turnToolDurationMs += duration
  STATE.turnToolCount++
}

// 惰性时间更新（优化性能）
let interactionTimeDirty = false
export function updateLastInteractionTime(immediate?: boolean): void {
  if (immediate) {
    flushInteractionTime_inner()
  } else {
    interactionTimeDirty = true  // 标记脏，在下次渲染帧刷新
  }
}

// 会话切换信号
const sessionSwitched = createSignal<[id: SessionId]>()
export const onSessionSwitch = sessionSwitched.subscribe
```

**交互时间惰性更新机制**：为了避免每次按键都调用 `Date.now()`，系统使用脏标记 + 渲染帧批处理：

```
用户按键 → updateLastInteractionTime() → interactionTimeDirty = true
Ink 渲染帧 → flushInteractionTime() → STATE.lastInteractionTime = Date.now()
```

**滚动排空（Scroll Draining）机制**：为了防止滚动事件与后台任务竞争事件循环：

```typescript
let scrollDraining = false
const SCROLL_DRAIN_IDLE_MS = 150

export function markScrollActivity(): void {
  scrollDraining = true
  // 150ms 后自动清除
  scrollDrainTimer = setTimeout(() => { scrollDraining = false }, SCROLL_DRAIN_IDLE_MS)
}

export function waitForScrollIdle(): Promise<void> {
  // 等待滚动停止后再执行昂贵操作
}
```

---

## 4. 第二层：响应式存储 (state/)

### 4.1 createStore 实现

`src/state/store.ts` 是一个极简的、泛型的状态存储实现（仅35行），类似于 Redux 的核心概念：

```typescript
// state/store.ts 完整实现

type Listener = () => void
type OnChange<T> = (args: { newState: T; oldState: T }) => void

export type Store<T> = {
  getState: () => T
  setState: (updater: (prev: T) => T) => void
  subscribe: (listener: Listener) => () => void
}

export function createStore<T>(initialState: T, onChange?: OnChange<T>): Store<T> {
  let state = initialState
  const listeners = new Set<Listener>()

  return {
    getState: () => state,
    setState: (updater: (prev: T) => T) => {
      const prev = state
      const next = updater(prev)
      if (Object.is(next, prev)) return  // 相等性检查：无变化则跳过
      state = next
      onChange?.({ newState: next, oldState: prev })
      for (const listener of listeners) listener()
    },
    subscribe: (listener: Listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)  // 返回取消订阅函数
    },
  }
}
```

**关键设计决策：**

1. **`Object.is` 相等性检查**：如果 updater 返回与之前相同的引用，则跳过监听器通知。这允许更新函数在不需要更新时返回 `prev`，避免不必要的渲染。

2. **函数式更新**：`setState` 接收 `(prev: T) => T` 函数，确保更新基于最新状态，避免竞态条件。

3. **`onChange` 回调**：可选的副作用钩子，在状态实际改变时触发（在监听器通知之前）。用于 `onChangeAppState` 中的持久化和同步。

4. **`Set<Listener>`**：使用 Set 存储监听器，自动去重，`delete` 返回布尔值作为取消函数。

### 4.2 AppState 类型定义

`AppState` 是响应式存储的核心类型，定义在 `src/state/AppStateStore.ts` 中，包含约80个字段。它使用 TypeScript 的 `DeepImmutable` 包装大部分字段，但为任务状态等包含函数类型的字段提供了例外：

```typescript
export type AppState = DeepImmutable<{
  // === 基础 UI 状态 ===
  settings: SettingsJson
  verbose: boolean
  statusLineText: string | undefined
  expandedView: 'none' | 'tasks' | 'teammates'
  isBriefOnly: boolean
  footerSelection: FooterItem | null
  activeOverlays: ReadonlySet<string>

  // === 模型状态 ===
  mainLoopModel: ModelSetting
  mainLoopModelForSession: ModelSetting
  thinkingEnabled: boolean | undefined
  fastMode?: boolean
  effortValue?: EffortValue

  // === 权限上下文 ===
  toolPermissionContext: ToolPermissionContext

  // === Agent 状态 ===
  agent: string | undefined
  kairosEnabled: boolean
  agentDefinitions: AgentDefinitionsResult
  selectedIPAgentIndex: number
  coordinatorTaskIndex: number
  viewSelectionMode: 'none' | 'selecting-agent' | 'viewing-agent'

  // === 远程状态 ===
  remoteSessionUrl: string | undefined
  remoteConnectionStatus: 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
  remoteBackgroundTaskCount: number

  // === Bridge 状态 ===
  replBridgeEnabled: boolean
  replBridgeExplicit: boolean
  replBridgeOutboundOnly: boolean
  replBridgeConnected: boolean
  replBridgeSessionActive: boolean
  replBridgeReconnecting: boolean
  replBridgeConnectUrl: string | undefined
  replBridgeSessionUrl: string | undefined
  replBridgeEnvironmentId: string | undefined
  replBridgeSessionId: string | undefined
  replBridgeError: string | undefined
  replBridgeInitialName: string | undefined
  showRemoteCallout: boolean

  // === MCP 状态 ===
  mcp: {
    clients: MCPServerConnection[]
    tools: Tool[]
    commands: Command[]
    resources: Record<string, ServerResource[]>
    pluginReconnectKey: number
  }

  // === 插件状态 ===
  plugins: {
    enabled: LoadedPlugin[]
    disabled: LoadedPlugin[]
    commands: Command[]
    errors: PluginError[]
    installationStatus: { marketplaces: [...]; plugins: [...] }
    needsRefresh: boolean
  }

  // === 文件历史 ===
  fileHistory: FileHistoryState
  attribution: AttributionState

  // === 通知系统 ===
  notifications: { current: Notification | null; queue: Notification[] }
  elicitation: { queue: ElicitationRequestEvent[] }

  // === 提示建议 ===
  promptSuggestionEnabled: boolean
  promptSuggestion: { text, promptId, shownAt, acceptedAt, generationRequestId }

  // === 推测执行 ===
  speculation: SpeculationState
  speculationSessionTimeSavedMs: number

  // === 技能改进 ===
  skillImprovement: { suggestion: {...} | null }

  // === 其他 ===
  showTeammateMessagePreview?: boolean
  tungstenActiveSession?: {...}
  computerUseMcpState?: {...}
  teamContext?: {...}
  inbox: { messages: [...] }
  // ... 更多
}> & {
  // === 任务例外（非 DeepImmutable） ===
  tasks: { [taskId: string]: TaskState }
  agentNameRegistry: Map<string, AgentId>
  foregroundedTaskId?: string
  viewingAgentTaskId?: string
  companionReaction?: string
  companionPetAt?: number
  sessionHooks: SessionHooksState
  // ...
}
```

### 4.3 DeepImmutable 与任务例外

`AppState` 使用 `DeepImmutable` 类型包装器确保大部分状态的不可变性。但某些字段被放在交叉类型（`& {...}`）中，排除在 `DeepImmutable` 之外：

**排除原因：**

| 字段 | 排除原因 |
|------|------|
| `tasks` | `TaskState` 包含 `AbortController`、回调函数等不可序列化的运行时对象 |
| `agentNameRegistry` | `Map` 需要保持引用稳定性以避免 O(N^2) 性能问题 |
| `sessionHooks` | `Map` 类型，`.set()` 操作不改变容器引用（见下方优化说明） |
| `foregroundedTaskId` | 简单字符串，不需要深层不可变 |
| `replBridgePermissionCallbacks` | 包含回调函数 |

**SessionHooksState 的 Map 优化：**

```typescript
// SessionHooksState 使用 Map（而非 Record）的原因：
// Map.set() 不改变容器引用 → store.ts 的 Object.is 检查返回 true
// → 跳过监听器通知 → 高并发 workflow 场景下避免 O(N^2) 渲染

export type SessionHooksState = Map<string, SessionStore>

// 更新操作
function addHookToSession(setAppState, sessionId, event, matcher, hook): void {
  setAppState(prev => {
    prev.sessionHooks.set(sessionId, { hooks: newHooks })  // Map.set() 原地修改
    return prev  // 返回相同引用 → 跳过监听器通知
  })
}
```

---

## 5. React 集成

### 5.1 AppStateProvider

`AppStateProvider` 是整个 React 组件树的根 Provider，在 `src/state/AppState.tsx` 中定义：

```typescript
export function AppStateProvider({ children, initialState, onChangeAppState }: Props) {
  // 防止嵌套
  const hasAppStateContext = useContext(HasAppStateContext)
  if (hasAppStateContext) {
    throw new Error("AppStateProvider can not be nested within another AppStateProvider")
  }

  // 创建 Store（仅一次）
  const [store] = useState(() =>
    createStore(initialState ?? getDefaultAppState(), onChangeAppState)
  )

  // 挂载时检查远程设置
  useEffect(() => {
    const { toolPermissionContext } = store.getState()
    if (toolPermissionContext.isBypassPermissionsModeAvailable &&
        isBypassPermissionsModeDisabled()) {
      store.setState(prev => ({
        ...prev,
        toolPermissionContext: createDisabledBypassPermissionsContext(prev.toolPermissionContext)
      }))
    }
  }, [])

  // 订阅设置变更
  const onSettingsChange = useEffectEvent(
    source => applySettingsChange(source, store.setState)
  )
  useSettingsChange(onSettingsChange)

  return (
    <HasAppStateContext.Provider value={true}>
      <AppStoreContext.Provider value={store}>
        <MailboxProvider>
          <VoiceProvider>{children}</VoiceProvider>
        </MailboxProvider>
      </AppStoreContext.Provider>
    </HasAppStateContext.Provider>
  )
}
```

**Provider 树结构：**

```
<AppStateProvider>                    ← 状态存储
  <HasAppStateContext.Provider>       ← 嵌套检测
    <AppStoreContext.Provider>        ← Store 引用
      <MailboxProvider>              ← 邮箱上下文
        <VoiceProvider>              ← 语音上下文（DCE门控）
          {children}                 ← REPL.tsx 等
```

### 5.2 useAppState Hook

`useAppState` 是组件订阅状态的主要方式，使用 React 18 的 `useSyncExternalStore`：

```typescript
/**
 * 订阅 AppState 的一个切片。
 * 仅当选择值变化时（通过 Object.is 比较）才重新渲染。
 */
export function useAppState<T>(selector: (state: AppState) => T): T {
  const store = useAppStore()

  const getSnapshot = () => {
    const state = store.getState()
    return selector(state)
  }

  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot)
}
```

**使用模式：**

```typescript
// ✅ 推荐：选择原始值或现有子对象引用
const verbose = useAppState(s => s.verbose)
const model = useAppState(s => s.mainLoopModel)
const { text, promptId } = useAppState(s => s.promptSuggestion)

// ❌ 错误：不要在 selector 中创建新对象（Object.is 总是 false）
const { text } = useAppState(s => ({ text: s.promptSuggestion.text }))
// 每次调用都创建新对象 → 每次都重新渲染
```

### 5.3 useSetAppState Hook

`useSetAppState` 提供状态更新器而不订阅任何状态。使用此 Hook 的组件永远不会因状态变化而重新渲染：

```typescript
export function useSetAppState() {
  return useAppStore().setState
}
```

### 5.4 React Compiler 优化

代码中可见 React Compiler 的运行时（`_c` 函数）被使用：

```typescript
export function useAppState(selector) {
  const $ = _c(3)  // React Compiler 缓存
  const store = useAppStore()

  let t0
  if ($[0] !== selector || $[1] !== store) {
    t0 = () => { /* getSnapshot 实现 */ }
    $[0] = selector
    $[1] = store
    $[2] = t0
  } else {
    t0 = $[2]  // 缓存命中
  }

  return useSyncExternalStore(store.subscribe, t0, t0)
}
```

React Compiler 自动 memoize 回调函数和计算值，避免在不必要的依赖变化时重新创建。

---

## 6. 状态选择器与观察者

### 6.1 选择器函数 (state/selectors.ts)

选择器模块提供纯函数从 `AppState` 派生计算状态：

```typescript
// 获取当前正在查看的 teammate 任务
export function getViewedTeammateTask(
  appState: Pick<AppState, 'viewingAgentTaskId' | 'tasks'>
): InProcessTeammateTaskState | undefined

// 确定用户输入应路由到哪个 Agent
export type ActiveAgentForInput =
  | { type: 'leader' }                    // 路由到主 Agent
  | { type: 'viewed'; task: InProcessTeammateTaskState }  // 路由到正在查看的 Agent
  | { type: 'named_agent'; task: LocalAgentTaskState }    // 路由到命名 Agent

export function getActiveAgentForInput(appState: AppState): ActiveAgentForInput
```

### 6.2 onChangeAppState 观察者 (state/onChangeAppState.ts)

`onChangeAppState` 是 Store 的副作用回调，在每次状态实际变化时触发同步操作：

```typescript
export function onChangeAppState({ newState, oldState }: { newState: AppState; oldState: AppState }) {
  // 1. 权限模式变化 → 通知 CCR 和 SDK
  if (oldState.toolPermissionContext.mode !== newState.toolPermissionContext.mode) {
    notifySessionMetadataChanged({ permission_mode: newExternal, is_ultraplan_mode })
    notifyPermissionModeChanged(newMode)
  }

  // 2. 模型变化 → 更新设置和全局状态
  if (newState.mainLoopModel !== oldState.mainLoopModel) {
    if (newState.mainLoopModel === null) {
      updateSettingsForSource('userSettings', { model: undefined })
    } else {
      updateSettingsForSource('userSettings', { model: newState.mainLoopModel })
    }
    setMainLoopModelOverride(newState.mainLoopModel)
  }

  // 3. 展开视图变化 → 持久化到全局配置
  if (newState.expandedView !== oldState.expandedView) {
    saveGlobalConfig(current => ({ ...current, showExpandedTodos, showSpinnerTree }))
  }

  // 4. 详细模式变化
  if (newState.verbose !== oldState.verbose) {
    saveGlobalConfig(current => ({ ...current, verbose }))
  }

  // 5. 设置变化 → 清除认证缓存
  if (newState.settings !== oldState.settings) {
    clearApiKeyHelperCache()
    clearAwsCredentialsCache()
    clearGcpCredentialsCache()
    if (newState.settings.env !== oldState.settings.env) {
      applyConfigEnvironmentVariables()
    }
  }
}
```

---

## 7. 权限状态详解

### 7.1 ToolPermissionContext

权限上下文是 AppState 中的核心字段，控制工具执行的权限策略：

```typescript
export type ToolPermissionContext = {
  mode: PermissionMode                    // 当前权限模式
  isBypassPermissionsModeAvailable: boolean  // 绕过模式是否可用
  // ... 其他权限相关字段
}
```

### 7.2 PermissionMode 枚举

| 模式 | 内部名 | 外部名 | 说明 |
|------|------|------|------|
| 默认 | `default` | `default` | 每次工具调用都提示确认 |
| 计划 | `plan` | `plan` | 只允许只读操作，阻止写入 |
| 接受编辑 | `acceptEdits` | `acceptEdits` | 自动接受编辑操作 |
| 绕过权限 | `bypassPermissions` | `bypassPermissions` | 绕过所有权限检查 |
| 不询问 | `dontAsk` | `dontAsk` | 不再询问权限 |
| 自动 | `auto` | `default`（内部） | 由分类器自动决定（仅内部） |

```typescript
const PERMISSION_MODE_CONFIG = {
  default:       { title: 'Default',           symbol: '',     color: 'text' },
  plan:          { title: 'Plan Mode',          symbol: '⏸',   color: 'planMode' },
  acceptEdits:   { title: 'Accept edits',       symbol: '⏵⏵', color: 'autoAccept' },
  bypassPermissions: { title: 'Bypass Permissions', symbol: '⏵⏵', color: 'error' },
  dontAsk:       { title: "Don't Ask",          symbol: '⏵⏵', color: 'error' },
  auto:          { title: 'Auto mode',          symbol: '⏵⏵', color: 'warning' },  // ant-only
}
```

### 7.3 权限模式切换

权限模式可以通过多种方式切换，所有切换都通过 `onChangeAppState` 统一同步到 CCR 和 SDK：

- **Shift+Tab** 循环切换
- **ExitPlanModePermissionRequest** 对话框选项
- **`/plan`** 斜杠命令
- **Rewind** 操作
- **REPL Bridge** 的 `onSetPermissionMode`
- **`/remote-control`** 命令

---

## 8. MCP/Plugin/Bridge 状态

### 8.1 MCP 状态

```typescript
mcp: {
  clients: MCPServerConnection[]          // 已连接的 MCP 服务器
  tools: Tool[]                           // MCP 提供的工具
  commands: Command[]                     // MCP 提供的命令
  resources: Record<string, ServerResource[]>  // MCP 资源
  pluginReconnectKey: number              // 重连计数器（/reload-plugins 递增）
}
```

### 8.2 插件状态

```typescript
plugins: {
  enabled: LoadedPlugin[]                 // 已启用的插件
  disabled: LoadedPlugin[]                // 已禁用的插件
  commands: Command[]                     // 插件命令
  errors: PluginError[]                   // 加载/初始化错误
  installationStatus: {                   // 安装状态
    marketplaces: Array<{name, status, error?}>
    plugins: Array<{id, name, status, error?}>
  }
  needsRefresh: boolean                   // 是否需要刷新
}
```

### 8.3 Bridge 状态

Bridge 状态分布在 AppState 的多个字段中，提供精细的连接状态追踪：

```
replBridgeEnabled → replBridgeConnected → replBridgeSessionActive
     (配置)            (注册完成)           (用户连接)

replBridgeReconnecting (错误恢复中)
replBridgeError (错误信息)
```

---

## 9. 任务状态管理

任务状态使用 Map 结构存储，key 为 task ID：

```typescript
tasks: { [taskId: string]: TaskState }
```

**关键任务选择器：**

- `foregroundedTaskId`：前台任务 ID，其消息显示在主视图中
- `viewingAgentTaskId`：正在查看的 Agent 任务 ID

**任务路由选择器：**

```typescript
function getActiveAgentForInput(appState: AppState): ActiveAgentForInput {
  const viewedTask = getViewedTeammateTask(appState)
  if (viewedTask) return { type: 'viewed', task: viewedTask }

  if (appState.viewingAgentTaskId) {
    const task = appState.tasks[appState.viewingAgentTaskId]
    if (task?.type === 'local_agent') return { type: 'named_agent', task }
  }

  return { type: 'leader' }
}
```

---

## 10. 推测状态管理

推测（Speculation）状态是一个复杂的联合类型，支持在用户输入期间预执行操作：

```typescript
export type SpeculationState =
  | { status: 'idle' }
  | {
      status: 'active'
      id: string                              // 推测 ID
      abort: () => void                       // 中止函数
      startTime: number                       // 开始时间
      messagesRef: { current: Message[] }      // 消息引用（可变，避免数组展开）
      writtenPathsRef: { current: Set<string> } // 写入路径引用
      boundary: CompletionBoundary | null      // 完成边界
      suggestionLength: number                // 建议长度
      toolUseCount: number                    // 工具使用计数
      isPipelined: boolean                    // 是否流水线化
      contextRef: { current: REPLHookContext } // Hook 上下文
      pipelinedSuggestion?: {...}             // 流水线建议
    }

export type CompletionBoundary =
  | { type: 'complete'; completedAt: number; outputTokens: number }
  | { type: 'bash'; command: string; completedAt: number }
  | { type: 'edit'; toolName: string; filePath: string; completedAt: number }
  | { type: 'denied_tool'; toolName: string; detail: string; completedAt: number }
```

---

## 11. 状态变更模式

### 11.1 标准更新模式

```typescript
// 使用 useSetAppState
const setAppState = useSetAppState()

// 不可变更新
setAppState(prev => ({
  ...prev,
  verbose: true
}))

// 嵌套更新
setAppState(prev => ({
  ...prev,
  toolPermissionContext: {
    ...prev.toolPermissionContext,
    mode: 'plan'
  }
}))
```

### 11.2 原地修改模式（Map 类型）

```typescript
// SessionHooksState - Map.set() 原地修改
setAppState(prev => {
  prev.sessionHooks.set(sessionId, { hooks: newHooks })
  return prev  // 返回相同引用 → 不触发监听器
})
```

### 11.3 全局单例更新模式

```typescript
// 直接 setter 调用
setCwdState(newCwd)
addToTotalCostState(cost, modelUsage, model)
updateLastInteractionTime(true)  // 立即更新
```

### 11.4 状态重置模式

```typescript
// 全局单例重置（仅测试）
resetStateForTests()  // 恢复所有字段到初始值

// 响应式存储重置
const defaultState = getDefaultAppState()
// 或者通过 setAppState
setAppState(() => getDefaultAppState())

// 成本状态重置（清空会话时）
resetCostState()  // 重置成本、时间、行数等
```

---

## 12. 跨文档引用

| 文档 | 关联内容 |
|------|------|
| [07-ui-components.md](./07-ui-components.md) | UI 组件如何通过 `useAppState` 订阅状态 |
| [08-hooks-system.md](./08-hooks-system.md) | Session Hooks 在 `sessionHooks` Map 中的管理 |
| [09-utils-library.md](./09-utils-library.md) | 权限工具类、文件状态缓存等工具模块 |
| [10-bridge-protocol.md](./10-bridge-protocol.md) | Bridge 状态字段的详细协议说明 |
| [11-config-management.md](./11-config-management.md) | 设置如何通过 `onChangeAppState` 同步到 Store |

---

> **导航**：[上一篇：05-核心架构](./05-core-architecture.md) | [目录](./README.md) | [下一篇：07-UI组件](./07-ui-components.md)

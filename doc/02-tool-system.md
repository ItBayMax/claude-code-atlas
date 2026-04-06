# 02 - Claude Code 源码分析：工具系统

## 目录

- [1. 工具架构](#1-工具架构)
- [2. 工具注册与组装](#2-工具注册与组装)
- [3. 完整工具目录](#3-完整工具目录)
- [4. 工具执行管道](#4-工具执行管道)
- [5. 流式工具执行器](#5-流式工具执行器)
- [6. 工具权限模型](#6-工具权限模型)
- [7. MCP 工具集成](#7-mcp-工具集成)
- [8. 工具搜索与延迟加载](#8-工具搜索与延迟加载)
- [9. 工具渲染系统](#9-工具渲染系统)
- [10. 交叉引用](#10-交叉引用)

---

## 1. 工具架构

Claude Code 的工具系统是其最核心的子系统之一，它围绕 `Tool` 结构化类型构建，采用 **策略模式** -- 所有工具实现相同接口，但行为各异。

### 1.1 三大设计支柱

1. **结构化类型（Structural Typing）**：`Tool` 是纯 `type`，不是 `class`。工具可以是任意 JavaScript 对象，只要满足类型签名。

2. **构建器模式（Builder Pattern）**：`buildTool()` 为约 8 个常用方法提供安全默认值，降低实现复杂度。

3. **Schema 驱动（Schema-Driven）**：每个工具的输入通过 Zod schema 定义和验证，输出也可以定义 schema。

### 1.2 工具生命周期

```
定义 (buildTool)
  |
  v
注册 (getAllBaseTools -> assembleToolPool)
  |
  v
过滤 (isEnabled, deny rules, REPL mode)
  |
  v
发送给 API (tools 参数)
  |
  v
模型返回 tool_use block
  |
  v
查找工具 (findToolByName)
  |
  v
输入验证 (inputSchema.safeParse)
  |
  v
权限检查 (validateInput -> checkPermissions -> canUseTool)
  |
  v
执行 (tool.call())
  |
  v
结果处理 (mapToolResultToToolResultBlockParam)
  |
  v
渲染 (renderToolUseMessage / renderToolResultMessage)
```

---

## 2. 工具注册与组装

**文件位置**: `src/tools.ts`

### 2.1 getAllBaseTools()

所有内置工具的注册中心。返回当前环境下可用的所有工具列表：

```typescript
function getAllBaseTools(): Tools {
  return [
    AgentTool,              // 子代理工具
    TaskOutputTool,         // 任务输出
    BashTool,               // Shell 命令
    GlobTool,               // 文件搜索
    GrepTool,               // 内容搜索
    ExitPlanModeV2Tool,     // 退出计划模式
    FileReadTool,           // 文件读取
    FileEditTool,           // 文件编辑
    FileWriteTool,          // 文件写入
    NotebookEditTool,       // Notebook 编辑
    WebFetchTool,           // Web 获取
    TodoWriteTool,          // Todo 写入
    WebSearchTool,          // Web 搜索
    TaskStopTool,           // 任务停止
    AskUserQuestionTool,    // 用户问答
    SkillTool,              // 技能工具
    EnterPlanModeTool,      // 进入计划模式
    // ... 条件性工具（feature flag 控制）
    getSendMessageTool(),   // 发送消息
    ListMcpResourcesTool,   // MCP 资源列表
    ReadMcpResourceTool,    // MCP 资源读取
    ToolSearchTool,         // 工具搜索
    // ... 更多条件性工具
  ]
}
```

### 2.2 assembleToolPool()

工具池的最终组装函数，合并内置工具与 MCP 工具：

```typescript
function assembleToolPool(
  permissionContext: ToolPermissionContext,
  mcpTools: Tools,
): Tools {
  const builtInTools = getTools(permissionContext)
  const allowedMcpTools = filterToolsByDenyRules(mcpTools, permissionContext)

  // 排序 + 去重（内置工具优先）
  const byName = (a, b) => a.name.localeCompare(b.name)
  return uniqBy(
    [...builtInTools].sort(byName).concat(allowedMcpTools.sort(byName)),
    'name',
  )
}
```

**关键设计决策**：
- 内置工具按字母排序，保持 prompt cache 稳定性
- MCP 工具单独排序后追加
- `uniqBy('name')` 确保内置工具在名称冲突时优先

### 2.3 工具过滤管道

```
getAllBaseTools()
    |
    v
getTools(permissionContext)
    |-- 检查 CLAUDE_CODE_SIMPLE 模式？
    |   |-- 是：返回 [BashTool, FileReadTool, FileEditTool]
    |   |-- 否：继续过滤
    |
    v
filterToolsByDenyRules()        -- 按拒绝规则过滤
    |
    v
REPL mode 过滤                   -- 隐藏 REPL_ONLY_TOOLS
    |
    v
isEnabled() 过滤                 -- 按启用状态过滤
    |
    v
assembleToolPool()               -- 合并 MCP 工具
```

---

## 3. 完整工具目录

### 3.1 核心工具

| 工具名 | 目录 | 文件数 | 说明 |
|-------|------|--------|------|
| **BashTool** | `tools/BashTool/` | 16 | Shell 命令执行（沙箱、权限、安全检查） |
| **FileEditTool** | `tools/FileEditTool/` | 6 | 精确文件编辑（搜索替换、多编辑） |
| **FileReadTool** | `tools/FileReadTool/` | 5 | 文件读取（行范围、图片支持） |
| **FileWriteTool** | `tools/FileWriteTool/` | 3 | 文件写入（创建/覆盖） |
| **GlobTool** | `tools/GlobTool/` | 2 | 文件模式搜索（基于 fast-glob） |
| **GrepTool** | `tools/GrepTool/` | 2 | 内容搜索（基于 ripgrep） |
| **WebFetchTool** | `tools/WebFetchTool/` | 2 | URL 内容获取 |
| **WebSearchTool** | `tools/WebSearchTool/` | 2 | Web 搜索 |

### 3.2 代理与任务工具

| 工具名 | 目录 | 文件数 | 说明 |
|-------|------|--------|------|
| **AgentTool** | `src/tools/AgentTool/` | 20+ | 子代理调用（递归 query()） |
| **TaskOutputTool** | `tools/TaskOutputTool/` | - | 任务输出获取 |
| **TaskStopTool** | `tools/TaskStopTool/` | - | 任务停止 |
| **TaskCreateTool** | `tools/TaskCreateTool/` | - | 任务创建（TodoV2） |
| **TaskGetTool** | `tools/TaskGetTool/` | - | 任务获取（TodoV2） |
| **TaskUpdateTool** | `tools/TaskUpdateTool/` | - | 任务更新（TodoV2） |
| **TaskListTool** | `tools/TaskListTool/` | - | 任务列表（TodoV2） |
| **SendMessageTool** | `tools/SendMessageTool/` | - | 代理间消息传递 |

### 3.3 交互与模式工具

| 工具名 | 目录 | 说明 |
|-------|------|------|
| **AskUserQuestionTool** | `tools/AskUserQuestionTool/` | 向用户提问 |
| **SkillTool** | `tools/SkillTool/` | 技能调用 |
| **EnterPlanModeTool** | `tools/EnterPlanModeTool/` | 进入计划模式 |
| **ExitPlanModeV2Tool** | `tools/ExitPlanModeTool/` | 退出计划模式 |
| **EnterWorktreeTool** | `tools/EnterWorktreeTool/` | 进入 worktree |
| **ExitWorktreeTool** | `tools/ExitWorktreeTool/` | 退出 worktree |
| **ConfigTool** | `tools/ConfigTool/` | 配置管理（ant-only） |
| **BriefTool** | `tools/BriefTool/` | 简报工具 |

### 3.4 MCP 工具

| 工具名 | 目录 | 说明 |
|-------|------|------|
| **MCPTool** | 运行时动态 | MCP 服务器提供的工具 |
| **ListMcpResourcesTool** | `tools/ListMcpResourcesTool/` | MCP 资源列表 |
| **ReadMcpResourceTool** | `tools/ReadMcpResourceTool/` | MCP 资源读取 |
| **McpAuthTool** | `tools/McpAuthTool/` | MCP 认证 |

### 3.5 搜索与发现工具

| 工具名 | 目录 | 说明 |
|-------|------|------|
| **ToolSearchTool** | `tools/ToolSearchTool/` | 工具搜索/延迟加载 |
| **LSPTool** | `tools/LSPTool/` | 语言服务协议集成 |
| **NotebookEditTool** | `tools/NotebookEditTool/` | Jupyter Notebook 编辑 |

### 3.6 特殊/实验性工具

| 工具名 | Feature Flag | 说明 |
|-------|-------------|------|
| **REPLTool** | `USER_TYPE === 'ant'` | REPL 模式封装器 |
| **TungstenTool** | `USER_TYPE === 'ant'` | Tungsten 工具 |
| **SleepTool** | `PROACTIVE / KAIROS` | 等待/延迟工具 |
| **MonitorTool** | `MONITOR_TOOL` | 监控工具 |
| **WebBrowserTool** | `WEB_BROWSER_TOOL` | Web 浏览器工具 |
| **WorkflowTool** | `WORKFLOW_SCRIPTS` | 工作流脚本执行 |
| **SnipTool** | `HISTORY_SNIP` | 历史裁剪工具 |
| **TeamCreateTool** | agent swarms | 团队创建 |
| **TeamDeleteTool** | agent swarms | 团队删除 |
| **ListPeersTool** | `UDS_INBOX` | 对等节点列表 |
| **OverflowTestTool** | `OVERFLOW_TEST_TOOL` | 溢出测试 |
| **CtxInspectTool** | `CONTEXT_COLLAPSE` | 上下文检查 |
| **TerminalCaptureTool** | `TERMINAL_PANEL` | 终端捕获 |
| **PowerShellTool** | 条件启用 | PowerShell 命令执行 |
| **CronCreateTool** | `AGENT_TRIGGERS` | Cron 任务创建 |
| **CronDeleteTool** | `AGENT_TRIGGERS` | Cron 任务删除 |
| **CronListTool** | `AGENT_TRIGGERS` | Cron 任务列表 |
| **RemoteTriggerTool** | `AGENT_TRIGGERS_REMOTE` | 远程触发器 |
| **SubscribePRTool** | `KAIROS_GITHUB_WEBHOOKS` | PR 订阅 |
| **PushNotificationTool** | `KAIROS` | 推送通知 |
| **SendUserFileTool** | `KAIROS` | 用户文件发送 |
| **TodoWriteTool** | 无 | Todo 写入（始终可用） |
| **TestingPermissionTool** | `NODE_ENV === 'test'` | 测试权限工具 |

---

## 4. 工具执行管道

**文件位置**: `src/services/tools/toolOrchestration.ts`

### 4.1 分区策略

工具调用的核心策略是将 `tool_use` blocks 分为两类批次：

```
partitionToolCalls(toolUseMessages, toolUseContext)
    |
    +---> Concurrency-Safe 批次（并发执行）
    |     isConcurrencySafe(input) === true
    |     例：FileReadTool, GlobTool, GrepTool（只读操作）
    |
    +---> Exclusive 批次（串行执行）
          isConcurrencySafe(input) === false
          例：FileEditTool, FileWriteTool, BashTool（写操作）
```

### 4.2 执行流程

```typescript
async function* runTools(
  toolUseMessages: ToolUseBlock[],
  assistantMessages: AssistantMessage[],
  canUseTool: CanUseToolFn,
  toolUseContext: ToolUseContext,
): AsyncGenerator<MessageUpdate, void> {
  let currentContext = toolUseContext

  for (const { isConcurrencySafe, blocks } of partitionToolCalls(...)) {
    if (isConcurrencySafe) {
      // 并发批次：使用 all() 并行执行
      // 收集 contextModifier，批次结束后统一应用
      for await (const update of runToolsConcurrently(...)) {
        // 收集 context 修改
        yield { message: update.message, newContext: currentContext }
      }
      // 批次结束后应用所有累积的 context 修改
    } else {
      // 串行批次：逐个执行
      for await (const update of runToolsSerially(...)) {
        // 每个 tool 立即应用 context 修改
        yield { message: update.message, newContext: currentContext }
      }
    }
  }
}
```

### 4.3 并发控制

```typescript
function getMaxToolUseConcurrency(): number {
  return parseInt(process.env.CLAUDE_CODE_MAX_TOOL_USE_CONCURRENCY || '', 10) || 10
}
```

默认最大并发数为 10，可通过环境变量调整。

### 4.4 分区算法

```typescript
function partitionToolCalls(toolUseMessages, toolUseContext): Batch[] {
  return toolUseMessages.reduce((acc, toolUse) => {
    const tool = findToolByName(toolUseContext.options.tools, toolUse.name)
    const parsedInput = tool?.inputSchema.safeParse(toolUse.input)
    const isConcurrencySafe = parsedInput?.success
      ? (() => {
          try { return Boolean(tool?.isConcurrencySafe(parsedInput.data)) }
          catch { return false }   // 解析失败则保守处理
        })()
      : false

    // 连续的 concurrency-safe 工具合并为同一批次
    if (isConcurrencySafe && acc[acc.length - 1]?.isConcurrencySafe) {
      acc[acc.length - 1].blocks.push(toolUse)
    } else {
      acc.push({ isConcurrencySafe, blocks: [toolUse] })
    }
    return acc
  }, [])
}
```

**关键设计**：连续的 concurrency-safe 工具合并为同一批次，实现最大并行度。

---

## 5. 流式工具执行器

**文件位置**: `src/services/tools/StreamingToolExecutor.ts`

### 5.1 设计目标

传统模式（非流式）中，工具执行需等待所有 `tool_use` blocks 完整接收后才开始。StreamingToolExecutor 在 API 流式响应过程中就开始执行工具，减少延迟。

### 5.2 工作方式

```
API Stream 开始
    |
    v
接收 tool_use block (部分)
    |
    v
StreamingToolExecutor.addTool(block, message)   -- 立即加入执行队列
    |
    v
streamingToolExecutor.getCompletedResults()     -- 获取已完成的结果
    |
    v (流结束后)
streamingToolExecutor.getRemainingResults()      -- 等待所有剩余结果
```

### 5.3 优势

- **减少延迟**：第一个工具可以在后续工具仍在流式传输时就开始执行
- **实时进度**：`getCompletedResults()` 可以在流中获取已完成的结果
- **优雅降级**：流中断时 `discard()` 清理未完成的执行
- **回退兼容**：`streamingToolExecutor` 为 null 时回退到传统 `runTools()`

---

## 6. 工具权限模型

### 6.1 三阶段权限检查

工具执行前经过三阶段权限检查：

```
Stage 1: validateInput()
    |-- 工具特定输入验证（可选）
    |-- 返回 { result: true } 或 { result: false, message, errorCode }
    |
    v
Stage 2: checkPermissions()
    |-- 工具特定权限逻辑
    |-- 返回 { behavior: 'allow' | 'deny', updatedInput? }
    |
    v
Stage 3: canUseTool()
    |-- 通用权限系统
    |-- 用户交互（权限对话框）
    |-- Hook 系统（PreToolUse / PostToolUse）
    |-- 返回 { behavior: 'allow' | 'deny' }
```

### 6.2 validateInput 示例

BashTool 的 `validateInput` 检查命令是否在当前上下文中被允许：

```typescript
async validateInput(input, context): Promise<ValidationResult> {
  // 检查命令是否被禁止
  // 检查沙箱模式
  // 检查工作目录限制
  // ...
  return { result: true }  // 或 { result: false, message: '...', errorCode: 1 }
}
```

### 6.3 权限规则来源

权限规则从多个层级合并：

```
Enterprise 策略 > 全局用户配置 > 项目 .claude/settings.json > 本地 .claude/settings.local.json
```

规则类型：
- `alwaysAllow`：自动允许（不弹对话框）
- `alwaysDeny`：自动拒绝
- `alwaysAsk`：始终询问

### 6.4 ToolPermissionContext

```typescript
type ToolPermissionContext = DeepImmutable<{
  mode: PermissionMode                              // default | plan | auto | bypass
  additionalWorkingDirectories: Map<string, AdditionalWorkingDirectory>
  alwaysAllowRules: ToolPermissionRulesBySource
  alwaysDenyRules: ToolPermissionRulesBySource
  alwaysAskRules: ToolPermissionRulesBySource
  isBypassPermissionsModeAvailable: boolean
  isAutoModeAvailable?: boolean
  strippedDangerousRules?: ToolPermissionRulesBySource
  shouldAvoidPermissionPrompts?: boolean
  awaitAutomatedChecksBeforeDialog?: boolean
  prePlanMode?: PermissionMode
}>
```

---

## 7. MCP 工具集成

**核心文件**: `src/services/mcp/client.ts`, `src/tools/MCPTool/` (运行时生成)

### 7.1 MCP 工具生命周期

```
MCP Server 配置加载 (config.ts)
    |
    v
连接管理 (MCPConnectionManager.tsx)
    |
    v
工具发现 (client.ts: listTools)
    |
    v
工具包装 (MCPTool 创建，符合 Tool 接口)
    |
    v
注册到 AppState.mcp.tools
    |
    v
assembleToolPool() 合并
```

### 7.2 MCP 工具特征

MCP 工具与内置工具共享相同的 `Tool` 接口，但有以下区别：

- **`isMcp: true`** 标记
- **`mcpInfo`** 包含服务器名和工具名
- **`inputJSONSchema`** 直接使用 JSON Schema（而非 Zod）
- **动态加载**：MCP 服务器连接后工具才可用
- **名称前缀**：`mcp__serverName__toolName` 格式

### 7.3 工具刷新

MCP 服务器可以在会话中途连接，工具池通过 `refreshTools` 回调动态更新：

```typescript
// query.ts 中的工具刷新
if (updatedToolUseContext.options.refreshTools) {
  const refreshedTools = updatedToolUseContext.options.refreshTools()
  if (refreshedTools !== updatedToolUseContext.options.tools) {
    updatedToolUseContext = {
      ...updatedToolUseContext,
      options: { ...updatedToolUseContext.options, tools: refreshedTools },
    }
  }
}
```

---

## 8. 工具搜索与延迟加载

**文件位置**: `src/tools/ToolSearchTool/`

### 8.1 设计动机

当工具数量超过阈值（约 40+）时，系统提示会变得非常长。ToolSearch 实现延迟加载：

1. 初始只发送少量"始终加载"的工具
2. 其余工具标记为 `shouldDefer: true`
3. 模型通过 `ToolSearchTool` 按需搜索和加载工具

### 8.2 延迟标记

```typescript
// 工具上的延迟标记
readonly shouldDefer?: boolean    // 需要延迟加载
readonly alwaysLoad?: boolean     // 始终加载（如 BashTool, FileReadTool）
```

### 8.3 搜索提示

每个工具可以定义 `searchHint`，用于关键词匹配：

```typescript
searchHint?: string  // 3-10 个词的简短能力描述
```

---

## 9. 工具渲染系统

每个工具可以定义多达 7 个渲染方法，用于在终端 UI 中展示不同状态：

| 方法 | 说明 | 调用时机 |
|------|------|----------|
| `renderToolUseMessage` | 工具使用消息（必选） | 模型调用工具时 |
| `renderToolResultMessage` | 工具结果消息 | 工具执行完成后 |
| `renderToolUseProgressMessage` | 进度显示 | 工具执行过程中 |
| `renderToolUseQueuedMessage` | 排队显示 | 工具等待执行时 |
| `renderToolUseRejectedMessage` | 拒绝显示 | 用户拒绝权限时 |
| `renderToolUseErrorMessage` | 错误显示 | 工具执行出错时 |
| `renderGroupedToolUse` | 分组显示 | 多个同类工具并行执行时 |

### 9.1 渲染示例

BashTool 的渲染层次：
- **ToolUseMessage**：显示命令（如 `$ npm test`）
- **ProgressMessage**：显示实时输出流
- **ResultMessage**：显示完整输出（可折叠）
- **ErrorMessage**：显示错误详情（红色高亮）

FileEditTool 的渲染层次：
- **ToolUseMessage**：显示文件路径和编辑范围
- **ResultMessage**：显示 diff（统一格式）
- **RejectedMessage**：显示被拒绝的 diff（自定义 UI）

---

## 10. 交叉引用

| 文档 | 相关章节 |
|------|----------|
| [01-core-abstractions.md](./01-core-abstractions.md) | 第 1 节：Tool 结构化类型详解 |
| [03-agent-system.md](./03-agent-system.md) | AgentTool 的递归工具调用 |
| [04-command-system.md](./04-command-system.md) | SkillTool 与命令系统的桥接 |
| [05-services-layer.md](./05-services-layer.md) | 第 6 节：工具编排服务详解 |

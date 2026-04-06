# 00 - Claude Code 源码分析：项目概览

## 目录

- [1. 项目简介](#1-项目简介)
- [2. 技术栈](#2-技术栈)
- [3. 高层架构图](#3-高层架构图)
- [4. 模块地图](#4-模块地图)
- [5. 数据流分析](#5-数据流分析)
- [6. 入口点](#6-入口点)
- [7. 设计原则](#7-设计原则)
- [8. 死代码消除策略](#8-死代码消除策略)
- [9. 交叉引用](#9-交叉引用)

---

## 1. 项目简介

Claude Code 是 Anthropic 官方推出的命令行编程助手（CLI Coding Assistant），是一个基于 TypeScript/React 构建的终端 AI 编程工具。它通过自然语言交互，为开发者提供代码编辑、文件操作、Shell 命令执行、代码搜索、Git 操作、Web 搜索、多代理协作等全面的编程辅助能力。

核心能力包括：

- **智能代码编辑**：通过 FileEditTool、FileWriteTool 等工具进行精确的代码修改
- **Shell 命令执行**：通过 BashTool 在沙箱环境中安全执行终端命令
- **代码搜索与导航**：通过 GrepTool、GlobTool 进行全局代码搜索和文件发现
- **多代理系统**：支持递归嵌套的子代理（sub-agent），可并行执行复杂任务
- **MCP 集成**：通过 Model Context Protocol 连接外部工具和数据源
- **上下文管理**：自动压缩（compact）、微压缩（microCompact）、历史裁剪（snip）等多层上下文优化
- **权限系统**：三级权限检查（validateInput -> checkPermissions -> canUseTool），支持精细的权限规则
- **插件与技能系统**：支持通过插件和技能目录扩展功能

---

## 2. 技术栈

| 技术 | 用途 | 说明 |
|------|------|------|
| **Bun** | 运行时 | JavaScript/TypeScript 运行时，替代 Node.js |
| **TypeScript** | 主语言 | 强类型 JavaScript 超集 |
| **React** (自定义 Ink fork) | 终端 UI | 通过 `src/ink/` 中的 Ink 框架实现终端 UI 渲染 |
| **Zod (v4)** | Schema 验证 | 工具输入/输出 schema 定义与验证 |
| **Anthropic SDK** | API 通信 | `@anthropic-ai/sdk` 用于 Claude API 调用 |
| **MCP SDK** | 工具协议 | `@modelcontextprotocol/sdk` 实现 Model Context Protocol |
| **OpenTelemetry** | 可观测性 | 分布式追踪、指标收集、日志记录 |
| **Commander.js** | CLI 解析 | 命令行参数解析（`src/cli/`） |
| **lodash-es** | 工具库 | 函数式工具（memoize, uniqBy, sumBy 等） |
| **GrowthBook** | 特性开关 | A/B 测试和特性标记管理 |

---

## 3. 高层架构图

```
+=====================================================================+
|                         Claude Code 架构                             |
+=====================================================================+
|                                                                      |
|  +-----------+    +-------------+    +----------------------------+  |
|  |   CLI     |--->| processUser |--->|        QueryEngine         |  |
|  |  Entry    |    |   Input     |    |  (会话生命周期管理器)        |  |
|  +-----------+    +-------------+    +-----+----------------------+  |
|                                            |                         |
|                                     submitMessage()                  |
|                                     AsyncGenerator                   |
|                                            |                         |
|                                   +--------v--------+                |
|                                   |   query() 循环   |                |
|                                   |  (状态机核心)    |                |
|                                   +--+-----+-----+--+                |
|                                      |     |     |                    |
|                    +-----------------+     |     +----------+         |
|                    |                       |                |         |
|           +--------v--------+   +----------v---+  +--------v------+  |
|           | API Streaming    |   | Tool Orchestr.|  | Context       |  |
|           | (claude.ts)      |   | (runTools)    |  | Management    |  |
|           +-----------------+   +-------+-------+  +--------+------+  |
|                                           |                   |        |
|                              +------------+------------+     |        |
|                              |            |             |     |        |
|                     +--------v--+  +------v-----+  +---v---+ |        |
|                     | Concurrency|  |  Exclusive |  |Compact| |        |
|                     | Safe Batch |  |   Serial   |  |Service| |        |
|                     +----------+--+  +------+-----+  +--+---+ |        |
|                                |            |            |     |        |
|                         +------v------------v------v-----+    |        |
|                         |         Tool Instances           |   |        |
|                         |  (40+ 工具，策略模式)             |   |        |
|                         +---------------------------------+   |        |
|                                                                      |
|  +------------------+  +------------------+  +------------------+   |
|  |   命令系统       |  |   服务层          |  |   状态管理        |   |
|  |  (60+ 命令)      |  |  (API/Compact/   |  |  (createStore/   |   |
|  |  discriminated   |  |   MCP/Analytics) |  |   AppState)      |   |
|  |  union types)    |  |                  |  |                  |   |
|  +------------------+  +------------------+  +------------------+   |
|                                                                      |
|  +------------------+  +------------------+  +------------------+   |
|  |   代理系统       |  |   MCP 集成       |  |   UI 渲染层      |   |
|  |  (递归 query)    |  |  (外部工具协议)  |  |  (Ink/React)     |   |
|  +------------------+  +------------------+  +------------------+   |
|                                                                      |
+=====================================================================+
```

### 架构分层说明

| 层级 | 说明 | 关键文件 |
|------|------|----------|
| **入口层** | CLI 参数解析、启动初始化 | `src/entrypoints/cli.tsx`, `src/main.tsx` |
| **会话层** | 会话管理、消息调度 | `src/QueryEngine.ts` |
| **查询层** | 核心 AI 循环、状态机 | `src/query.ts`, `src/query/` |
| **API 层** | 模型调用、流式处理 | `src/services/api/claude.ts` |
| **工具层** | 工具注册、编排、执行 | `src/tools/`, `src/services/tools/` |
| **服务层** | 压缩、MCP、分析等后台服务 | `src/services/` |
| **状态层** | 全局状态、应用状态管理 | `src/bootstrap/state.ts`, `src/state/` |
| **UI 层** | 终端界面渲染 | `src/components/`, `src/ink/` |

---

## 4. 模块地图

| 模块 | 文件数 | 职责 |
|------|--------|------|
| `utils/` | 564 | 工具函数库（权限、文件、配置、消息处理等） |
| `components/` | 389 | React/Ink UI 组件（消息渲染、工具结果展示等） |
| `commands/` | 207 | 斜杠命令实现（/compact, /config, /help 等 60+ 命令） |
| `tools/` | 184 | 工具实现（BashTool, FileEditTool, AgentTool 等 40+ 工具） |
| `services/` | 130 | 后台服务（API, Compact, MCP, Analytics, LSP, OAuth） |
| `hooks/` | 104 | React Hooks（状态订阅、工具使用、UI 交互） |
| `ink/` | 96 | 自定义 Ink 框架 fork（终端 UI 基础设施） |
| `bridge/` | 31 | Remote Control Bridge（移动端/桌面端远程控制） |
| `constants/` | 21 | 常量定义（XML 标签、查询源、工具限制等） |
| `skills/` | 20 | 技能加载与管理（目录扫描、缓存、发现） |
| `cli/` | 19 | CLI 参数解析（Commander.js 配置） |
| `keybindings/` | 14 | 键绑定管理（Vim 模式、自定义快捷键） |
| `tasks/` | 12 | 任务系统（后台任务创建、执行、监控） |
| `types/` | 11 | 全局类型定义（Command, Message, Permissions, Hooks） |
| `migrations/` | 11 | 数据迁移（配置格式升级） |
| `context/` | 9 | React Context（通知、主题等） |
| `memdir/` | 8 | 记忆目录管理（CLAUDE.md / MEMORY.md 读写） |
| `entrypoints/` | 8 | 程序入口（CLI, SDK, MCP Server） |
| `state/` | 6 | 应用状态（AppState, Store, Selectors） |
| `buddy/` | 6 | Buddy 功能（辅助调试/配对编程） |
| `vim/` | 5 | Vim 模式支持 |
| `remote/` | 4 | 远程执行支持 |
| `query/` | 4 | 查询辅助（config, deps, transitions, stopHooks） |
| `native-ts/` | 4 | 原生 TypeScript 工具（性能优化） |
| `server/` | 3 | HTTP Server（远程会话服务） |
| `screens/` | 3 | 全屏 UI 界面（帮助、设置等） |
| `upstreamproxy/` | 2 | 上游代理配置 |
| `plugins/` | 2 | 插件系统核心 |
| `voice/` | 1 | 语音模式支持 |
| `schemas/` | 1 | Schema 定义 |
| `outputStyles/` | 1 | 输出样式配置 |
| `moreright/` | 1 | UI 辅助工具 |
| `coordinator/` | 1 | Coordinator 模式（协调器） |
| `bootstrap/` | 1 | 引导状态（全局单例 state.ts） |
| `assistant/` | 1 | Assistant 辅助模块 |

---

## 5. 数据流分析

### 5.1 主数据流

```
用户输入 (stdin)
    |
    v
processUserInput()          -- 输入预处理（斜杠命令检测、附件处理）
    |
    v
QueryEngine.submitMessage() -- AsyncGenerator<SDKMessage>
    |
    v
query()                     -- while(true) 状态机循环
    |
    +---> 上下文预处理
    |     |- applyToolResultBudget()     -- 工具结果预算
    |     |- snipCompactIfNeeded()       -- 历史裁剪 (HISTORY_SNIP)
    |     |- microcompact()              -- 微压缩
    |     |- contextCollapse()           -- 上下文折叠 (CONTEXT_COLLAPSE)
    |     |- autocompact()               -- 自动压缩
    |
    +---> API 调用
    |     |- deps.callModel()            -- queryModelWithStreaming()
    |     |- 流式接收 content blocks
    |     |- 检测 tool_use blocks
    |     |- StreamingToolExecutor        -- 并行工具执行
    |
    +---> 工具编排
    |     |- partitionToolCalls()         -- 分区：并发安全 vs 独占
    |     |- runToolsConcurrently()       -- 并发安全工具并行执行
    |     |- runToolsSerially()           -- 独占工具串行执行
    |     |- yield tool_result messages
    |
    +---> 后处理
    |     |- getAttachmentMessages()      -- 附件注入（文件变更、记忆）
    |     |- memoryPrefetch.consume()     -- 记忆预取消费
    |     |- skillPrefetch.consume()      -- 技能发现预取
    |     |- refreshTools()               -- 刷新 MCP 工具
    |
    +---> 循环或终止
          |- hasToolUse? -> continue     -- 有工具使用则继续循环
          |- stopHooks?   -> continue    -- Stop Hook 阻塞则重试
          |- maxTurns?    -> stop        -- 达到最大轮次则停止
          |- completed    -> return      -- 正常完成
```

### 5.2 流式处理管道

```
Anthropic API (streaming)
    |
    v
queryModelWithStreaming()    -- claude.ts: 管理流式连接
    |
    v
for await (const message)   -- AsyncGenerator 迭代
    |
    +---> yield StreamEvent     -- message_start, content_block_*, message_delta
    +---> yield AssistantMessage -- 助手回复（含 thinking/text/tool_use blocks）
    +---> yield UserMessage      -- 工具结果
    +---> yield SystemMessage    -- 系统消息（压缩边界、API 错误）
    +---> yield AttachmentMessage -- 附件（文件变更、记忆、任务通知）
```

### 5.3 工具调用流程

```
API 返回 tool_use block
    |
    v
StreamingToolExecutor.addTool() / runTools()
    |
    v
partitionToolCalls()
    |-- isConcurrencySafe(input) == true  --> 并发批次
    |-- isConcurrencySafe(input) == false --> 独占批次
    |
    v
runToolUse()                 -- services/tools/toolExecution.ts
    |
    +---> 1. validateInput()     -- 工具特定验证
    +---> 2. checkPermissions()  -- 工具特定权限
    +---> 3. canUseTool()        -- 通用权限系统（用户确认）
    +---> 4. tool.call()         -- 实际执行
    +---> 5. mapToolResultToToolResultBlockParam() -- 格式化结果
```

---

## 6. 入口点

### 6.1 主要入口点

| 入口文件 | 用途 | 说明 |
|----------|------|------|
| `src/main.tsx` | REPL 交互模式 | 启动终端 UI，进入交互式对话循环 |
| `src/entrypoints/cli.tsx` | CLI 启动 | 命令行参数解析、配置初始化、路由到不同模式 |
| `src/entrypoints/init.ts` | 初始化 | 环境检测、SDK 初始化、特性标记加载 |
| `src/entrypoints/mcp.ts` | MCP Server | 作为 MCP Server 运行，供外部客户端调用 |
| `src/entrypoints/sdk/` | SDK 模式 | 编程式 API，供其他应用集成调用 |
| `src/entrypoints/agentSdkTypes.ts` | SDK 类型定义 | SDK 消息类型、状态类型等 |

### 6.2 核心循环入口

- **REPL 模式**：`src/main.tsx` -> `src/screens/REPL.tsx` -> `ask()` / `QueryEngine.submitMessage()` -> `query()`
- **SDK 模式**：`src/entrypoints/sdk/` -> `QueryEngine.submitMessage()` -> `query()`
- **MCP Server 模式**：`src/entrypoints/mcp.ts` -> MCP 协议处理
- **子代理模式**：`src/tools/AgentTool/AgentTool.tsx` -> `src/tools/AgentTool/runAgent.ts` -> 递归调用 `query()`

---

## 7. 设计原则

### 7.1 结构化类型优先

Claude Code 大量使用 TypeScript 的结构化类型（structural typing）而非类继承。例如 `Tool` 类型是一个纯 `type` 定义，而非 `class`。这使得工具可以用任意方式构造（对象字面量、工厂函数），只要满足类型签名即可。

### 7.2 AsyncGenerator 流式管道

整个查询-渲染管道基于 `AsyncGenerator`（`async function*`）。`query()` 函数是一个 AsyncGenerator，通过 `yield` 向上层逐条推送消息，实现了：

- **背压控制**：消费者（UI）可以控制消费速率
- **实时流式**：API 响应可以边接收边渲染
- **可中断性**：通过 `AbortController` 随时中止

### 7.3 全局单例状态 + 访问器函数

`src/bootstrap/state.ts` 维护全局单例状态（会话 ID、成本、模型设置等），通过函数式访问器暴露，避免了 React 组件树中的 prop drilling。

### 7.4 策略模式

所有工具实现相同的 `Tool<Input, Output, Progress>` 接口，但行为各异。这是经典的策略模式 -- 统一接口，不同实现。

### 7.5 构建器模式

`buildTool()` 函数实现了构建器模式，为工具定义填充安全默认值（`isEnabled -> true`, `isConcurrencySafe -> false`, `isReadOnly -> false`），降低工具实现的样板代码。

### 7.6 注册表模式

命令、Hook、清理回调等都采用注册表模式 -- 集中注册，统一调度。

### 7.7 分层配置

配置系统采用分层优先级：

```
Enterprise 策略 > 用户全局配置 > 项目配置 > 本地配置 > CLI 参数
```

---

## 8. 死代码消除策略

Claude Code 使用 Bun 的 `feature('FLAG')` 函数（来自 `bun:bundle`）进行编译时死代码消除。这是一种条件导入模式：

```typescript
// 编译时 feature flag 检查 -- 条件为 false 时整个分支被消除
const reactiveCompact = feature('REACTIVE_COMPACT')
  ? (require('./services/compact/reactiveCompact.js') as typeof import('...'))
  : null

// 运行时检查 -- 仅用于 ant 内部构建
const REPLTool =
  process.env.USER_TYPE === 'ant'
    ? require('./tools/REPLTool/REPLTool.js').REPLTool
    : null
```

关键特性标记示例：

| Feature Flag | 功能 | 影响模块 |
|-------------|------|----------|
| `REACTIVE_COMPACT` | 响应式上下文压缩 | `src/services/compact/reactiveCompact.ts` |
| `CONTEXT_COLLAPSE` | 上下文折叠 | `src/services/contextCollapse/` |
| `HISTORY_SNIP` | 历史裁剪 | `src/services/compact/snipCompact.ts` |
| `STREAMING_TOOL_EXECUTION` | 流式工具执行 | `src/services/tools/StreamingToolExecutor.ts` |
| `TOKEN_BUDGET` | Token 预算管理 | `src/query/tokenBudget.ts` |
| `BG_SESSIONS` | 后台会话 | `src/utils/taskSummary.ts` |
| `EXPERIMENTAL_SKILL_SEARCH` | 技能搜索 | `src/services/skillSearch/` |
| `COORDINATOR_MODE` | 协调器模式 | `src/coordinator/coordinatorMode.ts` |
| `WORKFLOW_SCRIPTS` | 工作流脚本 | `src/tools/WorkflowTool/` |
| `VOICE_MODE` | 语音模式 | `src/commands/voice/` |
| `BRIDGE_MODE` | 远程控制桥接 | `src/commands/bridge/` |
| `AGENT_TRIGGERS` | 代理触发器 | `src/tools/ScheduleCronTool/` |
| `MONITOR_TOOL` | 监控工具 | `src/tools/MonitorTool/` |

---

## 9. 交叉引用

| 文档 | 说明 |
|------|------|
| [01-core-abstractions.md](./01-core-abstractions.md) | 核心抽象详解：Tool 类型、query 循环、消息系统、状态管理 |
| [02-tool-system.md](./02-tool-system.md) | 工具系统：工具注册、编排、执行管道、权限模型 |
| [03-agent-system.md](./03-agent-system.md) | 代理系统：子代理、Fork 代理、代理通信、Agent Swarm |
| [04-command-system.md](./04-command-system.md) | 命令系统：命令类型、注册、处理管道、技能桥接 |
| [05-services-layer.md](./05-services-layer.md) | 服务层：API、压缩、MCP、分析、LSP、OAuth |

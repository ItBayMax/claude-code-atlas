# 15. Agent 框架设计提案

## 概述

基于对 Claude Code 源码的深度分析，本文提出一个参考性的自主 Agent 框架设计方案。该方案提炼了 Claude Code 中已验证的架构模式，形成可复用的框架蓝图。

## 设计哲学

Claude Code 的 Agent 设计遵循以下原则：

1. **工具即能力**：Agent 的能力完全由其工具池定义，不依赖硬编码逻辑
2. **递归组合**：Agent 可以生成子 Agent，形成任务树
3. **渐进自主**：从完全人工控制到高度自治的渐进式权限模型
4. **背压感知**：通过 AsyncGenerator 实现自然的流量控制
5. **上下文即边界**：每个 Agent 拥有独立的上下文和状态

## 六层架构模型

### Layer 1: 规划层（Planner）

**职责**：目标分解、计划生成、验证与重规划

**Claude Code 实现**：
- `query.ts` 中的循环本质是一个 ReAct 规划器
- Plan Mode 提供显式的计划-执行分离
- `builtInAgents.ts` 中的 agent 定义包含角色和约束

**参考模式**：
```
用户目标 → 目标分解 → 子任务列表 → 执行计划 → 验证 → [通过] → 执行
                                                    → [失败] → 重规划
```

**关键源码**：
- `src/query.ts` - 核心 ReAct 循环
- `src/tools/AgentTool/builtInAgents.ts` - Agent 角色定义
- `src/utils/model/agent.ts` - Agent 模型配置

### Layer 2: 执行层（Executor）

**职责**：工具调用、任务编排、并行/串行执行

**Claude Code 实现**：
- `StreamingToolExecutor` 统一工具执行接口
- `partitionToolCalls()` 将工具调用分为并行安全与排他两类
- AsyncGenerator 提供流式结果输出

**参考模式**：
```
工具调用列表 → 分区（并行/排他） → 并发执行安全工具 → 串行执行排他工具 → 结果聚合
```

**关键源码**：
- `src/services/tools/StreamingToolExecutor.ts`
- `src/services/tools/toolOrchestration.ts`
- `src/Tool.ts` - Tool 接口定义

### Layer 3: 记忆层（Memory）

**职责**：分层记忆管理

**Claude Code 实现的三层记忆**：

| 层级 | 实现 | 范围 | 存储 |
|------|------|------|------|
| 短期 | 会话消息历史 | 单次对话 | 内存 |
| 中期 | CLAUDE.md + MEMORY.md | 项目级 | 文件系统 |
| 长期 | Team Memory | 跨 Agent | 文件系统 |

**参考模式**：
```
短期记忆（会话上下文）
    ↓ 压缩/摘要
中期记忆（项目知识）
    ↓ 结构化存储
长期记忆（团队知识库）
```

**关键源码**：
- `src/memdir/` - 记忆目录管理
- `src/services/compact/` - 上下文压缩管线
- `src/utils/context.ts` - CLAUDE.md 加载

### Layer 4: 通信层（Communication）

**职责**：Agent 间消息传递、远程通信

**Claude Code 实现**：
- `SendMessageTool` 提供 Agent 间消息路由
- Bridge 协议支持远程控制
- Mailbox 系统（Provider 模式）管理消息队列

**参考模式**：
```
Agent A → SendMessageTool → Mailbox → Agent B → 处理 → 回复
```

**关键源码**：
- `src/tools/SendMessageTool/` - Agent 间通信
- `src/bridge/` - 远程 Bridge 协议
- `src/state/MailboxProvider.tsx` - 消息队列

### Layer 5: 安全层（Safety）

**职责**：权限控制、资源限制、错误恢复

**Claude Code 的三阶段权限模型**：

```
阶段 1: 静态检查（tool.checkPermissions）
    → 快速拒绝明显不安全操作

阶段 2: 用户确认（tool.renderToolUseMessage → 用户交互）
    → 灰色区域需要用户决定

阶段 3: 运行时验证（tool.call 内部检查）
    → 执行时最终安全校验
```

**资源保护机制**：
- Token 预算管理（`applyToolResultBudget`）
- 上下文压缩管线（Snip → Micro → Collapse → AutoCompact）
- 超时和重试策略

**关键源码**：
- `src/utils/permissions/` - 权限系统
- `src/services/compact/` - 压缩管线
- `src/tools/BashTool/bashSecurity.ts` - Bash 安全检查

### Layer 6: 自进化层（Evolution）

**职责**：学习、适应、行为优化

**Claude Code 的初步实现**：
- `denialTracking.ts` 记录权限拒绝模式，优化自动批准策略
- 分析遥测（analytics/）收集使用模式
- GrowthBook 特性标志动态调整行为

**设计提案（未来方向）**：
```
使用数据收集 → 模式识别 → 策略调整 → A/B 测试 → 效果评估 → 部署
```

**关键源码**：
- `src/services/analytics/` - 分析系统
- `src/utils/permissions/denialTracking.ts` - 拒绝追踪

## 核心设计模式提取

### 1. 结构化类型工具系统

```typescript
// 工具定义不需要类继承，只需满足接口
type Tool<Input, Output> = {
  name: string
  call: (input: Input, ctx: ToolUseContext) => AsyncGenerator<ToolResult>
  checkPermissions: (input: Input) => PermissionCheck
  // ... 30+ 方法
}

// buildTool 填充安全默认值
const myTool: Tool = buildTool({
  name: 'MyTool',
  call: async function* (input) { ... }
  // 其他字段自动填充默认值
})
```

### 2. AsyncGenerator 流式管道

```typescript
// 查询引擎返回 AsyncGenerator
async function* query(messages): AsyncGenerator<StreamEvent> {
  while (hasMoreWork) {
    const response = await callAPI(messages)
    yield* streamResponse(response)  // 流式产出文本

    if (hasToolUse(response)) {
      const results = yield* executeTools(response.tools)  // 递归工具执行
      messages.push(...results)
    }
  }
}
```

### 3. 递归 Agent 生成

```typescript
// Agent 工具通过递归调用 query() 生成子 Agent
async function* agentTool(input) {
  const subContext = createSubagentContext(parentContext, input)
  const subToolPool = filterToolPool(allTools, input.allowedTools)

  // 递归调用 query
  yield* query(subContext, subToolPool)
}
```

### 4. 渐进式权限模型

```typescript
// 三级权限检查
function checkPermissions(input) {
  if (isAlwaysAllowed(input)) return 'allow'       // Tier 1: 自动允许
  if (isNeverAllowed(input)) return 'deny'          // Tier 1: 自动拒绝
  if (hasUserPreference(input)) return preference   // Tier 2: 用户历史决定
  return 'ask'                                      // Tier 3: 运行时询问
}
```

## 数据流总览

```
用户输入
  ↓
[规划层] ReAct 循环
  ↓
[执行层] 工具编排
  ↓ ←→ [安全层] 权限检查
  ↓
[记忆层] 上下文管理
  ↓
[通信层] 消息路由（多 Agent 时）
  ↓
[自进化层] 学习记录
  ↓
响应输出
```

## 与现有框架对比

| 特性 | Claude Code | LangChain | AutoGPT |
|------|-------------|-----------|---------|
| 工具定义 | 结构化类型 | Class 继承 | JSON Schema |
| 执行模型 | AsyncGenerator | Chain/Pipeline | 同步循环 |
| Agent 组合 | 递归 query() | AgentExecutor | 固定循环 |
| 状态管理 | createStore | 无内置 | 全局变量 |
| 终端 UI | Ink (React) | 无 | Rich |
| 权限模型 | 三阶段 | 无 | 无 |

## 总结

Claude Code 的 Agent 框架设计体现了"工具即能力、组合即智能"的理念。通过结构化类型避免类继承的僵化，AsyncGenerator 实现自然的流式处理，递归 query() 实现无限深度的 Agent 嵌套。六层架构提供了清晰的关注点分离，每一层都可以独立演进。

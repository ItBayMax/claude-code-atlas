# 05 - 服务层架构

## 目录

1. [服务层概述](#1-服务层概述)
2. [API 服务 (src/services/api/)](#2-api-服务-servicesapi)
3. [Compact 压缩服务 (src/services/compact/)](#3-compact-压缩服务-servicescompact)
4. [分析服务 (src/services/analytics/)](#4-分析服务-servicesanalytics)
5. [工具编排服务 (src/services/tools/)](#5-工具编排服务-servicestools)
6. [LSP 服务](#6-lsp-服务)
7. [OAuth 服务](#7-oauth-服务)
8. [会话记忆与相关服务](#8-会话记忆与相关服务)
9. [其他服务](#9-其他服务)

---

## 1. 服务层概述

服务层由 **130 个文件**组成，提供有状态的后端能力。服务通常是延迟初始化的单例，通过直接 import 互相通信。非关键服务采用 fail-open 策略（不阻塞启动）。

---

## 2. API 服务 (src/services/api/)

**19 个文件**，核心 API 通信层。

### claude.ts - 核心 API 调用

```typescript
queryModelWithStreaming(params) → AsyncGenerator<StreamEvent>
```

**主要功能：**
- 流式 Anthropic API 调用
- 工具使用协议处理
- 缓存控制头部
- Beta 功能头部（prompt caching, structured outputs, effort）
- 模型回退（FallbackTriggeredError）
- 令牌预算追踪
- 思考块处理

### client.ts - API 客户端

多提供商支持：

| 提供商 | 配置 |
|--------|------|
| **Direct API** | `ANTHROPIC_API_KEY` + `api.anthropic.com` |
| **AWS Bedrock** | `CLAUDE_CODE_USE_BEDROCK=1` |
| **Google Vertex** | `CLOUD_ML_REGION` + `ANTHROPIC_VERTEX_PROJECT_ID` |
| **Azure Foundry** | `ANTHROPIC_FOUNDRY_RESOURCE` |
| **Claude AI OAuth** | OAuth token 自动刷新 |

### withRetry.ts - 重试逻辑

```typescript
withRetry(fn, options) → Promise<Result>
// 指数退避 + FallbackTriggeredError 模型切换
```

### errors.ts - 错误分类

- `categorizeRetryableAPIError()` - 可重试错误分类
- `PROMPT_TOO_LONG_ERROR_MESSAGE` - 提示过长检测
- `isRateLimitError()` - 限速检测

---

## 3. Compact 压缩服务 (src/services/compact/)

**11 个文件**，上下文管理核心。

### 压缩管线顺序

```
query.ts 中的压缩管线:

1. toolResultBudget()    → 工具结果预算限制
2. snipCompact()         → 历史裁剪（HISTORY_SNIP feature-gated）
3. microCompact()        → 定向工具结果移除
4. contextCollapse()     → 上下文折叠
5. autoCompact()         → 自动压缩（Fork 子 Agent 摘要）
```

### autoCompact.ts - 自动压缩

- 监控 token 使用量
- 超过阈值时触发
- 连续失败追踪 + 熔断器模式
- Fork 子 Agent 执行摘要

### compact.ts - 核心压缩

```
compact(params)
  │
  ├── Fork 子 Agent 执行摘要
  ├── buildPostCompactMessages()
  │     ├── 保留压缩边界标记
  │     ├── 保留附件消息
  │     ├── 保留 Hook 结果
  │     └── 保留已调用技能
  │
  └── 返回替换消息数组
```

### reactiveCompact.ts - 响应式压缩

- 在 API 返回 413 (prompt-too-long) 时触发
- 剥离超大媒体后重试
- 单次触发（`hasAttemptedReactiveCompact` 防护）

---

## 4. 分析服务 (src/services/analytics/)

**9 个文件**。

| 文件 | 功能 |
|------|------|
| `index.ts` | `logEvent(name, metadata)` 公共 API |
| `growthbook.ts` | GrowthBook Feature Flag 集成 |
| `sink.ts` | 事件队列 + 延迟初始化 |
| `config.ts` | 分析开关配置 |
| `datadog.ts` | Datadog 集成 |
| `firstPartyEventLogger.ts` | 第一方事件日志 |

事件命名约定：`tengu_*` 前缀

---

## 5. 工具编排服务 (src/services/tools/)

**4 个文件**。详见 [02-tool-system.md](02-tool-system.md) §4-5。

---

## 6. LSP 服务

`src/services/lsp/manager.ts` - LSP 服务器生命周期管理，语言智能支持。

---

## 7. OAuth 服务

`src/services/oauth/` (5 文件) - OAuth 认证流程实现，token 管理。

---

## 8. 会话记忆与相关服务

| 服务 | 路径 | 功能 |
|------|------|------|
| SessionMemory | `src/services/SessionMemory/` | 会话级记忆持久化 |
| extractMemories | `src/services/extractMemories/` | 记忆提取 |
| AgentSummary | `src/services/AgentSummary/` | Agent 进度摘要 |
| PromptSuggestion | `src/services/PromptSuggestion/` | AI 提示建议 |
| tips | `src/services/tips/` | 提示系统 |

---

## 9. 其他服务

| 服务 | 功能 |
|------|------|
| `src/services/claudeAiLimits.ts` | Claude.ai 配额管理 |
| `policyLimits/` | 企业策略限制 |
| `remoteManagedSettings/` | 远程设置管理 |
| `settingsSync/` | 设置同步 |
| `teamMemorySync/` | 团队记忆同步 |
| `rateLimitMessages.ts` | 限速消息 |
| `src/commands/voice/voice.ts` | `src/commands/voice/voice.ts` - 语音服务 |
| `vcr.ts` | VCR 录制/回放 |
| `tokenEstimation.ts` | Token 估算 |
| `notifier.ts` | 操作系统通知 |
| `preventSleep.ts` | 阻止系统休眠 |

---

**交叉引用：**
- MCP 服务 → 详见 [13-mcp-integration.md](13-mcp-integration.md)
- 插件服务 → 详见 [12-plugin-system.md](12-plugin-system.md)
- 工具编排 → 详见 [02-tool-system.md](02-tool-system.md) §4
- 配置管理 → 详见 [11-config-management.md](11-config-management.md)

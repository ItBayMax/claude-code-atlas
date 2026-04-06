# 09 - 工具函数库

## 目录

1. [Utils 架构概述（564 文件）](#1-utils-架构概述)
2. [权限工具 (utils/permissions/)](#2-权限工具)
3. [文件操作与缓存](#3-文件操作与缓存)
4. [消息处理工具](#4-消息处理工具)
5. [会话与转录管理](#5-会话与转录管理)
6. [模型与 Token 管理](#6-模型与-token-管理)
7. [Git 与 GitHub 工具](#7-git-与-github-工具)
8. [进程与系统工具](#8-进程与系统工具)
9. [搜索与索引](#9-搜索与索引)
10. [配置工具 (src/utils/settings/)](#10-配置工具)
11. [记忆管理 (memdir/)](#11-记忆管理)

---

## 1. Utils 架构概述

`utils/` 是最大的模块，包含 **564 个文件**，按领域组织。大量使用 memoization、缓存和 feature gating。

---

## 2. 权限工具

**src/utils/permissions/** (20+ 文件)：

| 文件 | 功能 |
|------|------|
| `src/types/permissions.ts` | 核心权限检查 |
| `PermissionMode.ts` | 模式定义 (default/plan/auto/bypass) |
| `permissionRuleParser.ts` | 规则字符串解析 |
| `bashClassifier.ts` | Shell 命令安全分类 |
| `yoloClassifier.ts` | 自动模式分类器 |
| `dangerousPatterns.ts` | 危险命令模式检测 |
| `pathValidation.ts` | 路径安全验证 |
| `denialTracking.ts` | 拒绝计数追踪 |

---

## 3. 文件操作与缓存

| 工具 | 功能 |
|------|------|
| `fileStateCache.ts` | LRU 文件读取缓存 |
| `fileHistory.ts` | 文件版本追踪 + 快照 |
| `file.ts` | 路径操作 |
| `attachments.ts` | 文件附件处理 |

---

## 4. 消息处理工具

| 工具 | 功能 |
|------|------|
| `src/constants/messages.ts` | 消息工厂 (createUserMessage, normalizeMessagesForAPI) |
| `processUserInput/` | 用户输入处理管线 |

---

## 5. 会话与转录管理

| 工具 | 功能 |
|------|------|
| `sessionStorage.ts` | 会话持久化 |
| `sessionRestore.ts` | 会话恢复 |
| `transcriptSearch.ts` | 转录内容索引 |
| `conversationRecovery.ts` | 对话恢复 |

---

## 6. 模型与 Token 管理

**src/utils/model/** (13 文件)：

| 文件 | 功能 |
|------|------|
| `src/utils/model/model.ts` | 模型选择与别名 |
| `src/utils/model/agent.ts` | Agent 模型解析 |
| `modelCapabilities.ts` | 能力查询 |
| `tokens.ts` | Token 计数与估算 |
| `src/context.ts` | 上下文窗口管理 |
| `thinking.ts` | 思考模式配置 |
| `effort.ts` | 努力等级管理 |
| `fastMode.ts` | 快速模式状态 |

---

## 7. Git 与 GitHub 工具

| 工具 | 功能 |
|------|------|
| `git.ts` | Git 操作 (branch, status, log) |
| `worktree.ts` | Git worktree 管理 |
| `commitAttribution.ts` | 提交归属追踪 |

---

## 8. 进程与系统工具

| 工具 | 功能 |
|------|------|
| `process.ts` | stdin/stdout 管理 |
| `envUtils.ts` | 环境变量检查 |
| `gracefulShutdown.ts` | 优雅关闭 |
| `cleanupRegistry.ts` | 资源清理注册 |
| `src/utils/signal.ts` | Signal 发布/订阅 |

---

## 9. 搜索与索引

| 工具 | 功能 |
|------|------|
| `ripgrep.ts` | ripgrep 集成 |
| `codeIndexing.ts` | 代码索引 |
| `toolSearch.ts` | 工具搜索 |

---

## 10. 配置工具

**src/utils/settings/**：

| 文件 | 功能 |
|------|------|
| `src/utils/settings/mdm/settings.ts` | 设置加载与合并 |
| `types.ts` | 设置类型定义 |
| `validation.ts` | Zod 验证 |
| `settingsCache.ts` | 缓存管理 |
| `applySettingsChange.ts` | 设置热更新 |
| `changeDetector.ts` | 文件变更检测 |

---

## 11. 记忆管理

**memdir/** (8 文件)：

| 文件 | 功能 |
|------|------|
| `memdir.ts` | 核心记忆管理 |
| `findRelevantMemories.ts` | 相关记忆查找 |
| `memoryScan.ts` | 记忆文件扫描 |
| `paths.ts` | 记忆路径管理 |

---

**交叉引用：**
- 权限系统 → 详见 [02-tool-system.md](02-tool-system.md) §6
- 状态管理 → 详见 [06-state-management.md](06-state-management.md)
- 配置管理 → 详见 [11-config-management.md](11-config-management.md)

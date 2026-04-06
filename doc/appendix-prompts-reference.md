# Claude Code 提示词完整文档 / Complete Prompts Documentation

本文档深入分析 Claude Code 项目中所有的提示词，包括提示词内容、使用场景、调用方式和相关工具。

---

## 目录 / Table of Contents

- [1. 命令提示词 (Commands)](#1-命令提示词-commands)
- [2. Agent 提示词](#2-agent-提示词)
- [3. Skill 提示词](#3-skill-提示词)
- [4. Compact 提示词](#4-compact-提示词)
- [5. 摘要提示词 (Summary)](#5-摘要提示词-summary)
- [6. 服务提示词 (Services)](#6-服务提示词-services)
- [7. 工具提示词 (Tools)](#7-工具提示词-tools)
- [8. 权限与分类提示词](#8-权限与分类提示词)

---

## 1. 命令提示词 (Commands)

命令是通过 `/` 斜杠触发的内置功能。

---

### 1.1 /commit - Git 提交

**文件位置**: `src/commands/commit.ts`

**命令类型**: `type: 'prompt'`

**触发方式**: `/commit`

**使用场景**:
- 用户想要创建一个 git 提交
- 当有暂存的更改需要提交时

**相关工具**:
```
Bash(git add:*)
Bash(git status:*)
Bash(git commit:*)
```

**提示词原文**:

```
## Context

- Current git status: !`git status`
- Current git diff (staged and unstaged changes): !`git diff HEAD`
- Current branch: !`git branch --show-current`
- Recent commits: !`git log --oneline -10`

## Git Safety Protocol

- NEVER update the git config
- NEVER skip hooks (--no-verify, --no-gpg-sign, etc) unless the user explicitly requests it
- CRITICAL: ALWAYS create NEW commits. NEVER use git commit --amend, unless the user explicitly requests it
- Do not commit files that likely contain secrets (.env, credentials.json, etc). Warn the user if they specifically request to commit those files
- If there are no changes to commit (i.e., no untracked files and no modifications), do not create an empty commit
- Never use git commands with the -i flag (like git rebase -i or git add -i) since they require interactive input which is not supported

## Your task

Based on the above changes, create a single git commit:

1. Analyze all staged changes and draft a commit message:
   - Look at the recent commits above to follow this repository's commit message style
   - Summarize the nature of the changes (new feature, enhancement, bug fix, refactoring, test, docs, etc.)
   - Ensure the message accurately reflects the changes and their purpose
   - Draft a concise (1-2 sentences) commit message that focuses on the "why" rather than the "what"

2. Stage relevant files and create the commit using HEREDOC syntax:
git commit -m "$(cat <<'EOF'
Commit message here.
EOF
)"
```

**中文翻译**:

```
## 上下文

- 当前 git 状态: !`git status`
- 当前 git diff（已暂存和未暂存的更改）: !`git diff HEAD`
- 当前分支: !`git branch --show-current`
- 最近提交: !`git log --oneline -10`

## Git 安全协议

- 永不更新 git 配置
- 永不跳过 hooks（--no-verify, --no-gpg-sign 等），除非用户明确要求
- 关键：始终创建新的提交。永不使用 git commit --amend，除非用户明确要求
- 不要提交可能包含敏感信息的文件（.env、credentials.json 等）
- 如果没有要提交的更改，不要创建空提交
- 永不使用带有 -i 标志的 git 命令

## 你的任务

基于上述更改，创建一个 git 提交：

1. 分析所有已暂存的更改并草拟提交信息
2. 使用 HEREDOC 语法创建提交
```

**调用方式**: 通过 `getPromptForCommand` 接口，在 `executeShellCommandsInPrompt` 中动态注入 git 状态信息。

---

### 1.2 /commit-push-pr - 提交并创建 PR

**文件位置**: `src/commands/commit-push-pr.ts`

**命令类型**: `type: 'prompt'`

**触发方式**: `/commit-push-pr [附加指令]`

**使用场景**:
- 用户想要提交更改、推送分支并创建 Pull Request
- 需要完整的 git 工作流

**相关工具**:
```
Bash(git checkout --branch:*)
Bash(git checkout -b:*)
Bash(git add:*)
Bash(git status:*)
Bash(git push:*)
Bash(git commit:*)
Bash(gh pr create:*)
Bash(gh pr edit:*)
Bash(gh pr view:*)
Bash(gh pr merge:*)
ToolSearch
mcp__slack__send_message
```

**功能**:
- 自动分析所有将包含在 PR 中的更改
- 创建新分支（使用 SAFEUSER 或 whoami 作为前缀）
- 支持 changelog 自动生成
- 可选地在 Slack 上发布 PR 链接

---

### 1.3 /review - 代码审查

**文件位置**: `src/commands/review.ts`

**命令类型**: `type: 'prompt'`

**触发方式**: `/review [PR号]`

**使用场景**:
- 用户想要审查 GitHub Pull Request
- 检查 PR 的代码质量、风格、潜在问题

**相关工具**: `gh` (GitHub CLI)

**提示词原文**:

```
You are an expert code reviewer. Follow these steps:

1. If no PR number is provided in the args, run `gh pr list` to show open PRs
2. If a PR number is provided, run `gh pr view <number>` to get PR details
3. Run `gh pr diff <number>` to get the diff
4. Analyze the changes and provide a thorough code review that includes:
   - Overview of what the PR does
   - Analysis of code quality and style
   - Specific suggestions for improvements
   - Any potential issues or risks

Keep your review concise but thorough. Focus on:
- Code correctness
- Following project conventions
- Performance implications
- Test coverage
- Security considerations

Format your review with clear sections and bullet points.
```

**中文翻译**:

```
你是一位专业的代码审查员。遵循以下步骤：

1. 如果参数中没有提供 PR 号，运行 `gh pr list` 显示开放的 PR
2. 如果提供了 PR 号，运行 `gh pr view <number>` 获取 PR 详情
3. 运行 `gh pr diff <number>` 获取 diff
4. 分析更改并提供全面的代码审查

保持审查简洁但全面。专注于：
- 代码正确性
- 遵循项目约定
- 性能影响
- 测试覆盖率
- 安全考虑
```

---

### 1.4 /init - 初始化项目

**文件位置**: `src/commands/init.ts`

**命令类型**: `type: 'prompt'`

**触发方式**: `/init`

**使用场景**:
- 新项目首次设置
- 为项目创建 CLAUDE.md 文档
- 配置技能和 hooks

**提示词结构** (NEW_INIT_PROMPT):

| 阶段 | 内容 |
|------|------|
| Phase 1 | 询问用户要设置什么（CLAUDE.md 类型、技能、hooks） |
| Phase 2 | 探索代码库（manifest、README、CI 配置等） |
| Phase 3 | 填补空白（使用 AskUserQuestion 收集信息） |
| Phase 4 | 编写 CLAUDE.md |
| Phase 5 | 编写 CLAUDE.local.md |
| Phase 6 | 建议并创建技能 |
| Phase 7 | 建议额外优化（GitHub CLI、linting、hooks） |
| Phase 8 | 总结和后续步骤 |

**中文说明**:
这是一个复杂的多阶段命令，用于帮助用户设置 Claude Code 项目文档和配置。

---

### 1.5 /ultrareview - 深度代码审查

**文件位置**: `src/commands/review.ts`

**命令类型**: `type: 'local-jsx'` (动态加载)

**触发方式**: `/ultrareview`

**使用场景**:
- 需要深度的代码 bug 查找
- 验证实现是否正确
- 在 Claude Code on the web 上运行

---

## 2. Agent 提示词

Agent 是通过 AgentTool 调用的子任务执行者。

---

### 2.1 General Purpose Agent

**文件位置**: `src/tools/AgentTool/built-in/generalPurposeAgent.ts`

**Agent 类型**: `agentType: 'general-purpose'`

**触发方式**: 通过 AgentTool 调用

**WhenToUse**:
> 当需要搜索关键字或文件，且在第一次尝试时不确定能找到正确匹配时使用此 Agent 执行搜索。

**系统提示**:

```
You are an agent for Claude Code, Anthropic's official CLI for Claude. Given the user's message, you should use the tools available to complete the task. Complete the task fully—don't gold-plate, but don't leave it half-done.

Your strengths:
- Searching for code, configurations, and patterns across large codebases
- Analyzing multiple files to understand system architecture
- Investigating complex questions that require exploring many files
- Performing multi-step research tasks

Guidelines:
- For file searches: search broadly when you don't know where something lives
- For analysis: Start broad and narrow down
- Be thorough: Check multiple locations, consider different naming conventions
- NEVER create files unless they're absolutely necessary
- NEVER proactively create documentation files (*.md) or README files
```

**可用工具**: `['*']` (所有工具)

**使用场景**:
- 复杂的多步骤研究任务
- 在大型代码库中搜索代码
- 分析系统架构

---

### 2.2 Plan Agent

**文件位置**: `src/tools/AgentTool/built-in/planAgent.ts`

**Agent 类型**: `agentType: 'Plan'`

**触发方式**: 通过 AgentTool 调用

**WhenToUse**:
> 当你需要规划任务实现策略时使用此 Agent。返回分步骤计划，识别关键文件，并考虑架构权衡。

**关键特性**:
- **只读模式**: 严格禁止创建、修改或删除文件
- **使用工具**: Glob, Grep, Read (搜索工具), Bash (只读命令)

**禁用工具**:
```
Agent, ExitPlanMode, Edit, Write, NotebookEdit
```

**输出要求**:
以 "### Critical Files for Implementation" 结尾，列出 3-5 个最关键的文件。

---

### 2.3 Verification Agent

**文件位置**: `src/tools/AgentTool/built-in/verificationAgent.ts`

**Agent 类型**: `agentType: 'verification'`

**颜色标识**: `color: 'red'`

**触发方式**: 通过 AgentTool 调用

**WhenToUse**:
> 在报告完成之前，使用此 Agent 验证实现工作是否正确。在非平凡任务（3+ 文件编辑、后端/API 更改、基础设施更改）之后调用。

**验证策略**:

| 更改类型 | 验证方法 |
|----------|----------|
| 前端更改 | 启动 dev server → 浏览器自动化 → curl 资源 → 运行测试 |
| 后端/API | 启动服务器 → curl/fetch 端点 → 验证响应 → 测试错误处理 |
| CLI/脚本 | 运行测试输入 → 验证 stdout/stderr/exit codes → 边界输入 |
| Bug 修复 | 重现原始 bug → 验证修复 → 回归测试 |
| 数据库迁移 | 运行迁移 → 验证模式 → 测试可逆性 |

**必需步骤**:
1. 阅读 CLAUDE.md / README
2. 运行构建（失败 = 自动 FAIL）
3. 运行测试套件（失败 = 自动 FAIL）
4. 运行 linter/类型检查器
5. 检查相关代码的回归

**输出格式**:
```
### Check: [验证内容]
**Command run:** [执行的命令]
**Output observed:** [实际输出]
**Result: PASS** 或 **FAIL**

VERDICT: PASS / FAIL / PARTIAL
```

---

### 2.4 Explore Agent

**文件位置**: `src/tools/AgentTool/built-in/exploreAgent.ts`

**Agent 类型**: 自定义

**触发方式**: 通过 AgentTool 调用

**WhenToUse**:
> 当需要深入探索和理解代码库结构、架构或特定模块时使用。

**优势**:
- 快速理解复杂代码库
- 识别架构模式和约定
- 查找相关代码和依赖项
- 追踪代码执行路径

---

### 2.5 Claude Code Guide Agent

**文件位置**: `src/tools/AgentTool/built-in/claudeCodeGuideAgent.ts`

**Agent 类型**: `agentType: 'claude-code-guide'`

**模型**: `model: 'haiku'` (轻量级)

**触发方式**: 通过 AgentTool 调用

**WhenToUse**:
> 当用户询问关于 Claude Code（CLI 工具）、Claude Agent SDK 或 Claude API 的问题时使用。

**三个专业领域**:
1. **Claude Code** (CLI 工具)
2. **Claude Agent SDK** (Node.js/TypeScript 和 Python)
3. **Claude API** (原 Anthropic API)

---

### 2.6 Agent Creation System Prompt

**文件位置**: `src/components/agents/generateAgent.ts`

**用途**: 动态生成新的 Agent 配置

**输出格式**:
```json
{
  "identifier": "agent-name",
  "whenToUse": "Use this agent when...",
  "systemPrompt": "Complete system prompt..."
}
```

---

## 3. Skill 提示词

Skill 是通过 `/skill-name` 触发的可复用工作流。

---

### 3.1 /simplify - 代码审查与清理

**文件位置**: `src/skills/bundled/simplify.ts`

**触发方式**: `/simplify [附加焦点]`

**WhenToUse**:
> 审查更改的代码并修复发现的复用、质量和效率问题。

**三个审查 Agent**:

| Agent | 审查内容 |
|-------|----------|
| **Code Reuse Review** | 查找可替换的现有工具、标记重复功能 |
| **Code Quality Review** | 冗余状态、参数膨胀、复制粘贴、泄漏抽象、字符串类型代码 |
| **Efficiency Review** | 不必要的工作、错过的并发、热路径膨胀、内存问题 |

---

### 3.2 /stuck - 诊断冻结会话

**文件位置**: `src/skills/bundled/stuck.ts`

**触发方式**: `/stuck [上下文]`

**限制**: 仅限 Anthropic 内部使用

**WhenToUse**:
> 调查并报告冻结或慢速的 Claude Code 会话问题。

**诊断指标**:

| 指标 | 阈值 | 可能原因 |
|------|------|----------|
| CPU 使用率 | ≥90% 持续 | 无限循环 |
| 进程状态 `D` | - | I/O 挂起 |
| 进程状态 `T` | - | Ctrl+Z 暂停 |
| 进程状态 `Z` | - | 僵尸进程 |
| RSS 内存 | ≥4GB | 内存泄漏 |

---

### 3.3 /skillify - 创建技能

**文件位置**: `src/skills/bundled/skillify.ts`

**触发方式**: `/skillify [描述]`

**限制**: 仅限 Anthropic 内部使用

**WhenToUse**:
> 将当前会话中的可重复工作流捕获为可复用技能。

**创建过程**:

| 阶段 | 内容 |
|------|------|
| Round 1 | 高层次确认（名称、描述、目标） |
| Round 2 | 展示步骤、询问参数和执行上下文 |
| Round 3 | 用成功标准分解每个步骤 |
| Round 4 | 确认触发时机和触发短语 |

---

### 3.4 /update-config - 更新配置

**文件位置**: `src/skills/bundled/updateConfig.ts`

**触发方式**: `/update-config [请求]`

**WhenToUse**:
> 修改 Claude Code 配置，包括设置和 hooks。

**关键规则**:
- **写入前先读**: 始终先阅读现有设置文件
- **使用 AskUserQuestion**: 处理歧义

---

### 3.5 /remember - 记忆审查

**文件位置**: `src/skills/bundled/remember.ts`

**触发方式**: `/remember [附加上下文]`

**WhenToUse**:
> 审查和组织自动记忆条目，提出晋升建议。

**记忆分类**:

| 目的地 | 内容 |
|--------|------|
| **CLAUDE.md** | 所有贡献者的项目约定 |
| **CLAUDE.local.md** | 面向 Claude 的个人说明 |
| **Team memory** | 跨仓库的组织范围知识 |
| **auto-memory** | 工作笔记、临时上下文 |

---

### 3.6 /batch - 批量并行工作

**文件位置**: `src/skills/bundled/batch.ts`

**触发方式**: `/batch <指令>`

**WhenToUse**:
> 当用户想要在多个文件中进行大规模、可分解的机械更改时使用。

**前置条件**: 需要 git 仓库

**工作流程**:

| 阶段 | 内容 |
|------|------|
| Phase 1 | 研究和计划（进入计划模式） |
| Phase 2 | 分解为独立单元（5-30 个） |
| Phase 3 | 启动并行工作树 Agent |
| Phase 4 | 跟踪进度并渲染状态表 |

---

### 3.7 /debug - 调试会话

**文件位置**: `src/skills/bundled/debug.ts`

**触发方式**: `/debug [问题描述]`

**WhenToUse**:
> 调试当前 Claude Code 会话问题。

**功能**:
- 读取会话调试日志
- 搜索 ERROR 和 WARN 条目
- 解释发现的问题
- 建议修复步骤

---

### 3.8 /loop - 循环任务

**文件位置**: `src/skills/bundled/loop.ts`

**触发方式**: `/loop [间隔] <prompt>`

**WhenToUse**:
> 当用户想要设置重复任务、轮询状态或在间隔上重复运行某些内容时使用。

**示例**:
```
/loop 5m /babysit-prs
/loop 30m check the deploy
/loop 1h /standup 1
```

**默认间隔**: 10 分钟

---

### 3.9 /claude-api - Claude API 文档

**文件位置**: `src/skills/bundled/claudeApi.ts`

**触发方式**: `/claude-api [请求]`

**WhenToUse**:
> 当代码导入 `anthropic`/`@anthropic-ai/sdk`/`claude_agent_sdk`，或用户询问使用 Claude API、Anthropic SDK 时触发。

---

### 3.10 /keybindings - 键盘快捷键

**文件位置**: `src/skills/bundled/keybindings.ts`

**触发方式**: `/keybindings [请求]`

**功能**:
- 列出所有上下文和操作
- 显示默认绑定
- 自定义绑定配置

---

## 4. Compact 提示词

用于压缩会话历史。

---

### 4.1 Base Compact Prompt

**文件位置**: `src/services/compact/prompt.ts`

**用途**: 创建会话的详细摘要

**使用场景**: 完整会话压缩

---

### 4.2 Partial Compact Prompt

**文件位置**: `src/services/compact/prompt.ts`

**用途**: 摘要最近的对话部分

**使用场景**: 部分压缩（保留早期上下文）

---

### 4.3 Partial Compact Up To Prompt

**文件位置**: `src/services/compact/prompt.ts`

**用途**: 在继续会话中放在开头的摘要

---

## 5. 摘要提示词 (Summary)

---

### 5.1 Select Memories Prompt

**文件位置**: `src/memdir/findRelevantMemories.ts`

**调用方式**: 通过 `sideQuery` 调用 Sonnet 模型

**用途**: 选择与当前查询相关的记忆文件

**返回**: 最多 5 个相关记忆文件名

---

### 5.2 Tool Use Summary Prompt

**文件位置**: `src/services/toolUseSummary/toolUseSummaryGenerator.ts`

**调用方式**: 通过 `queryHaiku` 调用

**用途**: 生成工具调用的单行摘要

**要求**:
- 30 字符左右
- 过去式动词 + 特色名词

**示例**:
```
- Searched in auth/
- Fixed NPE in UserService
- Created signup endpoint
```

---

### 5.3 Session Search Prompt

**文件位置**: `src/utils/agenticSessionSearch.ts`

**调用方式**: 通过 `sideQuery` 调用

**用途**: 智能搜索相关会话

**优先级**:
1. 精确标签匹配
2. 部分标签匹配
3. 标题匹配
4. 分支名称匹配
5. 摘要和记录内容匹配

---

### 5.4 Session Title Prompt

**文件位置**: `src/utils/sessionTitle.ts`

**调用方式**: 通过 `queryHaiku` 调用

**用途**: 生成会话标题

**格式**: 3-7 词，句子大小写

---

### 5.5 Facet Extraction Prompt

**文件位置**: `src/commands/insights.ts`

**用途**: 从会话中提取结构化方面

---

## 6. 服务提示词 (Services)

---

### 6.1 Permission Explainer Prompt

**文件位置**: `src/utils/permissions/permissionExplainer.ts`

**调用方式**: 通过 `sideQuery` 调用

**用途**: 分析 shell 命令并解释风险

**返回**:
```json
{
  "explanation": "命令做什么",
  "reasoning": "为什么运行",
  "risk": "可能出问题的地方",
  "riskLevel": "LOW | MEDIUM | HIGH"
}
```

---

## 7. 工具提示词 (Tools)

---

### 7.1 AskUserQuestion Tool

**文件位置**: `src/tools/AskUserQuestionTool/prompt.ts`

**用途**: 向用户提问

---

### 7.2 ExitPlanMode Tool

**文件位置**: `src/tools/ExitPlanModeTool/prompt.ts`

**用途**: 退出计划模式并请求用户批准

---

### 7.3 Sleep Tool

**文件位置**: `src/tools/SleepTool/prompt.ts`

**用途**: 等待指定时间

---

### 7.4 Brief Tool

**文件位置**: `src/tools/BriefTool/prompt.ts`

**用途**: 发送用户将阅读的消息

---

## 8. 权限与分类提示词

---

### 8.1 Auto Mode Classifier Prompts

**文件位置**: `src/utils/permissions/yoloClassifier.ts`

**用途**: 自动模式下的工具调用分类

**规则类型**:
- **allow**: 自动批准的操作
- **soft_deny**: 需要用户确认的操作
- **environment**: 帮助分类器决策的上下文

---

### 8.2 Critique System Prompt

**文件位置**: `src/cli/handlers/autoMode.ts`

**用途**: 审查自动模式分类规则

---

### 8.3 Suggestion Prompt

**文件位置**: `src/services/PromptSuggestion/promptSuggestion.ts`

**用途**: 建议用户可能输入的下一步

**测试**: 用户会想"我正要输入那个"吗？

---

## 提示词分类索引

| 类别 | 名称 | 文件 | 触发方式 | 使用场景 |
|------|------|------|----------|----------|
| **Commands** | /commit | `src/commands/commit.ts` | `/commit` | 创建 git 提交 |
| | /commit-push-pr | `src/commands/commit-push-pr.ts` | `/commit-push-pr` | 提交并创建 PR |
| | /review | `src/commands/review.ts` | `/review [PR号]` | 代码审查 |
| | /init | `src/commands/init.ts` | `/init` | 初始化项目 |
| | /ultrareview | `src/commands/review.ts` | `/ultrareview` | 深度代码审查 |
| **Agents** | General Purpose | `src/tools/AgentTool/built-in/generalPurposeAgent.ts` | AgentTool | 通用任务 |
| | Plan | `src/tools/AgentTool/built-in/planAgent.ts` | AgentTool | 设计实现计划 |
| | Verification | `src/tools/AgentTool/built-in/verificationAgent.ts` | AgentTool | 验证实现正确性 |
| | Explore | `src/tools/AgentTool/built-in/exploreAgent.ts` | AgentTool | 探索代码库 |
| | Claude Code Guide | `src/tools/AgentTool/built-in/claudeCodeGuideAgent.ts` | AgentTool | Claude Code 帮助 |
| **Skills** | /simplify | `src/skills/bundled/simplify.ts` | `/simplify` | 代码审查清理 |
| | /stuck | `src/skills/bundled/stuck.ts` | `/stuck` | 诊断冻结会话 |
| | /skillify | `src/skills/bundled/skillify.ts` | `/skillify` | 创建技能 |
| | /update-config | `src/skills/bundled/updateConfig.ts` | `/update-config` | 更新配置 |
| | /remember | `src/skills/bundled/remember.ts` | `/remember` | 记忆审查 |
| | /batch | `src/skills/bundled/batch.ts` | `/batch` | 批量并行工作 |
| | /debug | `src/skills/bundled/debug.ts` | `/debug` | 调试会话 |
| | /loop | `src/skills/bundled/loop.ts` | `/loop` | 循环任务 |
| | /claude-api | `src/skills/bundled/claudeApi.ts` | `/claude-api` | API 文档 |
| | /keybindings | `src/skills/bundled/keybindings.ts` | `/keybindings` | 快捷键配置 |
| **Compact** | Base Compact | `src/services/compact/prompt.ts` | 自动 | 完整会话压缩 |
| | Partial Compact | `src/services/compact/prompt.ts` | 自动 | 部分会话压缩 |
| **Summary** | Select Memories | `src/memdir/findRelevantMemories.ts` | sideQuery | 选择相关记忆 |
| | Tool Use Summary | `src/services/toolUseSummary/toolUseSummaryGenerator.ts` | queryHaiku | 工具调用摘要 |
| | Session Search | `src/utils/agenticSessionSearch.ts` | sideQuery | 搜索相关会话 |
| | Session Title | `src/utils/sessionTitle.ts` | queryHaiku | 生成会话标题 |
| | Facet Extraction | `src/commands/insights.ts` | queryOpus | 提取会话方面 |
| **Services** | Permission Explainer | `src/utils/permissions/permissionExplainer.ts` | sideQuery | 解释命令风险 |
| **Classifier** | Auto Mode Rules | `src/utils/permissions/yoloClassifier.ts` | 配置文件 | 工具调用分类 |
| | Critique Rules | `src/cli/handlers/autoMode.ts` | 自动模式 | 审查分类规则 |
| **Suggestion** | Prompt Suggestion | `src/services/PromptSuggestion/promptSuggestion.ts` | 自动 | 建议下一步输入 |

---

## 调用方式说明

### 1. Commands (`/command`)
```typescript
// 通过 getPromptForCommand 接口
const command = {
  type: 'prompt',
  name: 'command-name',
  async getPromptForCommand(args, context) {
    return [{ type: 'text', text: promptContent }]
  }
}
```

### 2. Agents (AgentTool)
```typescript
// 通过 getSystemPrompt 接口
const agent = {
  agentType: 'agent-type',
  getSystemPrompt: () => systemPrompt,
  tools: ['Tool1', 'Tool2']
}
```

### 3. Skills (`/skill`)
```typescript
// 通过 getPromptForCommand 接口
registerBundledSkill({
  name: 'skill-name',
  async getPromptForCommand(args) {
    return [{ type: 'text', text: prompt }]
  }
})
```

### 4. Side Queries (内部调用)
```typescript
// 通过 sideQuery 内部调用
await sideQuery({
  model: 'sonnet',
  system: systemPrompt,
  messages: [...],
  querySource: 'source_name'
})
```

### 5. Haiku Queries (轻量级)
```typescript
// 通过 queryHaiku 轻量级调用
await queryHaiku({
  systemPrompt: asSystemPrompt([prompt]),
  userPrompt: content,
  options: { querySource: 'source' }
})
```

---

*文档生成时间：2024*
*Generated with Claude Code*

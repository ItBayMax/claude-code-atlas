# 04 - 命令系统

## 目录

1. [命令架构](#1-命令架构)
2. [命令注册 (commands.ts)](#2-命令注册-commandsts)
3. [完整命令目录](#3-完整命令目录)
4. [命令处理管线](#4-命令处理管线)
5. [命令-工具-技能桥接](#5-命令-工具-技能桥接)
6. [Feature-Gated 命令](#6-feature-gated-命令)

---

## 1. 命令架构

命令系统实现了 **Command Pattern（命令模式）**，所有斜杠命令 (`/command`) 注册为统一类型的对象。

**命令类型定义：**

```typescript
// 三种命令类型（判别联合）
Command = CommandBase & (
  | PromptCommand     // 生成 ContentBlockParam[] 供模型使用
  | LocalCommand      // 返回 LocalCommandResult (文本/压缩/跳过)
  | LocalJSXCommand   // 渲染 React UI 并通过 onDone 返回文本
)
```

| 类型 | 执行方式 | 示例 |
|------|----------|------|
| `PromptCommand` | 生成内容块给模型 | Skills, 斜杠命令 |
| `LocalCommand` | 返回本地结果 | `/compact`, `/clear` |
| `LocalJSXCommand` | React UI 交互 | `/model`, `/login`, `/plugin` |

---

## 2. 命令注册 (commands.ts)

**源文件：** `src/commands.ts`

中央命令注册表，导入所有 60+ 命令模块：

```typescript
// Feature-gated 导入模式
const BridgeCommand = feature('BRIDGE_MODE')
  ? require('./commands/bridge/index.js').default
  : null

// 环境门控导入
const InternalCommand = process.env.USER_TYPE === 'ant'
  ? require('./commands/internal/index.js').default
  : null
```

**命令来源：**

| 来源 | 描述 |
|------|------|
| `bundled` | 随二进制发布 |
| `skills` | 用户/项目 `.claude/skills/` 目录 |
| `plugin` | 已安装市场插件 |
| `commands_DEPRECATED` | 旧版 `.claude/commands/` |
| `mcp` | MCP 服务器提供的命令 |
| `managed` | 企业托管设置 |

---

## 3. 完整命令目录

### 会话管理
| 命令 | 功能 |
|------|------|
| `/add-dir` | 添加工作目录 |
| `/clear` | 清空会话 |
| `/compact` | 压缩上下文 |
| `/resume` | 恢复会话 |
| `/session` | 会话管理 |
| `/rename` | 重命名会话 |
| `/export` | 导出会话 |
| `/share` | 分享会话 |

### Git 操作
| 命令 | 功能 |
|------|------|
| `/commit` | Git 提交 |
| `/commit-push-pr` | 提交+推送+创建 PR |
| `/branch` | 分支管理 |
| `/diff` | 查看差异 |
| `/review` | 代码审查 |
| `/ultraplan` | 超级规划 |
| `/autofix-pr` | 自动修复 PR |
| `/issue` | Issue 管理 |

### 配置
| 命令 | 功能 |
|------|------|
| `/config` | 配置管理 |
| `/model` | 模型选择 |
| `/permissions` | 权限设置 |
| `/effort` | 努力等级 |
| `/fast` | 快速模式 |
| `/theme` | 主题选择 |
| `/thinkback` | 思考回顾 |
| `/keybindings` | 键绑定配置 |
| `/context` | 上下文管理 |

### MCP
| 命令 | 功能 |
|------|------|
| `/mcp` | MCP 服务器管理 (add/remove/list/serve/reset) |

### Agent/任务
| 命令 | 功能 |
|------|------|
| `/tasks` | 任务管理 |
| `/status` | 状态查看 |
| `/cost` | 成本统计 |
| `/stats` | 会话统计 |

### 其他
| 命令 | 功能 |
|------|------|
| `/memory` | 记忆管理 |
| `/ide` | IDE 集成 |
| `/help` | 帮助系统 |
| `/login`/`/logout` | 认证 |
| `/voice` | 语音模式 |
| `/skills` | 技能管理 |
| `/plugin` | 插件管理 |
| `/doctor` | 诊断检查 |
| `/vim` | Vim 模式 |
| `/exit` | 退出 |

---

## 4. 命令处理管线

```
用户输入 "/command args"
  │
  ▼
processUserInput()
  │
  ├── 检测 "/" 前缀
  │
  ├── 匹配命令名称
  │
  ├── 执行命令处理器
  │     ├── LocalCommand → 直接返回结果
  │     ├── LocalJSXCommand → 渲染 UI，等待用户交互
  │     └── PromptCommand → 生成内容块
  │
  └── 处理返回值
        ├── shouldQuery=false → 直接返回（不调用 API）
        └── shouldQuery=true  → 注入消息到查询循环
```

---

## 5. 命令-工具-技能桥接

`getSlashCommandToolSkills()` 将命令暴露为技能，让 LLM 可以发现和调用它们。

---

## 6. Feature-Gated 命令

部分命令通过 Feature Flag 控制可用性：

| 命令 | Feature Flag |
|------|-------------|
| `/bridge` | BRIDGE_MODE |
| `/voice` | VOICE_MODE |
| `/workflows` | WORKFLOW_SCRIPTS |
| `/proactive` | PROACTIVE / KAIROS |
| `/force-snip` | HISTORY_SNIP |
| `/remote-setup` | CCR_REMOTE_SETUP |

---

**交叉引用：**
- 工具系统 → 详见 [02-tool-system.md](02-tool-system.md)
- 技能系统 → 详见 [12-plugin-system.md](12-plugin-system.md)
- 配置管理 → 详见 [11-config-management.md](11-config-management.md)

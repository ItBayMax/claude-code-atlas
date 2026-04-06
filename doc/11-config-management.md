# 11 - 配置管理系统

## 目录

1. [配置架构](#1-配置架构)
2. [配置层级（优先级）](#2-配置层级优先级)
3. [设置系统 (utils/settings/)](#3-设置系统)
4. [迁移系统 (migrations/)](#4-迁移系统)
5. [Feature Flags](#5-feature-flags)
6. [环境变量](#6-环境变量)
7. [设置验证](#7-设置验证)

---

## 1. 配置架构

Claude Code 使用**分层配置**系统，多个来源按优先级合并，支持运行时热更新。

---

## 2. 配置层级（优先级）

```
优先级从高到低:
┌─────────────────────────────────┐
│ 1. 企业策略 (Enterprise Policy)  │ ← 不可被用户覆盖
├─────────────────────────────────┤
│ 2. 远程托管设置 (Remote Managed) │ ← MDM/企业管理
├─────────────────────────────────┤
│ 3. 用户设置                      │
│    ~/.claude/settings.json       │
├─────────────────────────────────┤
│ 4. 项目设置                      │
│    .claude/settings.json         │
├─────────────────────────────────┤
│ 5. 本地设置                      │
│    .claude/settings.local.json   │
├─────────────────────────────────┤
│ 6. CLI 标志                      │
│    --settings, --permission-mode │
├─────────────────────────────────┤
│ 7. 环境变量                      │
│    CLAUDE_CODE_*                 │
└─────────────────────────────────┘
```

---

## 3. 设置系统

**源文件：** `src/utils/settings/`

| 文件 | 功能 |
|------|------|
| `src/utils/settings/mdm/settings.ts` | `getInitialSettings()`, `getSettingsForSource()` |
| `types.ts` | `SettingsJson` 类型定义 |
| `src/ink/constants.ts` | `SettingSource` 枚举 |
| `validation.ts` | Zod Schema 验证 |
| `settingsCache.ts` | 缓存与失效 |
| `applySettingsChange.ts` | 热更新应用 |
| `changeDetector.ts` | 文件变更检测 |

**SettingSource 类型：**
`user | project | local | dynamic | enterprise | claudeai | managed | policySettings`

---

## 4. 迁移系统

**源文件：** `src/migrations/` (11 文件)

```
CURRENT_MIGRATION_VERSION = 11

启动时检查:
  if (savedVersion < CURRENT_MIGRATION_VERSION)
    runMigrations()  // 按序执行缺失的迁移
```

**迁移列表：**
- `migrateAutoUpdatesToSettings`
- `migrateBypassPermissionsAcceptedToSettings`
- `migrateFennecToOpus`
- `migrateSonnet1mToSonnet45`
- `migrateSonnet45ToSonnet46`
- `migrateOpusToOpus1m`
- `resetProToOpusDefault`
- `migrateReplBridgeEnabledToRemoteControlAtStartup`

---

## 5. Feature Flags

### 编译时（Dead Code Elimination）

```typescript
feature('FLAG_NAME')
// Bun bundler 在编译时求值，不可达代码被消除
```

### 运行时（GrowthBook）

```typescript
getFeatureValue_CACHED_MAY_BE_STALE('flag_name', defaultValue)
// 带磁盘缓存的运行时特性标志
```

**关键 Feature Flags：**
| Flag | 功能 |
|------|------|
| COORDINATOR_MODE | 协调者模式 |
| KAIROS | 主动助手 |
| BRIDGE_MODE | Bridge 远程控制 |
| VOICE_MODE | 语音模式 |
| HISTORY_SNIP | 历史裁剪 |
| WORKFLOW_SCRIPTS | 工作流脚本 |
| WEB_BROWSER_TOOL | 浏览器工具 |
| PROACTIVE | 主动建议 |
| EXPERIMENTAL_SKILL_SEARCH | 实验性技能搜索 |

---

## 6. 环境变量

`CLAUDE_CODE_*` 命名空间：

| 类别 | 变量 |
|------|------|
| **认证** | `ANTHROPIC_API_KEY`, `CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_USE_VERTEX` |
| **模式** | `CLAUDE_CODE_SIMPLE`, `CLAUDE_CODE_BARE`, `CLAUDE_CODE_IS_COWORK` |
| **入口** | `CLAUDE_CODE_ENTRYPOINT`, `CLAUDE_CODE_ACTION` |
| **MCP** | `CLAUDE_CODE_MCP_CONFIG`, `ENABLE_LSP_TOOL` |
| **调试** | `CLAUDE_CODE_DEBUG`, `CLAUDE_CODE_DEBUG_FILE` |
| **限制** | `CLAUDE_CODE_MAX_OUTPUT_TOKENS`, `CLAUDE_CODE_MAX_TOOL_USE_CONCURRENCY` |

---

## 7. 设置验证

- Zod Schema 验证所有设置文件
- `getSettingsWithErrors()` 返回验证结果 + 错误
- `InvalidSettingsDialog.tsx` 显示错误信息
- 企业设置可通过策略限制可用字段

---

**交叉引用：**
- 状态管理中的设置状态 → 详见 [06-state-management.md](06-state-management.md) §7
- 权限配置 → 详见 [02-tool-system.md](02-tool-system.md) §6
- MCP 配置 → 详见 [13-mcp-integration.md](13-mcp-integration.md) §7

# 第12章：插件系统 (Plugin System)

## 目录

- [1. 插件架构概述](#1-插件架构概述)
- [2. 插件生命周期](#2-插件生命周期)
- [3. 插件类型](#3-插件类型)
- [4. 插件加载机制](#4-插件加载机制)
- [5. 插件隔离与安全](#5-插件隔离与安全)
- [6. 插件钩子 (Plugin Hooks)](#6-插件钩子)
- [7. 插件 CLI 命令](#7-插件-cli-命令)
- [8. 插件市场 (Plugin Marketplace)](#8-插件市场)
- [9. 跨文档引用](#9-跨文档引用)

---

## 1. 插件架构概述

Claude Code 的插件系统采用分层模块化设计，允许用户通过安装、启用和组合各种功能扩展来增强 CLI 编码助手的能力。插件系统分布在以下核心目录中：

### 1.1 目录结构

```
src/
├── plugins/                          # 内置插件注册与定义
│   ├── builtinPlugins.ts              # 内置插件注册表 (Map<string, BuiltinPluginDefinition>)
│   └── bundled/
│       └── index.ts                    # 内置插件初始化入口
├── utils/plugins/                    # 插件工具模块 (30+ 文件)
│   ├── pluginLoader.ts               # 核心加载器 (~3300 行)
│   ├── installedPluginsManager.ts     # 安装状态管理 (~1270 行)
│   ├── marketplaceManager.ts          # 市场管理
│   ├── pluginDirectories.ts          # 目录管理
│   ├── pluginIdentifier.ts           # 标识符解析
│   ├── pluginVersioning.ts           # 版本控制
│   ├── pluginPolicy.ts               # 策略管理
│   ├── pluginBlocklist.ts            # 黑名单
│   ├── pluginAutoupdate.ts           # 自动更新
│   ├── pluginFlagging.ts             # 标记系统
│   ├── pluginStartupCheck.ts         # 启动检查
│   ├── pluginOptionsStorage.ts       # 选项存储
│   ├── validatePlugin.ts             # 验证逻辑
│   ├── schemas.ts                    # Zod Schema 定义
│   ├── refresh.ts                    # 插件刷新
│   ├── dependencyResolver.ts         # 依赖解析
│   ├── mcpPluginIntegration.ts       # MCP 集成
│   ├── loadPluginCommands.ts         # 命令加载
│   ├── loadPluginHooks.ts            # 钩子加载
│   ├── loadPluginAgents.ts           # Agent 加载
│   ├── loadPluginOutputStyles.ts     # 输出样式加载
│   ├── officialMarketplace.ts        # 官方市场
│   ├── officialMarketplaceGcs.ts     # GCS 官方市场
│   ├── managedPlugins.ts             # 托管插件
│   ├── cacheUtils.ts                 # 缓存工具
│   ├── zipCache.ts                   # ZIP 缓存
│   ├── headlessPluginInstall.ts      # 无头安装
│   └── ...
├── services/plugins/                 # 插件服务层
│   ├── pluginOperations.ts           # 插件操作
│   ├── pluginCliCommands.ts          # CLI 命令处理
│   └── PluginInstallationManager.ts  # 安装管理器
├── commands/plugin/                  # /plugin 命令 UI
│   ├── index.tsx                      # 命令入口
│   ├── ManagePlugins.tsx              # 管理插件面板
│   ├── DiscoverPlugins.tsx           # 发现插件面板
│   ├── BrowseMarketplace.tsx          # 浏览市场面板
│   ├── ManageMarketplaces.tsx         # 管理市场面板
│   ├── PluginSettings.tsx             # 插件设置
│   ├── PluginTrustWarning.tsx         # 信任警告
│   ├── PluginOptionsDialog.tsx        # 选项对话框
│   ├── PluginErrors.tsx               # 错误显示
│   ├── ValidatePlugin.tsx             # 验证插件
│   ├── parseArgs.ts                   # 参数解析
│   └── pluginDetailsHelpers.tsx       # 详情辅助
├── types/plugin.ts                    # 插件类型定义
└── hooks/
    ├── useManagePlugins.ts             # 插件管理 Hook
    └── notifs/
        ├── usePluginInstallationStatus.tsx   # 安装状态通知
        └── usePluginAutoupdateNotification.tsx # 自动更新通知
```

### 1.2 核心类型定义

插件系统的类型定义位于 `src/types/plugin.ts`，核心类型包括：

```typescript
// 已加载的插件对象
type LoadedPlugin = {
  name: string                    // 插件名称
  manifest: PluginManifest         // 插件清单
  path: string                     // 插件路径
  source: string                   // 来源标识 (name@marketplace)
  repository: string               // 仓库标识
  enabled: boolean                 // 是否启用
  isBuiltin?: boolean              // 是否为内置插件
  commandsPath?: string             // 命令目录路径
  commandsPaths?: string[]          // 额外命令路径
  commandsMetadata?: Record<string, CommandMetadata>  // 命令元数据
  agentsPath?: string               // Agent 目录路径
  agentsPaths?: string[]            // 额外 Agent 路径
  skillsPath?: string               // 技能目录路径
  skillsPaths?: string[]            // 额外技能路径
  outputStylesPath?: string         // 输出样式路径
  outputStylesPaths?: string[]      // 额外输出样式路径
  hooksConfig?: HooksSettings       // 钩子配置
  settings?: Record<string, unknown>  // 插件设置
  sha?: string                      // Git commit SHA
  mcpServers?: McpServerConfig[]     // MCP 服务器配置
}

// 插件清单
type PluginManifest = {
  name: string
  version?: string
  description?: string
  author?: { name: string; email?: string; url?: string }
  keywords?: string[]
  homepage?: string
  hooks?: string | string[] | HooksSettings
  commands?: string | string[] | Record<string, CommandMetadata>
  agents?: string | string[]
  skills?: string | string[]
  outputStyles?: string | string[]
  settings?: Record<string, unknown>
}

// 插件加载结果
type PluginLoadResult = {
  enabled: LoadedPlugin[]
  disabled: LoadedPlugin[]
  errors: PluginError[]
}
```

### 1.3 插件标识符格式

插件使用 `name@marketplace` 格式标识：

- **内置插件**：`name@builtin`（如 `my-feature@builtin`）
- **市场插件**：`name@marketplace-name`（如 `slack@anthropic`）
- **内联插件**：`name@inline`（来自 `--plugin-dir` CLI 标志）

```typescript
// src/utils/plugins/pluginIdentifier.ts
function parsePluginIdentifier(pluginId: string): {
  name: string | undefined
  marketplace: string | undefined
}
```

---

## 2. 插件生命周期

插件遵循严格的生命周期管理，确保可靠性和一致性：

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────────────┐
│ Discovery │───▶│   Load    │───▶│  Enable   │───▶│   Use    │───▶│ Disable/Unload  │
└──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────────────┘
     │              │              │              │               │
     ▼              ▼              ▼              ▼               ▼
  扫描市场/     验证manifest    更新设置      提供命令/       清理缓存/
  设置/缓存     解析hooks       写入installed  agent/skills    移除注册
  发现插件       复制到缓存     _plugins.json  hooks等组件
```

### 2.1 Discovery 阶段

在 Discovery 阶段，插件系统扫描多个来源：

1. **市场目录**：查询已知市场的 `marketplace.json` 和 `known_marketplaces.json`
2. **安装记录**：读取 `~/.claude/plugins/installed_plugins.json`
3. **用户设置**：从 `.claude/settings.json` 的 `enabledPlugins` 字段读取
4. **CLI 标志**：处理 `--plugin-dir` 参数的内联插件
5. **内置注册**：检查 `BUILTIN_PLUGINS` Map 中的注册定义

### 2.2 Load 阶段

`pluginLoader.ts` 是核心加载器（约 3300 行），提供两个主要加载函数：

```typescript
// 完整加载 — 可能涉及网络请求（git clone, npm install）
export const loadAllPlugins = memoize(async (): Promise<PluginLoadResult> => {
  return assemblePluginLoadResult(() =>
    loadPluginsFromMarketplaces({ cacheOnly: false })
  )
})

// 仅缓存加载 — 不访问网络，纯本地读取
export const loadAllPluginsCacheOnly = memoize(async (): Promise<PluginLoadResult> => {
  if (isEnvTruthy(process.env.CLAUDE_CODE_SYNC_PLUGIN_INSTALL)) {
    return loadAllPlugins()
  }
  return assemblePluginLoadResult(() =>
    loadPluginsFromMarketplaces({ cacheOnly: true })
  )
})
```

加载管道的核心流程在 `assemblePluginLoadResult` 中：

```typescript
async function assemblePluginLoadResult(marketplaceLoader) {
  // 1. 并行加载市场插件和会话内联插件
  const [marketplaceResult, sessionResult] = await Promise.all([
    marketplaceLoader(),
    loadSessionOnlyPlugins(inlinePlugins),
  ])
  
  // 2. 加载内置插件
  const builtinResult = getBuiltinPlugins()
  
  // 3. 合并插件源（会话 > 市场 > 内置，除非被托管设置锁定）
  const { plugins: allPlugins } = mergePluginSources({
    session: sessionResult.plugins,
    marketplace: marketplaceResult.plugins,
    builtin: [...builtinResult.enabled, ...builtinResult.disabled],
    managedNames: getManagedPluginNames(),
  })
  
  // 4. 验证依赖（会话局部降级，不写设置）
  const { demoted } = verifyAndDemote(allPlugins)
  
  // 5. 缓存插件设置
  cachePluginSettings(enabledPlugins)
}
```

### 2.3 Enable/Disable 阶段

启用/禁用状态存储在设置层：

- **全局设置**：`~/.claude/settings.json` 中的 `enabledPlugins` 字段
- **项目设置**：`.claude/settings.json` 中的 `enabledPlugins` 字段
- **本地设置**：`.claude/settings.local.json` 中的 `enabledPlugins` 字段

```typescript
// 插件安装是全局的（磁盘上有或没有）
// 启用/禁用是每个仓库独立的

// installedPluginsManager.ts 管理全局安装状态
// settings.json 管理每个仓库的启用状态

// installed_plugins.json 格式 (V2):
{
  version: 2,
  plugins: {
    "plugin@marketplace": [
      {
        scope: "user" | "project" | "local" | "managed",
        installPath: "/path/to/versioned/cache",
        version: "1.0.0",
        installedAt: "2025-01-01T00:00:00.000Z",
        lastUpdated: "2025-01-01T00:00:00.000Z",
        gitCommitSha: "abc123",
        projectPath: "/path/to/project"  // 仅项目/本地范围
      }
    ]
  }
}
```

### 2.4 Use 阶段

已启用的插件提供以下组件：

1. **命令 (Commands)**：`loadPluginCommands.ts` 加载 Markdown 格式的斜杠命令
2. **Agent**：`loadPluginAgents.ts` 加载 Agent 定义
3. **钩子 (Hooks)**：`loadPluginHooks.ts` 加载钩子配置
4. **MCP 服务器**：`mcpPluginIntegration.ts` 注册 MCP 服务器配置
5. **输出样式**：`loadPluginOutputStyles.ts` 加载输出样式
6. **技能 (Skills)**：通过 `skillsPaths` 加载技能定义
7. **设置**：合并到设置层，供 Agent 配置等使用

### 2.5 Disable/Unload 阶段

- **禁用**：更新 `enabledPlugins` 设置，不删除文件
- **卸载**：从 `installed_plugins.json` 移除记录，调用 `deletePluginCache()` 删除缓存文件
- **清理**：移除空目录，清理遗留的非版本化缓存

---

## 3. 插件类型

### 3.1 内置插件 (Bundled Plugins)

内置插件随 CLI 一起发布，用户可以通过 `/plugin` UI 启用或禁用：

```typescript
// src/plugins/builtinPlugins.ts
const BUILTIN_PLUGINS: Map<string, BuiltinPluginDefinition> = new Map()

// 注册内置插件
function registerBuiltinPlugin(definition: BuiltinPluginDefinition): void {
  BUILTIN_PLUGINS.set(definition.name, definition)
}

// 判断是否为内置插件
function isBuiltinPluginId(pluginId: string): boolean {
  return pluginId.endsWith('@builtin')
}

// 获取所有内置插件（分启用/禁用）
function getBuiltinPlugins(): {
  enabled: LoadedPlugin[]
  disabled: LoadedPlugin[]
}

// 获取内置插件的技能命令
function getBuiltinPluginSkillCommands(): Command[]
```

内置插件与打包技能 (`src/skills/bundled/`) 的区别：
- 内置插件出现在 `/plugin` UI 的 "Built-in" 部分
- 用户可以启用/禁用内置插件
- 内置插件可以提供多种组件（技能、钩子、MCP 服务器）

### 3.2 市场插件 (Marketplace Plugins)

通过插件市场安装的插件，使用 `plugin@marketplace` 格式标识：

**安装来源**：
- **本地路径**：`{ source: "./relative/path" }` — 市场目录内的相对路径
- **npm 包**：`{ source: "npm", package: "my-plugin", version: "1.0.0" }`
- **GitHub 仓库**：`{ source: "github", repo: "user/repo", ref: "main" }`
- **Git URL**：`{ source: "url", url: "https://github.com/..." }`
- **Git 子目录**：`{ source: "git-subdir", url: "owner/repo", path: "plugins/my-plugin" }`

### 3.3 本地插件 (Local Plugins)

通过 `--plugin-dir` CLI 标志或 SDK `plugins` 选项指定的本地目录：

```typescript
// 会话内联插件 — 不经过市场系统
async function loadSessionOnlyPlugins(
  sessionPluginPaths: Array<string>
): Promise<{ plugins: LoadedPlugin[]; errors: PluginError[] }> {
  // source = "name@inline"
  // 总是启用
  // 覆盖同名的市场插件（除非被托管设置锁定）
}
```

### 3.4 内联插件 (Inline Plugins)

内联插件的来源标识使用 `@inline` 后缀：

```typescript
// 合并优先级：
// 1. 会话插件 (--plugin-dir) — 覆盖同名安装插件
//    例外：托管设置锁定的插件不能被覆盖
// 2. 市场插件 (installed)
// 3. 内置插件 (builtin)

function mergePluginSources(sources: {
  session: LoadedPlugin[]
  marketplace: LoadedPlugin[]
  builtin: LoadedPlugin[]
  managedNames?: Set<string> | null
}): { plugins: LoadedPlugin[]; errors: PluginError[] }
```

---

## 4. 插件加载机制

### 4.1 版本化缓存系统

插件缓存使用版本化目录结构：

```
~/.claude/plugins/cache/
├── {marketplace}/
│   └── {plugin-name}/
│       └── {version}/          # 版本化缓存
│           ├── .claude-plugin/
│           │   └── plugin.json
│           ├── commands/
│           ├── agents/
│           ├── hooks/
│           └── ...
├── npm-cache/                  # npm 包缓存
└── installed_plugins.json      # 安装记录
```

版本解析优先级：
1. 插件清单中的 `version` 字段
2. 市场条目中的 `version` 字段
3. Git commit SHA（前12位）
4. 安装记录中的版本
5. `"unknown"` — 触发 ref 跟踪克隆

### 4.2 安装来源处理

`pluginLoader.ts` 为每种来源提供专门的安装方法：

```typescript
// 本地路径安装
async function installFromLocal(sourcePath: string, targetPath: string)

// npm 包安装（带全局缓存）
async function installFromNpm(
  packageName: string,
  targetPath: string,
  options: { registry?: string; version?: string }
)

// Git 仓库克隆（浅克隆，支持 ref 和 SHA）
async function gitClone(
  gitUrl: string,
  targetPath: string,
  ref?: string,
  sha?: string
)

// GitHub 仓库安装
async function installFromGitHub(
  repo: string,
  targetPath: string,
  ref?: string,
  sha?: string
)

// Git 子目录安装（使用稀疏检出优化）
async function installFromGitSubdir(
  url: string,
  targetPath: string,
  subdirPath: string,
  ref?: string,
  sha?: string
): Promise<string | undefined>  // 返回解析的 SHA
```

Git 子目录安装使用稀疏检出（`--filter=tree:0` + `sparse-checkout set --cone`），对于大型 monorepo 可以显著减少下载量。

### 4.3 ZIP 缓存模式

为了优化存储和启动性能，插件系统支持 ZIP 缓存模式：

```typescript
// zipCache.ts
export function isPluginZipCacheEnabled(): boolean

// 版本化 ZIP 路径: ~/.claude/plugins/cache/{m}/{p}/{version}.zip
export function getVersionedZipCachePath(pluginId: string, version: string): string

// 启动时解压到会话临时目录
async function extractZipToDirectory(zipPath: string, extractDir: string)
```

### 4.4 Seed 缓存（CCR）

对于 CCR（Claude Code Remote）预烘焙镜像，支持 seed 缓存：

```typescript
// 探测 seed 目录中的版本化缓存
async function probeSeedCache(pluginId: string, version: string): Promise<string | null>

// 当版本未知时，探测任意版本
async function probeSeedCacheAnyVersion(pluginId: string): Promise<string | null>
```

### 4.5 插件清单验证

使用 Zod Schema 验证插件清单：

```typescript
// schemas.ts
const PluginManifestSchema = z.object({
  name: z.string(),
  version: z.string().optional(),
  description: z.string().optional(),
  author: z.object({}).optional(),
  keywords: z.array(z.string()).optional(),
  homepage: z.string().optional(),
  hooks: z.union([z.string(), z.array(z.string()), z.lazy(() => HooksSettings)]).optional(),
  commands: z.union([z.string(), z.array(z.string()), z.record(z.string(), CommandMetadata)]).optional(),
  agents: z.union([z.string(), z.array(z.string())]).optional(),
  skills: z.union([z.string(), z.array(z.string())]).optional(),
  outputStyles: z.union([z.string(), z.array(z.string())]).optional(),
  settings: z.record(z.unknown()).optional(),
})

const PluginHooksSchema = z.object({
  description: z.string().optional(),
  hooks: HooksSettings,
})
```

---

## 5. 插件隔离与安全

### 5.1 企业策略 (Enterprise Policy)

插件系统支持企业级策略控制：

```typescript
// pluginPolicy.ts
// 允许列表 — 严格限制只允许已知市场来源
function getStrictKnownMarketplaces(): string[] | null

// 阻止列表 — 阻止特定市场来源
function getBlockedMarketplaces(): string[] | null

// 检查来源是否被策略允许
function isSourceAllowedByPolicy(source: string): boolean

// 检查来源是否在阻止列表中
function isSourceInBlocklist(source: string): boolean
```

策略执行遵循"失败关闭"原则：
- 如果企业策略激活但无法解析市场来源 → **阻止加载**
- 未验证的来源 + 活跃策略 → **始终阻止**
- 空允许列表 = **拒绝所有**

### 5.2 托管设置 (Managed Settings)

通过 `policySettings` 锁定的插件不能被 `--plugin-dir` 覆盖：

```typescript
// mergePluginSources 中的托管设置保护
const sessionPlugins = sources.session.filter(p => {
  if (managed?.has(p.name)) {
    // --plugin-dir 的副本被忽略
    errors.push({
      type: 'generic-error',
      source: p.source,
      plugin: p.name,
      error: `--plugin-dir copy of "${p.name}" ignored: plugin is locked by managed settings`,
    })
    return false
  }
  return true
})
```

### 5.3 插件沙箱化

插件组件在隔离环境中运行：

1. **命令隔离**：每个命令在自己的执行上下文中运行
2. **钩子隔离**：钩子执行在单独的进程中，错误不会影响主进程
3. **MCP 隔离**：插件提供的 MCP 服务器通过 `pluginSource` 标记进行通道门控
4. **设置白名单**：插件只能设置白名单中的键（当前只有 `agent`）

```typescript
// pluginLoader.ts
const PluginSettingsSchema = SettingsSchema()
  .pick({ agent: true })  // 只允许 agent 键
  .strip()                 // 剥离未知键
```

### 5.4 错误隔离

插件加载错误不会影响其他插件或主系统：

```typescript
// 非致命错误收集并返回
errors.push({
  type: 'path-not-found' | 'hook-load-failed' | 'plugin-cache-miss' |
        'plugin-not-found' | 'marketplace-blocked-by-policy' | 'generic-error',
  source: string,
  plugin?: string,
  path?: string,
  component?: PluginComponent,
  error?: string,
  ...
})

// 系统在出错时继续加载其他插件
const results = await Promise.allSettled(marketplacePluginEntries.map(...))
for (const result of results) {
  if (result.status === 'rejected') {
    logError(toError(result.reason))
    // 错误被收集，不影响其他插件
  }
}
```

---

## 6. 插件钩子 (Plugin Hooks)

### 6.1 钩子类型

插件可以通过 `hooks/hooks.json` 或清单中的 `hooks` 字段定义钩子：

```json
// hooks/hooks.json 格式
{
  "description": "My plugin hooks",
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [{ "type": "command", "command": "my-validator.sh" }]
      }
    ],
    "PostToolUse": [...],
    "Notification": [...],
    "Stop": [...],
    "SubagentStart": [...]
  }
}
```

### 6.2 钩子加载流程

```typescript
// loadPluginHooks.ts 加载流程：

// 1. 从标准位置加载 hooks/hooks.json
const standardHooksPath = join(pluginPath, 'hooks', 'hooks.json')

// 2. 从清单的 hooks 字段加载额外钩子
if (manifest.hooks) {
  for (const hookSpec of manifest.hooks) {
    if (typeof hookSpec === 'string') {
      // 路径引用 — 加载并合并
      const additionalHooks = await loadPluginHooks(hookFilePath, manifest.name)
      mergedHooks = mergeHooksSettings(mergedHooks, additionalHooks)
    } else if (typeof hookSpec === 'object') {
      // 内联钩子定义
      mergedHooks = mergeHooksSettings(mergedHooks, hookSpec)
    }
  }
}

// 3. 重复检测 — 防止加载同一个钩子文件两次
// 使用 realpath 规范化路径后去重
loadedHookPaths.add(await realpath(hookFilePath))
if (loadedHookPaths.has(normalizedPath)) {
  // 跳过重复（strict 模式下报告错误）
}
```

### 6.3 Frontmatter 钩子

Agent 定义可以通过 frontmatter 注册钩子：

```typescript
// registerFrontmatterHooks.ts
// 从 Agent 的 frontmatter 中提取 hooks 配置并注册
```

### 6.4 钩子合并策略

当多个钩子文件定义相同事件的匹配器时，采用合并策略：

```typescript
function mergeHooksSettings(base, additional) {
  if (!base) return additional
  const merged = { ...base }
  for (const [event, matchers] of Object.entries(additional)) {
    if (!merged[event]) {
      merged[event] = matchers  // 新事件 — 直接设置
    } else {
      merged[event] = [...merged[event], ...matchers]  // 追加匹配器
    }
  }
  return merged
}
```

---

## 7. 插件 CLI 命令

### 7.1 /plugin 命令

`/plugin` 命令提供交互式插件管理界面：

```typescript
// commands/plugin/index.tsx
// 子命令包括：
// /plugin install <source>     — 安装插件
// /plugin list                 — 列出已安装插件
// /plugin enable <id>          — 启用插件
// /plugin disable <id>         — 禁用插件
// /plugin update [id]          — 更新插件
// /plugin remove <id>          — 移除插件
// /plugin browse               — 浏览市场
// /plugin discover             — 发现推荐插件
// /plugin settings <id>        — 管理插件设置
```

### 7.2 插件管理面板

`ManagePlugins.tsx` 提供完整的插件管理 UI：

- **已安装标签**：显示已安装插件列表（启用/禁用切换）
- **发现标签**：显示推荐和热门插件
- **市场标签**：管理插件市场来源
- **内置标签**：显示内置插件

### 7.3 头部安装模式

支持非交互式安装（用于 CI/CD 和自动化）：

```typescript
// headlessPluginInstall.ts
// 从 --plugin CLI 标志或环境变量安装插件，无需用户交互
```

### 7.4 自动更新

插件支持后台自动更新：

```typescript
// pluginAutoupdate.ts
// 检查已安装插件的更新版本
// 更新写入磁盘（不修改内存中的会话状态）
// 下次启动时使用新版本

// installedPluginsManager.ts 中的磁盘/内存分离：
// updateInstallationPathOnDisk() — 只更新磁盘，不修改运行中会话
// hasPendingUpdates() — 检查是否有待应用的更新
// getPendingUpdateCount() — 获取待更新数量
// getPendingUpdatesDetails() — 获取更新详情
```

---

## 8. 插件市场 (Plugin Marketplace)

### 8.1 市场结构

插件市场使用以下结构：

```
marketplace/
├── marketplace.json              # 市场清单
│   {
│     "name": "marketplace-name",
│     "plugins": [
│       {
│         "name": "plugin-name",
│         "description": "...",
│         "version": "1.0.0",
│         "source": "./relative/path" | { "source": "npm", ... },
│         "hooks": { ... },
│         "commands": [...],
│         "agents": [...],
│         "skills": [...],
│         "outputStyles": [...]
│       }
│     ]
│   }
├── known_marketplaces.json       # 已知市场配置
│   {
│     "marketplace-name": {
│       "source": "git@github.com:org/marketplace-repo.git",
│       "installLocation": "/path/to/clone"
│     }
│   }
└── plugin-directory/              # 插件文件目录
    └── my-plugin/
        ├── .claude-plugin/
        │   └── plugin.json
        ├── commands/
        ├── agents/
        └── hooks/
```

### 8.2 官方市场

```typescript
// officialMarketplace.ts
// Anthropic 官方插件市场
// 使用 GCS（Google Cloud Storage）分发的官方插件

// officialMarketplaceGcs.ts
// GCS bucket 官方市场实现
```

### 8.3 市场管理

```typescript
// marketplaceManager.ts
// 市场缓存和查询管理
function getMarketplaceCacheOnly(name: string): Promise<MarketplaceData | null>
function getPluginByIdCacheOnly(pluginId: string): Promise<PluginInfo | null>
function loadKnownMarketplacesConfigSafe(): Promise<Record<string, MarketplaceConfig>>

// marketplaceHelpers.ts
// 市场辅助函数
function formatSourceForDisplay(source: string): string
function getStrictKnownMarketplaces(): string[] | null
function getBlockedMarketplaces(): string[] | null
function isSourceAllowedByPolicy(source: string): boolean
function isSourceInBlocklist(source: string): boolean
```

### 8.4 安装统计

```typescript
// installCounts.ts
// 跟踪插件安装次数，用于市场排序和推荐
```

### 8.5 依赖解析

```typescript
// dependencyResolver.ts
// 解析插件间的依赖关系
// 验证依赖存在性
// 会话局部降级（不写设置）
function verifyAndDemote(plugins: LoadedPlugin[]): {
  demoted: Set<string>   // 被降级的插件来源
  errors: PluginError[]  // 依赖错误
}
```

---

## 9. 跨文档引用

- **[第13章 MCP 集成](./13-mcp-integration.md)**：插件可以定义 MCP 服务器（`mcpPluginIntegration.ts`），参见 MCP 集成的插件部分
- **[第14章 Ink 框架](./14-ink-framework.md)**：插件管理面板使用 Ink 组件构建终端 UI
- **[第15章 Agent 框架设计](./15-agent-framework-design.md)**：插件可以定义 Agent（`loadPluginAgents.ts`），Agent 也可以通过 frontmatter 定义钩子
- **[第16章 多 Agent 架构](./16-multi-agent-architecture.md)**：插件可以定义自定义 Agent 类型，用于多 Agent 编排
- **插件钩子** 与 [第6章 钩子系统](./06-hooks-system.md) 中描述的通用钩子架构集成
- **插件设置** 通过 [第8章 配置系统](./08-configuration-system.md) 中的分层设置系统管理

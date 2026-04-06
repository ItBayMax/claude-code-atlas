import type { Relationship, DataFlow, TechEntry, AgentFrameworkLayer } from './types'

export const relationships: Relationship[] = [
  { from: 'main', to: 'tools', type: 'calls', label: '工具注册', description: 'main.tsx 通过 tools.ts 获取工具池' },
  { from: 'main', to: 'commands', type: 'calls', label: '命令注册', description: 'main.tsx 通过 commands.ts 获取命令列表' },
  { from: 'main', to: 'services', type: 'calls', label: '服务调用', description: 'main.tsx 初始化服务层' },
  { from: 'main', to: 'state', type: 'manages', label: '状态管理', description: 'main.tsx 创建 AppState Store' },
  { from: 'main', to: 'bootstrap', type: 'depends', label: '全局状态', description: 'main.tsx 使用全局单例状态' },
  { from: 'main', to: 'entrypoints', type: 'spawns', label: '入口分发', description: 'main.tsx 根据模式分发到不同入口' },
  { from: 'services', to: 'utils', type: 'depends', label: '工具依赖', description: '服务层使用大量工具函数' },
  { from: 'tools', to: 'services', type: 'calls', label: 'API 调用', description: '工具通过服务层调用 API' },
  { from: 'tools', to: 'state', type: 'depends', label: '状态访问', description: '工具通过 ToolUseContext 访问状态' },
  { from: 'tools', to: 'utils', type: 'depends', label: '工具依赖', description: '工具使用权限、文件等工具函数' },
  { from: 'hooks', to: 'state', type: 'depends', label: '状态订阅', description: 'Hooks 订阅 AppState 变化' },
  { from: 'hooks', to: 'services', type: 'calls', label: '服务调用', description: 'Hooks 调用服务层方法' },
  { from: 'components', to: 'hooks', type: 'depends', label: 'Hook 使用', description: '组件使用 Hooks 获取数据和行为' },
  { from: 'components', to: 'ink', type: 'depends', label: '渲染框架', description: '组件基于 Ink 框架渲染' },
  { from: 'components', to: 'state', type: 'depends', label: '状态读取', description: '组件通过 useAppState 读取状态' },
  { from: 'screens', to: 'components', type: 'renders', label: '组件组合', description: '屏幕组合 UI 组件' },
  { from: 'bridge', to: 'state', type: 'depends', label: '状态追踪', description: 'Bridge 状态存储在 AppState' },
  { from: 'bridge', to: 'services', type: 'calls', label: 'API 通信', description: 'Bridge 通过服务层通信' },
  { from: 'commands', to: 'services', type: 'calls', label: '服务调用', description: '命令处理器调用服务层' },
  { from: 'commands', to: 'utils', type: 'depends', label: '工具依赖', description: '命令使用工具函数' },
  { from: 'bootstrap', to: 'state', type: 'data-flow', label: '初始状态', description: '全局状态初始化 AppState' },
  { from: 'context', to: 'state', type: 'depends', label: 'Context 注入', description: 'Context Provider 注入 Store' },
  { from: 'tools', to: 'tasks', type: 'spawns', label: '任务创建', description: 'AgentTool 创建 Task 实例' },
  { from: 'coordinator', to: 'tools', type: 'calls', label: '工具过滤', description: '协调者过滤 Worker 工具池' },
  { from: 'plugins', to: 'commands', type: 'spawns', label: '命令注入', description: '插件注入斜杠命令' },
  { from: 'plugins', to: 'tools', type: 'spawns', label: '工具注入', description: '插件注入工具' },
  { from: 'ink', to: 'native-ts', type: 'depends', label: '原生绑定', description: 'Ink 使用 Yoga 布局引擎' },
  { from: 'entrypoints', to: 'cli', type: 'spawns', label: '传输创建', description: '入口点创建传输层' },
]

export const dataFlows: DataFlow[] = [
  {
    id: 'user-query',
    name: '用户查询流',
    description: '从用户输入到最终响应的完整数据流',
    steps: [
      { id: 'q1', moduleId: 'components', label: '用户输入', description: 'PromptInput 接收用户文本', type: 'input', connections: ['q2'] },
      { id: 'q2', moduleId: 'utils', label: '输入处理', description: 'processUserInput 处理斜杠命令和附件', type: 'process', connections: ['q3'] },
      { id: 'q3', moduleId: 'main', label: '查询引擎', description: 'QueryEngine.submitMessage() 创建 AsyncGenerator', type: 'process', connections: ['q4'] },
      { id: 'q4', moduleId: 'services', label: 'API 调用', description: '流式调用 Anthropic API', type: 'process', connections: ['q5', 'q6'] },
      { id: 'q5', moduleId: 'components', label: '文本渲染', description: '直接渲染文本响应到终端', type: 'output', connections: [] },
      { id: 'q6', moduleId: 'tools', label: '工具执行', description: '检测 tool_use 块并执行工具', type: 'process', connections: ['q7'] },
      { id: 'q7', moduleId: 'tools', label: '权限检查', description: '三阶段权限验证', type: 'decision', connections: ['q8'] },
      { id: 'q8', moduleId: 'tools', label: '工具调用', description: '执行 tool.call()', type: 'process', connections: ['q4'] },
    ],
  },
  {
    id: 'tool-execution',
    name: '工具执行流',
    description: '工具从发现到执行的完整流程',
    steps: [
      { id: 't1', moduleId: 'main', label: '工具注册', description: 'getAllBaseTools() 获取所有工具', type: 'storage', connections: ['t2'] },
      { id: 't2', moduleId: 'services', label: '工具组装', description: 'assembleToolPool() 合并内置+MCP工具', type: 'process', connections: ['t3'] },
      { id: 't3', moduleId: 'services', label: '分区调度', description: 'partitionToolCalls() 分为并发/排他批次', type: 'decision', connections: ['t4', 't5'] },
      { id: 't4', moduleId: 'services', label: '并行执行', description: '并发安全工具并行执行', type: 'process', connections: ['t6'] },
      { id: 't5', moduleId: 'services', label: '串行执行', description: '排他工具串行执行', type: 'process', connections: ['t6'] },
      { id: 't6', moduleId: 'services', label: '结果收集', description: '按序产出工具结果', type: 'output', connections: [] },
    ],
  },
  {
    id: 'agent-spawn',
    name: 'Agent 生成流',
    description: '子 Agent 从生成到完成的生命周期',
    steps: [
      { id: 'a1', moduleId: 'tools', label: 'AgentTool 调用', description: 'LLM 返回 Agent 工具使用', type: 'input', connections: ['a2'] },
      { id: 'a2', moduleId: 'tools', label: '任务注册', description: '注册任务到 AppState.tasks', type: 'process', connections: ['a3'] },
      { id: 'a3', moduleId: 'tools', label: '上下文创建', description: 'createSubagentContext() 创建隔离上下文', type: 'process', connections: ['a4'] },
      { id: 'a4', moduleId: 'tools', label: '工具池过滤', description: 'assembleToolPool() 按 Agent 定义过滤', type: 'process', connections: ['a5'] },
      { id: 'a5', moduleId: 'main', label: '递归 query()', description: '在子上下文中执行新的查询循环', type: 'process', connections: ['a6'] },
      { id: 'a6', moduleId: 'tools', label: '结果提取', description: '提取文本结果并更新任务状态', type: 'output', connections: [] },
    ],
  },
  {
    id: 'compact-pipeline',
    name: '压缩管线流',
    description: '上下文从检测到压缩的完整流程',
    steps: [
      { id: 'c1', moduleId: 'main', label: 'Token 监控', description: 'query() 循环检查 token 使用量', type: 'input', connections: ['c2'] },
      { id: 'c2', moduleId: 'services', label: '预算限制', description: 'applyToolResultBudget() 限制工具结果', type: 'process', connections: ['c3'] },
      { id: 'c3', moduleId: 'services', label: 'Snip', description: 'snipCompact() 历史裁剪', type: 'process', connections: ['c4'] },
      { id: 'c4', moduleId: 'services', label: 'MicroCompact', description: 'microCompact() 定向移除', type: 'process', connections: ['c5'] },
      { id: 'c5', moduleId: 'services', label: 'Context Collapse', description: 'contextCollapse() 上下文折叠', type: 'process', connections: ['c6'] },
      { id: 'c6', moduleId: 'services', label: 'AutoCompact', description: 'autoCompact() Fork 子 Agent 摘要', type: 'process', connections: [] },
    ],
  },
]

export const techEntries: TechEntry[] = [
  { id: 'typescript', name: 'TypeScript', category: 'language', description: '主要开发语言，strict 模式', usageDescription: '全部代码使用 TypeScript，Zod 做运行时验证', usedInModules: ['main', 'tools', 'services', 'hooks', 'utils'], tags: ['language', 'typing'] },
  { id: 'react', name: 'React', category: 'framework', description: 'UI 组件模型', usageDescription: '用于终端 UI 渲染（通过自定义 Ink fork）和 Hooks 模式', usedInModules: ['components', 'hooks', 'ink', 'screens', 'context'], tags: ['ui', 'components'] },
  { id: 'bun', name: 'Bun Runtime', category: 'tool', description: 'JavaScript/TypeScript 运行时', usageDescription: '项目运行时和打包器，提供 feature() 编译时特性', usedInModules: ['main', 'entrypoints'], tags: ['runtime', 'bundler'] },
  { id: 'zod', name: 'Zod v4', category: 'library', description: 'Schema 验证库', usageDescription: '工具输入验证、设置验证、消息类型验证', usedInModules: ['tools', 'utils', 'services'], tags: ['validation', 'schema'] },
  { id: 'ink', name: 'Ink (Custom Fork)', category: 'framework', description: 'React 终端 UI 框架', usageDescription: '自定义 fork 支持全屏渲染、鼠标/选择、搜索高亮', usedInModules: ['ink', 'components', 'screens'], tags: ['terminal', 'ui'] },
  { id: 'anthropic-sdk', name: 'Anthropic SDK', category: 'library', description: 'Anthropic API 客户端', usageDescription: '流式 API 调用、工具使用协议、消息格式化', usedInModules: ['services'], tags: ['ai', 'api'] },
  { id: 'mcp-sdk', name: 'MCP SDK', category: 'library', description: 'Model Context Protocol SDK', usageDescription: '外部工具集成、多传输协议支持', usedInModules: ['services', 'tools'], tags: ['protocol', 'tools'] },
  { id: 'commander', name: 'Commander.js', category: 'library', description: 'CLI 参数解析', usageDescription: '解析命令行参数和选项', usedInModules: ['main', 'entrypoints'], tags: ['cli'] },
  { id: 'growthbook', name: 'GrowthBook', category: 'library', description: 'Feature Flag 平台', usageDescription: '运行时特性标志控制', usedInModules: ['services'], tags: ['feature-flags'] },
  { id: 'opentelemetry', name: 'OpenTelemetry', category: 'library', description: '可观测性框架', usageDescription: '指标收集、追踪、性能监控', usedInModules: ['services', 'bootstrap'], tags: ['telemetry', 'monitoring'] },
  { id: 'yoga', name: 'Yoga', category: 'library', description: 'Flexbox 布局引擎', usageDescription: '终端 UI 的 Flexbox 布局计算', usedInModules: ['ink'], tags: ['layout'] },
  { id: 'lodash', name: 'lodash-es', category: 'library', description: '工具函数库', usageDescription: 'memoize、debounce 等通用函数', usedInModules: ['utils', 'main'], tags: ['utilities'] },
]

export const agentFramework: AgentFrameworkLayer[] = [
  {
    id: 'planner',
    name: '规划层',
    description: '目标分解、计划生成、验证与重规划',
    components: [
      { name: 'Goal Decomposer', description: '将复杂目标分解为子目标', sourceModule: 'main', sourceFile: 'query.ts' },
      { name: 'Plan Verifier', description: '验证计划可行性', sourceModule: 'tools', sourceFile: 'AgentTool/builtInAgents.ts' },
    ],
    sourcePattern: 'plan-mode + verification-agent',
  },
  {
    id: 'executor',
    name: '执行层',
    description: '工具调用、任务编排、并行/串行执行',
    components: [
      { name: 'Tool Runtime', description: '统一的工具执行运行时', sourceModule: 'main', sourceFile: 'Tool.ts' },
      { name: 'Task Orchestrator', description: '任务调度与并行控制', sourceModule: 'services', sourceFile: 'tools/toolOrchestration.ts' },
    ],
    sourcePattern: 'async-generator + strategy-pattern',
  },
  {
    id: 'memory',
    name: '记忆层',
    description: '分层记忆管理：短期（会话）、中期（项目）、长期（知识库）',
    components: [
      { name: 'Session Memory', description: '会话级记忆提取', sourceModule: 'services', sourceFile: 'SessionMemory/sessionMemory.ts' },
      { name: 'Project Memory', description: 'CLAUDE.md 层级记忆', sourceModule: 'main', sourceFile: 'context.ts' },
      { name: 'Team Memory', description: '跨 Agent 共享记忆', sourceModule: 'utils', sourceFile: 'teamMemoryOps.ts' },
    ],
    sourcePattern: 'memdir + hierarchical-storage',
  },
  {
    id: 'communication',
    name: '通信层',
    description: 'Agent 间消息传递、远程通信、Bridge 协议',
    components: [
      { name: 'Message Router', description: 'Agent 间消息路由', sourceModule: 'tools', sourceFile: 'SendMessageTool/' },
      { name: 'Bridge Protocol', description: '远程控制协议', sourceModule: 'bridge', sourceFile: 'types.ts' },
    ],
    sourcePattern: 'send-message + bridge-pattern',
  },
  {
    id: 'safety',
    name: '安全层',
    description: '权限控制、资源限制、错误恢复、审计追踪',
    components: [
      { name: 'Permission System', description: '渐进式权限模型', sourceModule: 'utils', sourceFile: 'permissions/' },
      { name: 'Compact Pipeline', description: '上下文压缩管线', sourceModule: 'services', sourceFile: 'compact/' },
    ],
    sourcePattern: 'graduated-autonomy + circuit-breaker',
  },
  {
    id: 'evolution',
    name: '自进化层（设计提案）',
    description: '学习、适应、Prompt 进化、行为优化',
    components: [
      { name: 'Prompt Tracker', description: '追踪 Prompt 有效性', sourceModule: 'services', sourceFile: 'analytics/' },
      { name: 'Pattern Learner', description: '从错误和成功中学习', sourceModule: 'utils', sourceFile: 'permissions/denialTracking.ts' },
    ],
    sourcePattern: 'telemetry + adaptive-behavior',
  },
]

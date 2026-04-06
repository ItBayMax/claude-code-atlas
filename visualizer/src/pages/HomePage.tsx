import { Link } from 'react-router-dom'
import { modules, moduleCategories } from '../data/modules'
import { patterns } from '../data/patterns'
import { relationships } from '../data/relationships'
import { ArrowRight, Boxes, GitBranch, ScanSearch, Network, Bot, BookOpen, FileCode, Layers, Zap } from 'lucide-react'

const totalFiles = modules.reduce((s, m) => s + m.fileCount, 0)
const totalModules = modules.length

export default function HomePage() {
  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-[#1e3a5f]/30 bg-gradient-to-br from-[#0a1628] via-[#0d1f3c] to-[#0a1628] p-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(0,212,255,0.08),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_rgba(168,85,247,0.06),transparent_50%)]" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center">
              <Layers className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                Claude Code Architecture Atlas
              </h1>
              <p className="text-gray-400 text-sm mt-1">源码架构学习地图 · 模块血缘族谱</p>
            </div>
          </div>
          <p className="text-gray-400 max-w-2xl leading-relaxed">
            深入解析 Anthropic Claude Code CLI 编码助手的完整源码架构。
            涵盖 <span className="text-cyan-400">{totalModules} 个模块</span>、<span className="text-cyan-400">{totalFiles}+ 文件</span>、
            <span className="text-cyan-400">{patterns.length} 种设计模式</span>，
            从宏观架构到微观实现，层层穿透。
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: '总文件数', value: totalFiles.toLocaleString(), icon: FileCode, color: 'cyan' },
          { label: '模块数', value: totalModules.toString(), icon: Boxes, color: 'purple' },
          { label: '设计模式', value: patterns.length.toString(), icon: Zap, color: 'amber' },
          { label: '模块关系', value: relationships.length.toString(), icon: Network, color: 'green' },
        ].map(stat => (
          <div key={stat.label} className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] p-5 hover:border-cyan-500/30 transition-colors">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                stat.color === 'cyan' ? 'bg-cyan-500/10 text-cyan-400' :
                stat.color === 'purple' ? 'bg-purple-500/10 text-purple-400' :
                stat.color === 'amber' ? 'bg-amber-500/10 text-amber-400' :
                'bg-green-500/10 text-green-400'
              }`}>
                <stat.icon size={20} />
              </div>
              <div>
                <div className="text-2xl font-bold text-white">{stat.value}</div>
                <div className="text-xs text-gray-500">{stat.label}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { path: '/modules', title: '模块浏览器', desc: `浏览 ${totalModules} 个模块的详细信息、文件结构和依赖关系`, icon: Boxes, gradient: 'from-orange-500/20 to-orange-600/5', border: 'border-orange-500/20 hover:border-orange-500/40' },
          { path: '/lineage', title: '族谱血缘图', desc: '交互式模块族谱，展示模块间的继承、依赖和组合关系', icon: GitBranch, gradient: 'from-cyan-500/20 to-cyan-600/5', border: 'border-cyan-500/20 hover:border-cyan-500/40' },
          { path: '/patterns', title: '设计模式地图', desc: `${patterns.length} 种设计模式在代码库中的分布与应用`, icon: ScanSearch, gradient: 'from-purple-500/20 to-purple-600/5', border: 'border-purple-500/20 hover:border-purple-500/40' },
          { path: '/dataflow', title: '数据流可视化', desc: '用户查询、工具执行、Agent 生成的完整数据流', icon: Network, gradient: 'from-green-500/20 to-green-600/5', border: 'border-green-500/20 hover:border-green-500/40' },
          { path: '/agent-framework', title: 'Agent 框架设计', desc: '基于源码模式的自主进化 Agent 框架架构提案', icon: Bot, gradient: 'from-blue-500/20 to-blue-600/5', border: 'border-blue-500/20 hover:border-blue-500/40' },
          { path: '/knowledge', title: '技术栈知识库', desc: 'React、TypeScript、Ink、Zod 等 12 项核心技术', icon: BookOpen, gradient: 'from-pink-500/20 to-pink-600/5', border: 'border-pink-500/20 hover:border-pink-500/40' },
        ].map(card => (
          <Link
            key={card.path}
            to={card.path}
            className={`group rounded-xl border bg-gradient-to-br p-6 transition-all duration-300 ${card.gradient} ${card.border}`}
          >
            <card.icon size={28} className="text-gray-400 group-hover:text-white transition-colors mb-3" />
            <h3 className="text-lg font-semibold text-white mb-2">{card.title}</h3>
            <p className="text-sm text-gray-400 leading-relaxed">{card.desc}</p>
            <div className="flex items-center gap-1 mt-4 text-xs text-gray-500 group-hover:text-cyan-400 transition-colors">
              <span>探索</span>
              <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        ))}
      </div>

      {/* Architecture Layers */}
      <div className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] p-6">
        <h2 className="text-lg font-semibold text-white mb-6">分层架构</h2>
        <div className="space-y-2">
          {[
            { name: '入口层', modules: ['main.tsx', 'entrypoints', 'cli'], color: '#84cc16', fileCount: 28 },
            { name: 'UI 层', modules: ['screens', 'components', 'ink', 'hooks', 'vim', 'keybindings'], color: '#d946ef', fileCount: 596 },
            { name: '工具/命令层', modules: ['tools', 'commands', 'skills'], color: '#f97316', fileCount: 411 },
            { name: '服务层', modules: ['services', 'bridge', 'coordinator', 'remote'], color: '#22c55e', fileCount: 168 },
            { name: '状态层', modules: ['state', 'bootstrap', 'context', 'types'], color: '#ec4899', fileCount: 19 },
            { name: '基础设施层', modules: ['utils', 'constants', 'migrations', 'plugins', 'memdir', 'tasks'], color: '#06b6d4', fileCount: 613 },
          ].map(layer => (
            <div key={layer.name} className="flex items-center gap-4 group">
              <div className="w-24 text-right text-xs text-gray-500 flex-shrink-0">{layer.name}</div>
              <div
                className="h-8 rounded-lg flex items-center px-3 transition-all duration-300 group-hover:brightness-125"
                style={{
                  width: `${Math.max((layer.fileCount / totalFiles) * 100, 5)}%`,
                  backgroundColor: layer.color + '20',
                  borderLeft: `3px solid ${layer.color}`,
                }}
              >
                <span className="text-[10px] text-gray-400 whitespace-nowrap">
                  {layer.modules.join(' · ')}
                </span>
              </div>
              <span className="text-xs text-gray-600">{layer.fileCount}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Module Categories */}
      <div className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] p-6">
        <h2 className="text-lg font-semibold text-white mb-4">模块分类</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {moduleCategories.map(cat => {
            const catModules = modules.filter(m => m.category === cat.id)
            return (
              <Link
                key={cat.id}
                to={`/modules?category=${cat.id}`}
                className="rounded-lg border border-[#1e3a5f]/20 p-4 hover:border-opacity-50 transition-colors"
                style={{ borderColor: cat.color + '30' }}
              >
                <div className="w-3 h-3 rounded-full mb-2" style={{ backgroundColor: cat.color }} />
                <div className="text-sm font-medium text-white">{cat.name}</div>
                <div className="text-xs text-gray-500 mt-1">{catModules.length} 模块</div>
                <div className="text-[10px] text-gray-600">{catModules.reduce((s, m) => s + m.fileCount, 0)} 文件</div>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}

import { agentFramework } from '../data/relationships'
import { modules } from '../data/modules'
import { Bot, Layers, ArrowRight } from 'lucide-react'

const layerIcons = ['🎯', '⚙️', '🧠', '📡', '🛡️', '🧬']

export default function AgentDesignPage() {
  const moduleMap = new Map(modules.map(m => [m.id, m]))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">Agent 框架设计</h1>
        <p className="text-gray-400 text-sm">Claude Code 的多层级 Agent 架构，从规划到自进化的完整设计</p>
      </div>

      {/* Architecture Overview */}
      <div className="bg-gradient-to-br from-[#0d1117] to-[#0a0f1a] border border-[#1e3a5f]/30 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <Bot size={20} className="text-cyan-400" />
          <h2 className="text-lg font-semibold text-white">六层架构模型</h2>
        </div>
        <p className="text-sm text-gray-400 mb-4">
          Agent 系统采用分层架构设计，每一层都有明确的职责和通信协议。从上到下分别是：规划层 → 执行层 → 记忆层 → 通信层 → 安全层 → 自进化层。
        </p>

        {/* Layer diagram */}
        <div className="space-y-2">
          {agentFramework.map((layer, idx) => {
            const colors = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#d946ef']
            const color = colors[idx % colors.length]
            return (
              <div
                key={layer.id}
                className="flex items-center gap-3 px-4 py-3 rounded-lg border transition-all duration-200 hover:shadow-lg"
                style={{
                  backgroundColor: color + '08',
                  borderColor: color + '30',
                }}
              >
                <span className="text-lg">{layerIcons[idx]}</span>
                <div className="w-1 h-8 rounded-full" style={{ backgroundColor: color }} />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-white">{layer.name}</span>
                    <span className="text-[10px] text-gray-500">Layer {idx + 1}</span>
                  </div>
                  <p className="text-xs text-gray-400">{layer.description}</p>
                </div>
                <div className="flex gap-1.5">
                  {layer.components.map(comp => (
                    <span
                      key={comp.name}
                      className="text-[10px] px-2 py-0.5 rounded"
                      style={{ backgroundColor: color + '15', color: color }}
                    >
                      {comp.name}
                    </span>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Detailed Layers */}
      <div className="space-y-4">
        {agentFramework.map((layer, idx) => {
          const colors = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#d946ef']
          const color = colors[idx % colors.length]

          return (
            <div
              key={layer.id}
              className="bg-[#0d1117] border rounded-xl overflow-hidden"
              style={{ borderColor: color + '30' }}
            >
              {/* Layer Header */}
              <div className="px-5 py-4 border-b" style={{ borderColor: color + '20', backgroundColor: color + '08' }}>
                <div className="flex items-center gap-3">
                  <span className="text-xl">{layerIcons[idx]}</span>
                  <div>
                    <h3 className="text-white font-semibold">{layer.name}</h3>
                    <p className="text-xs text-gray-400">{layer.description}</p>
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    <Layers size={14} className="text-gray-500" />
                    <span className="text-[10px] text-gray-500">
                      {layer.components.length} 组件 · 模式: <code className="text-cyan-400/70">{layer.sourcePattern}</code>
                    </span>
                  </div>
                </div>
              </div>

              {/* Components */}
              <div className="p-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {layer.components.map(comp => {
                    const mod = moduleMap.get(comp.sourceModule)
                    return (
                      <div
                        key={comp.name}
                        className="bg-[#0a0a15] border border-[#1a1a2e] rounded-lg p-4 hover:border-[#2a2a4a] transition-colors"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                          <h4 className="text-sm font-medium text-white">{comp.name}</h4>
                        </div>
                        <p className="text-xs text-gray-400 mb-3">{comp.description}</p>
                        <div className="flex items-center gap-2 text-[10px]">
                          {mod && (
                            <a
                              href={`/modules/${mod.id}`}
                              className="px-2 py-0.5 rounded"
                              style={{ backgroundColor: mod.color + '15', color: mod.color, border: `1px solid ${mod.color}30` }}
                            >
                              {mod.name}
                            </a>
                          )}
                          <ArrowRight size={10} className="text-gray-600" />
                          <code className="text-gray-500">{comp.sourceFile}</code>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

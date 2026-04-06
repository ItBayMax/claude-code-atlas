import { useState } from 'react'
import { dataFlows } from '../data/relationships'
import { modules } from '../data/modules'
import { Network, ChevronDown, ChevronRight, List, GitBranch } from 'lucide-react'
import DataFlowDiagram from '../components/visualization/DataFlowDiagram'

type ViewMode = 'diagram' | 'list'

const stepTypeStyles: Record<string, { bg: string; border: string; icon: string }> = {
  input: { bg: '#3b82f615', border: '#3b82f640', icon: '📥' },
  process: { bg: '#22c55e15', border: '#22c55e40', icon: '⚙️' },
  output: { bg: '#f59e0b15', border: '#f59e0b40', icon: '📤' },
  decision: { bg: '#ef444415', border: '#ef444440', icon: '🔀' },
  storage: { bg: '#8b5cf615', border: '#8b5cf640', icon: '💾' },
}

const stepTypeNames: Record<string, string> = {
  input: '输入',
  process: '处理',
  output: '输出',
  decision: '决策',
  storage: '存储',
}

export default function DataFlowPage() {
  const [selectedFlow, setSelectedFlow] = useState<string>(dataFlows[0].id)
  const [expandedStep, setExpandedStep] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('diagram')
  const [diagramSelectedStep, setDiagramSelectedStep] = useState<string | null>(null)

  const flow = dataFlows.find(f => f.id === selectedFlow)!
  const moduleMap = new Map(modules.map(m => [m.id, m]))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">数据流可视化</h1>
          <p className="text-gray-400 text-sm">追踪数据从输入到输出的完整流动路径</p>
        </div>
        {/* View mode toggle */}
        <div className="flex items-center gap-1 bg-[#0d1117] border border-[#1e3a5f]/30 rounded-lg p-1">
          <button
            onClick={() => setViewMode('diagram')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs transition-colors ${
              viewMode === 'diagram' ? 'bg-cyan-500/10 text-cyan-400' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <GitBranch size={12} /> 流程图
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs transition-colors ${
              viewMode === 'list' ? 'bg-cyan-500/10 text-cyan-400' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <List size={12} /> 列表
          </button>
        </div>
      </div>

      {/* Flow Selector */}
      <div className="flex gap-3">
        {dataFlows.map(df => (
          <button
            key={df.id}
            onClick={() => { setSelectedFlow(df.id); setExpandedStep(null); setDiagramSelectedStep(null) }}
            className={`px-4 py-2.5 rounded-xl text-sm transition-all duration-200 border ${
              selectedFlow === df.id
                ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 shadow-lg shadow-cyan-500/5'
                : 'bg-[#0d1117] text-gray-400 border-[#1e3a5f]/30 hover:border-[#1e3a5f]/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <Network size={14} />
              <span>{df.name}</span>
            </div>
            <div className="text-[10px] text-gray-500 mt-0.5">{df.steps.length} 个步骤</div>
          </button>
        ))}
      </div>

      {/* Flow Description */}
      <div className="bg-[#0d1117] border border-[#1e3a5f]/30 rounded-xl p-4">
        <p className="text-sm text-gray-300">{flow.description}</p>
      </div>

      {/* Diagram View */}
      {viewMode === 'diagram' && (
        <div className="bg-[#0d1117] border border-[#1e3a5f]/30 rounded-xl p-6">
          <DataFlowDiagram
            flow={flow}
            onStepClick={setDiagramSelectedStep}
            selectedStepId={diagramSelectedStep}
          />
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {flow.steps.map((step, idx) => {
            const styles = stepTypeStyles[step.type]
            const mod = moduleMap.get(step.moduleId)
            const isExpanded = expandedStep === step.id
            const hasConnections = step.connections.length > 0

            return (
              <div key={step.id}>
                {/* Step Card */}
                <div
                  className="relative bg-[#0d1117] rounded-xl overflow-hidden border transition-all duration-200 hover:shadow-lg cursor-pointer"
                  style={{ borderColor: styles.border }}
                  onClick={() => setExpandedStep(isExpanded ? null : step.id)}
                >
                  <div className="flex items-stretch">
                    {/* Step number & icon */}
                    <div
                      className="w-16 flex flex-col items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: styles.bg }}
                    >
                      <div className="text-lg mb-0.5">{styles.icon}</div>
                      <div className="text-[10px] text-gray-500">#{idx + 1}</div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 p-4">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-white font-medium text-sm">{step.label}</h3>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: styles.bg, color: styles.border.replace('40', ''), border: `1px solid ${styles.border}` }}
                        >
                          {stepTypeNames[step.type]}
                        </span>
                        {mod && (
                          <a
                            href={`/modules/${mod.id}`}
                            className="text-[10px] px-2 py-0.5 rounded-md"
                            style={{ backgroundColor: mod.color + '15', color: mod.color, border: `1px solid ${mod.color}30` }}
                            onClick={e => e.stopPropagation()}
                          >
                            {mod.name}
                          </a>
                        )}
                        {hasConnections && (
                          <div className="ml-auto text-gray-600">
                            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-gray-400">{step.description}</p>
                    </div>
                  </div>

                  {/* Expanded: Connections */}
                  {isExpanded && (
                    <div className="border-t border-[#1e3a5f]/20 p-4 bg-[#0a0a15]">
                      <h4 className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">下游连接</h4>
                      {step.connections.length === 0 ? (
                        <p className="text-xs text-gray-600">终端节点</p>
                      ) : (
                        <div className="flex gap-2">
                          {step.connections.map(connId => {
                            const connStep = flow.steps.find(s => s.id === connId)
                            if (!connStep) return null
                            const connStyles = stepTypeStyles[connStep.type]
                            return (
                              <div
                                key={connId}
                                className="px-3 py-2 rounded-lg text-xs"
                                style={{ backgroundColor: connStyles.bg, border: `1px solid ${connStyles.border}` }}
                              >
                                <span className="text-gray-300">{connStep.label}</span>
                                <span className="text-gray-500 ml-2">({stepTypeNames[connStep.type]})</span>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Connector arrow */}
                {idx < flow.steps.length - 1 && (
                  <div className="flex justify-center py-1">
                    <div className="w-px h-4 bg-gradient-to-b from-[#1e3a5f]/50 to-transparent" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

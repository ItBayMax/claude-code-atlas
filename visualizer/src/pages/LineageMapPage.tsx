import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { relationships } from '../data/relationships'
import { modules } from '../data/modules'
import { GitBranch, ArrowRight, ArrowLeft, ExternalLink } from 'lucide-react'

const relTypeColors: Record<string, string> = {
  depends: '#3b82f6',
  calls: '#22c55e',
  'data-flow': '#f59e0b',
  spawns: '#ef4444',
  manages: '#8b5cf6',
  renders: '#d946ef',
}

const relTypeNames: Record<string, string> = {
  depends: '依赖',
  calls: '调用',
  'data-flow': '数据流',
  spawns: '生成',
  manages: '管理',
  renders: '渲染',
}

export default function LineageMapPage() {
  const [selectedModule, setSelectedModule] = useState<string | null>(null)
  const [filterType, setFilterType] = useState<string | null>(null)

  const moduleMap = useMemo(() => {
    const map = new Map<string, typeof modules[0]>()
    modules.forEach(m => map.set(m.id, m))
    return map
  }, [])

  const filteredRels = useMemo(() => {
    return relationships.filter(r => {
      if (filterType && r.type !== filterType) return false
      if (selectedModule && r.from !== selectedModule && r.to !== selectedModule) return false
      return true
    })
  }, [selectedModule, filterType])

  // Build adjacency data for selected module
  const selectedData = useMemo(() => {
    if (!selectedModule) return null
    const incoming = relationships.filter(r => r.to === selectedModule)
    const outgoing = relationships.filter(r => r.from === selectedModule)
    return { incoming, outgoing }
  }, [selectedModule])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">模块族谱血缘图</h1>
        <p className="text-gray-400 text-sm">模块间的 {relationships.length} 条依赖/调用/生成关系</p>
      </div>

      <div className="flex gap-6">
        {/* Left: Module list */}
        <div className="w-64 flex-shrink-0 space-y-2">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">选择模块</div>
          <button
            onClick={() => setSelectedModule(null)}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
              !selectedModule ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-gray-400 hover:bg-white/5'
            }`}
          >
            全部关系
          </button>
          <div className="space-y-0.5 max-h-[60vh] overflow-y-auto">
            {modules.filter(m => relationships.some(r => r.from === m.id || r.to === m.id)).map(m => (
              <button
                key={m.id}
                onClick={() => setSelectedModule(selectedModule === m.id ? null : m.id)}
                className={`w-full text-left flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-colors ${
                  selectedModule === m.id
                    ? 'bg-white/10 text-white'
                    : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                }`}
              >
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: m.color }} />
                <span className="truncate">{m.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Relationship graph */}
        <div className="flex-1 space-y-4">
          {/* Type filters */}
          <div className="flex gap-2 flex-wrap">
            {Object.entries(relTypeNames).map(([type, name]) => {
              const count = selectedModule
                ? relationships.filter(r => (r.from === selectedModule || r.to === selectedModule) && r.type === type).length
                : relationships.filter(r => r.type === type).length
              if (count === 0) return null
              return (
                <button
                  key={type}
                  onClick={() => setFilterType(filterType === type ? null : type)}
                  className={`px-3 py-1.5 rounded-lg text-xs transition-colors border ${
                    filterType === type
                      ? 'text-white'
                      : 'bg-[#1a1a2e] text-gray-400 border-[#2a2a4a] hover:border-gray-600'
                  }`}
                  style={filterType === type ? {
                    backgroundColor: relTypeColors[type] + '20',
                    borderColor: relTypeColors[type] + '50',
                  } : {}}
                >
                  <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: relTypeColors[type] }} />
                  {name} ({count})
                </button>
              )
            })}
          </div>

          {/* Module detail card */}
          {selectedData && selectedModule && (
            <div className="bg-[#0d1117] border border-[#1e3a5f]/30 rounded-xl p-4">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-4 h-4 rounded-full" style={{ backgroundColor: moduleMap.get(selectedModule)?.color }} />
                <h3 className="text-white font-semibold">{moduleMap.get(selectedModule)?.name}</h3>
                <span className="text-xs text-gray-500">{moduleMap.get(selectedModule)?.path}</span>
                <Link to={`/modules/${selectedModule}`} className="ml-auto text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors">
                  查看详情 <ExternalLink size={10} />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Incoming */}
                <div>
                  <h4 className="text-xs font-semibold text-blue-400 mb-2 flex items-center gap-1">
                    <ArrowLeft size={12} /> 被依赖 ({selectedData.incoming.length})
                  </h4>
                  {selectedData.incoming.length === 0 ? (
                    <p className="text-xs text-gray-600">无上游依赖</p>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedData.incoming.map((r, i) => (
                        <Link
                          key={i}
                          to={`/modules/${r.from}`}
                          onClick={() => setSelectedModule(r.from)}
                          className="flex items-center gap-2 px-2 py-1.5 bg-blue-500/5 rounded-lg hover:bg-blue-500/10 transition-colors cursor-pointer"
                        >
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: moduleMap.get(r.from)?.color || '#666' }} />
                          <span className="text-xs text-gray-300">{moduleMap.get(r.from)?.name || r.from}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ backgroundColor: relTypeColors[r.type] + '20', color: relTypeColors[r.type] }}>
                            {r.label}
                          </span>
                          <ExternalLink size={10} className="text-gray-600 ml-auto" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* Outgoing */}
                <div>
                  <h4 className="text-xs font-semibold text-green-400 mb-2 flex items-center gap-1">
                    <ArrowRight size={12} /> 依赖 ({selectedData.outgoing.length})
                  </h4>
                  {selectedData.outgoing.length === 0 ? (
                    <p className="text-xs text-gray-600">无下游依赖</p>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedData.outgoing.map((r, i) => (
                        <Link
                          key={i}
                          to={`/modules/${r.to}`}
                          onClick={() => setSelectedModule(r.to)}
                          className="flex items-center gap-2 px-2 py-1.5 bg-green-500/5 rounded-lg hover:bg-green-500/10 transition-colors cursor-pointer"
                        >
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: moduleMap.get(r.to)?.color || '#666' }} />
                          <span className="text-xs text-gray-300">{moduleMap.get(r.to)?.name || r.to}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ backgroundColor: relTypeColors[r.type] + '20', color: relTypeColors[r.type] }}>
                            {r.label}
                          </span>
                          <ExternalLink size={10} className="text-gray-600 ml-auto" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* All relationships list */}
          <div className="bg-[#0d1117] border border-[#1e3a5f]/30 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1e3a5f]/30 flex items-center justify-between">
              <span className="text-sm text-gray-400">关系列表 ({filteredRels.length})</span>
              <GitBranch size={14} className="text-gray-600" />
            </div>
            <div className="divide-y divide-[#1e3a5f]/20">
              {filteredRels.map((r, i) => {
                const fromModule = moduleMap.get(r.from)
                const toModule = moduleMap.get(r.to)
                return (
                  <div
                    key={i}
                    className="px-4 py-3 flex items-center gap-3 hover:bg-white/[0.02] transition-colors"
                  >
                    {/* From */}
                    <Link
                      to={`/modules/${r.from}`}
                      onClick={() => setSelectedModule(r.from)}
                      className="flex items-center gap-1.5 min-w-0 hover:text-cyan-400 transition-colors"
                    >
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: fromModule?.color || '#666' }} />
                      <span className="text-xs text-gray-300 truncate">{fromModule?.name || r.from}</span>
                    </Link>

                    {/* Arrow */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <div className="h-px w-6" style={{ backgroundColor: relTypeColors[r.type] + '40' }} />
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: relTypeColors[r.type] + '15', color: relTypeColors[r.type] }}
                      >
                        {r.label}
                      </span>
                      <div className="h-px w-6" style={{ backgroundColor: relTypeColors[r.type] + '40' }} />
                    </div>

                    {/* To */}
                    <Link
                      to={`/modules/${r.to}`}
                      onClick={() => setSelectedModule(r.to)}
                      className="flex items-center gap-1.5 min-w-0 hover:text-cyan-400 transition-colors"
                    >
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: toModule?.color || '#666' }} />
                      <span className="text-xs text-gray-300 truncate">{toModule?.name || r.to}</span>
                    </Link>

                    {/* Description */}
                    <span className="text-[11px] text-gray-600 ml-auto hidden lg:block">{r.description}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

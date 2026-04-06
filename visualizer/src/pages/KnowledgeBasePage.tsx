import { useState, useMemo } from 'react'
import { techEntries } from '../data/relationships'
import { modules } from '../data/modules'
import { Search, BookOpen, Code2, Wrench, Layers, Cpu, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'

const categoryConfig: Record<string, { label: string; icon: typeof Code2; color: string }> = {
  language: { label: '编程语言', icon: Code2, color: '#3178c6' },
  framework: { label: '框架', icon: Layers, color: '#61dafb' },
  library: { label: '库', icon: BookOpen, color: '#68a063' },
  tool: { label: '工具', icon: Wrench, color: '#f59e0b' },
  protocol: { label: '协议', icon: Cpu, color: '#8b5cf6' },
}

export default function KnowledgeBasePage() {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    let result = techEntries
    if (activeCategory) {
      result = result.filter(e => e.category === activeCategory)
    }
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(e =>
        e.name.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.usageDescription.toLowerCase().includes(q) ||
        e.tags.some(t => t.toLowerCase().includes(q))
      )
    }
    return result
  }, [search, activeCategory])

  const grouped: Record<string, number> = {}
  for (const entry of techEntries) {
    grouped[entry.category] = (grouped[entry.category] || 0) + 1
  }
  const categoryKeys = Object.keys(grouped)

  const getModuleNames = (ids: string[]) => {
    return ids.map(id => {
      const m = modules.find(mod => mod.id === id)
      return m ? m.name : id
    })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <BookOpen className="text-cyan-400" size={28} />
          技术栈知识库
        </h1>
        <p className="text-gray-400 mt-1">Claude Code 使用的全部技术和依赖</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#0d1117] rounded-lg p-3 border border-[#1e3a5f]/30">
          <div className="text-2xl font-bold text-cyan-400">{techEntries.length}</div>
          <div className="text-xs text-gray-500">技术总数</div>
        </div>
        {categoryKeys.map(cat => {
          const cfg = categoryConfig[cat]
          return (
            <div key={cat} className="bg-[#0d1117] rounded-lg p-3 border border-[#1e3a5f]/30">
              <div className="text-2xl font-bold" style={{ color: cfg?.color || '#999' }}>{grouped[cat]}</div>
              <div className="text-xs text-gray-500">{cfg?.label || cat}</div>
            </div>
          )
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="搜索技术、标签..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-[#0d1117] border border-[#1e3a5f]/30 rounded-lg text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setActiveCategory('')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeCategory === '' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' : 'bg-[#0d1117] text-gray-400 border border-[#1e3a5f]/30 hover:text-gray-200'
            }`}
          >
            全部 ({techEntries.length})
          </button>
          {categoryKeys.map(cat => {
            const cfg = categoryConfig[cat]
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(activeCategory === cat ? '' : cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  activeCategory === cat ? 'border' : 'bg-[#0d1117] text-gray-400 border border-[#1e3a5f]/30 hover:text-gray-200'
                }`}
                style={activeCategory === cat ? { borderColor: cfg?.color || '#999', color: cfg?.color || '#999', backgroundColor: `${cfg?.color || '#999'}20` } : {}}
              >
                {cfg && <cfg.icon size={12} />}
                {cfg?.label || cat} ({grouped[cat]})
              </button>
            )
          })}
        </div>
      </div>

      {/* Tech Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map(entry => {
          const cfg = categoryConfig[entry.category]
          const isExpanded = expandedId === entry.id
          return (
            <div
              key={entry.id}
              className="bg-[#0d1117] rounded-lg border border-[#1e3a5f]/30 overflow-hidden hover:border-[#1e3a5f]/60 transition-colors"
            >
              {/* Card Header */}
              <button
                onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                className="w-full p-4 flex items-start gap-3 text-left"
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${cfg?.color || '#999'}20` }}
                >
                  {cfg && <cfg.icon size={20} style={{ color: cfg.color }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-white text-sm">{entry.name}</h3>
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                      style={{ backgroundColor: `${cfg?.color || '#999'}20`, color: cfg?.color || '#999' }}
                    >
                      {cfg?.label || entry.category}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1 line-clamp-2">{entry.description}</p>
                </div>
                {isExpanded ? (
                  <ChevronUp size={16} className="text-gray-500 flex-shrink-0 mt-1" />
                ) : (
                  <ChevronDown size={16} className="text-gray-500 flex-shrink-0 mt-1" />
                )}
              </button>

              {/* Expanded Content */}
              {isExpanded && (
                <div className="px-4 pb-4 space-y-3 border-t border-[#1e3a5f]/20 pt-3">
                  {/* Usage */}
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-gray-600 mb-1">使用说明</div>
                    <p className="text-xs text-gray-300 leading-relaxed">{entry.usageDescription}</p>
                  </div>

                  {/* Used in Modules */}
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-gray-600 mb-1.5">使用模块</div>
                    <div className="flex flex-wrap gap-1.5">
                      {getModuleNames(entry.usedInModules).map((name, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                        >
                          <ExternalLink size={8} />
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Tags */}
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-gray-600 mb-1.5">标签</div>
                    <div className="flex flex-wrap gap-1.5">
                      {entry.tags.map(tag => (
                        <span
                          key={tag}
                          className="text-[10px] px-2 py-0.5 rounded bg-gray-800 text-gray-400"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12 text-gray-600">
          <BookOpen size={48} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">未找到匹配的技术</p>
        </div>
      )}
    </div>
  )
}

import { useState } from 'react'
import { patterns, patternCategories } from '../data/patterns'
import { modules } from '../data/modules'
import { Search, Filter } from 'lucide-react'

const typeColors: Record<string, string> = {
  creational: '#22c55e',
  structural: '#3b82f6',
  behavioral: '#f59e0b',
  architectural: '#ef4444',
  react: '#8b5cf6',
}

const typeNames: Record<string, string> = {
  creational: '创建型',
  structural: '结构型',
  behavioral: '行为型',
  architectural: '架构型',
  react: 'React 模式',
}

export default function PatternMapPage() {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [expandedPattern, setExpandedPattern] = useState<string | null>(null)

  const filtered = patterns.filter(p => {
    const matchSearch = !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.nameCn.includes(search) ||
      p.description.includes(search)
    const matchCategory = !selectedCategory || p.category === selectedCategory
    return matchSearch && matchCategory
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">设计模式图谱</h1>
        <p className="text-gray-400 text-sm">Claude Code 中使用的 {patterns.length} 种设计模式及其在模块中的分布</p>
      </div>

      {/* Search & Filter */}
      <div className="flex gap-4 items-center">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索模式名称或描述..."
            className="w-full pl-10 pr-4 py-2 bg-[#1a1a2e] border border-[#2a2a4a] rounded-lg text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:border-cyan-500/50"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${
              !selectedCategory ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' : 'bg-[#1a1a2e] text-gray-400 border border-[#2a2a4a] hover:border-gray-600'
            }`}
          >
            <Filter size={12} className="inline mr-1" />
            全部
          </button>
          {patternCategories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${
                selectedCategory === cat.id
                  ? 'border text-white'
                  : 'bg-[#1a1a2e] text-gray-400 border border-[#2a2a4a] hover:border-gray-600'
              }`}
              style={selectedCategory === cat.id ? { borderColor: cat.color + '60', backgroundColor: cat.color + '20' } : {}}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Pattern Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map(pattern => {
          const isExpanded = expandedPattern === pattern.id
          const relatedModules = modules.filter(m => m.designPatterns.includes(pattern.id))

          return (
            <div
              key={pattern.id}
              className="bg-[#0d1117] border border-[#1e3a5f]/30 rounded-xl overflow-hidden transition-all duration-300 hover:border-[#1e3a5f]/60"
            >
              {/* Card Header */}
              <div
                className="p-4 cursor-pointer"
                onClick={() => setExpandedPattern(isExpanded ? null : pattern.id)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: typeColors[pattern.category] }}
                    />
                    <h3 className="text-white font-medium">{pattern.name}</h3>
                    <span className="text-xs text-gray-500">{pattern.nameCn}</span>
                  </div>
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: typeColors[pattern.category] + '20',
                      color: typeColors[pattern.category],
                    }}
                  >
                    {typeNames[pattern.category]}
                  </span>
                </div>
                <p className="text-sm text-gray-400 line-clamp-2">{pattern.description}</p>

                {/* Module tags */}
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {relatedModules.map(m => (
                    <a
                      key={m.id}
                      href={`/modules/${m.id}`}
                      className="text-[10px] px-2 py-0.5 rounded-md transition-colors"
                      style={{
                        backgroundColor: m.color + '15',
                        color: m.color,
                        border: `1px solid ${m.color}30`,
                      }}
                      onClick={e => e.stopPropagation()}
                    >
                      {m.name}
                    </a>
                  ))}
                </div>
              </div>

              {/* Expanded Content */}
              {isExpanded && (
                <div className="border-t border-[#1e3a5f]/30 p-4 space-y-3">
                  <div>
                    <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">实现细节</h4>
                    <p className="text-sm text-gray-300">{pattern.implementation}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">源文件</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {pattern.sourceFiles.map(f => (
                        <code key={f} className="text-[11px] px-2 py-0.5 bg-[#1a1a2e] rounded text-cyan-300/80">{f}</code>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-5 gap-3">
        {patternCategories.map(cat => {
          const count = patterns.filter(p => p.category === cat.id).length
          return (
            <div key={cat.id} className="bg-[#0d1117] border border-[#1e3a5f]/30 rounded-lg p-3 text-center">
              <div className="text-xl font-bold" style={{ color: cat.color }}>{count}</div>
              <div className="text-[10px] text-gray-500 mt-1">{cat.name}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

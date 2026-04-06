import { useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { modules, moduleCategories } from '../data/modules'
import { Search, ChevronRight, FileCode, Layers } from 'lucide-react'

export default function ModuleExplorerPage() {
  const [searchParams] = useSearchParams()
  const categoryFilter = searchParams.get('category') || ''
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    let result = modules
    if (categoryFilter) {
      result = result.filter(m => m.category === categoryFilter)
    }
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(m =>
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q)
      )
    }
    return result
  }, [categoryFilter, search])

  const totalFiles = filtered.reduce((s, m) => s + m.fileCount, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">模块浏览器</h1>
          <p className="text-sm text-gray-400 mt-1">
            {filtered.length} 模块 · {totalFiles} 文件
          </p>
        </div>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="搜索模块..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[#0d1117] border border-[#1e3a5f]/30 rounded-lg text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <Link
            to="/modules"
            className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${
              !categoryFilter ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30' : 'text-gray-500 hover:text-gray-300 border border-transparent'
            }`}
          >
            全部
          </Link>
          {moduleCategories.map(cat => (
            <Link
              key={cat.id}
              to={`/modules?category=${cat.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${
                categoryFilter === cat.id
                  ? 'border'
                  : 'text-gray-500 hover:text-gray-300 border border-transparent hover:border-gray-700'
              }`}
              style={categoryFilter === cat.id ? { backgroundColor: cat.color + '10', color: cat.color, borderColor: cat.color + '30' } : {}}
            >
              {cat.name}
            </Link>
          ))}
        </div>
      </div>

      {/* Module Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(m => (
          <Link
            key={m.id}
            to={`/modules/${m.id}`}
            className="group rounded-xl border border-[#1e3a5f]/20 bg-[#0d1117] p-5 hover:border-cyan-500/30 transition-all duration-300"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-xs"
                  style={{ backgroundColor: m.color + '20', color: m.color }}
                >
                  {m.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-semibold text-white group-hover:text-cyan-400 transition-colors">{m.name}</h3>
                  <span className="text-[10px] text-gray-600 font-mono">{m.path}</span>
                </div>
              </div>
              <ChevronRight size={16} className="text-gray-600 group-hover:text-cyan-400 group-hover:translate-x-1 transition-all mt-1" />
            </div>
            <p className="text-xs text-gray-400 line-clamp-2 mb-3">{m.description}</p>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1"><FileCode size={12} /> {m.fileCount} 文件</span>
              <span className="flex items-center gap-1"><Layers size={12} /> {m.subModules.length} 子模块</span>
              {m.designPatterns.length > 0 && (
                <span className="flex items-center gap-1">{m.designPatterns.length} 模式</span>
              )}
            </div>
            {/* Sub-module pills */}
            {m.subModules.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-3">
                {m.subModules.slice(0, 5).map(sm => (
                  <span
                    key={sm.name}
                    className="px-2 py-0.5 rounded text-[10px] text-gray-500 bg-white/5"
                  >
                    {sm.name}
                  </span>
                ))}
                {m.subModules.length > 5 && (
                  <span className="px-2 py-0.5 rounded text-[10px] text-gray-600">
                    +{m.subModules.length - 5} 更多
                  </span>
                )}
              </div>
            )}
          </Link>
        ))}
      </div>
    </div>
  )
}

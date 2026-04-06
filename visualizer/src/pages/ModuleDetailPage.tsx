import { useState, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { modules } from '../data/modules'
import { relationships } from '../data/relationships'
import { getSnippetForPath } from '../data/codeSnippets'
import CodeViewer from '../components/modules/CodeViewer'
import DirectoryTree from '../components/files/DirectoryTree'
import { useSrcConfig } from '../hooks/useSrcConfig'
import { ArrowLeft, FileCode, GitBranch, Layers, Box, Eye, FolderTree, ChevronDown, ChevronRight, Settings } from 'lucide-react'
import type { CodeTab } from '../components/modules/CodeViewer'
import { stripSrcPrefix } from '../utils/fileUtils'

export default function ModuleDetailPage() {
  const { id } = useParams<{ id: string }>()
  const mod = modules.find(m => m.id === id)
  const { isSrcConfigured, config } = useSrcConfig()
  const [openTabs, setOpenTabs] = useState<CodeTab[]>([])
  const [activeTabId, setActiveTabId] = useState<string | null>(null)
  const [showSourceTree, setShowSourceTree] = useState(false)

  if (!mod) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">模块未找到</p>
        <Link to="/modules" className="text-cyan-400 text-sm mt-2 inline-block">返回模块列表</Link>
      </div>
    )
  }

  const deps = relationships.filter(r => r.from === mod.id || r.to === mod.id)
  const outgoing = deps.filter(r => r.from === mod.id)
  const incoming = deps.filter(r => r.to === mod.id)

  // Strip "src/" from module path for DirectoryTree
  const modulePath = mod.path.replace(/^src\/?/, '')

  // ─── Tab Management ───────────────────────────────────────────────────────

  const openFile = useCallback((filePath: string, fileName: string) => {
    const apiPath = stripSrcPrefix(filePath, config.srcRoot)
    const tabId = `tab-${apiPath}`
    // If already open, just activate it
    if (openTabs.some(t => t.id === tabId)) {
      setActiveTabId(tabId)
      return
    }
    // Check if we have a snippet for this file
    const snippet = getSnippetForPath(filePath)
    const newTab: CodeTab = {
      id: tabId,
      name: fileName,
      filePath: apiPath,
      mode: snippet ? 'snippet' : 'real',
      snippet: snippet || undefined,
    }
    setOpenTabs(prev => [...prev, newTab])
    setActiveTabId(tabId)
  }, [openTabs, config.srcRoot])

  const handleTabSelect = useCallback((id: string) => {
    setActiveTabId(id)
  }, [])

  const handleTabClose = useCallback((id: string) => {
    setOpenTabs(prev => {
      const idx = prev.findIndex(t => t.id === id)
      const next = prev.filter(t => t.id !== id)
      // If closing active tab, activate adjacent tab
      if (activeTabId === id && next.length > 0) {
        const newIdx = Math.min(idx, next.length - 1)
        setActiveTabId(next[newIdx].id)
      } else if (next.length === 0) {
        setActiveTabId(null)
      }
      return next
    })
  }, [activeTabId])

  const handleOpenFile = useCallback((filePath: string) => {
    const fileName = filePath.split('/').pop() || filePath
    openFile(filePath, fileName)
  }, [openFile])

  const handleCloseAll = useCallback(() => {
    setOpenTabs([])
    setActiveTabId(null)
  }, [])

  // ─── File View Handlers ───────────────────────────────────────────────────

  const handleViewFile = useCallback((filePath: string) => {
    const fileName = filePath.split('/').pop() || filePath
    openFile(filePath, fileName)
  }, [openFile])

  const handleTreeFileClick = useCallback((filePath: string) => {
    openFile(filePath, filePath.split('/').pop() || filePath)
  }, [openFile])

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Back */}
      <Link to="/modules" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-cyan-400 transition-colors">
        <ArrowLeft size={14} />
        返回模块列表
      </Link>

      {/* Header */}
      <div className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] p-6">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-4 h-4 rounded-full" style={{ backgroundColor: mod.color }} />
          <h1 className="text-2xl font-bold text-white">{mod.name}</h1>
          <span className="text-xs px-2 py-0.5 rounded-full bg-[#1e3a5f]/20 text-gray-500">{mod.category}</span>
        </div>
        <p className="text-sm text-gray-400 leading-relaxed mb-4">{mod.description}</p>
        <div className="flex gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><FileCode size={12} /> {mod.fileCount} 文件</span>
          <span className="flex items-center gap-1"><GitBranch size={12} /> {mod.path}</span>
        </div>
      </div>

      {/* Key Files */}
      {mod.keyFiles.length > 0 && (
        <div className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Layers size={18} /> 关键文件
          </h2>
          <div className="space-y-3">
            {mod.keyFiles.map(f => {
              const hasSnippet = !!getSnippetForPath(f.path)
              const canView = isSrcConfigured || hasSnippet
              return (
                <div key={f.path} className="flex items-start gap-3 p-3 rounded-lg bg-[#0a0a1a] border border-[#1e3a5f]/20">
                  <FileCode size={16} className="text-cyan-400 mt-0.5 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white">{f.name}</span>
                      <span className="text-[10px] text-gray-600">{f.size}</span>
                      {canView ? (
                        <button
                          onClick={() => handleViewFile(f.path)}
                          className="ml-auto flex items-center gap-1 text-[10px] px-2 py-1 rounded-md bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 hover:bg-cyan-500/20 transition-colors"
                        >
                          <Eye size={10} /> {isSrcConfigured ? '查看源码' : '查看代码'}
                        </button>
                      ) : (
                        <span className="ml-auto text-[10px] text-gray-600">无可用代码</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{f.description}</p>
                    <div className="flex gap-1 mt-1.5 flex-wrap">
                      {f.patterns.map(p => (
                        <span key={p} className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400">{p}</span>
                      ))}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          {!isSrcConfigured && (
            <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-yellow-500/5 border border-yellow-500/10 text-[10px] text-yellow-500/80">
              <Settings size={10} />
              配置源码路径后可查看真实源文件内容（点击右上角齿轮图标）
            </div>
          )}
        </div>
      )}

      {/* Source Files Browser (inline) */}
      {isSrcConfigured && (
        <div className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] overflow-hidden">
          <button
            onClick={() => setShowSourceTree(!showSourceTree)}
            className="w-full flex items-center justify-between p-6 hover:bg-white/[0.02] transition-colors"
          >
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <FolderTree size={18} /> 源文件浏览
            </h2>
            {showSourceTree ? <ChevronDown size={18} className="text-gray-400" /> : <ChevronRight size={18} className="text-gray-400" />}
          </button>
          {showSourceTree && (
            <div className="px-6 pb-6 max-h-96 overflow-y-auto border-t border-[#1e3a5f]/20 pt-4">
              <DirectoryTree
                rootPath={modulePath}
                onFileClick={handleTreeFileClick}
                selectedFilePath={openTabs.find(t => t.id === activeTabId)?.filePath ?? null}
              />
            </div>
          )}
        </div>
      )}

      {/* Sub-modules */}
      {mod.subModules.length > 0 && (
        <div className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Box size={18} /> 子模块 ({mod.subModules.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {mod.subModules.map(sm => (
              <div key={sm.name} className="p-3 rounded-lg bg-[#0a0a1a] border border-[#1e3a5f]/20">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-white">{sm.name}</span>
                  <span className="text-[10px] text-gray-600">{sm.fileCount} 文件</span>
                </div>
                <p className="text-xs text-gray-500">{sm.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dependencies */}
      {(outgoing.length > 0 || incoming.length > 0) && (
        <div className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <GitBranch size={18} /> 依赖关系
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {outgoing.length > 0 && (
              <div>
                <h3 className="text-xs uppercase tracking-wider text-gray-500 mb-2">依赖 ({outgoing.length})</h3>
                <div className="space-y-2">
                  {outgoing.map((r, i) => {
                    const target = modules.find(m => m.id === r.to)
                    return target ? (
                      <Link key={i} to={`/modules/${r.to}`} className="flex items-center gap-2 p-2 rounded-lg bg-[#0a0a1a] border border-[#1e3a5f]/20 hover:border-cyan-500/20 transition-colors">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: target.color }} />
                        <span className="text-sm text-gray-300">{target.name}</span>
                        <span className="text-[10px] text-gray-600 ml-auto">{r.label}</span>
                      </Link>
                    ) : null
                  })}
                </div>
              </div>
            )}
            {incoming.length > 0 && (
              <div>
                <h3 className="text-xs uppercase tracking-wider text-gray-500 mb-2">被依赖 ({incoming.length})</h3>
                <div className="space-y-2">
                  {incoming.map((r, i) => {
                    const source = modules.find(m => m.id === r.from)
                    return source ? (
                      <Link key={i} to={`/modules/${r.from}`} className="flex items-center gap-2 p-2 rounded-lg bg-[#0a0a1a] border border-[#1e3a5f]/20 hover:border-cyan-500/20 transition-colors">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: source.color }} />
                        <span className="text-sm text-gray-300">{source.name}</span>
                        <span className="text-[10px] text-gray-600 ml-auto">{r.label}</span>
                      </Link>
                    ) : null
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Design Patterns */}
      {mod.designPatterns.length > 0 && (
        <div className="rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] p-6">
          <h2 className="text-lg font-semibold text-white mb-4">设计模式</h2>
          <div className="flex flex-wrap gap-2">
            {mod.designPatterns.map(p => (
              <Link
                key={p}
                to={`/patterns?pattern=${p}`}
                className="text-xs px-3 py-1.5 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20 transition-colors"
              >
                {p}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Code Viewer Modal */}
      {openTabs.length > 0 && activeTabId && (
        <CodeViewer
          tabs={openTabs}
          activeTabId={activeTabId}
          onTabSelect={handleTabSelect}
          onTabClose={handleTabClose}
          onOpenFile={handleOpenFile}
          onCloseAll={handleCloseAll}
        />
      )}
    </div>
  )
}

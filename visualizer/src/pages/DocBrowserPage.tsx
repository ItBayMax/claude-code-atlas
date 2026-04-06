import { useState, useCallback } from 'react'
import { FileText, AlertCircle, Settings, X, ChevronUp, ChevronDown, Maximize2, Minimize2, BookOpen } from 'lucide-react'
import { useSrcConfig, useDocFileContent } from '../hooks'
import DocDirectoryTree from '../components/files/DocDirectoryTree'
import MarkdownRenderer from '../components/common/MarkdownRenderer'
import CodeViewer from '../components/modules/CodeViewer'
import PromptList, { PROMPTS as PROMPTS_LIST, PROMPTS } from '../components/doc-browser/PromptList'
import PromptContent from '../components/doc-browser/PromptContent'
import type { CodeTab } from '../components/modules/CodeViewer'
import type { PromptItem } from '../components/doc-browser/PromptList'

type LeftPanelTab = 'docs' | 'prompts'

interface DocTab {
  id: string
  name: string
  filePath: string
}

interface PromptTab {
  id: string
  name: string
  prompt: PromptItem
}

export default function DocBrowserPage() {
  const { isDocConfigured, isSrcConfigured } = useSrcConfig()
  const [openTabs, setOpenTabs] = useState<DocTab[]>([])
  const [activeTabId, setActiveTabId] = useState<string | null>(null)
  const [sourceTabs, setSourceTabs] = useState<CodeTab[]>([])
  const [activeSourceTabId, setActiveSourceTabId] = useState<string | null>(null)
  const [sourcePanelCollapsed, setSourcePanelCollapsed] = useState(false)
  const [sourcePanelMaximized, setSourcePanelMaximized] = useState(false)
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set())
  const [leftPanelTab, setLeftPanelTab] = useState<LeftPanelTab>('docs')
  const [promptTabs, setPromptTabs] = useState<PromptTab[]>([])
  const [activePromptTabId, setActivePromptTabId] = useState<string | null>(null)

  // Helper to extract parent directories from a path
  const extractParentDirs = useCallback((filePath: string): string[] => {
    const parts = filePath.split('/')
    const dirs: string[] = []
    for (let i = 0; i < parts.length - 1; i++) {
      dirs.push(parts.slice(0, i + 1).join('/'))
    }
    return dirs
  }, [])

  // ─── Tab Management ────────────────────────────────────────────────────────

  const openFile = useCallback((filePath: string) => {
    const tabId = `doc-${filePath}`
    if (openTabs.some(t => t.id === tabId)) {
      setActiveTabId(tabId)
      setActivePromptTabId(null)
      return
    }
    const newTab: DocTab = {
      id: tabId,
      name: filePath.split('/').pop() || filePath,
      filePath,
    }
    setOpenTabs(prev => [...prev, newTab])
    setActiveTabId(tabId)
    setActivePromptTabId(null)
    // Auto-expand parent directories
    const parentDirs = extractParentDirs(filePath)
    if (parentDirs.length > 0) {
      setExpandedPaths(prev => {
        const next = new Set(prev)
        parentDirs.forEach(d => next.add(d))
        return next
      })
    }
  }, [openTabs, extractParentDirs])

  // Handle directory link click - expand the directory in the tree
  const handleDirectoryLinkClick = useCallback((dirPath: string) => {
    const cleanPath = dirPath.replace(/\/$/, '')
    setExpandedPaths(prev => {
      const next = new Set(prev)
      next.add(cleanPath)
      return next
    })
  }, [])

  const handleTabSelect = useCallback((id: string) => {
    setActiveTabId(id)
    setActivePromptTabId(null)
  }, [])

  const handleTabClose = useCallback((id: string) => {
    setOpenTabs(prev => {
      const idx = prev.findIndex(t => t.id === id)
      const next = prev.filter(t => t.id !== id)
      if (activeTabId === id && next.length > 0) {
        const newIdx = Math.min(idx, next.length - 1)
        setActiveTabId(next[newIdx].id)
      } else if (next.length === 0) {
        setActiveTabId(null)
      }
      return next
    })
  }, [activeTabId])

  // ─── Prompt tab handling ──────────────────────────────────────────────────

  const openPrompt = useCallback((promptId: string) => {
    const prompt = PROMPTS.find(p => p.id === promptId)
    if (!prompt) return

    const tabId = `prompt-${promptId}`
    if (promptTabs.some(t => t.id === tabId)) {
      setActivePromptTabId(tabId)
      setActiveTabId(null)
      return
    }
    const newTab: PromptTab = {
      id: tabId,
      name: prompt.name,
      prompt,
    }
    setPromptTabs(prev => [...prev, newTab])
    setActivePromptTabId(tabId)
    setActiveTabId(null)
  }, [promptTabs])

  const handlePromptTabSelect = useCallback((id: string) => {
    setActivePromptTabId(id)
    setActiveTabId(null)
  }, [])

  const handlePromptTabClose = useCallback((id: string) => {
    setPromptTabs(prev => {
      const idx = prev.findIndex(t => t.id === id)
      const next = prev.filter(t => t.id !== id)
      if (activePromptTabId === id && next.length > 0) {
        const newIdx = Math.min(idx, next.length - 1)
        setActivePromptTabId(next[newIdx].id)
      } else if (next.length === 0) {
        setActivePromptTabId(null)
      }
      return next
    })
  }, [activePromptTabId])

  // ─── Source file handling ─────────────────────────────────────────────────

  const openSourceFile = useCallback((filePath: string) => {
    const tabId = `source-${filePath}`
    if (sourceTabs.some(t => t.id === tabId)) {
      setActiveSourceTabId(tabId)
      if (sourcePanelCollapsed) {
        setSourcePanelCollapsed(false)
      }
      return
    }
    const newTab: CodeTab = {
      id: tabId,
      name: filePath.split('/').pop() || filePath,
      filePath,
      mode: 'real',
    }
    setSourceTabs(prev => [...prev, newTab])
    setActiveSourceTabId(tabId)
    if (sourcePanelCollapsed) {
      setSourcePanelCollapsed(false)
    }
  }, [sourceTabs, sourcePanelCollapsed])

  const handleSourceTabSelect = useCallback((id: string) => {
    setActiveSourceTabId(id)
  }, [])

  const handleSourceTabClose = useCallback((id: string) => {
    setSourceTabs(prev => {
      const idx = prev.findIndex(t => t.id === id)
      const next = prev.filter(t => t.id !== id)
      if (activeSourceTabId === id && next.length > 0) {
        const newIdx = Math.min(idx, next.length - 1)
        setActiveSourceTabId(next[newIdx].id)
      } else if (next.length === 0) {
        setActiveSourceTabId(null)
        setSourcePanelCollapsed(true)
        setSourcePanelMaximized(false)
      }
      return next
    })
  }, [activeSourceTabId])

  const handleSourceOpenFile = useCallback((filePath: string) => {
    openSourceFile(filePath)
  }, [openSourceFile])

  const handleSourceCloseAll = useCallback(() => {
    setSourceTabs([])
    setActiveSourceTabId(null)
    setSourcePanelCollapsed(true)
    setSourcePanelMaximized(false)
  }, [])

  const toggleSourcePanel = useCallback(() => {
    setSourcePanelCollapsed(prev => {
      if (prev) {
        setSourcePanelMaximized(false)
      }
      return !prev
    })
  }, [])

  const toggleSourceMaximized = useCallback(() => {
    setSourcePanelMaximized(prev => !prev)
  }, [])

  // ─── Link click handlers ──────────────────────────────────────────────────

  const handleDocLinkClick = useCallback((href: string) => {
    let docPath = href
    if (href.includes('#')) {
      docPath = href.split('#')[0]
    }
    if (!docPath.endsWith('.md')) {
      docPath = docPath + '.md'
    }
    openFile(docPath)
  }, [openFile])

  const handleSourceLinkClick = useCallback((filePath: string) => {
    if (!isSrcConfigured) {
      alert('源代码路径未配置，请在设置中配置源代码路径')
      return
    }
    openSourceFile(filePath)
  }, [isSrcConfigured, openSourceFile])

  const selectedFile = openTabs.find(t => t.id === activeTabId)?.filePath ?? null

  // ─── Early return for not configured ──────────────────────────────────────

  if (!isDocConfigured) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle size={48} className="text-yellow-400/50 mb-4" />
        <h2 className="text-lg font-semibold text-white mb-2">文档路径未配置</h2>
        <p className="text-sm text-gray-400 max-w-md">
          请先在顶部导航栏点击设置图标，配置文档目录路径后即可浏览文档。
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs text-yellow-500/80">
          <Settings size={14} />
          <span>点击右上角齿轮图标进行配置</span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-8rem)]">
      {/* Main content area */}
      <div className={`flex gap-4 flex-1 min-h-0 transition-all ${sourcePanelMaximized ? 'hidden' : ''}`}>
        {/* Left Panel: Directory Tree / Prompt List */}
        <div className="w-80 flex-shrink-0 flex flex-col rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] overflow-hidden">
          {/* Tab header */}
          <div className="px-4 py-3 border-b border-[#1e3a5f]/30 flex-shrink-0">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setLeftPanelTab('docs')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  leftPanelTab === 'docs'
                    ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30'
                    : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
                }`}
              >
                <FileText size={14} />
                文档
                {openTabs.length > 0 && (
                  <span className="text-[10px] px-1 py-0.5 rounded bg-yellow-500/10 text-yellow-400">
                    {openTabs.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setLeftPanelTab('prompts')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  leftPanelTab === 'prompts'
                    ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30'
                    : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
                }`}
              >
                <BookOpen size={14} />
                提示词
                <span className="text-[10px] px-1 py-0.5 rounded bg-yellow-500/10 text-yellow-400">
                  {PROMPTS_LIST.length}
                </span>
              </button>
            </div>
          </div>
          {/* Panel content */}
          <div className="flex-1 overflow-hidden">
            {leftPanelTab === 'docs' ? (
              <div className="h-full overflow-y-auto py-2">
                <DocDirectoryTree
                  rootPath=""
                  onFileClick={openFile}
                  selectedFilePath={selectedFile}
                  expandedPaths={expandedPaths}
                  onDirectoryLinkClick={handleDirectoryLinkClick}
                />
              </div>
            ) : (
              <div className="h-full overflow-hidden">
                <PromptList
                  onSourceLinkClick={handleSourceLinkClick}
                  onPromptSelect={openPrompt}
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {openTabs.length === 0 && promptTabs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center bg-[#0d1117] rounded-xl border border-[#1e3a5f]/30">
              <FileText size={40} className="text-gray-600 mb-3" />
              <p className="text-sm text-gray-500">在左侧目录树中点击文档查看内容</p>
              <p className="text-[10px] text-gray-600 mt-1">
                点击提示词卡片查看详情 · 点击代码路径查看源码
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col bg-[#0d1117] rounded-xl border border-[#1e3a5f]/30 overflow-hidden">
              {/* Tab Bar */}
              <div className="flex items-center border-b border-[#1e3a5f]/30 bg-[#0a0a1a] flex-shrink-0">
                <div className="flex-1 flex items-center overflow-x-auto scrollbar-hide">
                  {/* Doc tabs */}
                  {openTabs.map(tab => (
                    <div
                      key={tab.id}
                      onClick={() => handleTabSelect(tab.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleTabSelect(tab.id) }}
                      className={`flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer border-r border-[#1e3a5f]/20 transition-colors group flex-shrink-0 ${
                        tab.id === activeTabId
                          ? 'bg-[#0d1117] text-white border-b-2 border-b-yellow-400'
                          : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 flex-shrink-0" />
                      <span className="truncate max-w-32">{tab.name}</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleTabClose(tab.id) }}
                        className="ml-1 p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-all"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                  {/* Prompt tabs */}
                  {promptTabs.map(tab => (
                    <div
                      key={tab.id}
                      onClick={() => handlePromptTabSelect(tab.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handlePromptTabSelect(tab.id) }}
                      className={`flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer border-r border-[#1e3a5f]/20 transition-colors group flex-shrink-0 ${
                        tab.id === activePromptTabId
                          ? 'bg-[#0d1117] text-white border-b-2 border-b-blue-400'
                          : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />
                      <span className="truncate max-w-32">{tab.name}</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handlePromptTabClose(tab.id) }}
                        className="ml-1 p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-all"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                </div>
                {/* Source panel toggle */}
                {sourceTabs.length > 0 && (
                  <div className="flex items-center gap-1 px-2 flex-shrink-0">
                    <button
                      onClick={toggleSourcePanel}
                      className="p-1.5 rounded text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors"
                      title={sourcePanelCollapsed ? '展开源码面板' : '收起源码面板'}
                    >
                      {sourcePanelCollapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <span className="text-[10px] text-cyan-400">{sourceTabs.length}</span>
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="flex-1 overflow-auto">
                {/* Doc content - show when activeTabId is set */}
                {activeTabId && (
                  <DocContent
                    filePath={openTabs.find(t => t.id === activeTabId)!.filePath}
                    basePath={openTabs.find(t => t.id === activeTabId)!.filePath.replace(/[^/]+$/, '')}
                    onDocLinkClick={handleDocLinkClick}
                    onSourceLinkClick={handleSourceLinkClick}
                    onDirectoryLinkClick={handleDirectoryLinkClick}
                  />
                )}
                {/* Prompt content - show when activePromptTabId is set */}
                {activePromptTabId && (
                  <PromptContent
                    prompt={promptTabs.find(t => t.id === activePromptTabId)!.prompt}
                    onSourceLinkClick={handleSourceLinkClick}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Source files panel (bottom) - collapsible */}
      {sourceTabs.length > 0 && activeSourceTabId && !sourcePanelCollapsed && (
        <div
          className={`flex-shrink-0 bg-[#0d1117] rounded-xl border border-[#1e3a5f]/30 overflow-hidden transition-all ${
            sourcePanelMaximized ? 'flex-1 h-full' : 'h-[40vh]'
          }`}
        >
          {/* Source panel header with controls */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e3a5f]/30 bg-[#0a0a1a]">
            <span className="text-xs text-cyan-400">源码查看</span>
            <div className="flex items-center gap-1">
              <button
                onClick={toggleSourceMaximized}
                className="p-1.5 rounded text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors"
                title={sourcePanelMaximized ? '退出全屏' : '全屏'}
              >
                {sourcePanelMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
              <button
                onClick={toggleSourcePanel}
                className="p-1.5 rounded text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors"
                title="收起"
              >
                <ChevronDown size={14} />
              </button>
              <button
                onClick={handleSourceCloseAll}
                className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-white/5 transition-colors ml-1"
                title="关闭全部"
              >
                <X size={14} />
              </button>
            </div>
          </div>
          <div className="h-[calc(100%-36px)]">
            <CodeViewer
              tabs={sourceTabs}
              activeTabId={activeSourceTabId}
              onTabSelect={handleSourceTabSelect}
              onTabClose={handleSourceTabClose}
              onOpenFile={handleSourceOpenFile}
              onCloseAll={toggleSourcePanel}
              asModal={false}
            />
          </div>
        </div>
      )}

      {/* Collapsed source indicator */}
      {sourceTabs.length > 0 && sourcePanelCollapsed && !sourcePanelMaximized && (
        <div className="flex-shrink-0 bg-[#0d1117] rounded-xl border border-[#1e3a5f]/30">
          <button
            onClick={toggleSourcePanel}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-cyan-400 hover:bg-white/5 transition-colors"
          >
            <ChevronUp size={14} />
            <span>展开源码面板 ({sourceTabs.length} 个标签)</span>
          </button>
        </div>
      )}
    </div>
  )
}

interface DocContentProps {
  filePath: string
  basePath: string
  onDocLinkClick: (href: string) => void
  onSourceLinkClick: (filePath: string) => void
  onDirectoryLinkClick: (dirPath: string) => void
}

function DocContent({ filePath, basePath, onDocLinkClick, onSourceLinkClick, onDirectoryLinkClick }: DocContentProps) {
  const { data, isLoading, error } = useDocFileContent(filePath)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin w-6 h-6 border-2 border-yellow-400 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-8">
        <AlertCircle size={32} className="text-red-400 mb-3" />
        <p className="text-sm text-red-400">加载失败</p>
        <p className="text-xs text-gray-500 mt-1">{error.message}</p>
      </div>
    )
  }

  if (!data) return null

  const isMarkdown = data.language === 'markdown' || filePath.endsWith('.md')

  return (
    <div className="p-6">
      {/* File header */}
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#1e3a5f]/30">
        <FileText size={16} className="text-yellow-400" />
        <span className="text-sm text-gray-400 font-mono">{filePath}</span>
        {isMarkdown && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">Markdown</span>
        )}
        <span className="text-[10px] text-gray-600 ml-auto">
          文档链接 (蓝色) · 代码路径 (黄色) · 目录链接 (绿色)
        </span>
      </div>

      {/* Content */}
      {isMarkdown ? (
        <article className="prose prose-invert max-w-none">
          <MarkdownRenderer
            content={data.content}
            basePath={basePath}
            onDocLinkClick={onDocLinkClick}
            onSourceLinkClick={onSourceLinkClick}
            onDirectoryLinkClick={onDirectoryLinkClick}
          />
        </article>
      ) : (
        <pre className="bg-[#0a0a1a] rounded-lg p-4 overflow-x-auto">
          <code className="text-sm font-mono text-gray-300 whitespace-pre-wrap">{data.content}</code>
        </pre>
      )}

      {/* Footer */}
      <div className="mt-6 pt-3 border-t border-[#1e3a5f]/30 flex items-center justify-between text-[10px] text-gray-600">
        <span>{data.lineCount} 行</span>
        <span>{data.sizeDisplay}</span>
      </div>
    </div>
  )
}

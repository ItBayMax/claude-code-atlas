import { useState, useCallback } from 'react'
import { FolderTree, FileCode, AlertCircle, Settings } from 'lucide-react'
import { useSrcConfig } from '../hooks'
import DirectoryTree from '../components/files/DirectoryTree'
import CodeViewer from '../components/modules/CodeViewer'
import type { CodeTab } from '../components/modules/CodeViewer'

export default function FileBrowserPage() {
  const { isSrcConfigured } = useSrcConfig()
  const [openTabs, setOpenTabs] = useState<CodeTab[]>([])
  const [activeTabId, setActiveTabId] = useState<string | null>(null)

  if (!isSrcConfigured) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle size={48} className="text-yellow-400/50 mb-4" />
        <h2 className="text-lg font-semibold text-white mb-2">源码路径未配置</h2>
        <p className="text-sm text-gray-400 max-w-md">
          请先在顶部导航栏点击设置图标，配置源代码根目录路径后即可浏览文件。
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs text-yellow-500/80">
          <Settings size={14} />
          <span>点击右上角齿轮图标进行配置</span>
        </div>
      </div>
    )
  }

  // ─── Tab Management ───────────────────────────────────────────────────────

  const openFile = useCallback((filePath: string) => {
    const tabId = `browse-${filePath}`
    if (openTabs.some(t => t.id === tabId)) {
      setActiveTabId(tabId)
      return
    }
    const newTab: CodeTab = {
      id: tabId,
      name: filePath.split('/').pop() || filePath,
      filePath,
      mode: 'real',
    }
    setOpenTabs(prev => [...prev, newTab])
    setActiveTabId(tabId)
  }, [openTabs])

  const handleTabSelect = useCallback((id: string) => {
    setActiveTabId(id)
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

  const handleOpenFile = useCallback((filePath: string) => {
    openFile(filePath)
  }, [openFile])

  const handleCloseAll = useCallback(() => {
    setOpenTabs([])
    setActiveTabId(null)
  }, [])

  const activeTab = openTabs.find(t => t.id === activeTabId)

  // Directory tree root is empty (src root)
  const selectedFile = activeTab?.filePath ?? null

  return (
    <div className="flex gap-4 h-[calc(100vh-8rem)]">
      {/* Left Panel: Directory Tree */}
      <div className="w-72 flex-shrink-0 flex flex-col rounded-xl border border-[#1e3a5f]/30 bg-[#0d1117] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#1e3a5f]/30 flex-shrink-0">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <FolderTree size={16} className="text-cyan-400" />
            源码浏览
            {openTabs.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 ml-auto">
                {openTabs.length} 个标签
              </span>
            )}
          </h2>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          <DirectoryTree
            rootPath=""
            onFileClick={openFile}
            selectedFilePath={selectedFile}
          />
        </div>
      </div>

      {/* Right Panel: Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {openTabs.length === 0 ? (
          // Empty state
          <div className="flex-1 flex flex-col items-center justify-center bg-[#0d1117] rounded-xl border border-[#1e3a5f]/30">
            <FileCode size={40} className="text-gray-600 mb-3" />
            <p className="text-sm text-gray-500">在左侧目录树中点击文件查看代码</p>
            <p className="text-[10px] text-gray-600 mt-1">支持多标签页，点击文件会在新标签中打开</p>
          </div>
        ) : (
          <CodeViewer
            tabs={openTabs}
            activeTabId={activeTabId!}
            onTabSelect={handleTabSelect}
            onTabClose={handleTabClose}
            onOpenFile={handleOpenFile}
            onCloseAll={handleCloseAll}
            asModal={false}
          />
        )}
      </div>
    </div>
  )
}

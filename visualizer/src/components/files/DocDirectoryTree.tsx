import { useState, useEffect, useMemo } from 'react'
import { ChevronRight, ChevronDown, Folder, FolderOpen, FileText, Loader2, AlertCircle } from 'lucide-react'
import { useDocDirectoryListing } from '../../hooks/useDocDirectoryListing'
import type { FileEntry } from '../../api/types'

interface Props {
  /** Path relative to docRoot, e.g. "" for root */
  rootPath: string
  /** Called when a file is clicked */
  onFileClick: (filePath: string) => void
  /** Max depth for recursion (default 10) */
  maxDepth?: number
  /** Currently selected file path */
  selectedFilePath?: string | null
  /** Paths that should be expanded (for directory navigation) */
  expandedPaths?: Set<string>
  /** Called when a directory link is clicked in markdown */
  onDirectoryLinkClick?: (dirPath: string) => void
}

export default function DocDirectoryTree({ rootPath, onFileClick, maxDepth = 10, selectedFilePath, expandedPaths, onDirectoryLinkClick }: Props) {
  // Calculate initial expanded state
  const initialExpanded = useMemo(() => {
    // Root path always expanded
    if (!rootPath) return true
    // Or if explicitly in expandedPaths
    return expandedPaths?.has(rootPath) ?? false
  }, [rootPath, expandedPaths])

  const [expanded, setExpanded] = useState(initialExpanded)

  // Sync with expandedPaths changes (for programmatic expansion from directory links)
  useEffect(() => {
    if (rootPath && expandedPaths?.has(rootPath) && !expanded) {
      setExpanded(true)
    }
  }, [expandedPaths, rootPath, expanded])

  return (
    <div className="text-sm">
      <DocDirectoryNode
        dirPath={rootPath || ''}
        label={rootPath || 'doc'}
        onFileClick={onFileClick}
        depth={0}
        maxDepth={maxDepth}
        selectedFilePath={selectedFilePath}
        expandedPaths={expandedPaths}
        onDirectoryLinkClick={onDirectoryLinkClick}
      />
    </div>
  )
}

interface DocDirectoryNodeProps {
  dirPath: string
  label: string
  onFileClick: (filePath: string) => void
  depth: number
  maxDepth: number
  selectedFilePath?: string | null
  expandedPaths?: Set<string>
  onDirectoryLinkClick?: (dirPath: string) => void
}

function DocDirectoryNode({ dirPath, label, onFileClick, depth, maxDepth, selectedFilePath, expandedPaths, onDirectoryLinkClick }: DocDirectoryNodeProps) {
  // Root (dirPath === '') always expanded, others use expandedPaths
  const shouldBeExpanded = dirPath === '' ? true : (expandedPaths?.has(dirPath) ?? false)
  const [expanded, setExpanded] = useState(shouldBeExpanded)

  // Sync with expandedPaths changes
  useEffect(() => {
    if (dirPath !== '' && expandedPaths?.has(dirPath) && !expanded) {
      setExpanded(true)
    }
  }, [expandedPaths, dirPath, expanded])

  const { data, isLoading, error } = useDocDirectoryListing(dirPath, expanded)

  const indent = depth * 16

  const toggleExpand = () => {
    setExpanded(prev => !prev)
  }

  const entries = data?.entries ?? []
  const directories = entries.filter(e => e.type === 'directory')
  const files = entries.filter(e => e.type === 'file')

  return (
    <div>
      {/* Directory header row */}
      <button
        onClick={toggleExpand}
        className="w-full flex items-center gap-1.5 py-1 px-2 rounded hover:bg-white/5 transition-colors text-gray-300 text-left group"
        style={{ paddingLeft: indent + 8 }}
      >
        {expanded ? <ChevronDown size={12} className="text-gray-500 flex-shrink-0" /> : <ChevronRight size={12} className="text-gray-500 flex-shrink-0" />}
        {expanded
          ? <FolderOpen size={14} className="text-yellow-400 flex-shrink-0" />
          : <Folder size={14} className="text-gray-500 group-hover:text-yellow-400 transition-colors flex-shrink-0" />
        }
        <span className="truncate">{label}</span>
        {isLoading && <Loader2 size={10} className="animate-spin text-gray-500 ml-1 flex-shrink-0" />}
      </button>

      {/* Children */}
      {expanded && (
        <div>
          {error && (
            <div className="flex items-center gap-1 py-1 px-2 text-[10px] text-red-400" style={{ paddingLeft: indent + 32 }}>
              <AlertCircle size={10} />
              加载失败
            </div>
          )}
          {/* Directories */}
          {directories.map(d => (
            <DocDirectoryNode
              key={d.path}
              dirPath={d.path}
              label={d.name}
              onFileClick={onFileClick}
              depth={depth + 1}
              maxDepth={maxDepth}
              selectedFilePath={selectedFilePath}
              expandedPaths={expandedPaths}
              onDirectoryLinkClick={onDirectoryLinkClick}
            />
          ))}
          {/* Files */}
          {files.map(f => (
            <DocFileNode
              key={f.path}
              entry={f}
              indent={indent + 16}
              onClick={() => onFileClick(f.path)}
              isSelected={selectedFilePath === f.path}
            />
          ))}
          {!isLoading && !error && entries.length === 0 && (
            <div className="py-1 px-2 text-[10px] text-gray-600" style={{ paddingLeft: indent + 32 }}>
              (空目录)
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function DocFileNode({ entry, indent, onClick, isSelected }: {
  entry: FileEntry
  indent: number
  onClick: () => void
  isSelected: boolean
}) {
  const isMarkdown = entry.extension === '.md'

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-1.5 py-1 px-2 rounded transition-colors text-left ${
        isSelected
          ? 'bg-yellow-500/10 text-yellow-400'
          : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
      }`}
      style={{ paddingLeft: indent + 8 }}
    >
      <FileText size={13} className={isSelected ? 'text-yellow-400 flex-shrink-0' : 'text-gray-500 flex-shrink-0'} />
      <span className="truncate">{entry.name}</span>
      {isMarkdown && (
        <span className="text-[8px] px-1 py-0.5 rounded bg-yellow-500/10 text-yellow-500/70 ml-auto flex-shrink-0">MD</span>
      )}
      {entry.sizeDisplay && !isMarkdown && (
        <span className="text-[10px] text-gray-600 ml-auto flex-shrink-0">{entry.sizeDisplay}</span>
      )}
    </button>
  )
}

import { useState } from 'react'
import { ChevronRight, ChevronDown, Folder, FolderOpen, FileCode, File, Loader2, AlertCircle } from 'lucide-react'
import { useDirectoryListing } from '../../hooks/useDirectoryListing'
import type { FileEntry } from '../../api/types'

interface Props {
  /** Path relative to srcRoot, e.g. "tools" or "" for root */
  rootPath: string
  /** Called when a file is clicked */
  onFileClick: (filePath: string) => void
  /** Max depth for recursion (default 10) */
  maxDepth?: number
  /** Currently selected file path */
  selectedFilePath?: string | null
}

export default function DirectoryTree({ rootPath, onFileClick, maxDepth = 10, selectedFilePath }: Props) {
  return (
    <div className="text-sm">
      <DirectoryNode
        dirPath={rootPath}
        label={rootPath || 'src'}
        onFileClick={onFileClick}
        depth={0}
        maxDepth={maxDepth}
        defaultExpanded={true}
        selectedFilePath={selectedFilePath}
      />
    </div>
  )
}

interface DirectoryNodeProps {
  dirPath: string
  label: string
  onFileClick: (filePath: string) => void
  depth: number
  maxDepth: number
  defaultExpanded?: boolean
  selectedFilePath?: string | null
}

function DirectoryNode({ dirPath, label, onFileClick, depth, maxDepth, defaultExpanded, selectedFilePath }: DirectoryNodeProps) {
  const [expanded, setExpanded] = useState(defaultExpanded ?? false)
  const { data, isLoading, error } = useDirectoryListing(dirPath, expanded)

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
          ? <FolderOpen size={14} className="text-cyan-400 flex-shrink-0" />
          : <Folder size={14} className="text-gray-500 group-hover:text-cyan-400 transition-colors flex-shrink-0" />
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
            <DirectoryNode
              key={d.path}
              dirPath={d.path}
              label={d.name}
              onFileClick={onFileClick}
              depth={depth + 1}
              maxDepth={maxDepth}
              selectedFilePath={selectedFilePath}
            />
          ))}
          {/* Files */}
          {files.map(f => (
            <FileNode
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

function FileNode({ entry, indent, onClick, isSelected }: {
  entry: FileEntry
  indent: number
  onClick: () => void
  isSelected: boolean
}) {
  const isCode = /\.(ts|tsx|js|jsx|css|scss|json|md|yaml|yml|html|py|rs|go|java|c|cpp|h|sql|graphql|toml|sh|bash)$/i.test(entry.name)

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-1.5 py-1 px-2 rounded transition-colors text-left ${
        isSelected
          ? 'bg-cyan-500/10 text-cyan-400'
          : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
      }`}
      style={{ paddingLeft: indent + 8 }}
    >
      {isCode
        ? <FileCode size={13} className={isSelected ? 'text-cyan-400 flex-shrink-0' : 'text-gray-500 flex-shrink-0'} />
        : <File size={13} className="text-gray-500 flex-shrink-0" />
      }
      <span className="truncate">{entry.name}</span>
      {entry.sizeDisplay && (
        <span className="text-[10px] text-gray-600 ml-auto flex-shrink-0">{entry.sizeDisplay}</span>
      )}
    </button>
  )
}

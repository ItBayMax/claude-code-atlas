import { useState, useRef, useCallback, useMemo, useEffect } from 'react'
import {
  X, Copy, Check, ChevronDown, Loader2, AlertCircle,
  Maximize2, Minimize2, Hash, AlignLeft
} from 'lucide-react'
import type { CodeSnippet } from '../../data/codeSnippets'
import { useFileContent } from '../../hooks/useFileContent'
import { parseMethods, detectLanguage } from '../../utils/fileUtils'

// ─── Tokenizer (shared) ─────────────────────────────────────────────────────

const TS_KEYWORDS = new Set([
  'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'if', 'else',
  'switch', 'case', 'break', 'for', 'while', 'async', 'await', 'yield', 'new', 'typeof',
  'type', 'interface', 'extends', 'implements', 'class', 'constructor', 'this', 'super',
  'true', 'false', 'null', 'undefined', 'void', 'as', 'readonly', 'private', 'public',
  'static', 'enum', 'default', 'throw', 'try', 'catch', 'finally', 'of', 'in',
])

function tokenizeLine(line: string): { text: string; type: string }[] {
  const tokens: { text: string; type: string }[] = []
  let remaining = line

  while (remaining.length > 0) {
    if (remaining.startsWith('//')) {
      tokens.push({ text: remaining, type: 'comment' })
      break
    }
    if (remaining.startsWith('"')) {
      const end = remaining.indexOf('"', 1)
      if (end !== -1) {
        tokens.push({ text: remaining.slice(0, end + 1), type: 'string' })
        remaining = remaining.slice(end + 1)
      } else {
        tokens.push({ text: remaining, type: 'string' })
        break
      }
      continue
    }
    if (remaining.startsWith("'")) {
      const end = remaining.indexOf("'", 1)
      if (end !== -1) {
        tokens.push({ text: remaining.slice(0, end + 1), type: 'string' })
        remaining = remaining.slice(end + 1)
      } else {
        tokens.push({ text: remaining, type: 'string' })
        break
      }
      continue
    }
    if (remaining.startsWith('`')) {
      const end = remaining.indexOf('`', 1)
      if (end !== -1) {
        tokens.push({ text: remaining.slice(0, end + 1), type: 'string' })
        remaining = remaining.slice(end + 1)
      } else {
        tokens.push({ text: remaining, type: 'string' })
        break
      }
      continue
    }
    const wordMatch = remaining.match(/^([a-zA-Z_$][\w$]*)/)
    if (wordMatch) {
      const word = wordMatch[1]
      if (TS_KEYWORDS.has(word)) {
        tokens.push({ text: word, type: 'keyword' })
      } else if (['string', 'number', 'boolean', 'unknown', 'any', 'never', 'object'].includes(word)) {
        tokens.push({ text: word, type: 'type' })
      } else if (word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()) {
        tokens.push({ text: word, type: 'type' })
      } else {
        tokens.push({ text: word, type: 'ident' })
      }
      remaining = remaining.slice(word.length)
      continue
    }
    const numMatch = remaining.match(/^(\d+\.?\d*)/)
    if (numMatch) {
      tokens.push({ text: numMatch[1], type: 'number' })
      remaining = remaining.slice(numMatch[1].length)
      continue
    }
    if (remaining.startsWith('=>')) {
      tokens.push({ text: '=>', type: 'operator' })
      remaining = remaining.slice(2)
      continue
    }
    const ch = remaining[0]
    if ('{}()[];:,.=<>+-*/&|!?@#%^~'.includes(ch)) {
      tokens.push({ text: ch, type: 'punct' })
      remaining = remaining.slice(1)
      continue
    }
    const wsMatch = remaining.match(/^(\s+)/)
    if (wsMatch) {
      tokens.push({ text: wsMatch[1], type: 'whitespace' })
      remaining = remaining.slice(wsMatch[1].length)
      continue
    }
    tokens.push({ text: remaining[0], type: 'plain' })
    remaining = remaining.slice(1)
  }
  return tokens
}

const tokenColors: Record<string, string> = {
  keyword: '#c678dd', type: '#e5c07b', string: '#98c379', comment: '#5c6370',
  number: '#d19a66', operator: '#56b6c2', punct: '#abb2bf',
  ident: '#abb2bf', whitespace: '#abb2bf', plain: '#abb2bf',
}

const METHOD_TYPE_COLORS: Record<string, string> = {
  function: 'text-cyan-400', class: 'text-purple-400',
  interface: 'text-yellow-400', type: 'text-orange-400', const: 'text-green-400',
}

// ─── Types ─────────────────────────────────────────────────────────────────

export interface CodeTab {
  id: string
  name: string
  filePath: string
  mode: 'snippet' | 'real'
  snippet?: CodeSnippet
}

interface Props {
  tabs: CodeTab[]
  activeTabId: string
  onTabSelect: (id: string) => void
  onTabClose: (id: string) => void
  onOpenFile: (filePath: string) => void
  onCloseAll: () => void
  /** Render as modal (fixed overlay) or inline (flex child) */
  asModal?: boolean
}

// ─── Main Component ────────────────────────────────────────────────────────

export default function CodeViewer({ tabs, activeTabId, onTabSelect, onTabClose, onOpenFile, onCloseAll, asModal = true }: Props) {
  const [showMethods, setShowMethods] = useState(true)
  const [maximized, setMaximized] = useState(false)
  const activeTab = tabs.find(t => t.id === activeTabId)
  const overlayRef = useRef<HTMLDivElement>(null)

  // Prevent background scroll when modal is open
  useEffect(() => {
    if (!asModal) return
    const handler = (e: WheelEvent) => {
      if (overlayRef.current && !overlayRef.current.contains(e.target as Node)) {
        e.preventDefault()
      }
    }
    document.addEventListener('wheel', handler, { passive: false })
    return () => document.removeEventListener('wheel', handler)
  }, [asModal])

  const stopProp = useCallback((e: React.SyntheticEvent) => {
    e.stopPropagation()
  }, [])

  const overlayClass = asModal
    ? maximized
      ? 'fixed inset-0 z-50 bg-black/80 flex flex-col'
      : 'fixed inset-0 z-50 flex items-center justify-center bg-black/60'
    : 'flex flex-col w-full h-full'

  return (
    <div
      ref={overlayRef}
      className={overlayClass}
      onClick={asModal ? onCloseAll : undefined}
      style={{ touchAction: asModal ? 'none' : undefined }}
    >
      <div
        className={`bg-[#0d1117] border border-[#1e3a5f]/50 shadow-2xl flex flex-col overflow-hidden ${asModal ? (maximized ? 'w-full h-full rounded-none' : 'rounded-2xl w-full max-w-6xl max-h-[90vh]') : 'rounded-xl w-full h-full'}`}
        onClick={stopProp}
      >
        {/* Tab Bar */}
        <div className="flex items-center border-b border-[#1e3a5f]/30 bg-[#0a0a1a] flex-shrink-0">
          <div className="flex-1 flex items-center overflow-x-auto scrollbar-hide">
            {tabs.map(tab => (
              <TabButton
                key={tab.id}
                tab={tab}
                isActive={tab.id === activeTabId}
                onSelect={() => onTabSelect(tab.id)}
                onClose={e => { stopProp(e); onTabClose(tab.id) }}
              />
            ))}
          </div>
          <div className="flex items-center gap-1 px-2 flex-shrink-0">
            {asModal && (
              <>
                <button onClick={() => setShowMethods(v => !v)} onWheel={stopProp}
                  className={`p-1.5 rounded text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors ${showMethods ? 'text-cyan-400 bg-cyan-500/10' : ''}`}
                  title={showMethods ? '隐藏方法导航' : '显示方法导航'}
                >
                  <AlignLeft size={14} />
                </button>
                <button onClick={() => setMaximized(v => !v)} onWheel={stopProp}
                  className="p-1.5 rounded text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors"
                  title={maximized ? '退出全屏' : '全屏'}
                >
                  {maximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
              </>
            )}
            {asModal && (
              <button onClick={onCloseAll} onWheel={stopProp}
                className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-white/5 transition-colors ml-1"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Content Area */}
        {activeTab ? (
          <div className="flex flex-1 min-h-0">
            {/* Method Navigator Sidebar */}
            {showMethods && (
              <MethodNavigator
                filePath={activeTab.filePath}
                content={activeTab.mode === 'snippet' ? activeTab.snippet?.lines.join('\n') : undefined}
                onMethodClick={(line) => {
                  const el = document.getElementById(`cv-line-${line}`)
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }}
                onFileClick={onOpenFile}
              />
            )}

            {/* Code Panel */}
            <div className="flex-1 flex flex-col min-w-0">
              {activeTab.mode === 'snippet' && activeTab.snippet ? (
                <SnippetContent snippet={activeTab.snippet} />
              ) : (
                <RealFileContent filePath={activeTab.filePath} />
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-gray-500 text-sm">所有标签已关闭</p>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Tab Button ────────────────────────────────────────────────────────────

function TabButton({ tab, isActive, onSelect, onClose }: {
  tab: CodeTab
  isActive: boolean
  onSelect: () => void
  onClose: (e: React.SyntheticEvent) => void
}) {
  const isReal = tab.mode === 'real'
  return (
    <div
      className={`flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer border-r border-[#1e3a5f]/20 transition-colors group flex-shrink-0 ${
        isActive
          ? 'bg-[#0d1117] text-white border-b-2 border-b-cyan-400'
          : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
      }`}
      onClick={onSelect}
    >
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isReal ? 'bg-cyan-400' : 'bg-yellow-400'}`} />
      <span className="truncate max-w-32">{tab.name}</span>
      <button
        onClick={onClose}
        className="ml-1 p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-all"
      >
        <X size={10} />
      </button>
    </div>
  )
}

// ─── Method Navigator ──────────────────────────────────────────────────────

function MethodNavigator({ filePath, content, onMethodClick }: {
  filePath: string
  content?: string
  onMethodClick: (line: number) => void
  onFileClick: (filePath: string) => void
}) {
  const methods = useMemo(() => {
    if (!content) return []
    return parseMethods(content)
  }, [content])

  const grouped = useMemo(() => {
    const map = new Map<string, typeof methods>()
    methods.forEach(m => {
      if (!map.has(m.type)) map.set(m.type, [])
      map.get(m.type)!.push(m)
    })
    return map
  }, [methods])

  return (
    <div className="w-52 flex-shrink-0 border-r border-[#1e3a5f]/30 bg-[#0a0a1a] flex flex-col overflow-hidden">
      <div className="px-3 py-2 border-b border-[#1e3a5f]/20">
        <p className="text-[10px] uppercase tracking-wider text-gray-600">方法导航</p>
        <p className="text-[10px] text-gray-600 truncate mt-0.5 font-mono">{filePath}</p>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {methods.length === 0 ? (
          <p className="text-[10px] text-gray-600 px-3 py-2">无方法信息</p>
        ) : (
          Array.from(grouped.entries()).map(([type, items]) => (
            <div key={type} className="mb-1">
              <p className={`text-[9px] uppercase tracking-wider px-3 py-1 ${METHOD_TYPE_COLORS[type] || 'text-gray-500'} opacity-70`}>
                {type === 'function' ? '函数' : type === 'class' ? '类' : type === 'interface' ? '接口' : type === 'type' ? '类型' : '常量'}
              </p>
              {items.map(m => (
                <button
                  key={`${m.name}-${m.line}`}
                  onClick={() => onMethodClick(m.line)}
                  className="w-full flex items-center gap-1.5 px-3 py-1 text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-colors text-left"
                >
                  <Hash size={9} className="text-gray-600 flex-shrink-0" />
                  <span className="truncate">{m.name}</span>
                  {m.visibility === 'export' && (
                    <span className="text-[8px] text-cyan-500 ml-auto flex-shrink-0">export</span>
                  )}
                </button>
              ))}
            </div>
          ))
        )}
      </div>
      <div className="px-3 py-1.5 border-t border-[#1e3a5f]/20">
        <p className="text-[9px] text-gray-600">{methods.length} 个定义</p>
      </div>
    </div>
  )
}

// ─── Snippet Content ───────────────────────────────────────────────────────

function SnippetContent({ snippet }: { snippet: CodeSnippet }) {
  const lines = snippet.lines

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center justify-between px-4 py-1.5 bg-[#0a0a1a] border-b border-[#1e3a5f]/20 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 font-mono truncate max-w-md">{snippet.filePath}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">{snippet.language}</span>
        </div>
        <CopyButton text={lines.join('\n')} />
      </div>
      <div className="flex-1 overflow-auto">
        <pre className="p-4 text-[13px] leading-6 font-mono">
          {lines.map((line, i) => {
            const lineNum = i + 1
            const isHighlighted = snippet.highlightLines?.includes(lineNum)
            const tokens = tokenizeLine(line)
            return (
              <div key={i} id={`cv-line-${lineNum}`}
                className={`flex hover:bg-white/[0.02] ${isHighlighted ? 'bg-cyan-500/[0.06] border-l-2 border-cyan-400' : 'border-l-2 border-transparent'}`}
              >
                <span className={`w-10 text-right pr-4 select-none flex-shrink-0 ${isHighlighted ? 'text-cyan-400' : 'text-gray-600'}`}>{lineNum}</span>
                <span>{tokens.map((t, ti) => (<span key={ti} style={{ color: tokenColors[t.type] }}>{t.text}</span>))}</span>
              </div>
            )
          })}
        </pre>
      </div>
      <div className="px-4 py-1.5 border-t border-[#1e3a5f]/20 bg-[#0a0a1a] flex items-center justify-between flex-shrink-0">
        <span className="text-[10px] text-gray-600">{lines.length} 行</span>
        <span className="text-[10px] text-gray-600">代码片段</span>
      </div>
    </div>
  )
}

// ─── Real File Content ─────────────────────────────────────────────────────

// Threshold for enabling virtual scrolling
const VIRTUAL_SCROLL_THRESHOLD = 2000
const LINE_HEIGHT = 24

function RealFileContent({ filePath }: { filePath: string }) {
  const { data, isLoading, error } = useFileContent(filePath)
  const [showAll, setShowAll] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const scrollTopRef = useRef(0)
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 50 })
  const rafRef = useRef<number | null>(null)

  const lines = data ? data.content.split('\n') : []
  const lineCount = lines.length
  // Enable virtual scrolling only for very large files
  const useVirtualScroll = lineCount > VIRTUAL_SCROLL_THRESHOLD && !showAll

  const handleScroll = useCallback(() => {
    const container = containerRef.current
    if (!container || !useVirtualScroll) return

    // Use requestAnimationFrame to throttle scroll updates
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
    }

    rafRef.current = requestAnimationFrame(() => {
      const newScrollTop = container.scrollTop
      // Only update if scroll position changed significantly
      if (Math.abs(newScrollTop - scrollTopRef.current) > LINE_HEIGHT) {
        scrollTopRef.current = newScrollTop
        const viewHeight = container.clientHeight
        const visibleLines = Math.ceil(viewHeight / LINE_HEIGHT)
        const startIdx = Math.max(0, Math.floor(newScrollTop / LINE_HEIGHT) - 10)
        const endIdx = Math.min(lineCount, startIdx + visibleLines + 20)
        setVisibleRange({ start: startIdx, end: endIdx })
      }
    })
  }, [useVirtualScroll, lineCount])

  const startIdx = visibleRange.start
  const endIdx = visibleRange.end
  const totalHeight = lineCount * LINE_HEIGHT
  const lang = data?.language || detectLanguage(filePath)

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-1.5 bg-[#0a0a1a] border-b border-[#1e3a5f]/20 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 font-mono truncate max-w-md">{filePath}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">{lang}</span>
        </div>
        {data && <CopyButton text={data.content} />}
      </div>

      {/* Content */}
      {isLoading && (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 size={20} className="animate-spin text-cyan-400" />
          <span className="ml-2 text-xs text-gray-400">加载中...</span>
        </div>
      )}
      {error && (
        <div className="flex-1 flex flex-col items-center justify-center">
          <AlertCircle size={24} className="text-red-400 mb-2" />
          <p className="text-xs text-red-400">加载失败</p>
          <p className="text-[10px] text-gray-500 mt-1">{error.message}</p>
        </div>
      )}
      {data && (
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-auto"
        >
          {/* Normal rendering (all content or file small enough) */}
          {!useVirtualScroll ? (
            <pre className="p-4 text-[13px] leading-6 font-mono">
              {lines.map((line, i) => {
                const lineNum = i + 1
                const tokens = tokenizeLine(line)
                return (
                  <div key={i} id={`cv-line-${lineNum}`} className="flex border-l-2 border-transparent hover:bg-white/[0.02]">
                    <span className="w-10 text-right pr-4 select-none flex-shrink-0 text-gray-600">{lineNum}</span>
                    <span>{tokens.map((t, ti) => (<span key={ti} style={{ color: tokenColors[t.type] }}>{t.text}</span>))}</span>
                  </div>
                )
              })}
            </pre>
          ) : (
            /* Virtual scrolling for very large files */
            <div style={{ height: totalHeight, position: 'relative' }}>
              <pre className="p-4 text-[13px] leading-6 font-mono absolute top-0 left-0 right-0" style={{ paddingTop: startIdx * (LINE_HEIGHT + 0), margin: 0 }}>
                {lines.slice(startIdx, endIdx).map((line, i) => {
                  const lineNum = startIdx + i + 1
                  const tokens = tokenizeLine(line)
                  return (
                    <div
                      key={lineNum}
                      id={`cv-line-${lineNum}`}
                      className="flex border-l-2 border-transparent hover:bg-white/[0.02]"
                      style={{ height: LINE_HEIGHT, lineHeight: `${LINE_HEIGHT}px` }}
                    >
                      <span className="w-10 text-right pr-4 select-none flex-shrink-0 text-gray-600">{lineNum}</span>
                      <span>{tokens.map((t, ti) => (<span key={ti} style={{ color: tokenColors[t.type] }}>{t.text}</span>))}</span>
                    </div>
                  )
                })}
              </pre>
            </div>
          )}

          {/* Button to show all for medium-large files (not virtual scroll) */}
          {!useVirtualScroll && lineCount > 500 && !showAll && (
            <button onClick={() => setShowAll(true)}
              className="w-full py-3 text-xs text-cyan-400 hover:text-cyan-300 flex items-center justify-center gap-1 transition-colors border-t border-[#1e3a5f]/20"
            >
              <ChevronDown size={12} />
              显示全部 {lineCount} 行
            </button>
          )}
        </div>
      )}

      {/* Footer */}
      {data && (
        <div className="px-4 py-1.5 border-t border-[#1e3a5f]/20 bg-[#0a0a1a] flex items-center justify-between flex-shrink-0">
          <span className="text-[10px] text-gray-600">{data.lineCount} 行 · {data.sizeDisplay}</span>
          <span className="text-[10px] text-gray-600">真实源文件</span>
        </div>
      )}
    </div>
  )
}

// ─── Copy Button ────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button onClick={handleCopy}
      className="flex items-center gap-1 px-2 py-1 rounded text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
    >
      {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
      {copied ? '已复制' : '复制'}
    </button>
  )
}

// ─── Legacy support ───────────────────────────────────────────────────────

interface LegacySnippetProps { snippet: CodeSnippet; onClose: () => void; filePath?: never }
interface LegacyRealProps { filePath: string; onClose: () => void; snippet?: never }
type LegacyProps = LegacySnippetProps | LegacyRealProps

export function CodeViewerLegacy(props: LegacyProps) {
  const tabId = 'legacy-tab'
  const onClose = props.onClose
  const tabs: CodeTab[] = [
    props.snippet
      ? { id: tabId, name: props.snippet.filePath.split('/').pop() || 'code', filePath: props.snippet.filePath, mode: 'snippet', snippet: props.snippet }
      : { id: tabId, name: props.filePath.split('/').pop() || 'code', filePath: props.filePath, mode: 'real' }
  ]
  return (
    <CodeViewer
      tabs={tabs}
      activeTabId={tabId}
      onTabSelect={() => {}}
      onTabClose={() => onClose()}
      onOpenFile={() => {}}
      onCloseAll={onClose}
    />
  )
}

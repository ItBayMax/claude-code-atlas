import React, { useCallback } from 'react'

// Link type definitions
export interface DocLinkInfo {
  type: 'doc' | 'source' | 'external' | 'anchor' | 'directory'
  href: string
  text: string
}

// Parse a markdown link href to determine its type
export function parseLinkType(href: string): DocLinkInfo['type'] {
  // Skip external links
  if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:')) {
    return 'external'
  }

  // Anchor link (e.g., #section-name)
  if (href.startsWith('#')) {
    return 'anchor'
  }

  // Remove anchor part for analysis
  const cleanHref = href.split('#')[0]

  // Source code paths - check by file extension
  if (cleanHref.match(/\.(ts|tsx|js|jsx)$/)) {
    return 'source'
  }

  // Internal doc links - .md files or references to doc files
  if (cleanHref.endsWith('.md') || cleanHref.match(/^\.\//) || cleanHref.match(/^[0-9]+-/)) {
    return 'doc'
  }

  // Directory paths - paths without file extension
  // e.g., "modules", "01-getting-started", "subdir/nested", "components/"
  if (!cleanHref.match(/\.[a-zA-Z]+$/) && cleanHref.length > 0) {
    return 'directory'
  }

  // Default to doc
  return 'doc'
}

interface Props {
  content: string
  className?: string
  basePath?: string
  onDocLinkClick?: (href: string) => void
  onSourceLinkClick?: (filePath: string) => void
  onDirectoryLinkClick?: (dirPath: string) => void
}

export default function MarkdownRenderer({
  content,
  className = '',
  basePath = '',
  onDocLinkClick,
  onSourceLinkClick,
  onDirectoryLinkClick,
}: Props) {
  const lines = content.split('\n')
  const elements: React.ReactNode[] = []
  let i = 0
  let key = 0

  // Resolve relative path
  const resolvePath = useCallback((href: string): string => {
    // Handle ./ prefix
    if (href.startsWith('./')) {
      if (basePath) {
        return basePath + href.slice(1) // Remove the . and keep the /
      }
      return href.slice(2) // Remove ./
    }
    // Handle absolute paths or paths with ../
    if (href.startsWith('/') || href.startsWith('../')) {
      return href
    }
    // Handle relative paths without ./ prefix
    if (basePath) {
      return basePath + '/' + href
    }
    return href
  }, [basePath])

  // Handle link click
  const handleLinkClick = useCallback((e: React.MouseEvent<HTMLElement>, href: string) => {
    e.preventDefault()
    const linkType = parseLinkType(href)

    if (linkType === 'external') {
      window.open(href, '_blank')
      return
    }

    if (linkType === 'directory') {
      // Handle directory links - expand in tree
      const cleanHref = href.split('#')[0]
      const resolved = resolvePath(cleanHref)
      onDirectoryLinkClick?.(resolved)
      return
    }

    if (linkType === 'doc') {
      // Handle anchor links
      if (href.startsWith('#')) {
        // Scroll to anchor
        const id = href.slice(1)
        const element = document.getElementById(id)
        element?.scrollIntoView({ behavior: 'smooth' })
        return
      }

      // Handle doc links (with or without anchor)
      const docHref = href.split('#')[0] // Remove anchor part
      const resolved = resolvePath(docHref)
      onDocLinkClick?.(resolved)
      return
    }

    if (linkType === 'source') {
      // Normalize source path
      let filePath = href
      if (href.match(/\.(ts|tsx|js|jsx)$/)) {
        // It's a file path
        if (!href.startsWith('src/') && !href.startsWith('/')) {
          filePath = 'src/' + href
        }
      }
      onSourceLinkClick?.(filePath)
      return
    }
  }, [onDocLinkClick, onSourceLinkClick, onDirectoryLinkClick, resolvePath])

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    // Helper to generate heading ID
    const generateId = (text: string): string => {
      // Convert to slug: keep alphanumeric, Chinese, and dots, replace spaces/special chars with -
      return text
        .toLowerCase()
        .replace(/[^\w\u4e00-\u9fa5.]+/g, '-') // keep dots
        .replace(/^-+|-+$/g, '')
        .replace(/-+-/g, '-') // collapse multiple dashes
    }

    // Headings with anchor IDs
    if (trimmed.startsWith('# ')) {
      const text = trimmed.slice(2)
      const id = generateId(text)
      elements.push(<h1 key={key++} id={id} className="text-2xl font-bold text-white mt-6 mb-4 pb-2 border-b border-[#1e3a5f]/30">{renderInline(text, handleLinkClick)}</h1>)
      i++
      continue
    }
    if (trimmed.startsWith('## ')) {
      const text = trimmed.slice(3)
      const id = generateId(text)
      elements.push(<h2 key={key++} id={id} className="text-xl font-semibold text-white mt-5 mb-3">{renderInline(text, handleLinkClick)}</h2>)
      i++
      continue
    }
    if (trimmed.startsWith('### ')) {
      const text = trimmed.slice(4)
      const id = generateId(text)
      elements.push(<h3 key={key++} id={id} className="text-lg font-medium text-gray-200 mt-4 mb-2">{renderInline(text, handleLinkClick)}</h3>)
      i++
      continue
    }
    if (trimmed.startsWith('#### ')) {
      const text = trimmed.slice(5)
      const id = generateId(text)
      elements.push(<h4 key={key++} id={id} className="text-base font-medium text-gray-300 mt-3 mb-2">{renderInline(text, handleLinkClick)}</h4>)
      i++
      continue
    }

    // Horizontal rule
    if (trimmed === '---' || trimmed === '***' || trimmed === '___') {
      elements.push(<hr key={key++} className="border-[#1e3a5f]/30 my-4" />)
      i++
      continue
    }

    // Unordered list
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const listItems: string[] = []
      while (i < lines.length) {
        const l = lines[i].trim()
        if (l.startsWith('- ') || l.startsWith('* ')) {
          listItems.push(l.slice(2))
          i++
        } else if (/^-+$/.test(l) || /^\*+$/.test(l)) {
          i++
        } else {
          break
        }
      }
      elements.push(
        <ul key={key++} className="list-disc list-inside space-y-1 my-3 text-gray-300">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item, handleLinkClick)}</li>
          ))}
        </ul>
      )
      continue
    }

    // Ordered list
    if (/^\d+\.\s/.test(trimmed)) {
      const listItems: string[] = []
      while (i < lines.length) {
        const l = lines[i].trim()
        const match = l.match(/^\d+\.\s(.+)/)
        if (match) {
          listItems.push(match[1])
          i++
        } else {
          break
        }
      }
      elements.push(
        <ol key={key++} className="list-decimal list-inside space-y-1 my-3 text-gray-300">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item, handleLinkClick)}</li>
          ))}
        </ol>
      )
      continue
    }

    // Code block (fenced with ```)
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++
      elements.push(
        <pre key={key++} className="bg-[#0a0a1a] rounded-lg p-4 my-3 overflow-x-auto">
          <code className="text-sm font-mono text-gray-300">{codeLines.join('\n')}</code>
        </pre>
      )
      continue
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2))
        i++
      }
      elements.push(
        <blockquote key={key++} className="border-l-4 border-cyan-500/30 pl-4 my-3 text-gray-400 italic">
          {quoteLines.map((l, idx) => <p key={idx}>{renderInline(l, handleLinkClick)}</p>)}
        </blockquote>
      )
      continue
    }

    // Table
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [trimmed]
      i++
      if (i < lines.length && /^[\|\-:]+$/.test(lines[i].trim().replace(/\|/g, ''))) {
        tableLines.push(lines[i].trim())
        i++
      }
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim())
        i++
      }

      const rows = tableLines
        .filter(l => !/^[\|\-:]+$/.test(l.replace(/\|/g, '')))
        .map(l => l.split('|').filter(c => c !== undefined).map(c => c.trim()).filter(Boolean))

      if (rows.length > 0) {
        elements.push(
          <div key={key++} className="overflow-x-auto my-3">
            <table className="min-w-full border border-[#1e3a5f]/30 rounded-lg overflow-hidden">
              <thead className="bg-[#0a0a1a]">
                <tr>
                  {rows[0].map((cell, idx) => (
                    <th key={idx} className="px-4 py-2 text-left text-xs font-medium text-gray-400 border-b border-[#1e3a5f]/30">{renderInline(cell, handleLinkClick)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(1).map((row, rowIdx) => (
                  <tr key={rowIdx} className="hover:bg-white/[0.02]">
                    {row.map((cell, cellIdx) => (
                      <td key={cellIdx} className="px-4 py-2 text-sm text-gray-300 border-b border-[#1e3a5f]/20">{renderInline(cell, handleLinkClick)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
      continue
    }

    // Empty line
    if (trimmed === '') {
      i++
      continue
    }

    // Paragraph
    const paraLines: string[] = []
    while (i < lines.length && lines[i].trim() !== '' && !lines[i].trim().startsWith('#') && !lines[i].trim().startsWith('```') && !lines[i].trim().startsWith('|')) {
      paraLines.push(lines[i])
      i++
    }
    if (paraLines.length > 0) {
      elements.push(<p key={key++} className="text-gray-300 leading-relaxed my-2">{renderInline(paraLines.join(' '), handleLinkClick)}</p>)
    }
  }

  return <div className={className}>{elements}</div>
}

type LinkClickHandler = (e: React.MouseEvent<HTMLElement>, href: string) => void

function renderInline(text: string, handleLinkClick: LinkClickHandler): React.ReactNode {
  const parts: React.ReactNode[] = []
  let remaining = text
  let partKey = 0

  while (remaining.length > 0) {
    // Inline code
    const codeMatch = remaining.match(/^`([^`]+)`/)
    if (codeMatch) {
      const code = codeMatch[1]
      const linkType = parseLinkType(code)
      if (linkType === 'source' || (code.includes('/') && code.match(/\.(ts|tsx|js|jsx)$/))) {
        // Make source code references in inline code clickable
        parts.push(
          <code
            key={partKey++}
            className="bg-[#0a0a1a] px-1.5 py-0.5 rounded text-cyan-400 text-sm font-mono cursor-pointer hover:bg-cyan-500/20 hover:underline"
            onClick={(e) => handleLinkClick(e, code)}
          >
            {code}
          </code>
        )
      } else {
        parts.push(<code key={partKey++} className="bg-[#0a0a1a] px-1.5 py-0.5 rounded text-cyan-400 text-sm font-mono">{code}</code>)
      }
      remaining = remaining.slice(codeMatch[0].length)
      continue
    }

    // Bold
    const boldMatch = remaining.match(/^\*\*([^*]+)\*\*/)
    if (boldMatch) {
      parts.push(<strong key={partKey++} className="font-semibold text-white">{boldMatch[1]}</strong>)
      remaining = remaining.slice(boldMatch[0].length)
      continue
    }

    // Italic
    const italicMatch = remaining.match(/^\*([^*]+)\*/)
    if (italicMatch) {
      parts.push(<em key={partKey++} className="italic text-gray-200">{italicMatch[1]}</em>)
      remaining = remaining.slice(italicMatch[0].length)
      continue
    }

    // Link
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/)
    if (linkMatch) {
      const linkText = linkMatch[1]
      const href = linkMatch[2]
      const linkType = parseLinkType(href)

      let linkClass = 'text-cyan-400 hover:text-cyan-300 underline'
      if (linkType === 'source') {
        linkClass = 'text-yellow-400 hover:text-yellow-300 underline'
      } else if (linkType === 'directory') {
        linkClass = 'text-green-400 hover:text-green-300 underline'
      }

      parts.push(
        <a
          key={partKey++}
          href={href}
          className={linkClass}
          onClick={(e) => handleLinkClick(e, href)}
        >
          {linkText}
        </a>
      )
      remaining = remaining.slice(linkMatch[0].length)
      continue
    }

    // Regular character
    const idx = remaining.search(/[`*\[]/)
    if (idx === -1) {
      parts.push(remaining)
      break
    } else if (idx === 0) {
      parts.push(remaining[0])
      remaining = remaining.slice(1)
    } else {
      parts.push(remaining.slice(0, idx))
      remaining = remaining.slice(idx)
    }
  }

  return <>{parts}</>
}

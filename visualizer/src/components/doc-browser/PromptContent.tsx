import { FileText, Copy, Check, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import type { PromptItem } from './PromptList'

interface PromptContentProps {
  prompt: PromptItem
  onSourceLinkClick?: (filePath: string) => void
}

export default function PromptContent({ prompt, onSourceLinkClick }: PromptContentProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const copyPrompt = async (type: 'original' | 'translated') => {
    const text = type === 'original' ? prompt.originalPrompt : prompt.translatedPrompt
    await navigator.clipboard.writeText(text)
    setCopiedId(type)
    setTimeout(() => setCopiedId(null), 2000)
  }

  // Get category display info
  const categoryColors: Record<string, { bg: string; text: string; border: string }> = {
    Agent: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30' },
    Command: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/30' },
    Compact: { bg: 'bg-orange-500/10', text: 'text-orange-400', border: 'border-orange-500/30' },
    Summary: { bg: 'bg-pink-500/10', text: 'text-pink-400', border: 'border-pink-500/30' },
    Skill: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/30' },
    Tool: { bg: 'bg-cyan-500/10', text: 'text-cyan-400', border: 'border-cyan-500/30' },
    Other: { bg: 'bg-gray-500/10', text: 'text-gray-400', border: 'border-gray-500/30' }
  }

  const categoryStyle = categoryColors[prompt.category] || categoryColors.Other

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-start gap-3 mb-6 pb-4 border-b border-[#1e3a5f]/30">
        <div className={`px-2 py-1 rounded text-[10px] font-medium ${categoryStyle.bg} ${categoryStyle.text} border ${categoryStyle.border}`}>
          {prompt.category}
        </div>
        <div className="flex-1">
          <h1 className="text-lg font-semibold text-white mb-1">{prompt.name}</h1>
          <p className="text-sm text-gray-400">{prompt.description}</p>
        </div>
      </div>

      {/* Metadata */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-[#0a0a1a] rounded-lg p-3 border border-[#1e3a5f]/20">
          <span className="text-[10px] text-cyan-400 font-medium">触发条件</span>
          <p className="text-xs text-gray-400 mt-1">{prompt.whenToUse || '无特定触发条件'}</p>
        </div>
        <div className="bg-[#0a0a1a] rounded-lg p-3 border border-[#1e3a5f]/20">
          <span className="text-[10px] text-green-400 font-medium">使用场景</span>
          <p className="text-xs text-gray-400 mt-1">{prompt.useCaseZh}</p>
        </div>
      </div>

      {/* Original prompt */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs text-yellow-400 font-medium">原文 (English)</span>
            <span className="text-[9px] text-gray-600">Original Prompt</span>
          </div>
          <button
            onClick={() => copyPrompt('original')}
            className="flex items-center gap-1.5 text-[11px] text-gray-500 hover:text-gray-300 px-2 py-1 rounded hover:bg-white/5 transition-colors"
          >
            {copiedId === 'original' ? (
              <>
                <Check size={12} className="text-green-400" />
                <span className="text-green-400">已复制</span>
              </>
            ) : (
              <>
                <Copy size={12} />
                <span>复制原文</span>
              </>
            )}
          </button>
        </div>
        <pre className="text-[11px] text-gray-300 bg-[#0a0a1a] rounded-lg p-4 max-h-80 overflow-auto whitespace-pre-wrap font-mono leading-relaxed border border-[#1e3a5f]/30">
          {prompt.originalPrompt}
        </pre>
      </div>

      {/* Translated prompt */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs text-blue-400 font-medium">中文翻译</span>
            <span className="text-[9px] text-gray-600">Chinese Translation</span>
          </div>
          <button
            onClick={() => copyPrompt('translated')}
            className="flex items-center gap-1.5 text-[11px] text-gray-500 hover:text-gray-300 px-2 py-1 rounded hover:bg-white/5 transition-colors"
          >
            {copiedId === 'translated' ? (
              <>
                <Check size={12} className="text-green-400" />
                <span className="text-green-400">已复制</span>
              </>
            ) : (
              <>
                <Copy size={12} />
                <span>复制译文</span>
              </>
            )}
          </button>
        </div>
        <pre className="text-[11px] text-gray-300 bg-[#0a0a1a] rounded-lg p-4 max-h-80 overflow-auto whitespace-pre-wrap font-mono leading-relaxed border border-[#1e3a5f]/30">
          {prompt.translatedPrompt}
        </pre>
      </div>

      {/* Footer with source file */}
      <div className="pt-4 border-t border-[#1e3a5f]/30 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText size={12} className="text-gray-500" />
          <span className="text-[10px] text-gray-500">源文件：</span>
          <button
            onClick={() => onSourceLinkClick?.(prompt.filePath)}
            className="flex items-center gap-1 text-[10px] text-cyan-400 font-mono hover:text-cyan-300 hover:underline cursor-pointer"
            title="点击查看源文件"
          >
            {prompt.filePath}
            <ExternalLink size={10} />
          </button>
        </div>
        <div className="text-[9px] text-gray-600">
          ID: {prompt.id}
        </div>
      </div>
    </div>
  )
}

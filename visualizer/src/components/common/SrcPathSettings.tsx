import { useState } from 'react'
import { X, Settings, Check, AlertCircle, Loader2, FolderOpen, FileText } from 'lucide-react'
import { useSrcConfig } from '../../hooks/useSrcConfig'

interface Props {
  open: boolean
  onClose: () => void
}

export default function SrcPathSettings({ open, onClose }: Props) {
  const { config, isSrcConfigured, isDocConfigured, setSrcRoot, setDocRoot, isSaving, error } = useSrcConfig()
  const [srcInput, setSrcInput] = useState(config.srcRoot || '')
  const [docInput, setDocInput] = useState(config.docRoot || '')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<'src' | 'doc' | null>(null)

  if (!open) return null

  const handleSaveSrc = async () => {
    setSaveError(null)
    setSaveSuccess(null)
    try {
      await setSrcRoot(srcInput.trim())
      setSaveSuccess('src')
      setTimeout(() => setSaveSuccess(null), 3000)
    } catch (e: unknown) {
      setSaveError(e instanceof Error ? e.message : 'Save failed')
    }
  }

  const handleSaveDoc = async () => {
    setSaveError(null)
    setSaveSuccess(null)
    try {
      await setDocRoot(docInput.trim())
      setSaveSuccess('doc')
      setTimeout(() => setSaveSuccess(null), 3000)
    } catch (e: unknown) {
      setSaveError(e instanceof Error ? e.message : 'Save failed')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-[#0d1117] border border-[#1e3a5f]/50 rounded-2xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1e3a5f]/30">
          <div className="flex items-center gap-2">
            <Settings size={18} className="text-cyan-400" />
            <h2 className="text-base font-semibold text-white">路径配置</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded text-gray-400 hover:text-white hover:bg-white/5 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-5 max-h-[70vh] overflow-y-auto">

          {/* ─── Source Path Section ─── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FolderOpen size={14} className="text-cyan-400" />
              <h3 className="text-sm font-medium text-white">源代码路径</h3>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              配置源代码根目录的绝对路径。配置后可以在模块详情页和文件浏览器中查看真实源代码文件。
            </p>

            {/* Current status */}
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs ${
              isSrcConfigured
                ? 'bg-green-500/10 border border-green-500/20 text-green-400'
                : 'bg-yellow-500/10 border border-yellow-500/20 text-yellow-400'
            }`}>
              <div className={`w-2 h-2 rounded-full ${isSrcConfigured ? 'bg-green-400' : 'bg-yellow-400'}`} />
              {isSrcConfigured
                ? <span>已配置: <code className="font-mono text-green-300">{config.srcRoot}</code></span>
                : <span>未配置 - 部分功能不可用</span>
              }
            </div>

            {/* Input */}
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <FolderOpen size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  value={srcInput}
                  onChange={e => { setSrcInput(e.target.value); setSaveError(null); setSaveSuccess(null) }}
                  placeholder="例如: D:\projects\claude-code\src"
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0a0a1a] border border-[#1e3a5f]/30 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50 transition-colors font-mono"
                  onKeyDown={e => { if (e.key === 'Enter') handleSaveSrc() }}
                />
              </div>
              <button
                onClick={handleSaveSrc}
                disabled={isSaving || !srcInput.trim()}
                className="px-4 py-2 rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 text-sm hover:bg-cyan-500/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                {isSaving ? '保存中...' : '保存'}
              </button>
            </div>

            {saveSuccess === 'src' && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20 text-xs text-green-400">
                <Check size={14} />
                <span>源代码路径已保存并验证成功</span>
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="border-t border-[#1e3a5f]/30" />

          {/* ─── Doc Path Section ─── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FileText size={14} className="text-yellow-400" />
              <h3 className="text-sm font-medium text-white">文档路径</h3>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              配置文档目录的绝对路径。配置后可以在知识库页面在线预览 Markdown 文档。
            </p>

            {/* Current status */}
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs ${
              isDocConfigured
                ? 'bg-green-500/10 border border-green-500/20 text-green-400'
                : 'bg-yellow-500/10 border border-yellow-500/20 text-yellow-400'
            }`}>
              <div className={`w-2 h-2 rounded-full ${isDocConfigured ? 'bg-green-400' : 'bg-yellow-400'}`} />
              {isDocConfigured
                ? <span>已配置: <code className="font-mono text-green-300">{config.docRoot}</code></span>
                : <span>未配置 - 知识库不可用</span>
              }
            </div>

            {/* Input */}
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <FileText size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  value={docInput}
                  onChange={e => { setDocInput(e.target.value); setSaveError(null); setSaveSuccess(null) }}
                  placeholder="例如: D:\projects\claude-code\doc"
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0a0a1a] border border-[#1e3a5f]/30 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-yellow-500/50 transition-colors font-mono"
                  onKeyDown={e => { if (e.key === 'Enter') handleSaveDoc() }}
                />
              </div>
              <button
                onClick={handleSaveDoc}
                disabled={isSaving || !docInput.trim()}
                className="px-4 py-2 rounded-lg bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 text-sm hover:bg-yellow-500/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                {isSaving ? '保存中...' : '保存'}
              </button>
            </div>

            {saveSuccess === 'doc' && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20 text-xs text-green-400">
                <Check size={14} />
                <span>文档路径已保存并验证成功</span>
              </div>
            )}
          </div>

          {/* Error message */}
          {saveError && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">
              <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {error && !saveError && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">
              <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

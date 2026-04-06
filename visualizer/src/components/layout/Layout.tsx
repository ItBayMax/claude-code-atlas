import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { modules } from '../../data/modules'
import { useSrcConfig } from '../../hooks/useSrcConfig'
import SrcPathSettings from '../common/SrcPathSettings'
import {
  LayoutDashboard, Boxes, GitBranch, ScanSearch,
  Bot, BookOpen, Network, Menu, X, ChevronRight,
  FolderTree, Settings, FileText
} from 'lucide-react'

const navItems = [
  { path: '/', label: '架构总览', icon: LayoutDashboard },
  { path: '/modules', label: '模块浏览器', icon: Boxes },
  { path: '/lineage', label: '族谱血缘图', icon: GitBranch },
  { path: '/patterns', label: '设计模式', icon: ScanSearch },
  { path: '/dataflow', label: '数据流', icon: Network },
  { path: '/agent-framework', label: 'Agent 框架', icon: Bot },
  { path: '/knowledge', label: '知识库', icon: BookOpen },
  { path: '/docs', label: '文档浏览', icon: FileText },
  { path: '/browse', label: '源码浏览', icon: FolderTree },
]

const pathLabels: Record<string, string> = {
  modules: '模块浏览器',
  lineage: '族谱血缘图',
  patterns: '设计模式',
  dataflow: '数据流',
  'agent-framework': 'Agent 框架',
  knowledge: '知识库',
  docs: '文档浏览',
  browse: '文件浏览器',
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const location = useLocation()
  const { isSrcConfigured, isDocConfigured } = useSrcConfig()

  const breadcrumbs = location.pathname === '/'
    ? [{ label: '架构总览' }]
    : location.pathname.split('/').filter(Boolean).map((seg, i, arr) => ({
        label: pathLabels[seg] || seg,
        path: '/' + arr.slice(0, i + 1).join('/')
      }))

  return (
    <div className="min-h-screen bg-[#0a0a1a] text-gray-200 flex">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-16'} transition-all duration-300 bg-[#0d1117] border-r border-[#1e3a5f]/30 flex flex-col flex-shrink-0`}>
        {/* Logo */}
        <div className="h-14 flex items-center px-4 border-b border-[#1e3a5f]/30">
          {sidebarOpen ? (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-white font-bold text-sm">
                CC
              </div>
              <span className="text-sm font-semibold text-cyan-400">Architecture Atlas</span>
            </div>
          ) : (
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-white font-bold text-sm mx-auto">
              CC
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 space-y-1 px-2">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 group ${
                  isActive
                    ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                }`
              }
            >
              <item.icon size={18} className="flex-shrink-0" />
              {sidebarOpen && <span>{item.label}</span>}
              {/* Show config status */}
              {sidebarOpen && (item.path === '/browse' || item.path === '/docs') && (
                <div className={`w-2 h-2 rounded-full ml-auto ${
                  item.path === '/browse'
                    ? (isSrcConfigured ? 'bg-green-400' : 'bg-yellow-400')
                    : (isDocConfigured ? 'bg-green-400' : 'bg-yellow-400')
                }`} />
              )}
            </NavLink>
          ))}
        </nav>

        {/* Module Quick Nav */}
        {sidebarOpen && (
          <div className="px-3 pb-4">
            <div className="text-[10px] uppercase tracking-wider text-gray-600 mb-2 px-1">模块速览</div>
            <div className="space-y-0.5 max-h-60 overflow-y-auto">
              {modules.slice(0, 15).map(m => (
                <NavLink
                  key={m.id}
                  to={`/modules/${m.id}`}
                  className="flex items-center gap-2 px-2 py-1.5 rounded text-xs text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors"
                >
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: m.color }} />
                  <span className="truncate">{m.name}</span>
                  <span className="text-[10px] text-gray-600 ml-auto">{m.fileCount}</span>
                </NavLink>
              ))}
            </div>
          </div>
        )}

        {/* Toggle */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="h-10 flex items-center justify-center border-t border-[#1e3a5f]/30 text-gray-500 hover:text-gray-300 transition-colors"
        >
          {sidebarOpen ? <X size={16} /> : <Menu size={16} />}
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-14 flex items-center justify-between px-6 border-b border-[#1e3a5f]/30 bg-[#0d1117]/50 backdrop-blur-sm flex-shrink-0">
          <div className="flex items-center gap-2 text-sm text-gray-400">
            {breadcrumbs.map((bc, i) => (
              <span key={i} className="flex items-center gap-2">
                {i > 0 && <ChevronRight size={14} className="text-gray-600" />}
                <span className={i === breadcrumbs.length - 1 ? 'text-cyan-400' : ''}>{bc.label}</span>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-xs text-gray-600">
              {modules.length} 模块 · {modules.reduce((s, m) => s + m.fileCount, 0)} 文件
            </div>
            {/* Settings button */}
            <button
              onClick={() => setSettingsOpen(true)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                isSrcConfigured && isDocConfigured
                  ? 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
                  : 'text-yellow-500 hover:text-yellow-400 hover:bg-yellow-500/10 border border-yellow-500/20'
              }`}
              title="配置路径"
            >
              <Settings size={14} />
              <div className={`w-1.5 h-1.5 rounded-full ${
                isSrcConfigured && isDocConfigured
                  ? 'bg-green-400'
                  : 'bg-yellow-400 animate-pulse'
              }`} />
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </div>
      </main>

      {/* Settings Modal */}
      <SrcPathSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}

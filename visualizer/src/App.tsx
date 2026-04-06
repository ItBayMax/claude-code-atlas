import { Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout'
import HomePage from './pages/HomePage'
import ModuleExplorerPage from './pages/ModuleExplorerPage'
import ModuleDetailPage from './pages/ModuleDetailPage'
import PatternMapPage from './pages/PatternMapPage'
import LineageMapPage from './pages/LineageMapPage'
import DataFlowPage from './pages/DataFlowPage'
import AgentDesignPage from './pages/AgentDesignPage'
import KnowledgeBasePage from './pages/KnowledgeBasePage'
import FileBrowserPage from './pages/FileBrowserPage'
import DocBrowserPage from './pages/DocBrowserPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="modules" element={<ModuleExplorerPage />} />
        <Route path="modules/:id" element={<ModuleDetailPage />} />
        <Route path="patterns" element={<PatternMapPage />} />
        <Route path="lineage" element={<LineageMapPage />} />
        <Route path="dataflow" element={<DataFlowPage />} />
        <Route path="agent-framework" element={<AgentDesignPage />} />
        <Route path="knowledge" element={<KnowledgeBasePage />} />
        <Route path="browse" element={<FileBrowserPage />} />
        <Route path="docs" element={<DocBrowserPage />} />
      </Route>
    </Routes>
  )
}

// 数据模型定义

export interface Module {
  id: string
  name: string
  path: string
  fileCount: number
  description: string
  category: 'core' | 'ui' | 'service' | 'utility' | 'infrastructure' | 'tool' | 'command' | 'state' | 'bridge' | 'entry'
  subModules: SubModule[]
  designPatterns: string[]
  dependencies: string[]
  dependents: string[]
  keyFiles: KeyFile[]
  techDetails: string[]
  color: string
}

export interface SubModule {
  name: string
  path: string
  fileCount: number
  description: string
  files: string[]
}

export interface KeyFile {
  name: string
  path: string
  size: string
  description: string
  patterns: string[]
}

export interface DesignPattern {
  id: string
  name: string
  nameCn: string
  category: 'creational' | 'structural' | 'behavioral' | 'architectural' | 'react'
  description: string
  implementation: string
  sourceFiles: string[]
  modules: string[]
}

export interface Relationship {
  from: string
  to: string
  type: 'depends' | 'calls' | 'data-flow' | 'spawns' | 'manages' | 'renders'
  label: string
  description: string
}

export interface DataFlow {
  id: string
  name: string
  description: string
  steps: DataFlowStep[]
}

export interface DataFlowStep {
  id: string
  moduleId: string
  label: string
  description: string
  type: 'input' | 'process' | 'output' | 'decision' | 'storage'
  connections: string[]
}

export interface TechEntry {
  id: string
  name: string
  category: 'language' | 'framework' | 'library' | 'protocol' | 'tool'
  description: string
  usageDescription: string
  usedInModules: string[]
  tags: string[]
}

export interface AgentFrameworkLayer {
  id: string
  name: string
  description: string
  components: AgentComponent[]
  sourcePattern: string
}

export interface AgentComponent {
  name: string
  description: string
  sourceModule: string
  sourceFile: string
}

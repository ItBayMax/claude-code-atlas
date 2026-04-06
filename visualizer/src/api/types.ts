export interface FileEntry {
  name: string
  path: string           // relative to srcRoot
  type: 'file' | 'directory'
  size: number           // bytes
  sizeDisplay: string
  extension?: string
}

export interface FileContent {
  path: string
  content: string
  language: string
  size: number
  sizeDisplay: string
  lineCount: number
}

export interface SrcConfig {
  srcRoot: string | null
  docRoot: string | null
}

export interface DirectoryListing {
  path: string
  entries: FileEntry[]
}

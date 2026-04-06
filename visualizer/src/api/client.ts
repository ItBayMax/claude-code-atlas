import type { SrcConfig, DirectoryListing, FileContent } from './types'

// API base URL - in production, use the deployed API server URL
// In development with Vite dev server, use relative path (Vite middleware serves API)
const API_BASE = import.meta.env.VITE_API_BASE || '/api'

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(body.error || `Request failed: ${res.status}`)
  }
  return res.json()
}

// ─── Config API ────────────────────────────────────────────────────────────────

export async function fetchConfig(): Promise<SrcConfig> {
  const res = await fetch(`${API_BASE}/config`)
  return handleResponse<SrcConfig>(res)
}

export async function saveConfig(config: { srcRoot?: string; docRoot?: string }): Promise<{ srcRoot?: string | null; docRoot?: string | null; valid: boolean; error?: string }> {
  const res = await fetch(`${API_BASE}/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  })
  return handleResponse<{ srcRoot?: string | null; docRoot?: string | null; valid: boolean; error?: string }>(res)
}

// ─── Source File API ──────────────────────────────────────────────────────────

export async function fetchDirectoryListing(dirPath: string): Promise<DirectoryListing> {
  const res = await fetch(`${API_BASE}/files?path=${encodeURIComponent(dirPath)}`)
  return handleResponse<DirectoryListing>(res)
}

export async function fetchFileContent(filePath: string): Promise<FileContent> {
  const res = await fetch(`${API_BASE}/file?path=${encodeURIComponent(filePath)}`)
  return handleResponse<FileContent>(res)
}

// ─── Doc File API ─────────────────────────────────────────────────────────────

export async function fetchDocDirectoryListing(dirPath: string): Promise<DirectoryListing> {
  const res = await fetch(`${API_BASE}/docs/files?path=${encodeURIComponent(dirPath)}`)
  return handleResponse<DirectoryListing>(res)
}

export async function fetchDocFileContent(filePath: string): Promise<FileContent> {
  const res = await fetch(`${API_BASE}/docs/file?path=${encodeURIComponent(filePath)}`)
  return handleResponse<FileContent>(res)
}

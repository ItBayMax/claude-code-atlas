import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

// Custom Vite plugin: File System API middleware for dev server
function fileSystemApiPlugin(): Plugin {
  let srcRoot: string | null = null
  let docRoot: string | null = null

  const BINARY_EXTENSIONS = new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.ico', '.webp', '.svg',
    '.woff', '.woff2', '.ttf', '.eot', '.otf',
    '.mp3', '.mp4', '.wav', '.avi', '.mov', '.mkv',
    '.zip', '.tar', '.gz', '.rar', '.7z',
    '.node', '.wasm', '.exe', '.dll', '.so', '.dylib',
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.sqlite', '.db',
  ])

  const LANGUAGE_MAP: Record<string, string> = {
    '.ts': 'typescript', '.tsx': 'typescript', '.js': 'javascript', '.jsx': 'javascript',
    '.css': 'css', '.scss': 'scss', '.less': 'less',
    '.json': 'json', '.md': 'markdown', '.yaml': 'yaml', '.yml': 'yaml',
    '.html': 'html', '.xml': 'xml', '.svg': 'xml',
    '.sh': 'bash', '.bash': 'bash', '.zsh': 'bash',
    '.py': 'python', '.rb': 'ruby', '.go': 'go', '.rs': 'rust',
    '.java': 'java', '.kt': 'kotlin', '.c': 'c', '.cpp': 'cpp', '.h': 'c',
    '.sql': 'sql', '.graphql': 'graphql', '.gql': 'graphql',
    '.toml': 'toml', '.ini': 'ini', '.env': 'dotenv',
    '.txt': 'plaintext', '.log': 'plaintext',
  }

  function safeResolve(requestPath: string): string | null {
    if (!srcRoot) return null
    const normalized = path.normalize(requestPath)
    // Prevent path traversal
    if (normalized.startsWith('..') || path.isAbsolute(normalized)) return null
    const resolved = path.resolve(srcRoot, normalized)
    // Ensure resolved path is under srcRoot
    if (!resolved.startsWith(path.resolve(srcRoot) + path.sep) && resolved !== path.resolve(srcRoot)) {
      return null
    }
    return resolved
  }

  function safeResolveDoc(requestPath: string): string | null {
    if (!docRoot) return null
    const normalized = path.normalize(requestPath)
    // Prevent path traversal
    if (normalized.startsWith('..') || path.isAbsolute(normalized)) return null
    const resolved = path.resolve(docRoot, normalized)
    // Ensure resolved path is under docRoot
    if (!resolved.startsWith(path.resolve(docRoot) + path.sep) && resolved !== path.resolve(docRoot)) {
      return null
    }
    return resolved
  }

  function humanSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return {
    name: 'file-system-api',
    configureServer(server) {
      server.middlewares.use('/api/config', (req, res) => {
        res.setHeader('Content-Type', 'application/json')

        if (req.method === 'GET') {
          res.end(JSON.stringify({ srcRoot, docRoot }))
          return
        }

        if (req.method === 'POST') {
          let body = ''
          req.on('data', (chunk: Buffer) => { body += chunk.toString() })
          req.on('end', () => {
            try {
              const data = JSON.parse(body)
              const result: { srcRoot: string | null; docRoot: string | null; valid: boolean; error?: string } = {
                valid: true,
                srcRoot,
                docRoot,
              }

              // Handle srcRoot
              if (typeof data.srcRoot === 'string' && data.srcRoot.length > 0) {
                const resolved = path.resolve(data.srcRoot)
                if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
                  srcRoot = resolved
                  result.srcRoot = srcRoot
                } else {
                  result.valid = false
                  result.error = 'srcRoot: Path does not exist or is not a directory'
                }
              }

              // Handle docRoot
              if (typeof data.docRoot === 'string' && data.docRoot.length > 0) {
                const resolved = path.resolve(data.docRoot)
                if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
                  docRoot = resolved
                  result.docRoot = docRoot
                } else {
                  result.valid = false
                  result.error = result.error
                    ? `${result.error}; docRoot: Path does not exist or is not a directory`
                    : 'docRoot: Path does not exist or is not a directory'
                }
              }

              // If neither srcRoot nor docRoot provided, return error
              if (typeof data.srcRoot !== 'string' && typeof data.docRoot !== 'string') {
                result.valid = false
                result.error = 'At least one of srcRoot or docRoot must be provided'
              }

              res.end(JSON.stringify(result))
            } catch {
              res.statusCode = 400
              res.end(JSON.stringify({ valid: false, error: 'Invalid JSON' }))
            }
          })
          return
        }

        res.statusCode = 405
        res.end(JSON.stringify({ error: 'Method not allowed' }))
      })

      server.middlewares.use('/api/files', (req, res) => {
        res.setHeader('Content-Type', 'application/json')

        if (req.method !== 'GET') {
          res.statusCode = 405
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        if (!srcRoot) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Source root not configured' }))
          return
        }

        const url = new URL(req.url || '/', `http://${req.headers.host}`)
        const requestPath = url.searchParams.get('path') || ''
        const resolved = safeResolve(requestPath)

        if (!resolved) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Invalid path' }))
          return
        }

        if (!fs.existsSync(resolved)) {
          res.statusCode = 404
          res.end(JSON.stringify({ error: 'Path not found' }))
          return
        }

        const stat = fs.statSync(resolved)
        if (!stat.isDirectory()) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Path is not a directory' }))
          return
        }

        try {
          const entries = fs.readdirSync(resolved, { withFileTypes: true })
            .filter(d => !d.name.startsWith('.') && d.name !== 'node_modules')
            .sort((a, b) => {
              // Directories first, then files, alphabetical within each group
              if (a.isDirectory() && !b.isDirectory()) return -1
              if (!a.isDirectory() && b.isDirectory()) return 1
              return a.name.localeCompare(b.name)
            })
            .map(d => {
              const fullPath = path.join(resolved, d.name)
              const ext = path.extname(d.name).toLowerCase()
              let size = 0
              try {
                size = d.isFile() ? fs.statSync(fullPath).size : 0
              } catch { /* ignore */ }
              return {
                name: d.name,
                path: path.relative(srcRoot!, fullPath).replace(/\\/g, '/'),
                type: d.isDirectory() ? 'directory' : 'file',
                size,
                sizeDisplay: d.isFile() ? humanSize(size) : '',
                extension: d.isFile() ? ext : undefined,
              }
            })

          res.end(JSON.stringify({ path: requestPath, entries }))
        } catch (e: unknown) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: 'Failed to read directory', details: String(e) }))
        }
      })

      server.middlewares.use('/api/file', (req, res) => {
        res.setHeader('Content-Type', 'application/json')

        if (req.method !== 'GET') {
          res.statusCode = 405
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        if (!srcRoot) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Source root not configured' }))
          return
        }

        const url = new URL(req.url || '/', `http://${req.headers.host}`)
        const requestPath = url.searchParams.get('path') || ''
        const resolved = safeResolve(requestPath)

        if (!resolved) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Invalid path' }))
          return
        }

        if (!fs.existsSync(resolved)) {
          res.statusCode = 404
          res.end(JSON.stringify({ error: 'File not found' }))
          return
        }

        const stat = fs.statSync(resolved)
        if (!stat.isFile()) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Path is not a file' }))
          return
        }

        const ext = path.extname(resolved).toLowerCase()
        if (BINARY_EXTENSIONS.has(ext)) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Binary files cannot be viewed', extension: ext }))
          return
        }

        // Max 2MB file size
        if (stat.size > 2 * 1024 * 1024) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'File too large (> 2MB)', size: stat.size }))
          return
        }

        try {
          const content = fs.readFileSync(resolved, 'utf-8')
          const lines = content.split('\n')
          const language = LANGUAGE_MAP[ext] || 'plaintext'

          res.end(JSON.stringify({
            path: requestPath,
            content,
            language,
            size: stat.size,
            sizeDisplay: humanSize(stat.size),
            lineCount: lines.length,
          }))
        } catch (e: unknown) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: 'Failed to read file', details: String(e) }))
        }
      })

      // ─── Doc Files API ────────────────────────────────────────────────────

      server.middlewares.use('/api/docs/files', (req, res) => {
        res.setHeader('Content-Type', 'application/json')

        if (req.method !== 'GET') {
          res.statusCode = 405
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        if (!docRoot) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Doc root not configured' }))
          return
        }

        const url = new URL(req.url || '/', `http://${req.headers.host}`)
        const requestPath = url.searchParams.get('path') || ''
        const resolved = safeResolveDoc(requestPath)

        if (!resolved) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Invalid path' }))
          return
        }

        if (!fs.existsSync(resolved)) {
          res.statusCode = 404
          res.end(JSON.stringify({ error: 'Path not found' }))
          return
        }

        const stat = fs.statSync(resolved)
        if (!stat.isDirectory()) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Path is not a directory' }))
          return
        }

        try {
          const entries = fs.readdirSync(resolved, { withFileTypes: true })
            .filter(d => !d.name.startsWith('.'))
            .sort((a, b) => {
              // Directories first, then files, alphabetical within each group
              if (a.isDirectory() && !b.isDirectory()) return -1
              if (!a.isDirectory() && b.isDirectory()) return 1
              return a.name.localeCompare(b.name)
            })
            .map(d => {
              const fullPath = path.join(resolved, d.name)
              const ext = path.extname(d.name).toLowerCase()
              let size = 0
              try {
                size = d.isFile() ? fs.statSync(fullPath).size : 0
              } catch { /* ignore */ }
              return {
                name: d.name,
                path: path.relative(docRoot!, fullPath).replace(/\\/g, '/'),
                type: d.isDirectory() ? 'directory' : 'file',
                size,
                sizeDisplay: d.isFile() ? humanSize(size) : '',
                extension: d.isFile() ? ext : undefined,
              }
            })

          res.end(JSON.stringify({ path: requestPath, entries }))
        } catch (e: unknown) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: 'Failed to read directory', details: String(e) }))
        }
      })

      server.middlewares.use('/api/docs/file', (req, res) => {
        res.setHeader('Content-Type', 'application/json')

        if (req.method !== 'GET') {
          res.statusCode = 405
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        if (!docRoot) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Doc root not configured' }))
          return
        }

        const url = new URL(req.url || '/', `http://${req.headers.host}`)
        const requestPath = url.searchParams.get('path') || ''
        const resolved = safeResolveDoc(requestPath)

        if (!resolved) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Invalid path' }))
          return
        }

        if (!fs.existsSync(resolved)) {
          res.statusCode = 404
          res.end(JSON.stringify({ error: 'File not found' }))
          return
        }

        const stat = fs.statSync(resolved)
        if (!stat.isFile()) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Path is not a file' }))
          return
        }

        const ext = path.extname(resolved).toLowerCase()
        if (BINARY_EXTENSIONS.has(ext)) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Binary files cannot be viewed', extension: ext }))
          return
        }

        // Max 2MB file size
        if (stat.size > 2 * 1024 * 1024) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'File too large (> 2MB)', size: stat.size }))
          return
        }

        try {
          const content = fs.readFileSync(resolved, 'utf-8')
          const lines = content.split('\n')
          const language = LANGUAGE_MAP[ext] || 'plaintext'

          res.end(JSON.stringify({
            path: requestPath,
            content,
            language,
            size: stat.size,
            sizeDisplay: humanSize(stat.size),
            lineCount: lines.length,
          }))
        } catch (e: unknown) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: 'Failed to read file', details: String(e) }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), fileSystemApiPlugin()],
})

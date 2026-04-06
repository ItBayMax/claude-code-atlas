import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3001

// In-memory config store
let config = {
  srcRoot: process.env.DEFAULT_SRC_ROOT || null,
  docRoot: process.env.DEFAULT_DOC_ROOT || null,
}

// Binary file extensions that cannot be read as text
const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.ico', '.webp', '.svg',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.mp4', '.wav', '.avi', '.mov', '.mkv',
  '.zip', '.tar', '.gz', '.rar', '.7z',
  '.node', '.wasm', '.exe', '.dll', '.so', '.dylib',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.sqlite', '.db',
])

// Language mapping for syntax highlighting
const LANGUAGE_MAP = {
  '.ts': 'typescript', '.tsx': 'typescript', '.js': 'javascript', '.jsx': 'javascript',
  '.css': 'css', '.scss': 'scss', '.less': 'less',
  '.json': 'json', '.md': 'markdown', '.yaml': 'yaml', '.yml': 'yaml',
  '.html': 'html', '.xml': 'xml', '.svg': 'xml',
  '.sh': 'bash', '.bash': 'bash', '.zsh': 'bash',
  '.py': 'python', '.rb': 'ruby', '.go': 'go', '.rs': 'rust',
  '.java': 'java', '.kt': 'kotlin', '.c': 'cpp', '.cpp': 'cpp', '.h': 'c',
  '.sql': 'sql', '.graphql': 'graphql', '.gql': 'graphql',
  '.toml': 'toml', '.ini': 'ini', '.env': 'dotenv',
  '.txt': 'plaintext', '.log': 'plaintext',
}

// Utility functions
function humanSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function safeResolve(baseRoot, requestPath) {
  if (!baseRoot) return null
  const normalized = path.normalize(requestPath || '')
  // Prevent path traversal
  if (normalized.startsWith('..') || path.isAbsolute(normalized)) return null
  const resolved = path.resolve(baseRoot, normalized)
  // Ensure resolved path is under baseRoot
  const baseResolved = path.resolve(baseRoot)
  if (!resolved.startsWith(baseResolved + path.sep) && resolved !== baseResolved) {
    return null
  }
  return resolved
}

function sendError(res, statusCode, error, details = null) {
  res.status(statusCode).json(details ? { error, details } : { error })
}

// CORS headers for development
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', process.env.CORS_ORIGIN || '*')
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept')
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200)
  }
  next()
})

app.use(express.json())

// ─── Config API ────────────────────────────────────────────────────────────────

app.get('/api/config', (req, res) => {
  res.json(config)
})

app.post('/api/config', (req, res) => {
  const { srcRoot, docRoot } = req.body
  const result = { valid: true, srcRoot: config.srcRoot, docRoot: config.docRoot }

  if (srcRoot !== undefined) {
    if (typeof srcRoot === 'string' && srcRoot.length > 0) {
      const resolved = path.resolve(srcRoot)
      if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
        config.srcRoot = resolved
        result.srcRoot = resolved
      } else {
        result.valid = false
        result.error = 'srcRoot: Path does not exist or is not a directory'
      }
    } else if (srcRoot === null || srcRoot === '') {
      config.srcRoot = null
      result.srcRoot = null
    }
  }

  if (docRoot !== undefined) {
    if (typeof docRoot === 'string' && docRoot.length > 0) {
      const resolved = path.resolve(docRoot)
      if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
        config.docRoot = resolved
        result.docRoot = resolved
      } else {
        result.valid = false
        result.error = result.error
          ? `${result.error}; docRoot: Path does not exist or is not a directory`
          : 'docRoot: Path does not exist or is not a directory'
      }
    } else if (docRoot === null || docRoot === '') {
      config.docRoot = null
      result.docRoot = null
    }
  }

  res.json(result)
})

// ─── Source File API ──────────────────────────────────────────────────────────

app.get('/api/files', (req, res) => {
  if (!config.srcRoot) {
    return sendError(res, 400, 'Source root not configured')
  }

  const requestPath = req.query.path || ''
  const resolved = safeResolve(config.srcRoot, requestPath)

  if (!resolved) {
    return sendError(res, 400, 'Invalid path')
  }

  if (!fs.existsSync(resolved)) {
    return sendError(res, 404, 'Path not found')
  }

  if (!fs.statSync(resolved).isDirectory()) {
    return sendError(res, 400, 'Path is not a directory')
  }

  try {
    const entries = fs.readdirSync(resolved, { withFileTypes: true })
      .filter(d => !d.name.startsWith('.') && d.name !== 'node_modules')
      .sort((a, b) => {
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
          path: path.relative(config.srcRoot, fullPath).replace(/\\/g, '/'),
          type: d.isDirectory() ? 'directory' : 'file',
          size,
          sizeDisplay: d.isFile() ? humanSize(size) : '',
          extension: d.isFile() ? ext : undefined,
        }
      })

    res.json({ path: requestPath, entries })
  } catch (e) {
    sendError(res, 500, 'Failed to read directory', String(e))
  }
})

app.get('/api/file', (req, res) => {
  if (!config.srcRoot) {
    return sendError(res, 400, 'Source root not configured')
  }

  const requestPath = req.query.path || ''
  const resolved = safeResolve(config.srcRoot, requestPath)

  if (!resolved) {
    return sendError(res, 400, 'Invalid path')
  }

  if (!fs.existsSync(resolved)) {
    return sendError(res, 404, 'File not found')
  }

  if (!fs.statSync(resolved).isFile()) {
    return sendError(res, 400, 'Path is not a file')
  }

  const ext = path.extname(resolved).toLowerCase()
  if (BINARY_EXTENSIONS.has(ext)) {
    return sendError(res, 400, 'Binary files cannot be viewed', ext)
  }

  const stat = fs.statSync(resolved)
  if (stat.size > 2 * 1024 * 1024) {
    return sendError(res, 400, 'File too large (> 2MB)', String(stat.size))
  }

  try {
    const content = fs.readFileSync(resolved, 'utf-8')
    const lines = content.split('\n')
    const language = LANGUAGE_MAP[ext] || 'plaintext'

    res.json({
      path: requestPath,
      content,
      language,
      size: stat.size,
      sizeDisplay: humanSize(stat.size),
      lineCount: lines.length,
    })
  } catch (e) {
    sendError(res, 500, 'Failed to read file', String(e))
  }
})

// ─── Doc File API ─────────────────────────────────────────────────────────────

app.get('/api/docs/files', (req, res) => {
  if (!config.docRoot) {
    return sendError(res, 400, 'Doc root not configured')
  }

  const requestPath = req.query.path || ''
  const resolved = safeResolve(config.docRoot, requestPath)

  if (!resolved) {
    return sendError(res, 400, 'Invalid path')
  }

  if (!fs.existsSync(resolved)) {
    return sendError(res, 404, 'Path not found')
  }

  if (!fs.statSync(resolved).isDirectory()) {
    return sendError(res, 400, 'Path is not a directory')
  }

  try {
    const entries = fs.readdirSync(resolved, { withFileTypes: true })
      .filter(d => !d.name.startsWith('.'))
      .sort((a, b) => {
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
          path: path.relative(config.docRoot, fullPath).replace(/\\/g, '/'),
          type: d.isDirectory() ? 'directory' : 'file',
          size,
          sizeDisplay: d.isFile() ? humanSize(size) : '',
          extension: d.isFile() ? ext : undefined,
        }
      })

    res.json({ path: requestPath, entries })
  } catch (e) {
    sendError(res, 500, 'Failed to read directory', String(e))
  }
})

app.get('/api/docs/file', (req, res) => {
  if (!config.docRoot) {
    return sendError(res, 400, 'Doc root not configured')
  }

  const requestPath = req.query.path || ''
  const resolved = safeResolve(config.docRoot, requestPath)

  if (!resolved) {
    return sendError(res, 400, 'Invalid path')
  }

  if (!fs.existsSync(resolved)) {
    return sendError(res, 404, 'File not found')
  }

  if (!fs.statSync(resolved).isFile()) {
    return sendError(res, 400, 'Path is not a file')
  }

  const ext = path.extname(resolved).toLowerCase()
  if (BINARY_EXTENSIONS.has(ext)) {
    return sendError(res, 400, 'Binary files cannot be viewed', ext)
  }

  const stat = fs.statSync(resolved)
  if (stat.size > 2 * 1024 * 1024) {
    return sendError(res, 400, 'File too large (> 2MB)', String(stat.size))
  }

  try {
    const content = fs.readFileSync(resolved, 'utf-8')
    const lines = content.split('\n')
    const language = LANGUAGE_MAP[ext] || 'plaintext'

    res.json({
      path: requestPath,
      content,
      language,
      size: stat.size,
      sizeDisplay: humanSize(stat.size),
      lineCount: lines.length,
    })
  } catch (e) {
    sendError(res, 500, 'Failed to read file', String(e))
  }
})

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Start server
app.listen(PORT, () => {
  console.log(`Claude Code Visualizer API Server running on port ${PORT}`)
  console.log(`Source root: ${config.srcRoot || '(not configured)'}`)
  console.log(`Doc root: ${config.docRoot || '(not configured)'}`)
})

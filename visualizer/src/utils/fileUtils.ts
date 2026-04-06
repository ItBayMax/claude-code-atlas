/**
 * Strips the `src/` prefix from a file path when srcRoot already points to the src directory.
 *
 * The modules.ts data contains file paths like `src/main.tsx` (relative to project root).
 * If the user configures srcRoot to point to the `src` directory itself (not project root),
 * the API should receive paths without the `src/` prefix to avoid double `src/` paths.
 *
 * @param filePath - e.g. "src/main.tsx" or "tools/BashTool/index.ts"
 * @param srcRoot  - e.g. "D:\\...\\claude_code_analyze\\src" or "D:\\...\\claude_code_analyze"
 */
export function stripSrcPrefix(filePath: string, srcRoot: string | null): string {
  if (!srcRoot || !filePath) return filePath

  // Normalize: remove trailing slashes
  const normalizedRoot = srcRoot.replace(/[\\/]+$/, '')
  // Detect if srcRoot points directly to the `src` directory
  const endsWithSrcDir =
    /[/\\]src$/.test(normalizedRoot) || normalizedRoot.endsWith('/src') || normalizedRoot.endsWith('\\src')

  if (endsWithSrcDir) {
    // Strip leading "src/" or "src\" from the file path
    return filePath.replace(/^src[\\/]/, '')
  }

  // srcRoot is project root or other location — keep path as-is
  return filePath
}

/**
 * Detects language from file extension.
 */
export function detectLanguage(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase()
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
    css: 'css', scss: 'scss', less: 'less',
    json: 'json', md: 'markdown', yaml: 'yaml', yml: 'yaml',
    html: 'html', xml: 'xml',
    sh: 'bash', bash: 'bash', zsh: 'bash',
    py: 'python', rb: 'ruby', go: 'go', rs: 'rust',
    java: 'java', kt: 'kotlin', c: 'c', cpp: 'cpp', h: 'c',
    sql: 'sql', graphql: 'graphql', gql: 'graphql',
    toml: 'toml', ini: 'ini', env: 'dotenv',
    txt: 'plaintext', log: 'plaintext',
  }
  return map[ext || ''] || 'plaintext'
}

export interface ParsedMethod {
  name: string
  line: number
  type: 'function' | 'class' | 'interface' | 'type' | 'const'
  visibility?: 'export' | ''
}

/**
 * Parses a TypeScript/JavaScript file content and extracts method/class declarations.
 */
export function parseMethods(content: string): ParsedMethod[] {
  const methods: ParsedMethod[] = []
  const lines = content.split('\n')

  // Regex patterns for common TypeScript/JS declarations
  const patterns: Array<{ regex: RegExp; type: ParsedMethod['type'] }> = [
    // export async function / export function / async function / function
    { regex: /^(\s*)(export\s+)?(async\s+)?function\s+(\w+)/, type: 'function' },
    // export const / const (arrow functions, variables)
    { regex: /^(\s*)(export\s+)?const\s+(\w+)\s*=/, type: 'const' },
    // export class / class
    { regex: /^(\s*)(export\s+)?class\s+(\w+)/, type: 'class' },
    // export interface / interface
    { regex: /^(\s*)(export\s+)?interface\s+(\w+)/, type: 'interface' },
    // export type / type alias
    { regex: /^(\s*)(export\s+)?type\s+(\w+)/, type: 'type' },
    // Arrow function assigned to const with export
    { regex: /^(\s*)(export\s+)?const\s+(\w+)\s*:\s*\w+\s*=/, type: 'const' },
  ]

  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    for (const { regex, type } of patterns) {
      const match = trimmed.match(regex)
      if (match) {
        // Extract the name: group index varies by pattern
        let name = ''
        if (type === 'function') name = match[4] || ''
        else if (type === 'const') name = match[3] || ''
        else if (type === 'class') name = match[3] || ''
        else if (type === 'interface') name = match[3] || ''
        else if (type === 'type') name = match[3] || ''

        if (name && !name.startsWith('_')) {
          methods.push({
            name,
            line: idx + 1,
            type,
            visibility: match[2]?.trim() ? 'export' : '',
          })
        }
        break
      }
    }
  })

  return methods
}

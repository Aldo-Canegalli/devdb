export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const INLINE_TEXT_LIMIT = 256 * 1024

const CODE_EXTS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'py',
  'sql',
  'json',
  'html',
  'htm',
  'css',
  'scss',
  'xml',
  'yaml',
  'yml',
  'toml',
  'sh',
  'bash',
  'ps1',
  'rs',
  'go',
  'java',
  'c',
  'cpp',
  'h',
  'hpp',
  'cs',
  'php',
  'rb',
  'gd',
  'lua',
  'glsl',
])

const TEXT_EXTS = new Set(['txt', 'log', 'csv', 'tsv', 'env', 'ini', 'conf', 'cfg', 'gitignore', 'license'])
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'svg'])
const DOC_EXTS = new Set(['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'rtf'])
const EXEC_EXTS = new Set(['exe', 'msi', 'appimage', 'dmg', 'pkg', 'deb', 'rpm', 'bat', 'cmd', 'apk', 'app', 'bin'])
const ARCHIVE_EXTS = new Set(['zip', 'tar', 'gz', 'tgz', '7z', 'rar', 'xz'])

const MIME_MAP = {
  ts: 'text/typescript',
  tsx: 'text/tsx',
  js: 'application/javascript',
  jsx: 'text/jsx',
  mjs: 'application/javascript',
  cjs: 'application/javascript',
  py: 'text/x-python',
  sql: 'application/sql',
  json: 'application/json',
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  md: 'text/markdown',
  markdown: 'text/markdown',
  txt: 'text/plain',
  csv: 'text/csv',
  log: 'text/plain',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  exe: 'application/vnd.microsoft.portable-executable',
  msi: 'application/x-msi',
  zip: 'application/zip',
}

export function getFileExtension(pathOrName) {
  const base = String(pathOrName || '').split('/').pop() || String(pathOrName || '')
  const idx = base.lastIndexOf('.')
  if (idx <= 0) return base.toLowerCase() === 'readme' ? 'md' : ''
  return base.slice(idx + 1).toLowerCase()
}

export function inferMimeType(pathOrName, provided) {
  const clean = String(provided || '').split(';')[0].trim().toLowerCase()
  if (clean && clean !== 'application/octet-stream') return clean
  const ext = getFileExtension(pathOrName)
  return MIME_MAP[ext] || (CODE_EXTS.has(ext) || TEXT_EXTS.has(ext) ? 'text/plain' : 'application/octet-stream')
}

export function classifyFile(pathOrName, mime) {
  const ext = getFileExtension(pathOrName)
  const lowerMime = String(mime || '').toLowerCase()
  if (ext === 'md' || ext === 'markdown' || lowerMime === 'text/markdown') return 'markdown'
  if (ext === 'pdf' || lowerMime === 'application/pdf') return 'pdf'
  if (IMAGE_EXTS.has(ext) || lowerMime.startsWith('image/')) return 'image'
  if (EXEC_EXTS.has(ext)) return 'executable'
  if (DOC_EXTS.has(ext)) return 'document'
  if (ARCHIVE_EXTS.has(ext)) return 'archive'
  if (CODE_EXTS.has(ext)) return 'code'
  if (TEXT_EXTS.has(ext) || lowerMime.startsWith('text/') || lowerMime === 'application/json') return 'text'
  return 'binary'
}

export function isCodeFile(pathOrName) {
  return classifyFile(pathOrName) === 'code'
}

export function isExecutableFile(pathOrName) {
  return classifyFile(pathOrName) === 'executable'
}

export function isTextLikeFile(pathOrName, mime) {
  const cat = classifyFile(pathOrName, mime)
  return cat === 'code' || cat === 'markdown' || cat === 'text'
}

export function getPlatformLabel(pathOrName) {
  const ext = getFileExtension(pathOrName)
  if (ext === 'exe' || ext === 'msi' || ext === 'bat' || ext === 'cmd') return 'Windows'
  if (ext === 'dmg' || ext === 'pkg' || ext === 'app') return 'macOS'
  if (ext === 'appimage' || ext === 'deb' || ext === 'rpm') return 'Linux'
  if (ext === 'apk') return 'Android'
  return 'Cross-platform'
}

export function formatBytes(bytes) {
  const value = Number(bytes || 0)
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(value >= 10240 ? 0 : 1)} KB`
  return `${(value / (1024 * 1024)).toFixed(2)} MB`
}

export function sanitizeRepoFilePath(rawPath) {
  const normalized = String(rawPath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .trim()
  const parts = normalized.split('/').filter(Boolean)
  if (!parts.length || parts.some((p) => p === '.' || p === '..')) {
    throw new Error('Invalid file path.')
  }
  return parts.join('/')
}

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

const UPLOADS_ROOT = path.resolve(process.cwd(), 'data', 'uploads')

function resolveSafeUploadPath(relativePath) {
  const clean = String(relativePath || '').replace(/\\/g, '/').replace(/^\/+/, '')
  const resolved = path.resolve(UPLOADS_ROOT, clean)
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep) && resolved !== UPLOADS_ROOT) {
    throw new Error('Invalid upload storage path.')
  }
  return resolved
}

export function buildStorageRelativePath(repoId, filePath) {
  const safeName = String(filePath || 'file')
    .replace(/\\/g, '/')
    .replace(/[^a-zA-Z0-9._/-]/g, '_')
    .replace(/\.\.+/g, '_')
    .replace(/^\/+/, '')
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  return `${Number(repoId)}/${stamp}_${safeName.replace(/\//g, '__')}`
}

export async function saveUploadedFile(repoId, filePath, data) {
  const relativePath = buildStorageRelativePath(repoId, filePath)
  const fullPath = resolveSafeUploadPath(relativePath)
  await mkdir(path.dirname(fullPath), { recursive: true })
  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(String(data ?? ''), 'utf8')
  await writeFile(fullPath, buffer)
  return relativePath
}

export async function readStoredFile(relativePath) {
  const fullPath = resolveSafeUploadPath(relativePath)
  return readFile(fullPath)
}

export async function deleteStoredFile(relativePath) {
  if (!relativePath) return
  try {
    const fullPath = resolveSafeUploadPath(relativePath)
    await rm(fullPath, { force: true })
  } catch {
    // Ignore missing files during cleanup
  }
}

export async function deleteRepoUploadDir(repoId) {
  try {
    const fullPath = resolveSafeUploadPath(String(Number(repoId)))
    await rm(fullPath, { recursive: true, force: true })
  } catch {
    // Ignore missing directory during cleanup
  }
}

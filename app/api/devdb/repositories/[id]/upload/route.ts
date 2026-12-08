import { NextRequest, NextResponse } from 'next/server'
import { database, transaction } from '@/lib/database.mjs'
import {
  HttpError,
  assertRepoAccess,
  logRepoActivity,
  normalizeFile,
  session,
} from '@/lib/backend.mjs'
import {
  INLINE_TEXT_LIMIT,
  MAX_FILE_BYTES,
  inferMimeType,
  isTextLikeFile,
  sanitizeRepoFilePath,
} from '@/lib/file-types'
import { deleteStoredFile, saveUploadedFile } from '@/lib/file-storage.mjs'

export const runtime = 'nodejs'

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  let newStoragePath: string | null = null
  try {
    const origin = request.headers.get('origin')
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
    if (origin && host && new URL(origin).host !== host) {
      return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 })
    }

    const user = await session(request.cookies.get('devdb_session')?.value)
    if (!user) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 })

    const { id: repoId } = await context.params
    const repo = await assertRepoAccess(repoId, user, true)

    const formData = await request.formData()
    const uploaded = formData.get('file')
    if (!(uploaded instanceof File)) {
      return NextResponse.json({ error: 'Please select a file to upload.' }, { status: 400 })
    }
    if (uploaded.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: 'File must be 10 MB or smaller.' }, { status: 400 })
    }

    const rawPath = String(formData.get('file_path') || uploaded.name || '').trim()
    let filePath = ''
    try {
      filePath = sanitizeRepoFilePath(rawPath)
    } catch {
      return NextResponse.json(
        { error: 'Use a relative file path without .. segments.' },
        { status: 400 },
      )
    }
    if (filePath.length > 255) {
      return NextResponse.json({ error: 'File path is too long (max 255 characters).' }, { status: 400 })
    }

    const buffer = Buffer.from(await uploaded.arrayBuffer())
    if (buffer.length > MAX_FILE_BYTES) {
      return NextResponse.json({ error: 'File must be 10 MB or smaller.' }, { status: 400 })
    }

    const mimeType = inferMimeType(filePath, uploaded.type)
    const textLike = isTextLikeFile(filePath, mimeType)
    const isBinary = !textLike
    const storeInline = textLike && buffer.length <= INLINE_TEXT_LIMIT
    const inlineContent = storeInline ? buffer.toString('utf8') : ''

    if (!storeInline) {
      newStoragePath = await saveUploadedFile(repo.id, filePath, buffer)
    }

    let oldStoragePath: string | null = null
    const item = await transaction(
      async (tx: {
        query(
          sql: string,
          params?: unknown[],
        ): Promise<{ rows: Record<string, unknown>[]; insertId?: number }>
      }) => {
        const existing = (
          await tx.query('SELECT id,storage_path FROM files WHERE repository_id=? AND file_path=?', [
            repo.id,
            filePath,
          ])
        ).rows[0]

        let fileId: number
        if (existing) {
          oldStoragePath = (existing.storage_path as string) || null
        await logRepoActivity(tx, user, repo.id, 'Updated a file')
        await tx.query(
          'UPDATE files SET file_name=?,content=?,mime_type=?,storage_path=?,is_binary=?,file_size=?,version=version+1 WHERE id=?',
          [
            filePath.split('/').pop(),
            inlineContent,
            mimeType,
            newStoragePath,
            isBinary,
            buffer.length,
            existing.id,
          ],
        )
        fileId = Number(existing.id)
      } else {
        await logRepoActivity(tx, user, repo.id, 'Added a file')
        const res = await tx.query(
          'INSERT INTO files(repository_id,file_path,file_name,content,mime_type,storage_path,is_binary,file_size) VALUES(?,?,?,?,?,?,?,?)',
          [
            repo.id,
            filePath,
            filePath.split('/').pop(),
            inlineContent,
            mimeType,
            newStoragePath,
            isBinary,
            buffer.length,
          ],
        )
        fileId = Number(res.insertId)
      }
      const saved = (await tx.query('SELECT * FROM files WHERE id=?', [fileId])).rows[0]
      return normalizeFile(saved)
    })

    if (oldStoragePath && oldStoragePath !== newStoragePath) {
      await deleteStoredFile(oldStoragePath)
    }

    return NextResponse.json({ item }, { status: 201 })
  } catch (error) {
    if (newStoragePath) await deleteStoredFile(newStoragePath)
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    const code = (error as { code?: string })?.code
    if (code === 'ER_DUP_ENTRY') {
      return NextResponse.json({ error: 'That value is already in use.' }, { status: 409 })
    }
    console.error('[upload]', error)
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 })
  }
}

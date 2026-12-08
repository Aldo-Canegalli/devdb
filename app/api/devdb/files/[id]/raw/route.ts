import { NextRequest, NextResponse } from 'next/server'
import { database } from '@/lib/database.mjs'
import {
  HttpError,
  assertRepoAccess,
  resolveShareTokenAccess,
  session,
} from '@/lib/backend.mjs'
import { inferMimeType } from '@/lib/file-types'
import { readStoredFile } from '@/lib/file-storage.mjs'

export const runtime = 'nodejs'

const SAFE_INLINE_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'text/plain',
  'text/markdown',
  'text/csv',
])

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params
    const fileId = Number(id)
    if (!Number.isSafeInteger(fileId) || fileId < 1) {
      return NextResponse.json({ error: 'Invalid identifier.' }, { status: 400 })
    }

    const row = (await database().query('SELECT * FROM files WHERE id=?', [fileId])).rows[0]
    if (!row) return NextResponse.json({ error: 'File not found.' }, { status: 404 })

    const shareToken = request.nextUrl.searchParams.get('token')
    if (shareToken) {
      await resolveShareTokenAccess(row.repository_id, shareToken)
    } else {
      const user = await session(request.cookies.get('devdb_session')?.value)
      await assertRepoAccess(row.repository_id, user, false)
    }

    const buffer = row.storage_path
      ? await readStoredFile(row.storage_path)
      : Buffer.from(String(row.content ?? ''), 'utf8')

    const mimeType = inferMimeType(row.file_path, row.mime_type)
    const forceDownload = request.nextUrl.searchParams.get('download') === '1'
    const canInline = !forceDownload && SAFE_INLINE_MIMES.has(mimeType)
    const fileName = String(row.file_name || row.file_path.split('/').pop() || 'file').replace(
      /["\r\n]/g,
      '_',
    )

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': canInline ? mimeType : 'application/octet-stream',
        'Content-Length': String(buffer.length),
        'Content-Disposition': `${canInline ? 'inline' : 'attachment'}; filename="${fileName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=60',
      },
    })
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('[raw]', error)
    return NextResponse.json({ error: 'Could not read file.' }, { status: 500 })
  }
}

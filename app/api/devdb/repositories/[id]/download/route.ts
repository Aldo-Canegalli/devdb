import { NextRequest, NextResponse } from 'next/server'
import JSZip from 'jszip'
import { database } from '@/lib/database.mjs'
import {
  HttpError,
  assertRepoAccess,
  resolveShareTokenAccess,
  session,
} from '@/lib/backend.mjs'
import { readStoredFile } from '@/lib/file-storage.mjs'

export const runtime = 'nodejs'

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params
    const repoId = Number(id)
    if (!Number.isSafeInteger(repoId) || repoId < 1) {
      return NextResponse.json({ error: 'Invalid identifier.' }, { status: 400 })
    }

    const shareToken = request.nextUrl.searchParams.get('token')
    let repo: { id: number; name: string }
    if (shareToken) {
      repo = await resolveShareTokenAccess(repoId, shareToken)
    } else {
      const user = await session(request.cookies.get('devdb_session')?.value)
      repo = await assertRepoAccess(repoId, user, false)
    }

    const files = (
      await database().query(
        'SELECT id,file_path,content,storage_path FROM files WHERE repository_id=? ORDER BY file_path',
        [repo.id],
      )
    ).rows

    const zip = new JSZip()
    const rootFolder = zip.folder(repo.name.replace(/[^a-zA-Z0-9._-]/g, '_') || `repo-${repo.id}`)!
    for (const file of files) {
      const cleanPath = String(file.file_path || '').replace(/^\/+/, '')
      if (!cleanPath) continue
      if (file.storage_path) {
        try {
          const buf = await readStoredFile(file.storage_path)
          rootFolder.file(cleanPath, buf)
          continue
        } catch {
          // Fall back to empty/inline content if missing on disk
        }
      }
      rootFolder.file(cleanPath, String(file.content ?? ''))
    }

    const zipBuffer = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    })

    const safeName = `${repo.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'repository'}-package.zip`

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Length': String(zipBuffer.byteLength),
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('[download-zip]', error)
    return NextResponse.json({ error: 'Could not build package archive.' }, { status: 500 })
  }
}

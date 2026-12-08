import { NextRequest, NextResponse } from 'next/server'
import { database } from '@/lib/database.mjs'
import { HttpError, assertRepoAccess, session } from '@/lib/backend.mjs'
import { deleteStoredFile, readStoredFile, saveUploadedFile } from '@/lib/file-storage.mjs'

export const runtime = 'nodejs'

const MAX_COVER_BYTES = 2 * 1024 * 1024

function normalizeCoverPosition(raw: unknown): string {
  const match = String(raw || '').trim().match(/^(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%$/)
  if (!match) return '50% 50%'
  const x = Math.max(0, Math.min(100, Math.round(Number(match[1]))))
  const y = Math.max(0, Math.min(100, Math.round(Number(match[2]))))
  return `${x}% ${y}%`
}

function detectLightweightImage(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null
  // JPEG magic bytes: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' }
  }
  // WebP magic bytes: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' }
  }
  return null
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id: repoId } = await context.params
    const user = await session(request.cookies.get('devdb_session')?.value)
    const repo = await assertRepoAccess(repoId, user, false)
    if (!repo.cover_image) {
      return NextResponse.json({ error: 'Cover image not found.' }, { status: 404 })
    }
    const buffer = await readStoredFile(repo.cover_image)
    const detected = detectLightweightImage(buffer)
    const mime =
      detected?.mime ||
      (String(repo.cover_image).toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg')

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Content-Length': String(buffer.length),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=300',
      },
    })
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('[cover-get]', error)
    return NextResponse.json({ error: 'Cover image not found.' }, { status: 404 })
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  let savedPath: string | null = null
  try {
    const origin = request.headers.get('origin')
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
    if (origin && host && new URL(origin).host !== host) {
      return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 })
    }

    const user = await session(request.cookies.get('devdb_session')?.value)
    if (!user) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 })

    const { id: repoId } = await context.params
    const repo = await assertRepoAccess(repoId, user, false)
    if (repo.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the owner can do that.' }, { status: 403 })
    }

    const formData = await request.formData()
    const uploaded = formData.get('cover')
    if (!(uploaded instanceof File)) {
      return NextResponse.json({ error: 'Please select a JPG or WebP image.' }, { status: 400 })
    }
    if (uploaded.size > MAX_COVER_BYTES) {
      return NextResponse.json({ error: 'Cover image must be 2 MB or smaller.' }, { status: 400 })
    }

    const lowerName = uploaded.name.toLowerCase()
    const lowerMime = (uploaded.type || '').toLowerCase()
    const allowedByMeta =
      lowerMime === 'image/jpeg' ||
      lowerMime === 'image/jpg' ||
      lowerMime === 'image/webp' ||
      /\.(jpe?g|webp)$/.test(lowerName)
    if (!allowedByMeta) {
      return NextResponse.json(
        { error: 'Only JPG or WebP cover images are allowed (max 2 MB).' },
        { status: 400 },
      )
    }

    const buffer = Buffer.from(await uploaded.arrayBuffer())
    if (buffer.length > MAX_COVER_BYTES) {
      return NextResponse.json({ error: 'Cover image must be 2 MB or smaller.' }, { status: 400 })
    }
    const detected = detectLightweightImage(buffer)
    if (!detected) {
      return NextResponse.json(
        { error: 'Only valid JPG or WebP images are allowed.' },
        { status: 400 },
      )
    }

    const position = normalizeCoverPosition(formData.get('position'))
    const oldCover = repo.cover_image || null
    savedPath = await saveUploadedFile(repo.id, `cover.${detected.ext}`, buffer)
    await database().query('UPDATE repositories SET cover_image=?, cover_position=? WHERE id=?', [
      savedPath,
      position,
      repo.id,
    ])
    if (oldCover && oldCover !== savedPath) {
      await deleteStoredFile(oldCover)
    }
    return NextResponse.json({ cover_image: savedPath, cover_position: position }, { status: 200 })
  } catch (error) {
    if (savedPath) await deleteStoredFile(savedPath)
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('[cover-post]', error)
    return NextResponse.json({ error: 'Cover upload failed.' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const origin = request.headers.get('origin')
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
    if (origin && host && new URL(origin).host !== host) {
      return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 })
    }

    const user = await session(request.cookies.get('devdb_session')?.value)
    if (!user) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 })

    const { id: repoId } = await context.params
    const repo = await assertRepoAccess(repoId, user, false)
    if (repo.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the owner can do that.' }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    const position = normalizeCoverPosition(body?.position)
    await database().query('UPDATE repositories SET cover_position=? WHERE id=?', [position, repo.id])
    return NextResponse.json({ cover_position: position }, { status: 200 })
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('[cover-patch]', error)
    return NextResponse.json({ error: 'Could not save cover framing.' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const origin = request.headers.get('origin')
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
    if (origin && host && new URL(origin).host !== host) {
      return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 })
    }

    const user = await session(request.cookies.get('devdb_session')?.value)
    if (!user) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 })

    const { id: repoId } = await context.params
    const repo = await assertRepoAccess(repoId, user, false)
    if (repo.owner_id !== user.id) {
      return NextResponse.json({ error: 'Only the owner can do that.' }, { status: 403 })
    }

    const oldCover = repo.cover_image || null
    await database().query("UPDATE repositories SET cover_image=NULL, cover_position='50% 50%' WHERE id=?", [
      repo.id,
    ])
    if (oldCover) await deleteStoredFile(oldCover)
    return NextResponse.json({ ok: true }, { status: 200 })
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('[cover-delete]', error)
    return NextResponse.json({ error: 'Could not remove cover image.' }, { status: 500 })
  }
}

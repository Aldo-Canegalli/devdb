import { NextRequest, NextResponse } from 'next/server'
import { handle, session } from '@/lib/backend.mjs'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
type Context = { params: Promise<{ path: string[] }> }

const conflictErrnos = new Set([1451, 1452, 4025, 1644])
const conflictCodes = new Set([
  'ER_NO_REFERENCED_ROW_2',
  'ER_ROW_IS_REFERENCED_2',
  'ER_CONSTRAINT_FAILED',
  'ER_SIGNAL_EXCEPTION',
  '23503',
  '23514',
  '22P02',
  'P0001',
])

async function route(request: NextRequest, context: Context) {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {
      const origin = request.headers.get('origin')
      if (origin) {
        let sameOrigin = false
        try {
          const source = new URL(origin)
          sameOrigin =
            ['http:', 'https:'].includes(source.protocol) &&
            source.host === request.headers.get('host')
        } catch {}
        if (!sameOrigin)
          return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 })
      }
      if (Number(request.headers.get('content-length') || 0) > 12 * 1024 * 1024)
        return NextResponse.json({ error: 'Request too large.' }, { status: 413 })
    }
    const token = request.cookies.get('devdb_session')?.value
    const body =
      request.method === 'GET'
        ? Object.fromEntries(request.nextUrl.searchParams)
        : await request.json().catch(() => ({}))
    const data = await handle(
      request.method,
      (await context.params).path,
      body,
      await session(token),
      token,
    )
    const { sessionToken, clearSession, ...payload } = data
    const response = NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } })
    if (sessionToken)
      response.cookies.set('devdb_session', sessionToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.COOKIE_SECURE === 'true',
        path: '/',
        maxAge: 604800,
      })
    if (clearSession) response.cookies.set('devdb_session', '', { path: '/', maxAge: 0 })
    return response
  } catch (error: unknown) {
    const e = error as { status?: number; code?: string; errno?: number; message?: string }
    const isDuplicate = e.code === 'ER_DUP_ENTRY' || e.code === '23505' || e.errno === 1062
    const isConstraint =
      (e.code && conflictCodes.has(e.code)) || (e.errno && conflictErrnos.has(e.errno))
    const status = e.status || (isDuplicate ? 409 : isConstraint ? 400 : 500)
    const message = e.status
      ? e.message
      : isDuplicate
        ? 'This record already exists.'
        : isConstraint
          ? 'This operation conflicts with related records.'
          : 'The database is currently unavailable. Please try again in a moment.'
    if (status === 500) console.error('DevDB request failed:', e.code || e.errno || e.message)
    return NextResponse.json({ error: message }, { status })
  }
}
export { route as GET, route as POST, route as PATCH, route as DELETE }

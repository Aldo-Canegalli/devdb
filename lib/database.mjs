import mysql from 'mysql2/promise'
import pg from 'pg'

const key = Symbol.for('devdb.database')
const modeKey = Symbol.for('devdb.database.mode')

const RETURNING_ID_TABLES = new Set([
  'users',
  'repositories',
  'files',
  'issues',
  'comments',
  'conversations',
  'messages',
  'collaborators',
  'pull_requests',
  'pull_request_reviews',
  'forum_threads',
  'forum_comments',
  'tags',
  'repository_tags',
  'follows',
  'forks',
  'notifications',
  'activity_log',
  'subscriptions',
  'transactions',
  'invoices',
  'payment_methods',
])

export function getDatabaseMode() {
  const explicit = (process.env.DATABASE_MODE || '').trim().toLowerCase()
  if (explicit === 'postgres' || explicit === 'postgresql' || explicit === 'supabase') {
    return 'postgres'
  }
  if (explicit === 'mariadb' || explicit === 'mysql') {
    return 'mariadb'
  }
  const uri = process.env.DATABASE_URL || ''
  if (/^postgres(ql)?:\/\//i.test(uri)) {
    return 'postgres'
  }
  return 'mariadb'
}

function getPostgresSchema() {
  const raw = (process.env.DATABASE_SCHEMA || 'devdb').trim()
  return /^[a-z_][a-z0-9_]*$/i.test(raw) ? raw : 'devdb'
}

function normalizeMysqlResult(raw) {
  if (Array.isArray(raw)) return { rows: raw, insertId: undefined, affectedRows: undefined }
  return {
    rows: [],
    insertId: raw?.insertId,
    affectedRows: raw?.affectedRows,
  }
}

function normalizePgResult(raw) {
  const firstId = raw?.rows?.[0]?.id
  return {
    rows: raw?.rows || [],
    insertId: firstId !== undefined && firstId !== null ? Number(firstId) : undefined,
    affectedRows: raw?.rowCount ?? 0,
  }
}

function replacePlaceholdersOutsideQuotes(sql) {
  let out = ''
  let index = 0
  let inSingle = false
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i]
    if (ch === "'") {
      out += ch
      if (inSingle && sql[i + 1] === "'") {
        out += "'"
        i += 1
      } else {
        inSingle = !inSingle
      }
    } else if (ch === '?' && !inSingle) {
      index += 1
      out += `$${index}`
    } else {
      out += ch
    }
  }
  return out
}

export function toPostgresSql(sql) {
  let text = sql.trim()

  // Session actor helper
  if (/^SET\s+@app_actor_id\s*=\s*\?\s*,\s*@app_transaction_id\s*=\s*\?$/i.test(text)) {
    return "SELECT set_config('app.actor_id', $1, true), set_config('app.transaction_id', $2, true)"
  }

  let addOnConflictNothing = false
  if (/^INSERT\s+IGNORE\s+INTO\s+/i.test(text)) {
    text = text.replace(/^INSERT\s+IGNORE\s+INTO\s+/i, 'INSERT INTO ')
    addOnConflictNothing = true
  }

  // Date arithmetic helpers
  text = text.replace(
    /DATE_ADD\(\s*CURRENT_TIMESTAMP\(3\)\s*,\s*INTERVAL\s+\?\s+DAY\s*\)/gi,
    "(CURRENT_TIMESTAMP(3) + (?::int * INTERVAL '1 day'))",
  )
  text = text.replace(
    /DATE_ADD\(\s*CURRENT_TIMESTAMP\(3\)\s*,\s*INTERVAL\s+(\d+)\s+DAY\s*\)/gi,
    "(CURRENT_TIMESTAMP(3) + INTERVAL '$1 day')",
  )
  text = text.replace(
    /DATE_SUB\(\s*CURRENT_TIMESTAMP\(3\)\s*,\s*INTERVAL\s+(\d+)\s+DAY\s*\)/gi,
    "(CURRENT_TIMESTAMP(3) - INTERVAL '$1 day')",
  )

  // PR review upsert
  text = text.replace(
    /ON\s+DUPLICATE\s+KEY\s+UPDATE\s+status\s*=\s*VALUES\(status\)\s*,\s*comment\s*=\s*VALUES\(comment\)/gi,
    'ON CONFLICT (pull_request_id, reviewer_id) DO UPDATE SET status=EXCLUDED.status,comment=EXCLUDED.comment',
  )

  // Append ON CONFLICT DO NOTHING for INSERT IGNORE
  if (addOnConflictNothing && !/ON\s+CONFLICT/i.test(text)) {
    text += ' ON CONFLICT DO NOTHING'
  }

  // Append RETURNING id on standard inserts so insertId works seamlessly
  if (/^INSERT\s+INTO\s+/i.test(text) && !/\bRETURNING\b/i.test(text) && !/\bON\s+CONFLICT\b/i.test(text)) {
    const match = text.match(/^INSERT\s+INTO\s+([a-z_][a-z0-9_]*)\b/i)
    if (match && RETURNING_ID_TABLES.has(match[1].toLowerCase())) {
      text += ' RETURNING id'
    }
  }

  return replacePlaceholdersOutsideQuotes(text)
}

export function getPool() {
  const mode = getDatabaseMode()
  if (!globalThis[key] || globalThis[modeKey] !== mode) {
    globalThis[modeKey] = mode
    if (mode === 'postgres') {
      const uri = process.env.DATABASE_URL
      if (!uri) throw new Error('DATABASE_URL is required when DATABASE_MODE=postgres.')
      const isLocal = /localhost|127\.0\.0\.1/.test(uri)
      globalThis[key] = new pg.Pool({
        connectionString: uri,
        max: Number(process.env.DATABASE_POOL_MAX || 5),
        ssl: isLocal ? false : { rejectUnauthorized: false },
      })
    } else {
      const uri =
        process.env.DATABASE_URL || 'mysql://devdb_user:devdb_pass_2026@127.0.0.1:3307/devdb'
      globalThis[key] = mysql.createPool({
        uri,
        connectionLimit: 10,
        waitForConnections: true,
        timezone: 'Z',
      })
    }
  }
  return globalThis[key]
}

export function database() {
  const mode = getDatabaseMode()
  const pool = getPool()
  if (mode === 'postgres') {
    const schema = getPostgresSchema()
    return {
      async query(sql, params = []) {
        const pgSql = toPostgresSql(sql)
        const conn = await pool.connect()
        try {
          await conn.query('BEGIN')
          await conn.query(`SET LOCAL search_path TO ${schema}`)
          const raw = await conn.query(pgSql, params)
          await conn.query('COMMIT')
          return normalizePgResult(raw)
        } catch (error) {
          await conn.query('ROLLBACK').catch(() => {})
          throw error
        } finally {
          conn.release()
        }
      },
    }
  }
  return {
    async query(sql, params = []) {
      const [result] = await pool.query(sql, params)
      return normalizeMysqlResult(result)
    },
  }
}

export async function transaction(action) {
  const mode = getDatabaseMode()
  const pool = getPool()
  if (mode === 'postgres') {
    const schema = getPostgresSchema()
    const conn = await pool.connect()
    const tx = {
      async query(sql, params = []) {
        const raw = await conn.query(toPostgresSql(sql), params)
        return normalizePgResult(raw)
      },
    }
    try {
      await conn.query('BEGIN')
      await conn.query(`SET LOCAL search_path TO ${schema}`)
      const result = await action(tx)
      await conn.query('COMMIT')
      return result
    } catch (error) {
      await conn.query('ROLLBACK').catch(() => {})
      throw error
    } finally {
      conn.release()
    }
  }

  const conn = await pool.getConnection()
  const tx = {
    async query(sql, params = []) {
      const [result] = await conn.query(sql, params)
      return normalizeMysqlResult(result)
    },
  }
  try {
    await conn.beginTransaction()
    const result = await action(tx)
    await conn.commit()
    return result
  } catch (error) {
    await conn.rollback().catch(() => {})
    throw error
  } finally {
    await conn.query('SET @app_actor_id = NULL, @app_transaction_id = NULL').catch(() => {})
    conn.release()
  }
}

export function splitSqlStatements(sqlText) {
  const statements = []
  let delimiter = ';'
  let buffer = ''
  const lines = sqlText.split(/\r?\n/)

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith('--')) continue
    const delimMatch = trimmed.match(/^DELIMITER\s+(.+)$/i)
    if (delimMatch) {
      if (buffer.trim()) {
        statements.push(buffer.trim())
        buffer = ''
      }
      delimiter = delimMatch[1].trim()
      continue
    }

    buffer += (buffer ? '\n' : '') + rawLine
    while (buffer.trimEnd().endsWith(delimiter)) {
      const withoutTrailing = buffer.trimEnd()
      const stmt = withoutTrailing.slice(0, withoutTrailing.length - delimiter.length).trim()
      if (stmt) statements.push(stmt)
      buffer = ''
      break
    }
  }

  if (buffer.trim()) statements.push(buffer.trim())
  return statements
}

export async function runSqlFile(conn, sqlText) {
  for (const statement of splitSqlStatements(sqlText)) {
    await conn.query(statement)
  }
}

export async function closeDatabase() {
  if (globalThis[key]) {
    await globalThis[key].end()
    delete globalThis[key]
    delete globalThis[modeKey]
  }
}

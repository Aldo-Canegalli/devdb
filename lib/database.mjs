import mysql from 'mysql2/promise'

const key = Symbol.for('devdb.database')

function normalizeResult(raw) {
  if (Array.isArray(raw)) return { rows: raw, insertId: undefined, affectedRows: undefined }
  return {
    rows: [],
    insertId: raw?.insertId,
    affectedRows: raw?.affectedRows,
  }
}

export function getPool() {
  if (!globalThis[key]) {
    const uri =
      process.env.DATABASE_URL || 'mysql://devdb_user:devdb_pass_2026@127.0.0.1:3307/devdb'
    globalThis[key] = mysql.createPool({
      uri,
      connectionLimit: 10,
      waitForConnections: true,
      timezone: 'Z',
    })
  }
  return globalThis[key]
}

export function database() {
  const pool = getPool()
  return {
    async query(sql, params = []) {
      const [result] = await pool.query(sql, params)
      return normalizeResult(result)
    },
  }
}

export async function transaction(action) {
  const pool = getPool()
  const conn = await pool.getConnection()
  const tx = {
    async query(sql, params = []) {
      const [result] = await conn.query(sql, params)
      return normalizeResult(result)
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
  }
}

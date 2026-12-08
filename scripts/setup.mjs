import { readFile } from 'node:fs/promises'
import { database, runSqlFile, closeDatabase } from '../lib/database.mjs'

const db = database()
try {
  const existing = await db.query("SHOW TABLES LIKE 'users'")
  if (!existing.rows.length) {
    const sql = await readFile(new URL('../database/mariadb-init.sql', import.meta.url), 'utf8')
    await runSqlFile(db, sql)
  } else {
    await db.query(`
      CREATE TABLE IF NOT EXISTS user_stars (
        starrer_id integer NOT NULL,
        starred_user_id integer NOT NULL,
        created_at datetime(3) DEFAULT CURRENT_TIMESTAMP(3),
        CONSTRAINT user_stars_pkey PRIMARY KEY (starrer_id, starred_user_id),
        CONSTRAINT user_stars_no_self CHECK (starrer_id <> starred_user_id),
        CONSTRAINT user_stars_starrer_fkey FOREIGN KEY (starrer_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT user_stars_starred_fkey FOREIGN KEY (starred_user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `)
    await db.query('ALTER TABLE files MODIFY COLUMN content LONGTEXT')
    const fileCols = await db.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'files'`
    )
    const colSet = new Set(fileCols.rows.map((r) => String(r.column_name || r.COLUMN_NAME).toLowerCase()))
    if (!colSet.has('mime_type')) {
      await db.query("ALTER TABLE files ADD COLUMN mime_type varchar(150) DEFAULT 'text/plain' AFTER content")
    }
    if (!colSet.has('storage_path')) {
      await db.query('ALTER TABLE files ADD COLUMN storage_path varchar(500) DEFAULT NULL AFTER mime_type')
    }
    if (!colSet.has('is_binary')) {
      await db.query('ALTER TABLE files ADD COLUMN is_binary boolean DEFAULT false AFTER storage_path')
    }
    await db
      .query('ALTER TABLE repositories DROP CONSTRAINT IF EXISTS repositories_repo_type_check')
      .catch(() => {})
    await db
      .query(
        "ALTER TABLE repositories ADD CONSTRAINT repositories_repo_type_check CHECK (repo_type IN ('game','code','document','txt','mixed'))",
      )
      .catch(() => {})
    await db.query("UPDATE repositories SET repo_type='document' WHERE repo_type='txt'")
    const repoCols = await db.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'repositories'`
    )
    const repoColSet = new Set(
      repoCols.rows.map((r) => String(r.column_name || r.COLUMN_NAME).toLowerCase()),
    )
    if (!repoColSet.has('cover_image')) {
      await db.query('ALTER TABLE repositories ADD COLUMN cover_image varchar(500) DEFAULT NULL AFTER visibility')
    }
    if (!repoColSet.has('cover_position')) {
      await db.query("ALTER TABLE repositories ADD COLUMN cover_position varchar(30) DEFAULT '50% 50%' AFTER cover_image")
    }
    await db.query(
      'CREATE OR REPLACE VIEW v_repositories AS SELECT r.*,(SELECT count(*) FROM stars s WHERE s.repository_id=r.id) AS stars_count,(SELECT count(*) FROM forks f WHERE f.original_repo_id=r.id) AS forks_count FROM repositories r',
    )
  }
  const users = await db.query('SELECT count(*) AS n FROM users')
  console.log(
    `DevDB MariaDB lista (${users.rows[0].n} usuarios). Cuenta de prueba: canegalli@devdb.test / DevDB.local.2026!`,
  )
} catch (e) {
  console.error('No se pudo conectar o preparar MariaDB:', e.message)
  process.exitCode = 1
} finally {
  await closeDatabase()
}

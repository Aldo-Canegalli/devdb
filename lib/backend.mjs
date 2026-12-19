import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { database, transaction } from './database.mjs'
import { hashPassword, verifyPassword } from './passwords.mjs'
import {
  MAX_FILE_BYTES,
  INLINE_TEXT_LIMIT,
  inferMimeType,
  sanitizeRepoFilePath,
} from './file-types.mjs'
import {
  saveUploadedFile,
  readStoredFile,
  deleteStoredFile,
  deleteRepoUploadDir,
} from './file-storage.mjs'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
const fail = (status, message) => {
  throw new HttpError(status, message)
}
const digest = (value) => createHash('sha256').update(value).digest('hex')
const exec = async (sql, params = []) => database().query(sql, params)
const rows = async (sql, params = []) => (await exec(sql, params)).rows
const one = async (sql, params = []) => (await rows(sql, params))[0]
const id = (value) => {
  const n = Number(value)
  if (!Number.isSafeInteger(n) || n < 1) fail(400, 'Invalid identifier.')
  return n
}
function text(body, key, max = 200, required = true) {
  const value = body[key]
  if (typeof value !== 'string' || value.length > max || (required && !value.trim()))
    fail(400, `Please enter a valid ${key.replaceAll('_', ' ')} (up to ${max} characters).`)
  return ['content', 'password', 'current_password', 'new_password'].includes(key)
    ? value
    : value.trim()
}
function choice(value, values) {
  if (!values.includes(value)) fail(400, 'Invalid selection.')
  return value
}
const normalizeRepoType = (value) => (value === 'txt' ? 'document' : value)
const normalizeRepo = (r) =>
  r
    ? {
        ...r,
        stars_count: Number(r.stars_count || 0),
        forks_count: Number(r.forks_count || 0),
        ...(Object.hasOwn(r, 'starred') ? { starred: Boolean(r.starred) } : {}),
      }
    : r

export const normalizeFile = (f) =>
  f
    ? {
        ...f,
        file_size: Number(f.file_size || 0),
        version: Number(f.version || 1),
        is_binary: Boolean(f.is_binary),
        mime_type: f.mime_type || inferMimeType(f.file_path),
      }
    : f

const profile = 'id,username,email,avatar_url,bio,created_at'
export async function session(token) {
  if (!token) return null
  return one(
    `SELECT u.${profile.split(',').join(',u.')} FROM app_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>CURRENT_TIMESTAMP(3)`,
    [digest(token)],
  )
}
async function createSession(user) {
  const token = randomBytes(32).toString('hex')
  await exec(
    'INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 7 DAY))',
    [digest(token), user.id],
  )
  return { user, sessionToken: token }
}
async function repository(repoId, user, write = false) {
  const repo = normalizeRepo(
    await one(
      'SELECT r.*,u.username AS owner FROM v_repositories r JOIN users u ON u.id=r.owner_id WHERE r.id=?',
      [id(repoId)],
    ),
  )
  if (!repo) fail(404, 'Repository not found.')
  if (!user) {
    if (!write && repo.visibility === 'public') return repo
    fail(401, 'Sign in to continue.')
  }
  const member = await one(
    'SELECT role FROM collaborators WHERE repository_id=? AND user_id=? AND accepted_at IS NOT NULL',
    [repo.id, user.id],
  )
  if (
    repo.owner_id !== user.id &&
    (write
      ? !['maintainer', 'writer'].includes(member?.role)
      : repo.visibility === 'private' && !member)
  )
    fail(403, 'You do not have access to this repository.')
  return repo
}
async function owner(repoId, user) {
  const repo = await repository(repoId, user)
  if (repo.owner_id !== user.id) fail(403, 'Only the owner can do that.')
  return repo
}
async function setActor(tx, user) {
  await tx.query('SET @app_actor_id = ?, @app_transaction_id = ?', [
    String(user.id),
    randomBytes(8).toString('hex'),
  ])
}
async function log(tx, user, repo, action, kind = 'update') {
  await setActor(tx, user)
  await tx.query(
    'INSERT INTO activity_log(user_id,repository_id,action,action_type) VALUES(?,?,?,?)',
    [user.id, repo, action, kind],
  )
}
export async function assertRepoAccess(repoId, user, write = false) {
  return repository(repoId, user, write)
}
export async function logRepoActivity(tx, user, repoId, action, kind = 'update') {
  return log(tx, user, repoId, action, kind)
}
export async function resolveShareTokenAccess(repoId, tokenValue) {
  const value = String(tokenValue || '').trim()
  if (!value) fail(403, 'Invalid access token.')
  const t = await one(
    "SELECT t.* FROM access_tokens t JOIN access_token_permissions p ON p.token_id=t.id AND p.permission_code='view' WHERE t.repository_id=? AND t.token_hash=? AND t.is_revoked=false AND (t.expires_at IS NULL OR t.expires_at>CURRENT_TIMESTAMP(3)) AND (t.max_uses IS NULL OR t.uses_count<=t.max_uses)",
    [id(repoId), digest(value)],
  )
  if (!t) fail(403, 'This token is invalid, expired, revoked or has reached its usage limit.')
  const repo = normalizeRepo(
    await one(
      'SELECT r.*,u.username AS owner FROM v_repositories r JOIN users u ON u.id=r.owner_id WHERE r.id=?',
      [id(repoId)],
    ),
  )
  if (!repo) fail(404, 'Repository not found.')
  return repo
}
async function hydrateTextContent(fileRow) {
  if (!fileRow) return ''
  if (fileRow.is_binary) return null
  if (fileRow.storage_path) {
    try {
      return (await readStoredFile(fileRow.storage_path)).toString('utf8')
    } catch {
      return fileRow.content ?? ''
    }
  }
  return fileRow.content ?? ''
}
async function compareRepositories(fromRepoId, toRepoId) {
  const [sourceFiles, targetFiles] = await Promise.all([
    rows('SELECT * FROM files WHERE repository_id=? ORDER BY file_path', [id(fromRepoId)]),
    rows('SELECT * FROM files WHERE repository_id=? ORDER BY file_path', [id(toRepoId)]),
  ])
  const targetMap = new Map(targetFiles.map((f) => [f.file_path, f]))
  const added = []
  const modified = []
  let unchangedCount = 0

  for (const sf of sourceFiles) {
    const tf = targetMap.get(sf.file_path)
    const sfNorm = normalizeFile(sf)
    if (!tf) {
      added.push({
        file_path: sfNorm.file_path,
        file_name: sfNorm.file_name,
        file_size: sfNorm.file_size,
        mime_type: sfNorm.mime_type,
        is_binary: sfNorm.is_binary,
        after: sfNorm.is_binary ? null : await hydrateTextContent(sf),
      })
      continue
    }
    const tfNorm = normalizeFile(tf)
    let same = false
    if (!sfNorm.is_binary && !tfNorm.is_binary) {
      const [afterText, beforeText] = await Promise.all([
        hydrateTextContent(sf),
        hydrateTextContent(tf),
      ])
      same = afterText === beforeText
      if (!same) {
        modified.push({
          file_path: sfNorm.file_path,
          file_name: sfNorm.file_name,
          file_size: sfNorm.file_size,
          mime_type: sfNorm.mime_type,
          is_binary: false,
          before: beforeText,
          after: afterText,
        })
      }
    } else {
      same =
        sfNorm.is_binary === tfNorm.is_binary &&
        sfNorm.file_size === tfNorm.file_size &&
        sfNorm.mime_type === tfNorm.mime_type &&
        !sf.storage_path &&
        !tf.storage_path
      if (!same) {
        modified.push({
          file_path: sfNorm.file_path,
          file_name: sfNorm.file_name,
          file_size: sfNorm.file_size,
          mime_type: sfNorm.mime_type,
          is_binary: sfNorm.is_binary,
          before: null,
          after: null,
        })
      }
    }
    if (same) unchangedCount += 1
  }
  return { added, modified, unchangedCount }
}
export async function handle(method, path, body, user, token) {
  const [resource, key, sub, child, extra] = path
  if (resource === 'shared' && method === 'POST') {
    const value = text(body, 'token', 128)
    return transaction(async (tx) => {
      const t = (
        await tx.query(
          "SELECT t.* FROM access_tokens t JOIN access_token_permissions p ON p.token_id=t.id AND p.permission_code='view' WHERE t.token_hash=? AND t.is_revoked=false AND (t.expires_at IS NULL OR t.expires_at>CURRENT_TIMESTAMP(3)) AND (t.max_uses IS NULL OR t.uses_count<t.max_uses) FOR UPDATE",
          [digest(value)],
        )
      ).rows[0]
      if (!t) fail(403, 'This token is invalid, expired, revoked or has reached its usage limit.')
      const item = (
        await tx.query(
          'SELECT r.id,r.name,r.description,r.repo_type,u.username AS owner FROM repositories r JOIN users u ON u.id=r.owner_id WHERE r.id=?',
          [t.repository_id],
        )
      ).rows[0]
      if (!item) fail(404, 'Repository not found.')
      const rawFiles = (
        await tx.query(
          'SELECT id,file_path,file_name,content,mime_type,storage_path,is_binary,version,file_size FROM files WHERE repository_id=? ORDER BY file_path',
          [item.id],
        )
      ).rows
      await tx.query(
        'UPDATE access_tokens SET uses_count=uses_count+1,last_used_at=CURRENT_TIMESTAMP(3) WHERE id=?',
        [t.id],
      )
      return { item, files: rawFiles.map(normalizeFile) }
    })
  }
  if (resource === 'auth') {
    if (key === 'me' && method === 'GET') {
      if (!user) return { user: null }
      const [rawCounts, friends] = await Promise.all([
        one(
          'SELECT (SELECT count(*) FROM notifications n LEFT JOIN notification_read_receipts rr ON rr.notification_id=n.id WHERE n.user_id=? AND rr.notification_id IS NULL) AS unreadNotifications,(SELECT count(*) FROM messages m JOIN conversations c ON c.id=m.conversation_id LEFT JOIN message_read_receipts rr ON rr.message_id=m.id WHERE (c.user1_id=? OR c.user2_id=?) AND m.sender_id<>? AND rr.message_id IS NULL) AS unreadMessages',
          [user.id, user.id, user.id, user.id],
        ),
        rows(
          'SELECT u.id,u.username,u.bio,u.avatar_url FROM follows f1 JOIN follows f2 ON f1.following_id=f2.follower_id AND f2.following_id=f1.follower_id JOIN users u ON u.id=f1.following_id WHERE f1.follower_id=? ORDER BY u.username ASC',
          [user.id],
        ),
      ])
      return {
        user,
        counts: {
          unreadNotifications: Number(
            rawCounts?.unreadNotifications ?? rawCounts?.unreadnotifications ?? 0,
          ),
          unreadMessages: Number(rawCounts?.unreadMessages ?? rawCounts?.unreadmessages ?? 0),
        },
        friends,
      }
    }
    if (key === 'logout' && method === 'POST') {
      if (token) await exec('DELETE FROM app_sessions WHERE token_hash=?', [digest(token)])
      return { ok: true, clearSession: true }
    }
    if (key === 'password' && method === 'POST') {
      if (!user) fail(401, 'Sign in to continue.')
      const currentPassword = text(body, 'current_password', 128),
        newPassword = text(body, 'new_password', 128)
      if (newPassword.length < 10) fail(400, 'New password must be at least 10 characters.')
      const existing = await one('SELECT password_hash FROM users WHERE id=?', [user.id])
      if (!existing || !verifyPassword(currentPassword, existing.password_hash))
        fail(401, 'Current password is incorrect.')
      const currentHash = token ? digest(token) : null
      await transaction(async (tx) => {
        await setActor(tx, user)
        await tx.query('UPDATE users SET password_hash=? WHERE id=?', [
          hashPassword(newPassword),
          user.id,
        ])
        await tx.query('DELETE FROM app_sessions WHERE user_id=? AND (? IS NULL OR token_hash<>?)', [
          user.id,
          currentHash,
          currentHash,
        ])
      })
      return { ok: true }
    }
    if (key === 'sessions') {
      if (!user) fail(401, 'Sign in to continue.')
      const currentHash = token ? digest(token) : null
      if (method === 'GET') {
        const items = await rows(
          'SELECT token_hash,expires_at FROM app_sessions WHERE user_id=? AND expires_at>CURRENT_TIMESTAMP(3) ORDER BY expires_at DESC',
          [user.id],
        )
        return {
          items: items.map((r) => ({
            id: r.token_hash.slice(0, 12),
            expires_at: r.expires_at,
            current: currentHash ? r.token_hash === currentHash : false,
          })),
        }
      }
      if (method === 'DELETE') {
        if (currentHash) {
          await exec('DELETE FROM app_sessions WHERE user_id=? AND token_hash<>?', [
            user.id,
            currentHash,
          ])
        } else {
          await exec('DELETE FROM app_sessions WHERE user_id=?', [user.id])
        }
        return { ok: true }
      }
    }
    if (key === 'register' && method === 'POST') {
      const username = text(body, 'username', 50),
        email = text(body, 'email', 100).toLowerCase(),
        password = text(body, 'password', 128)
      if (!/^[a-zA-Z0-9_-]{3,50}$/.test(username))
        fail(400, 'Username must have 3–50 letters, numbers, hyphens or underscores.')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10)
        fail(400, 'Enter a valid email and a password of at least 10 characters.')
      const res = await exec('INSERT INTO users(username,email,password_hash) VALUES(?,?,?)', [
        username,
        email,
        hashPassword(password),
      ])
      const u = await one(`SELECT ${profile} FROM users WHERE id=?`, [res.insertId])
      return createSession(u)
    }
    if (key === 'login' && method === 'POST') {
      const u = await one('SELECT * FROM users WHERE LOWER(email)=?', [
        text(body, 'email', 100).toLowerCase(),
      ])
      if (!u || !verifyPassword(text(body, 'password', 128), u.password_hash))
        fail(401, 'Email or password is incorrect.')
      delete u.password_hash
      return createSession(u)
    }
    fail(404, 'Endpoint not found.')
  }
  const uid = user ? user.id : 0
  if (resource === 'dashboard' && method === 'GET') {
    if (!user) {
      const rawStats = await one(
        "SELECT (SELECT count(*) FROM repositories WHERE visibility='public') AS repositories,(SELECT count(*) FROM stars s JOIN repositories r ON r.id=s.repository_id WHERE r.visibility='public') AS stars",
      )
      const repos = (
        await rows(
          "SELECT r.*,u.username AS owner,0 AS starred FROM v_repositories r JOIN users u ON u.id=r.owner_id WHERE r.visibility='public' ORDER BY r.stars_count DESC,r.created_at DESC LIMIT 3",
        )
      ).map(normalizeRepo)
      return {
        stats: {
          repositories: Number(rawStats?.repositories || 0),
          stars: Number(rawStats?.stars || 0),
          activity: 0,
          unread: 0,
        },
        repositories: repos,
        activity: [],
      }
    }
    const rawStats = await one(
      'SELECT (SELECT count(*) FROM repositories WHERE owner_id=?) AS repositories,(SELECT count(*) FROM stars s JOIN repositories r ON r.id=s.repository_id WHERE r.owner_id=?) AS stars,(SELECT count(*) FROM activity_log WHERE user_id=? AND created_at>DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 7 DAY)) AS activity,(SELECT count(*) FROM notifications n LEFT JOIN notification_read_receipts rr ON rr.notification_id=n.id WHERE n.user_id=? AND rr.notification_id IS NULL) AS unread',
      [user.id, user.id, user.id, user.id],
    )
    const stats = {
      repositories: Number(rawStats?.repositories || 0),
      stars: Number(rawStats?.stars || 0),
      activity: Number(rawStats?.activity || 0),
      unread: Number(rawStats?.unread || 0),
    }
    const repos = (
      await rows(
        "SELECT r.*,u.username AS owner,EXISTS(SELECT 1 FROM stars s WHERE s.repository_id=r.id AND s.user_id=?) AS starred FROM v_repositories r JOIN users u ON u.id=r.owner_id WHERE r.visibility='public' OR r.owner_id=? ORDER BY r.stars_count DESC,r.created_at DESC LIMIT 3",
        [user.id, user.id],
      )
    ).map(normalizeRepo)
    const activity = await rows(
      'SELECT a.id,a.repository_id,a.action,a.action_type,a.created_at,r.name FROM activity_log a LEFT JOIN repositories r ON r.id=a.repository_id WHERE a.user_id=? ORDER BY a.created_at DESC LIMIT 15',
      [user.id],
    )
    return { stats, repositories: repos, activity }
  }
  if (resource === 'repositories') {
    if (!key && method === 'GET') {
      const scope = body.scope || 'explore',
        q = String(body.q || '').slice(0, 100),
        type = String(body.type || ''),
        tag = String(body.tag || '')
          .trim()
          .slice(0, 50),
        sort = ['newest', 'stars', 'forks'].includes(body.sort) ? body.sort : 'newest',
        orderBy =
          sort === 'stars'
            ? 'r.stars_count DESC,r.created_at DESC'
            : sort === 'forks'
              ? 'r.forks_count DESC,r.created_at DESC'
              : 'r.created_at DESC'
      if (scope === 'library' && !user) fail(401, 'Sign in to continue.')
      const scopeClause =
        scope === 'library'
          ? '(r.owner_id=? OR EXISTS(SELECT 1 FROM collaborators c WHERE c.repository_id=r.id AND c.user_id=? AND c.accepted_at IS NOT NULL))'
          : "r.visibility='public'"
      const filterType = normalizeRepoType(type)
      const params = [
        uid,
        ...(scope === 'library' ? [uid, uid] : []),
        `%${q}%`,
        `%${q}%`,
        `%${q}%`,
        filterType,
        filterType,
        filterType,
        tag,
        tag,
      ]
      const [rawItems, availableTags] = await Promise.all([
        rows(
          `SELECT r.*,u.username AS owner,EXISTS(SELECT 1 FROM stars s WHERE s.repository_id=r.id AND s.user_id=?) AS starred,fk.original_repo_id AS forked_from_id,orig.name AS forked_from_name,ou.username AS forked_from_owner FROM v_repositories r JOIN users u ON u.id=r.owner_id LEFT JOIN forks fk ON fk.forked_repo_id=r.id LEFT JOIN repositories orig ON orig.id=fk.original_repo_id LEFT JOIN users ou ON ou.id=orig.owner_id WHERE ${scopeClause} AND (LOWER(r.name) LIKE LOWER(?) OR LOWER(COALESCE(r.description,'')) LIKE LOWER(?) OR LOWER(u.username) LIKE LOWER(?)) AND (?='' OR r.repo_type=? OR (?='document' AND r.repo_type='txt')) AND (?='' OR EXISTS(SELECT 1 FROM repository_tags rt JOIN tags t ON t.id=rt.tag_id WHERE rt.repository_id=r.id AND LOWER(t.name)=LOWER(?))) ORDER BY ${orderBy} LIMIT 100`,
          params,
        ),
        rows('SELECT name FROM tags ORDER BY name LIMIT 50'),
      ])
      return { items: rawItems.map(normalizeRepo), availableTags: availableTags.map((t) => t.name) }
    }
    if (!key && method === 'POST') {
      if (!user) fail(401, 'Sign in to continue.')
      const name = text(body, 'name', 100)
      if (!/^[a-zA-Z0-9_.-]+$/.test(name))
        fail(400, 'Repository name cannot contain spaces or special characters.')
      return transaction(async (tx) => {
        await setActor(tx, user)
        const r = await tx.query(
          'INSERT INTO repositories(name,description,repo_type,visibility,owner_id) VALUES(?,?,?,?,?)',
          [
            name,
            text(body, 'description', 4000, false),
            normalizeRepoType(choice(body.repo_type, ['code', 'game', 'document', 'txt', 'mixed'])),
            choice(body.visibility, ['public', 'private', 'unlisted']),
            user.id,
          ],
        )
        const item = (
          await tx.query('SELECT * FROM repositories WHERE id=?', [r.insertId])
        ).rows[0]
        await log(tx, user, item.id, 'Created a repository', 'create')
        return { item }
      })
    }
    const repo = await repository(key, user, ['PATCH', 'DELETE'].includes(method) && !sub)
    if (!sub && method === 'GET') {
      const files = (
        await rows('SELECT * FROM files WHERE repository_id=? ORDER BY file_path', [repo.id])
      ).map(normalizeFile)
      const issues = await rows(
        'SELECT i.*,u.username AS author FROM issues i JOIN users u ON u.id=i.created_by WHERE i.repository_id=? ORDER BY i.created_at DESC',
        [repo.id],
      )
      const collaborators = await rows(
        'SELECT c.id,c.role,u.username,c.user_id FROM collaborators c JOIN users u ON u.id=c.user_id WHERE c.repository_id=?',
        [repo.id],
      )
      const pulls = await rows(
        'SELECT p.*,u.username AS author,fr.name AS from_repo_name,fu.username AS from_owner,tr.name AS to_repo_name,tu.username AS to_owner FROM pull_requests p JOIN users u ON u.id=p.created_by JOIN repositories fr ON fr.id=p.from_repo_id JOIN users fu ON fu.id=fr.owner_id JOIN repositories tr ON tr.id=p.to_repo_id JOIN users tu ON tu.id=tr.owner_id WHERE p.to_repo_id=? OR p.from_repo_id=? ORDER BY p.created_at DESC',
        [repo.id, repo.id],
      )
      const tags = await rows(
        'SELECT t.* FROM repository_tags rt JOIN tags t ON t.id=rt.tag_id WHERE rt.repository_id=?',
        [repo.id],
      )
      const forkedFrom = await one(
        'SELECT fk.original_repo_id AS id,orig.name,ou.username AS owner,fk.last_synced_at FROM forks fk JOIN repositories orig ON orig.id=fk.original_repo_id JOIN users ou ON ou.id=orig.owner_id WHERE fk.forked_repo_id=?',
        [repo.id],
      )
      const userForks = user
        ? await rows(
            'SELECT r.id,r.name,r.visibility,r.created_at FROM forks fk JOIN repositories r ON r.id=fk.forked_repo_id WHERE fk.original_repo_id=? AND fk.forked_by=? ORDER BY r.created_at DESC',
            [repo.id, user.id],
          )
        : []
      const starred = user
        ? !!(await one('SELECT 1 FROM stars WHERE repository_id=? AND user_id=?', [repo.id, user.id]))
        : false
      return {
        item: { ...repo, starred },
        files,
        issues,
        collaborators,
        pulls,
        tags,
        forkedFrom: forkedFrom || null,
        userForks,
      }
    }
    if (
      !(
        (sub === 'files' && method === 'GET' && child) ||
        (sub === 'compare' && method === 'GET') ||
        (sub === 'pulls' && method === 'GET' && child && extra === 'diff')
      ) &&
      !user
    )
      fail(401, 'Sign in to continue.')
    if (!sub && method === 'PATCH') {
      await owner(repo.id, user)
      return transaction(async (tx) => {
        await setActor(tx, user)
        await tx.query(
          'UPDATE repositories SET name=?,description=?,repo_type=?,visibility=? WHERE id=?',
          [
            text(body, 'name', 100),
            text(body, 'description', 4000, false),
            normalizeRepoType(choice(body.repo_type, ['code', 'game', 'document', 'txt', 'mixed'])),
            choice(body.visibility, ['public', 'private', 'unlisted']),
            repo.id,
          ],
        )
        const item = (await tx.query('SELECT * FROM repositories WHERE id=?', [repo.id])).rows[0]
        return { item }
      })
    }
    if (!sub && method === 'DELETE') {
      await owner(repo.id, user)
      await transaction(async (tx) => {
        await setActor(tx, user)
        await tx.query('DELETE FROM repositories WHERE id=?', [repo.id])
      })
      await deleteRepoUploadDir(repo.id)
      return { ok: true }
    }
    if (sub === 'star' && method === 'POST')
      return transaction(async (tx) => {
        await log(tx, user, repo.id, 'Changed a star', 'star')
        const current = await tx.query(
          'SELECT 1 FROM stars WHERE repository_id=? AND user_id=?',
          [repo.id, user.id],
        )
        if (current.rows.length)
          await tx.query('DELETE FROM stars WHERE repository_id=? AND user_id=?', [
            repo.id,
            user.id,
          ])
        else
          await tx.query('INSERT INTO stars(user_id,repository_id) VALUES(?,?)', [
            user.id,
            repo.id,
          ])
        return { starred: !current.rows.length }
      })
    if (sub === 'fork' && method === 'POST') {
      const existingFork = await one(
        'SELECT forked_repo_id FROM forks WHERE original_repo_id=? AND forked_by=?',
        [repo.id, user.id],
      )
      if (existingFork) fail(409, 'You already have a fork of this repository.')
      const requestedName =
        body.name !== undefined && String(body.name).trim() !== ''
          ? text(body, 'name', 100)
          : `${repo.name.slice(0, 75)}-fork-${randomBytes(3).toString('hex')}`
      if (!/^[a-zA-Z0-9_.-]+$/.test(requestedName))
        fail(400, 'Repository name cannot contain spaces or special characters.')
      const visibility =
        body.visibility !== undefined && String(body.visibility).trim() !== ''
          ? choice(body.visibility, ['public', 'private', 'unlisted'])
          : repo.visibility
      return transaction(async (tx) => {
        await log(tx, user, repo.id, 'Forked a repository', 'fork')
        const r = await tx.query(
          'INSERT INTO repositories(name,description,repo_type,visibility,owner_id) VALUES(?,?,?,?,?)',
          [requestedName, repo.description, repo.repo_type, visibility, user.id],
        )
        const forkedId = r.insertId
        const sourceFiles = (
          await tx.query('SELECT * FROM files WHERE repository_id=?', [repo.id])
        ).rows
        for (const sf of sourceFiles) {
          let forkedStoragePath = null
          if (sf.storage_path) {
            try {
              const buf = await readStoredFile(sf.storage_path)
              forkedStoragePath = await saveUploadedFile(forkedId, sf.file_path, buf)
            } catch {
              forkedStoragePath = null
            }
          }
          await tx.query(
            'INSERT INTO files(repository_id,file_path,file_name,content,mime_type,storage_path,is_binary,file_size) VALUES(?,?,?,?,?,?,?,?)',
            [
              forkedId,
              sf.file_path,
              sf.file_name,
              sf.content ?? '',
              sf.mime_type || inferMimeType(sf.file_path),
              forkedStoragePath,
              Boolean(sf.is_binary),
              Number(sf.file_size || 0),
            ],
          )
        }
        await tx.query(
          'INSERT INTO forks(original_repo_id,forked_repo_id,forked_by) VALUES(?,?,?)',
          [repo.id, forkedId, user.id],
        )
        const item = (await tx.query('SELECT * FROM repositories WHERE id=?', [forkedId])).rows[0]
        return { item }
      })
    }
    if (sub === 'compare' && method === 'GET') {
      const fromId = id(body.from)
      const hasOpenPr =
        user && repo.owner_id === user.id
          ? !!(await one(
              'SELECT 1 FROM pull_requests WHERE from_repo_id=? AND to_repo_id=?',
              [fromId, repo.id],
            ))
          : false
      if (!hasOpenPr) await repository(fromId, user, false)
      return compareRepositories(fromId, repo.id)
    }
    if (sub === 'sync' && method === 'POST') {
      await repository(repo.id, user, true)
      const fk = await one('SELECT * FROM forks WHERE forked_repo_id=?', [repo.id])
      if (!fk) fail(400, 'This repository is not a fork.')
      await repository(fk.original_repo_id, user, false)
      return transaction(async (tx) => {
        const upstreamFiles = (
          await tx.query('SELECT * FROM files WHERE repository_id=?', [fk.original_repo_id])
        ).rows
        const existingRows = (
          await tx.query('SELECT file_path FROM files WHERE repository_id=?', [repo.id])
        ).rows
        const existingPaths = new Set(existingRows.map((r) => r.file_path))
        let syncedFiles = 0
        for (const uf of upstreamFiles) {
          if (existingPaths.has(uf.file_path)) continue
          let copiedStoragePath = null
          if (uf.storage_path) {
            try {
              const buf = await readStoredFile(uf.storage_path)
              copiedStoragePath = await saveUploadedFile(repo.id, uf.file_path, buf)
            } catch {
              copiedStoragePath = null
            }
          }
          await tx.query(
            'INSERT INTO files(repository_id,file_path,file_name,content,mime_type,storage_path,is_binary,file_size) VALUES(?,?,?,?,?,?,?,?)',
            [
              repo.id,
              uf.file_path,
              uf.file_name,
              uf.content ?? '',
              uf.mime_type || inferMimeType(uf.file_path),
              copiedStoragePath,
              Boolean(uf.is_binary),
              Number(uf.file_size || 0),
            ],
          )
          syncedFiles += 1
        }
        await tx.query(
          'UPDATE forks SET last_synced_at=CURRENT_TIMESTAMP(3), synced_commits=synced_commits+1 WHERE id=?',
          [fk.id],
        )
        await log(tx, user, repo.id, 'Synced fork with upstream')
        return { ok: true, syncedFiles }
      })
    }
    if (sub === 'files') {
      if (method === 'GET' && child) {
        const file = await one('SELECT * FROM files WHERE id=? AND repository_id=?', [
          id(child),
          repo.id,
        ])
        if (!file) fail(404, 'File not found.')
        let content = file.content ?? ''
        if (file.storage_path && !file.is_binary) {
          try {
            content = (await readStoredFile(file.storage_path)).toString('utf8')
          } catch {
            content = file.content ?? ''
          }
        }
        return { item: normalizeFile({ ...file, content }) }
      }
      await repository(repo.id, user, true)
      if (method === 'DELETE') {
        const existing = await one(
          'SELECT id,storage_path FROM files WHERE id=? AND repository_id=?',
          [id(child), repo.id],
        )
        if (!existing) fail(404, 'File not found.')
        await transaction(async (tx) => {
          await setActor(tx, user)
          await tx.query('DELETE FROM files WHERE id=? AND repository_id=?', [id(child), repo.id])
        })
        if (existing.storage_path) await deleteStoredFile(existing.storage_path)
        return { ok: true }
      }
      if (['POST', 'PATCH'].includes(method)) {
        let filePath = text(body, 'file_path', 255)
        try {
          filePath = sanitizeRepoFilePath(filePath)
        } catch {
          fail(400, 'Use a relative file path without .. segments.')
        }
        const content = text(body, 'content', MAX_FILE_BYTES, false)
        const byteSize = Buffer.byteLength(content, 'utf8')
        if (byteSize > MAX_FILE_BYTES) fail(400, 'File must be 10 MB or smaller.')
        const mimeType = inferMimeType(filePath, body.mime_type)
        const storedPath =
          byteSize > INLINE_TEXT_LIMIT ? await saveUploadedFile(repo.id, filePath, content) : null
        const dbContent = storedPath ? '' : content
        let oldStoragePath = null
        try {
          const result = await transaction(async (tx) => {
            await log(tx, user, repo.id, method === 'POST' ? 'Added a file' : 'Updated a file')
            let fileId
            if (method === 'POST') {
              const res = await tx.query(
                'INSERT INTO files(file_path,file_name,content,mime_type,storage_path,is_binary,file_size,repository_id) VALUES(?,?,?,?,?,?,?,?)',
                [
                  filePath,
                  filePath.split('/').pop(),
                  dbContent,
                  mimeType,
                  storedPath,
                  false,
                  byteSize,
                  repo.id,
                ],
              )
              fileId = res.insertId
            } else {
              fileId = id(child)
              const prev = (
                await tx.query(
                  'SELECT id,storage_path FROM files WHERE repository_id=? AND id=?',
                  [repo.id, fileId],
                )
              ).rows[0]
              if (!prev) fail(404, 'File not found.')
              oldStoragePath = prev.storage_path || null
              const res = await tx.query(
                'UPDATE files SET file_path=?,file_name=?,content=?,mime_type=?,storage_path=?,is_binary=?,file_size=?,version=version+1 WHERE repository_id=? AND id=?',
                [
                  filePath,
                  filePath.split('/').pop(),
                  dbContent,
                  mimeType,
                  storedPath,
                  false,
                  byteSize,
                  repo.id,
                  fileId,
                ],
              )
              if (!res.affectedRows) fail(404, 'File not found.')
            }
            const item = (await tx.query('SELECT * FROM files WHERE id=?', [fileId])).rows[0]
            if (!item) fail(404, 'File not found.')
            return { item: normalizeFile({ ...item, content }) }
          })
          if (oldStoragePath && oldStoragePath !== storedPath) {
            await deleteStoredFile(oldStoragePath)
          }
          return result
        } catch (error) {
          if (storedPath) await deleteStoredFile(storedPath)
          throw error
        }
      }
    }
    if (sub === 'issues') {
      if (method === 'POST') {
        const res = await exec(
          'INSERT INTO issues(repository_id,title,description,priority,created_by) VALUES(?,?,?,?,?)',
          [
            repo.id,
            text(body, 'title', 200),
            text(body, 'description', 10000, false),
            choice(body.priority, ['low', 'normal', 'high', 'critical']),
            user.id,
          ],
        )
        return { item: await one('SELECT * FROM issues WHERE id=?', [res.insertId]) }
      }
      const issue = await one('SELECT * FROM issues WHERE id=? AND repository_id=?', [
        id(child),
        repo.id,
      ])
      if (!issue) fail(404, 'Issue not found.')
      if (issue.created_by !== user.id) await repository(repo.id, user, true)
      if (method === 'PATCH') {
        const nextStatus =
            body.status !== undefined
              ? choice(body.status, ['open', 'closed', 'in_progress'])
              : issue.status,
          nextTitle = body.title !== undefined ? text(body, 'title', 200) : issue.title,
          nextDescription =
            body.description !== undefined
              ? text(body, 'description', 10000, false)
              : issue.description,
          nextPriority =
            body.priority !== undefined
              ? choice(body.priority, ['low', 'normal', 'high', 'critical'])
              : issue.priority
        await exec(
          "UPDATE issues SET title=?,description=?,priority=?,status=?,closed_at=CASE WHEN ?='closed' THEN COALESCE(closed_at,CURRENT_TIMESTAMP(3)) ELSE NULL END,closed_by=CASE WHEN ?='closed' THEN COALESCE(closed_by,?) ELSE NULL END WHERE id=?",
          [
            nextTitle,
            nextDescription,
            nextPriority,
            nextStatus,
            nextStatus,
            nextStatus,
            user.id,
            issue.id,
          ],
        )
        return { item: await one('SELECT * FROM issues WHERE id=?', [issue.id]) }
      }
      if (method === 'DELETE') {
        await exec('DELETE FROM issues WHERE id=?', [issue.id])
        return { ok: true }
      }
    }
    if (sub === 'collaborators') {
      await owner(repo.id, user)
      if (method === 'POST') {
        const target = await one('SELECT id FROM users WHERE username=?', [
          text(body, 'username', 50),
        ])
        if (!target) fail(404, 'Username not found.')
        if (target.id === user.id) fail(400, 'You already own this repository.')
        const c = await one('SELECT id FROM collaborators WHERE repository_id=? AND user_id=?', [
          repo.id,
          target.id,
        ])
        if (c) fail(409, 'This user is already a collaborator.')
        const role = choice(body.role, ['maintainer', 'writer', 'reader', 'tester'])
        return transaction(async (tx) => {
          await setActor(tx, user)
          const res = await tx.query(
            'INSERT INTO collaborators(repository_id,user_id,role,invited_by,accepted_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP(3))',
            [repo.id, target.id, role, user.id],
          )
          const collabId = res.insertId
          for (const code of role === 'maintainer'
            ? ['view', 'edit', 'manage']
            : role === 'writer'
              ? ['view', 'edit']
              : ['view'])
            await tx.query(
              'INSERT INTO collaborator_permissions(collaborator_id,permission_code) VALUES(?,?)',
              [collabId, code],
            )
          return { item: { id: collabId } }
        })
      }
      if (method === 'DELETE') {
        await exec('DELETE FROM collaborators WHERE id=? AND repository_id=?', [id(child), repo.id])
        return { ok: true }
      }
    }
    if (sub === 'pulls') {
      if (method === 'GET' && child && extra === 'diff') {
        const pr = await one(
          'SELECT p.*,u.username AS author,fr.name AS from_repo_name,fu.username AS from_owner,tr.name AS to_repo_name,tu.username AS to_owner FROM pull_requests p JOIN users u ON u.id=p.created_by JOIN repositories fr ON fr.id=p.from_repo_id JOIN users fu ON fu.id=fr.owner_id JOIN repositories tr ON tr.id=p.to_repo_id JOIN users tu ON tu.id=tr.owner_id WHERE p.id=? AND (p.to_repo_id=? OR p.from_repo_id=?)',
          [id(child), repo.id, repo.id],
        )
        if (!pr) fail(404, 'Pull request not found.')
        const diff = await compareRepositories(pr.from_repo_id, pr.to_repo_id)
        return { pr, ...diff }
      }
      if (method === 'POST') {
        const from = await repository(body.from_repo_id, user, true)
        if (from.id === repo.id) fail(400, 'Select a different source repository.')
        const res = await exec(
          'INSERT INTO pull_requests(title,description,from_repo_id,to_repo_id,created_by) VALUES(?,?,?,?,?)',
          [
            text(body, 'title', 200),
            text(body, 'description', 10000, false),
            from.id,
            repo.id,
            user.id,
          ],
        )
        return { item: await one('SELECT * FROM pull_requests WHERE id=?', [res.insertId]) }
      }
      const pr = await one('SELECT * FROM pull_requests WHERE id=? AND to_repo_id=?', [
        id(child),
        repo.id,
      ])
      if (!pr) fail(404, 'Pull request not found.')
      if (method === 'DELETE') {
        if (pr.created_by !== user.id && repo.owner_id !== user.id)
          fail(403, 'Only the author or repository owner can delete this pull request.')
        if (pr.status === 'merged') fail(409, 'Merged pull requests cannot be deleted.')
        await exec('DELETE FROM pull_requests WHERE id=?', [pr.id])
        return { ok: true }
      }
      await owner(repo.id, user)
      if (method === 'PATCH') {
        const status = choice(body.status, ['open', 'closed', 'merged'])
        if (pr.status === 'merged') fail(409, 'This pull request has already been merged.')
        if (status === 'merged') {
          const sourceRepo = await one('SELECT id FROM repositories WHERE id=?', [pr.from_repo_id])
          if (!sourceRepo) fail(404, 'Source repository not found.')
          const overwrite = Boolean(body.overwrite)
          const oldStorageToClean = []
          await transaction(async (tx) => {
            await log(tx, user, repo.id, 'Merged a pull request')
            const sourceFiles = (
              await tx.query('SELECT * FROM files WHERE repository_id=? ORDER BY file_path', [
                pr.from_repo_id,
              ])
            ).rows
            const targetFiles = (
              await tx.query('SELECT * FROM files WHERE repository_id=?', [repo.id])
            ).rows
            const targetMap = new Map(targetFiles.map((tf) => [tf.file_path, tf]))

            if (!overwrite) {
              const conflicts = []
              for (const sf of sourceFiles) {
                const tf = targetMap.get(sf.file_path)
                if (!tf) continue
                const sContent = await hydrateTextContent(sf)
                const tContent = await hydrateTextContent(tf)
                if (sContent !== tContent || Boolean(sf.is_binary) !== Boolean(tf.is_binary)) {
                  conflicts.push(sf.file_path)
                }
              }
              if (conflicts.length)
                fail(409, 'Conflicting files must be resolved before merging: ' + conflicts.join(', '))
            }

            for (const sf of sourceFiles) {
              const tf = targetMap.get(sf.file_path)
              let copiedStoragePath = null
              if (sf.storage_path) {
                try {
                  const buf = await readStoredFile(sf.storage_path)
                  copiedStoragePath = await saveUploadedFile(repo.id, sf.file_path, buf)
                } catch {
                  copiedStoragePath = null
                }
              }
              if (!tf) {
                await tx.query(
                  'INSERT INTO files(repository_id,file_path,file_name,content,mime_type,storage_path,is_binary,file_size) VALUES(?,?,?,?,?,?,?,?)',
                  [
                    repo.id,
                    sf.file_path,
                    sf.file_name,
                    sf.content ?? '',
                    sf.mime_type || inferMimeType(sf.file_path),
                    copiedStoragePath,
                    Boolean(sf.is_binary),
                    Number(sf.file_size || 0),
                  ],
                )
              } else if (overwrite) {
                const sContent = await hydrateTextContent(sf)
                const tContent = await hydrateTextContent(tf)
                const changed =
                  sContent !== tContent ||
                  Boolean(sf.is_binary) !== Boolean(tf.is_binary) ||
                  Number(sf.file_size || 0) !== Number(tf.file_size || 0)
                if (changed) {
                  if (tf.storage_path) oldStorageToClean.push(tf.storage_path)
                  await tx.query(
                    'UPDATE files SET file_name=?,content=?,mime_type=?,storage_path=?,is_binary=?,file_size=?,version=version+1 WHERE id=?',
                    [
                      sf.file_name,
                      sf.content ?? '',
                      sf.mime_type || inferMimeType(sf.file_path),
                      copiedStoragePath,
                      Boolean(sf.is_binary),
                      Number(sf.file_size || 0),
                      tf.id,
                    ],
                  )
                } else if (copiedStoragePath) {
                  await deleteStoredFile(copiedStoragePath)
                }
              } else if (copiedStoragePath) {
                await deleteStoredFile(copiedStoragePath)
              }
            }

            await tx.query(
              "UPDATE pull_requests SET status='merged',merged_by=?,merged_at=CURRENT_TIMESTAMP(3) WHERE id=?",
              [user.id, pr.id],
            )
          })
          for (const oldPath of oldStorageToClean) await deleteStoredFile(oldPath)
          return { ok: true }
        }
        await exec(
          "UPDATE pull_requests SET status=?,closed_by=CASE WHEN ?='closed' THEN ? ELSE NULL END,closed_at=CASE WHEN ?='closed' THEN CURRENT_TIMESTAMP(3) ELSE NULL END WHERE id=?",
          [status, status, user.id, status, pr.id],
        )
        return { ok: true }
      }
    }
    if (sub === 'reviews') {
      const pr = await one('SELECT id FROM pull_requests WHERE id=? AND to_repo_id=?', [
        id(child),
        repo.id,
      ])
      if (!pr) fail(404, 'Pull request not found.')
      if (method === 'GET')
        return {
          items: await rows(
            'SELECT p.*,u.username AS reviewer FROM pull_request_reviews p JOIN users u ON u.id=p.reviewer_id WHERE p.pull_request_id=? ORDER BY p.created_at',
            [pr.id],
          ),
        }
      if (method === 'POST') {
        await repository(repo.id, user, true)
        await exec(
          'INSERT INTO pull_request_reviews(pull_request_id,reviewer_id,status,comment) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status),comment=VALUES(comment)',
          [
            pr.id,
            user.id,
            choice(body.status, ['approved', 'changes_requested', 'commented']),
            text(body, 'comment', 10000, false),
          ],
        )
        return {
          item: await one(
            'SELECT * FROM pull_request_reviews WHERE pull_request_id=? AND reviewer_id=?',
            [pr.id, user.id],
          ),
        }
      }
      if (method === 'DELETE') {
        await exec('DELETE FROM pull_request_reviews WHERE pull_request_id=? AND reviewer_id=?', [
          pr.id,
          user.id,
        ])
        return { ok: true }
      }
    }
    if (sub === 'tags' && method === 'POST') {
      await owner(repo.id, user)
      return transaction(async (tx) => {
        await setActor(tx, user)
        const name = text(body, 'name', 50)
        let t = (await tx.query('SELECT id FROM tags WHERE LOWER(name)=LOWER(?)', [name])).rows[0]
        if (!t) {
          const res = await tx.query('INSERT INTO tags(name) VALUES(?)', [name])
          t = { id: res.insertId }
        }
        await tx.query('INSERT IGNORE INTO repository_tags(repository_id,tag_id) VALUES(?,?)', [
          repo.id,
          t.id,
        ])
        return { ok: true }
      })
    }
    if (sub === 'tags' && method === 'DELETE') {
      await owner(repo.id, user)
      await exec('DELETE FROM repository_tags WHERE repository_id=? AND tag_id=?', [
        repo.id,
        id(child),
      ])
      return { ok: true }
    }
    if (sub === 'tokens') {
      await owner(repo.id, user)
      if (method === 'GET')
        return {
          items: (
            await rows(
              'SELECT id,created_at,expires_at,is_revoked,uses_count,max_uses FROM access_tokens WHERE repository_id=? ORDER BY created_at DESC',
              [repo.id],
            )
          ).map((t) => ({
            ...t,
            is_revoked: Boolean(t.is_revoked),
            uses_count: Number(t.uses_count || 0),
          })),
        }
      if (method === 'POST') {
        const value = randomBytes(32).toString('hex')
        const tokenId = randomUUID()
        const rawDays = body.expires_in_days
        const expiresInDays =
          rawDays === undefined || rawDays === '' || rawDays === null ? 30 : Number(rawDays)
        if (!Number.isInteger(expiresInDays) || expiresInDays < 1 || expiresInDays > 365)
          fail(400, 'Expiration must be between 1 and 365 days.')
        const rawMax = body.max_uses
        const maxUses =
          rawMax === undefined || rawMax === '' || rawMax === null ? null : Number(rawMax)
        if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 10000))
          fail(400, 'Max uses must be between 1 and 10000.')
        return transaction(async (tx) => {
          await setActor(tx, user)
          await tx.query(
            'INSERT INTO access_tokens(id,repository_id,created_by,token_hash,expires_at,max_uses) VALUES(?,?,?,?,DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL ? DAY),?)',
            [tokenId, repo.id, user.id, digest(value), expiresInDays, maxUses],
          )
          await tx.query(
            "INSERT INTO access_token_permissions(token_id,permission_code) VALUES(?,'view')",
            [tokenId],
          )
          return { token: value, id: tokenId }
        })
      }
      if (method === 'DELETE') {
        await exec('UPDATE access_tokens SET is_revoked=true WHERE id=? AND repository_id=?', [
          child,
          repo.id,
        ])
        return { ok: true }
      }
    }
  }
  if (resource === 'issues' && key && sub === 'comments') {
    const issue = await one('SELECT * FROM issues WHERE id=?', [id(key)])
    if (!issue) fail(404, 'Issue not found.')
    await repository(issue.repository_id, user)
    if (method === 'GET')
      return {
        items: await rows(
          'SELECT c.*,u.username AS author FROM comments c JOIN users u ON u.id=c.user_id WHERE issue_id=? ORDER BY c.created_at',
          [issue.id],
        ),
      }
    if (!user) fail(401, 'Sign in to continue.')
    if (method === 'POST') {
      const res = await exec('INSERT INTO comments(issue_id,user_id,content) VALUES(?,?,?)', [
        issue.id,
        user.id,
        text(body, 'content', 10000),
      ])
      return { item: await one('SELECT * FROM comments WHERE id=?', [res.insertId]) }
    }
    if (method === 'DELETE') {
      await exec('DELETE FROM comments WHERE id=? AND issue_id=? AND user_id=?', [
        id(child),
        issue.id,
        user.id,
      ])
      return { ok: true }
    }
  }
  if (resource === 'community') {
    if (!key && method === 'GET') {
      const category = ['general', 'code', 'games', 'ideas'].includes(body.category)
        ? body.category
        : ''
      const qLike = `%${String(body.q || '').slice(0, 100)}%`
      return {
        items: (
          await rows(
            "SELECT t.*,u.username AS author,(SELECT count(*) FROM forum_comments c WHERE c.thread_id=t.id) AS comments FROM forum_threads t JOIN users u ON u.id=t.author_id WHERE (LOWER(t.title) LIKE LOWER(?) OR LOWER(t.content) LIKE LOWER(?)) AND (?='' OR t.category=?) ORDER BY t.is_pinned DESC,t.created_at DESC LIMIT 100",
            [qLike, qLike, category, category],
          )
        ).map((t) => ({
          ...t,
          comments: Number(t.comments || 0),
          is_pinned: Boolean(t.is_pinned),
          is_locked: Boolean(t.is_locked),
        })),
      }
    }
    if (!key && method === 'POST') {
      if (!user) fail(401, 'Sign in to continue.')
      const res = await exec(
        'INSERT INTO forum_threads(title,content,category,author_id) VALUES(?,?,?,?)',
        [
          text(body, 'title', 200),
          text(body, 'content', 20000),
          choice(body.category, ['general', 'code', 'games', 'ideas']),
          user.id,
        ],
      )
      return { item: await one('SELECT * FROM forum_threads WHERE id=?', [res.insertId]) }
    }
    const thread = await one(
      'SELECT t.*,u.username AS author FROM forum_threads t JOIN users u ON u.id=t.author_id WHERE t.id=?',
      [id(key)],
    )
    if (!thread) fail(404, 'Discussion not found.')
    if (!sub && method === 'GET')
      return {
        item: {
          ...thread,
          is_pinned: Boolean(thread.is_pinned),
          is_locked: Boolean(thread.is_locked),
        },
        comments: await rows(
          'SELECT c.*,u.username AS author FROM forum_comments c JOIN users u ON u.id=c.author_id WHERE c.thread_id=? ORDER BY c.created_at',
          [thread.id],
        ),
      }
    if (!user) fail(401, 'Sign in to continue.')
    if (sub === 'comments' && method === 'POST') {
      if (thread.is_locked) fail(403, 'This discussion is locked.')
      const res = await exec(
        'INSERT INTO forum_comments(thread_id,author_id,content) VALUES(?,?,?)',
        [thread.id, user.id, text(body, 'content', 10000)],
      )
      return { item: await one('SELECT * FROM forum_comments WHERE id=?', [res.insertId]) }
    }
    if (sub === 'comments' && method === 'DELETE') {
      await exec('DELETE FROM forum_comments WHERE id=? AND thread_id=? AND author_id=?', [
        id(child),
        thread.id,
        user.id,
      ])
      return { ok: true }
    }
    if (thread.author_id !== user.id) fail(403, 'Only the author can change this discussion.')
    if (method === 'PATCH') {
      await exec('UPDATE forum_threads SET title=?,content=? WHERE id=?', [
        text(body, 'title', 200),
        text(body, 'content', 20000),
        thread.id,
      ])
      return { item: await one('SELECT * FROM forum_threads WHERE id=?', [thread.id]) }
    }
    if (method === 'DELETE') {
      await exec('DELETE FROM forum_threads WHERE id=?', [thread.id])
      return { ok: true }
    }
  }
  if (resource === 'conversations') {
    if (!user) fail(401, 'Sign in to continue.')
    if (!key && method === 'GET')
      return {
        items: await rows(
          'SELECT c.*,u.username AS partner FROM v_conversations c JOIN users u ON u.id=CASE WHEN c.user1_id=? THEN c.user2_id ELSE c.user1_id END WHERE c.user1_id=? OR c.user2_id=? ORDER BY (c.last_message_at IS NULL) ASC, c.last_message_at DESC',
          [user.id, user.id, user.id],
        ),
      }
    if (!key && method === 'POST') {
      const target = await one('SELECT id FROM users WHERE username=?', [
        text(body, 'username', 50),
      ])
      if (!target || target.id === user.id) fail(400, 'Choose another existing username.')
      let c = await one(
        'SELECT id FROM conversations WHERE (user1_id=? AND user2_id=?) OR (user1_id=? AND user2_id=?)',
        [user.id, target.id, target.id, user.id],
      )
      if (!c) {
        const res = await exec('INSERT INTO conversations(user1_id,user2_id) VALUES(?,?)', [
          user.id,
          target.id,
        ])
        c = { id: res.insertId }
      }
      return { item: c }
    }
    const c = await one('SELECT * FROM conversations WHERE id=? AND (user1_id=? OR user2_id=?)', [
      id(key),
      user.id,
      user.id,
    ])
    if (!c) fail(404, 'Conversation not found.')
    if (method === 'GET')
      return {
        item: c,
        items: (
          await rows(
            'SELECT m.*,u.username AS author FROM v_messages m JOIN users u ON u.id=m.sender_id WHERE conversation_id=? ORDER BY m.created_at,m.id',
            [c.id],
          )
        ).map((m) => ({ ...m, is_read: Boolean(m.is_read) })),
      }
    if (sub === 'read' && method === 'POST') {
      await exec(
        'INSERT IGNORE INTO message_read_receipts(message_id,read_at) SELECT id,CURRENT_TIMESTAMP(3) FROM messages WHERE conversation_id=? AND sender_id<>?',
        [c.id, user.id],
      )
      return { ok: true }
    }
    if (method === 'POST') {
      const res = await exec(
        'INSERT INTO messages(conversation_id,sender_id,content) VALUES(?,?,?)',
        [c.id, user.id, text(body, 'content', 10000)],
      )
      return { item: await one('SELECT * FROM messages WHERE id=?', [res.insertId]) }
    }
    if (method === 'DELETE') {
      await exec('DELETE FROM messages WHERE id=? AND conversation_id=? AND sender_id=?', [
        id(child),
        c.id,
        user.id,
      ])
      return { ok: true }
    }
  }
  if (resource === 'notifications') {
    if (!user) fail(401, 'Sign in to continue.')
    if (method === 'GET')
      return {
        items: (
          await rows('SELECT * FROM v_notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100', [
            user.id,
          ])
        ).map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
      }
    if (method === 'POST') {
      const notifId = key ? id(key) : null
      if (notifId) {
        await exec(
          'INSERT IGNORE INTO notification_read_receipts(notification_id,read_at) SELECT id,CURRENT_TIMESTAMP(3) FROM notifications WHERE user_id=? AND id=?',
          [user.id, notifId],
        )
      } else {
        await exec(
          'INSERT IGNORE INTO notification_read_receipts(notification_id,read_at) SELECT id,CURRENT_TIMESTAMP(3) FROM notifications WHERE user_id=?',
          [user.id],
        )
      }
      return { ok: true }
    }
    if (method === 'DELETE') {
      await exec('DELETE FROM notifications WHERE id=? AND user_id=?', [id(key), user.id])
      return { ok: true }
    }
  }
  if (resource === 'tags' && method === 'GET') {
    const q = `%${String(body.q || '').trim().slice(0, 50)}%`
    const items = await rows(
      'SELECT t.id,t.name,t.color,COUNT(rt.id) AS usage_count FROM tags t LEFT JOIN repository_tags rt ON rt.tag_id=t.id WHERE LOWER(t.name) LIKE LOWER(?) GROUP BY t.id,t.name,t.color ORDER BY usage_count DESC,t.name ASC LIMIT 30',
      [q],
    )
    return {
      items: items.map((t) => ({ ...t, usage_count: Number(t.usage_count || 0) })),
    }
  }
  if (resource === 'search' && method === 'GET') {
    const rawQ = String(body.q || '').trim().slice(0, 100)
    if (!rawQ) return { repositories: [], users: [] }
    const like = `%${rawQ}%`,
      prefix = `${rawQ}%`
    const [rawRepos, rawUsers] = await Promise.all([
      rows(
        `SELECT r.id,r.name,r.description,r.repo_type,r.visibility,r.stars_count,r.forks_count,u.username AS owner
         FROM v_repositories r
         JOIN users u ON u.id=r.owner_id
         WHERE (r.visibility='public' OR r.owner_id=? OR EXISTS(SELECT 1 FROM collaborators c WHERE c.repository_id=r.id AND c.user_id=? AND c.accepted_at IS NOT NULL))
           AND (
             LOWER(r.name) LIKE LOWER(?)
             OR LOWER(COALESCE(r.description,'')) LIKE LOWER(?)
             OR LOWER(u.username) LIKE LOWER(?)
             OR EXISTS(SELECT 1 FROM repository_tags rt JOIN tags t ON t.id=rt.tag_id WHERE rt.repository_id=r.id AND LOWER(t.name) LIKE LOWER(?))
           )
         ORDER BY CASE
           WHEN LOWER(r.name)=LOWER(?) THEN 100
           WHEN LOWER(r.name) LIKE LOWER(?) THEN 80
           WHEN LOWER(r.name) LIKE LOWER(?) THEN 60
           WHEN EXISTS(SELECT 1 FROM repository_tags rt JOIN tags t ON t.id=rt.tag_id WHERE rt.repository_id=r.id AND LOWER(t.name) LIKE LOWER(?)) THEN 50
           WHEN LOWER(u.username) LIKE LOWER(?) THEN 40
           ELSE 20
         END DESC, r.stars_count DESC, r.created_at DESC
         LIMIT 6`,
        [uid, uid, like, like, like, like, rawQ, prefix, like, like, like],
      ),
      rows(
        `SELECT u.id,u.username,u.bio,u.avatar_url,
          (SELECT count(*) FROM user_stars us WHERE us.starred_user_id=u.id) AS stars_count,
          EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=? AND f.following_id=u.id) AS is_following,
          (EXISTS(SELECT 1 FROM follows f1 WHERE f1.follower_id=? AND f1.following_id=u.id) AND EXISTS(SELECT 1 FROM follows f2 WHERE f2.follower_id=u.id AND f2.following_id=?)) AS is_friend
         FROM users u
         WHERE LOWER(u.username) LIKE LOWER(?) OR LOWER(COALESCE(u.bio,'')) LIKE LOWER(?)
         ORDER BY CASE
           WHEN LOWER(u.username)=LOWER(?) THEN 100
           WHEN LOWER(u.username) LIKE LOWER(?) THEN 80
           WHEN LOWER(u.username) LIKE LOWER(?) THEN 60
           ELSE 20
         END DESC, stars_count DESC, u.username ASC
         LIMIT 4`,
        [uid, uid, uid, like, like, rawQ, prefix, like],
      ),
    ])
    const repoTagMap = new Map()
    if (rawRepos.length) {
      const ids = rawRepos.map((r) => r.id)
      const tagRows = await rows(
        `SELECT rt.repository_id,t.name FROM repository_tags rt JOIN tags t ON t.id=rt.tag_id WHERE rt.repository_id IN (${ids.map(() => '?').join(',')}) ORDER BY t.name`,
        ids,
      )
      for (const tr of tagRows) {
        if (!repoTagMap.has(tr.repository_id)) repoTagMap.set(tr.repository_id, [])
        repoTagMap.get(tr.repository_id).push(tr.name)
      }
    }
    return {
      repositories: rawRepos.map((r) => ({
        ...normalizeRepo(r),
        tags: repoTagMap.get(r.id) || [],
      })),
      users: rawUsers.map((u) => ({
        ...u,
        stars_count: Number(u.stars_count || 0),
        is_following: Boolean(u.is_following),
        is_friend: Boolean(u.is_friend),
      })),
    }
  }
  if (resource === 'profile') {
    if (!key && !user) fail(401, 'Sign in to continue.')
    const target = key
      ? await one('SELECT id,username,bio,avatar_url,created_at FROM users WHERE username=?', [key])
      : await one(`SELECT ${profile} FROM users WHERE id=?`, [user.id])
    if (!target) fail(404, 'User not found.')
    if (method === 'GET') {
      const [
        rawRepos,
        rawFollowers,
        rawFollowing,
        rawFriends,
        followingRow,
        followsYouRow,
        starsRow,
        starredRow,
      ] = await Promise.all([
        rows(
          "SELECT r.*,u.username AS owner,EXISTS(SELECT 1 FROM stars s WHERE s.repository_id=r.id AND s.user_id=?) AS starred FROM v_repositories r JOIN users u ON u.id=r.owner_id WHERE r.owner_id=? AND (r.visibility='public' OR r.owner_id=?) ORDER BY r.created_at DESC",
          [uid, target.id, uid],
        ),
        rows(
          'SELECT u.id,u.username,u.bio,u.avatar_url,EXISTS(SELECT 1 FROM follows mf WHERE mf.follower_id=? AND mf.following_id=u.id) AS isFollowing,(EXISTS(SELECT 1 FROM follows mf WHERE mf.follower_id=? AND mf.following_id=u.id) AND EXISTS(SELECT 1 FROM follows fb WHERE fb.follower_id=u.id AND fb.following_id=?)) AS isFriend FROM follows f JOIN users u ON u.id=f.follower_id WHERE f.following_id=? ORDER BY u.username ASC',
          [uid, uid, uid, target.id],
        ),
        rows(
          'SELECT u.id,u.username,u.bio,u.avatar_url,EXISTS(SELECT 1 FROM follows mf WHERE mf.follower_id=? AND mf.following_id=u.id) AS isFollowing,(EXISTS(SELECT 1 FROM follows mf WHERE mf.follower_id=? AND mf.following_id=u.id) AND EXISTS(SELECT 1 FROM follows fb WHERE fb.follower_id=u.id AND fb.following_id=?)) AS isFriend FROM follows f JOIN users u ON u.id=f.following_id WHERE f.follower_id=? ORDER BY u.username ASC',
          [uid, uid, uid, target.id],
        ),
        rows(
          'SELECT u.id,u.username,u.bio,u.avatar_url,EXISTS(SELECT 1 FROM follows mf WHERE mf.follower_id=? AND mf.following_id=u.id) AS isFollowing,(EXISTS(SELECT 1 FROM follows mf WHERE mf.follower_id=? AND mf.following_id=u.id) AND EXISTS(SELECT 1 FROM follows fb WHERE fb.follower_id=u.id AND fb.following_id=?)) AS isFriend FROM follows f1 JOIN follows f2 ON f1.following_id=f2.follower_id AND f2.following_id=f1.follower_id JOIN users u ON u.id=f1.following_id WHERE f1.follower_id=? ORDER BY u.username ASC',
          [uid, uid, uid, target.id],
        ),
        user
          ? one('SELECT 1 FROM follows WHERE follower_id=? AND following_id=?', [
              user.id,
              target.id,
            ])
          : null,
        user
          ? one('SELECT 1 FROM follows WHERE follower_id=? AND following_id=?', [
              target.id,
              user.id,
            ])
          : null,
        one('SELECT count(*) AS n FROM user_stars WHERE starred_user_id=?', [target.id]),
        user
          ? one('SELECT 1 FROM user_stars WHERE starrer_id=? AND starred_user_id=?', [
              user.id,
              target.id,
            ])
          : null,
      ])
      const mapPerson = (p) => ({
        ...p,
        isFollowing: Boolean(p.isFollowing ?? p.isfollowing),
        isFriend: Boolean(p.isFriend ?? p.isfriend),
      })
      const followersList = rawFollowers.map(mapPerson)
      const followingList = rawFollowing.map(mapPerson)
      const friends = rawFriends.map(mapPerson)
      const following = Boolean(followingRow)
      const followsYou = Boolean(followsYouRow)
      return {
        item: target,
        repositories: rawRepos.map(normalizeRepo),
        followers: followersList.length,
        followingCount: followingList.length,
        followersList,
        followingList,
        friends,
        following,
        followsYou,
        isFriend: following && followsYou,
        starsCount: Number(starsRow?.n || 0),
        starred: Boolean(starredRow),
      }
    }
    if (!user) fail(401, 'Sign in to continue.')
    if (sub === 'follow' && method === 'POST') {
      if (target.id === user.id) fail(400, 'You cannot follow yourself.')
      const f = await one('SELECT id FROM follows WHERE follower_id=? AND following_id=?', [
        user.id,
        target.id,
      ])
      let nowFollowing
      if (f) {
        await exec('DELETE FROM follows WHERE id=?', [f.id])
        nowFollowing = false
      } else {
        await exec('INSERT INTO follows(follower_id,following_id) VALUES(?,?)', [
          user.id,
          target.id,
        ])
        nowFollowing = true
      }
      const followsYou = Boolean(
        await one('SELECT 1 FROM follows WHERE follower_id=? AND following_id=?', [
          target.id,
          user.id,
        ]),
      )
      return { ok: true, following: nowFollowing, isFriend: nowFollowing && followsYou }
    }
    if (sub === 'star' && method === 'POST') {
      if (target.id === user.id) fail(400, 'You cannot star yourself.')
      return transaction(async (tx) => {
        const current = await tx.query(
          'SELECT 1 FROM user_stars WHERE starrer_id=? AND starred_user_id=?',
          [user.id, target.id],
        )
        let starred
        if (current.rows.length) {
          await setActor(tx, user)
          await tx.query('DELETE FROM user_stars WHERE starrer_id=? AND starred_user_id=?', [
            user.id,
            target.id,
          ])
          starred = false
        } else {
          await log(tx, user, null, 'Changed a user star', 'star')
          await tx.query('INSERT INTO user_stars(starrer_id,starred_user_id) VALUES(?,?)', [
            user.id,
            target.id,
          ])
          starred = true
        }
        const countRow = (
          await tx.query('SELECT count(*) AS n FROM user_stars WHERE starred_user_id=?', [
            target.id,
          ])
        ).rows[0]
        return { starred, starsCount: Number(countRow?.n || 0) }
      })
    }
    if (method === 'PATCH' && !key) {
      const bio = body.bio !== undefined ? text(body, 'bio', 2000, false) : target.bio || ''
      const nextUsername =
        body.username !== undefined && String(body.username).trim() !== ''
          ? text(body, 'username', 50)
          : target.username
      if (!/^[a-zA-Z0-9_-]{3,50}$/.test(nextUsername))
        fail(400, 'Username must have 3–50 letters, numbers, hyphens or underscores.')
      const rawAvatar =
        body.avatar_url !== undefined ? text(body, 'avatar_url', 500, false) : target.avatar_url || ''
      if (rawAvatar && !/^https?:\/\/\S+$/i.test(rawAvatar))
        fail(400, 'Avatar URL must start with http:// or https://.')
      await exec('UPDATE users SET username=?,bio=?,avatar_url=? WHERE id=?', [
        nextUsername,
        bio,
        rawAvatar || null,
        user.id,
      ])
      return {
        item: await one(`SELECT ${profile} FROM users WHERE id=?`, [user.id]),
      }
    }
  }
  if (resource === 'billing' && method === 'GET') {
    if (!user) fail(401, 'Sign in to continue.')
    return {
      subscriptions: await rows(
        'SELECT id,plan_type,amount,billing_period,status,current_period_end FROM subscriptions WHERE user_id=? ORDER BY created_at DESC',
        [user.id],
      ),
      transactions: await rows(
        'SELECT id,amount,currency,payment_method,status,created_at FROM transactions WHERE user_id=? ORDER BY created_at DESC',
        [user.id],
      ),
      invoices: await rows(
        'SELECT id,invoice_number,invoice_type,total,status,created_at FROM v_invoices WHERE user_id=? ORDER BY created_at DESC',
        [user.id],
      ),
    }
  }
  if (resource === 'activity' && method === 'GET') {
    if (!user) fail(401, 'Sign in to continue.')
    return {
      items: await rows(
        'SELECT a.id,a.repository_id,a.action,a.action_type,a.created_at,r.name FROM activity_log a LEFT JOIN repositories r ON r.id=a.repository_id WHERE a.user_id=? ORDER BY a.created_at DESC LIMIT 100',
        [user.id],
      ),
    }
  }
  fail(404, 'Endpoint not found.')
}

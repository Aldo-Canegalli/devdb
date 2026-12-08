import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'

const testDbName = `devdb_test_${Date.now()}`
const adminUri = process.env.DATABASE_ADMIN_URL || 'mysql://root:devdb_root_2026@127.0.0.1:3307/'
const adminUrl = new URL(adminUri)
const testUrl = new URL(adminUri)
testUrl.pathname = `/${testDbName}`

process.env.DATABASE_MODE = 'mariadb'
process.env.DATABASE_URL = testUrl.toString()

const { database, runSqlFile, closeDatabase } = await import('../lib/database.mjs')
const { handle, session } = await import('../lib/backend.mjs')

test('DevDB: persisted SQL, CRUD, access control, transactions and normalized views', async (t) => {
  const adminConn = await mysql.createConnection(adminUrl.toString())
  console.log(`Preparing isolated MariaDB test database (${testDbName})...`)
  try {
    await adminConn.query(
      `CREATE DATABASE \`${testDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    )
    const fullSql = await readFile(new URL('../database/mariadb-init.sql', import.meta.url), 'utf8')
    const schemaOnly = fullSql.split('-- Datos ficticios de demostracion')[0]
    const db = database()
    await runSqlFile(db, schemaOnly)
    console.log('Schema, views, triggers and migrations ready.')
    let alice, bob, repo, fork, issue, conversation, thread
    const call = (method, route, body = {}, user = alice) =>
      handle(method, route.split('/'), body, user)
    await t.test('registration hashes passwords and session resolves current user', async () => {
      const a = await call('POST', 'auth/register', {
        username: 'alice',
        email: 'alice@example.test',
        password: 'a-strong-password',
      })
      alice = a.user
      assert.ok(a.sessionToken)
      assert.equal((await session(a.sessionToken)).id, alice.id)
      bob = (
        await call('POST', 'auth/register', {
          username: 'bob',
          email: 'bob@example.test',
          password: 'b-strong-password',
        })
      ).user
      const hash = (
        await db.query('SELECT password_hash FROM users WHERE id=?', [alice.id])
      ).rows[0].password_hash
      assert.ok(hash.startsWith('scrypt:'))
      assert.notEqual(hash, 'a-strong-password')
    })
    await t.test('login rejects wrong passwords; protected routes require a session', async () => {
      await assert.rejects(
        () => call('POST', 'auth/login', { email: 'alice@example.test', password: 'wrong' }),
        (e) => e.status === 401,
      )
      await assert.rejects(
        () => handle('GET', ['billing'], {}, null),
        (e) => e.status === 401,
      )
      await assert.rejects(
        () => handle('GET', ['notifications'], {}, null),
        (e) => e.status === 401,
      )
      await assert.rejects(
        () => handle('GET', ['repositories'], { scope: 'library' }, null),
        (e) => e.status === 401,
      )
      await assert.rejects(
        () => handle('POST', ['repositories'], { name: 'anon-repo', repo_type: 'code', visibility: 'public' }, null),
        (e) => e.status === 401,
      )
      assert.equal(
        (
          await call('POST', 'auth/login', {
            email: 'alice@example.test',
            password: 'a-strong-password',
          })
        ).user.id,
        alice.id,
      )
    })
    await t.test('guest users can browse public dashboard, repositories, community and search', async () => {
      const dash = await handle('GET', ['dashboard'], {}, null)
      assert.ok(Array.isArray(dash.repositories))
      assert.equal(dash.stats.unread, 0)
      const explore = await handle('GET', ['repositories'], { scope: 'explore' }, null)
      assert.ok(Array.isArray(explore.items))
      const comm = await handle('GET', ['community'], {}, null)
      assert.ok(Array.isArray(comm.items))
      const pubSearch = await handle('GET', ['search'], { q: 'aurora' }, null)
      assert.ok(Array.isArray(pubSearch.repositories))
    })
    await t.test('repository CRUD persists and private data is isolated', async () => {
      repo = (
        await call('POST', 'repositories', {
          name: 'test-repo',
          description: 'Testing CRUD',
          repo_type: 'code',
          visibility: 'private',
        })
      ).item
      assert.equal((await call('GET', `repositories/${repo.id}`)).item.name, 'test-repo')
      await assert.rejects(
        () => handle('GET', ['repositories', String(repo.id)], {}, null),
        (e) => e.status === 401,
      )
      await assert.rejects(
        () => call('GET', `repositories/${repo.id}`, {}, bob),
        (e) => e.status === 403,
      )
      await assert.rejects(
        () =>
          call(
            'PATCH',
            `repositories/${repo.id}`,
            { name: 'stolen', description: '', repo_type: 'code', visibility: 'public' },
            bob,
          ),
        (e) => e.status === 403,
      )
      await call('PATCH', `repositories/${repo.id}`, {
        name: 'test-repo',
        description: 'Updated',
        repo_type: 'code',
        visibility: 'public',
      })
      assert.equal(
        (await call('GET', `repositories/${repo.id}`, {}, bob)).item.description,
        'Updated',
      )
    })
    await t.test('file create/edit/version and fork copy are transactional', async () => {
      const f = (
        await call('POST', `repositories/${repo.id}/files`, {
          file_path: 'README.md',
          content: 'Hello',
        })
      ).item
      const changed = (
        await call('PATCH', `repositories/${repo.id}/files/${f.id}`, {
          file_path: 'README.md',
          content: 'Hello world',
        })
      ).item
      assert.equal(changed.version, 2)
      assert.equal(Number(changed.file_size), 11)
      await assert.rejects(
        () =>
          call('POST', `repositories/${repo.id}/files`, { file_path: '../unsafe', content: 'x' }),
        (e) => e.status === 400,
      )
      fork = (await call('POST', `repositories/${repo.id}/fork`, {}, bob)).item
      assert.equal(
        (await call('GET', `repositories/${fork.id}`, {}, bob)).files[0].content,
        'Hello world',
      )
    })
    await t.test('normalized star/fork counters match source rows', async () => {
      await call('POST', `repositories/${repo.id}/star`, {}, bob)
      let r = (await call('GET', `repositories/${repo.id}`)).item
      assert.equal(Number(r.stars_count), 1)
      assert.equal(Number(r.forks_count), 1)
      await call('POST', `repositories/${repo.id}/star`, {}, bob)
      assert.equal(Number((await call('GET', `repositories/${repo.id}`)).item.stars_count), 0)
    })
    await t.test('issues and comments persist with author checks', async () => {
      issue = (
        await call(
          'POST',
          `repositories/${repo.id}/issues`,
          { title: 'Bug', description: 'Something broke', priority: 'high' },
          bob,
        )
      ).item
      const comment = (
        await call('POST', `issues/${issue.id}/comments`, { content: 'Investigating' })
      ).item
      assert.equal((await call('GET', `issues/${issue.id}/comments`)).items.length, 1)
      await call('PATCH', `repositories/${repo.id}/issues/${issue.id}`, { status: 'closed' }, bob)
      assert.equal((await call('GET', `repositories/${repo.id}`)).issues[0].status, 'closed')
      await call('DELETE', `issues/${issue.id}/comments/${comment.id}`)
    })
    await t.test('collaborator access can be granted and revoked', async () => {
      const c = (
        await call('POST', `repositories/${repo.id}/collaborators`, {
          username: 'bob',
          role: 'writer',
        })
      ).item
      await call(
        'POST',
        `repositories/${repo.id}/files`,
        { file_path: 'added-by-bob.txt', content: 'Contribution' },
        bob,
      )
      await call('DELETE', `repositories/${repo.id}/collaborators/${c.id}`)
      await assert.rejects(
        () =>
          call(
            'POST',
            `repositories/${repo.id}/files`,
            { file_path: 'forbidden.txt', content: 'x' },
            bob,
          ),
        (e) => e.status === 403,
      )
    })
    await t.test(
      'pull requests merge new files and reject conflicting files atomically',
      async () => {
        await call(
          'POST',
          `repositories/${fork.id}/files`,
          { file_path: 'new.txt', content: 'New contribution' },
          bob,
        )
        const pr = (
          await call(
            'POST',
            `repositories/${repo.id}/pulls`,
            { title: 'Contribution', description: 'New file', from_repo_id: fork.id },
            bob,
          )
        ).item
        await call('PATCH', `repositories/${repo.id}/pulls/${pr.id}`, { status: 'merged' })
        await call('POST', `repositories/${repo.id}/reviews/${pr.id}`, {
          status: 'approved',
          comment: 'Looks good',
        })
        assert.equal(
          (await call('GET', `repositories/${repo.id}/reviews/${pr.id}`)).items[0].status,
          'approved',
        )
        assert.ok(
          (await call('GET', `repositories/${repo.id}`)).files.some(
            (f) => f.file_path === 'new.txt',
          ),
        )
        const f = (await call('GET', `repositories/${fork.id}`, {}, bob)).files.find(
          (f) => f.file_path === 'README.md',
        )
        await call(
          'PATCH',
          `repositories/${fork.id}/files/${f.id}`,
          { file_path: 'README.md', content: 'Conflicting content' },
          bob,
        )
        const conflict = (
          await call(
            'POST',
            `repositories/${repo.id}/pulls`,
            { title: 'Conflicting', description: '', from_repo_id: fork.id },
            bob,
          )
        ).item
        await assert.rejects(
          () => call('PATCH', `repositories/${repo.id}/pulls/${conflict.id}`, { status: 'merged' }),
          (e) => e.status === 409,
        )
        assert.equal(
          (await call('GET', `repositories/${repo.id}`)).pulls.find((p) => p.id === conflict.id)
            .status,
          'open',
        )
        // Inspect PR diff & merge modified file with overwrite: true
        const diff = await call('GET', `repositories/${repo.id}/pulls/${conflict.id}/diff`)
        assert.ok(diff.modified.some((m) => m.file_path === 'README.md'))
        await call('PATCH', `repositories/${repo.id}/pulls/${conflict.id}`, {
          status: 'merged',
          overwrite: true,
        })
        const updatedTargetReadme = (await call('GET', `repositories/${repo.id}`)).files.find(
          (item) => item.file_path === 'README.md',
        )
        assert.equal(updatedTargetReadme.content, 'Conflicting content')
        // Verify fork metadata, custom visibility fork, and sync fork
        const forkDetails = await call('GET', `repositories/${fork.id}`, {}, bob)
        assert.equal(forkDetails.forkedFrom.id, repo.id)
        const bobLib = await call('GET', 'repositories', { scope: 'library' }, bob)
        assert.ok(bobLib.items.some((r) => r.id === fork.id && r.forked_from_id === repo.id))
        await call('POST', `repositories/${repo.id}/files`, {
          file_path: 'upstream-only.txt',
          content: 'From upstream',
        })
        const syncRes = await call('POST', `repositories/${fork.id}/sync`, {}, bob)
        assert.ok(syncRes.syncedFiles >= 1)
        const syncedFork = await call('GET', `repositories/${fork.id}`, {}, bob)
        assert.ok(syncedFork.files.some((item) => item.file_path === 'upstream-only.txt'))
        // Private fork can still open and merge PR into upstream
        await call(
          'PATCH',
          `repositories/${fork.id}`,
          {
            name: fork.name,
            description: fork.description || '',
            repo_type: fork.repo_type || 'code',
            visibility: 'private',
          },
          bob,
        )
        await call(
          'POST',
          `repositories/${fork.id}/files`,
          { file_path: 'from-private.txt', content: 'Private contribution' },
          bob,
        )
        const privPr = (
          await call(
            'POST',
            `repositories/${repo.id}/pulls`,
            { title: 'Private PR', description: '', from_repo_id: fork.id },
            bob,
          )
        ).item
        await call('PATCH', `repositories/${repo.id}/pulls/${privPr.id}`, {
          status: 'merged',
          overwrite: true,
        })
        assert.ok(
          (await call('GET', `repositories/${repo.id}`)).files.some(
            (item) => item.file_path === 'from-private.txt',
          ),
        )
      },
    )
    await t.test(
      'community discussions support create/edit/reply/delete with ownership',
      async () => {
        thread = (
          await call('POST', 'community', {
            title: 'Hello makers',
            content: 'Our first thread',
            category: 'general',
          })
        ).item
        const c = (
          await call('POST', `community/${thread.id}/comments`, { content: 'Welcome' }, bob)
        ).item
        await assert.rejects(
          () => call('DELETE', `community/${thread.id}`, {}, bob),
          (e) => e.status === 403,
        )
        await call('PATCH', `community/${thread.id}`, {
          title: 'Edited thread',
          content: 'Updated content',
        })
        assert.equal((await call('GET', `community/${thread.id}`)).comments[0].content, 'Welcome')
        await call('DELETE', `community/${thread.id}/comments/${c.id}`, {}, bob)
        await call('DELETE', `community/${thread.id}`)
      },
    )
    await t.test('messages enforce participation and store read receipts separately', async () => {
      conversation = (await call('POST', 'conversations', { username: 'bob' })).item
      await call('POST', `conversations/${conversation.id}`, { content: 'Hello Bob' })
      await call('POST', `conversations/${conversation.id}/read`, {}, bob)
      assert.equal((await call('GET', `conversations/${conversation.id}`)).items[0].is_read, true)
      assert.equal((await call('GET', 'conversations')).items[0].last_message, 'Hello Bob')
      const eve = (
        await call('POST', 'auth/register', {
          username: 'eve',
          email: 'eve@example.test',
          password: 'eve-strong-password',
        })
      ).user
      await assert.rejects(
        () => call('GET', `conversations/${conversation.id}`, {}, eve),
        (e) => e.status === 404,
      )
      await assert.rejects(() =>
        db.query(
          'INSERT INTO messages(conversation_id,sender_id,content) VALUES(?,?,?)',
          [conversation.id, eve.id, 'Intruder'],
        ),
      )
    })
    await t.test(
      'notification read views, profile, follows and billing honor current user',
      async () => {
        const res = await db.query(
          "INSERT INTO notifications(user_id,type,title) VALUES(?,'test','An update')",
          [alice.id],
        )
        const n = { id: res.insertId }
        await call('POST', `notifications/${n.id}`)
        assert.equal((await call('GET', 'notifications')).items[0].is_read, true)
        assert.equal((await call('GET', 'notifications', {}, bob)).items.length, 0)
        await call('PATCH', 'profile', { bio: 'A new biography' })
        await call('POST', 'profile/alice/follow', {}, bob)
        assert.equal(Number((await call('GET', 'profile')).followers), 1)
        assert.equal((await call('GET', 'profile')).item.bio, 'A new biography')
        assert.deepEqual((await call('GET', 'billing')).transactions, [])
        await call('DELETE', `notifications/${n.id}`)
      },
    )
    await t.test('tags normalize, access tokens hash and revoke, audit is protected', async () => {
      await call('POST', `repositories/${repo.id}/tags`, { name: 'React' })
      await call('POST', `repositories/${fork.id}/tags`, { name: 'react' }, bob)
      const tagsSuggest = await call('GET', 'tags', { q: 'rea' })
      assert.equal(tagsSuggest.items.length, 1)
      assert.equal(tagsSuggest.items[0].name, 'React')
      assert.equal(tagsSuggest.items[0].usage_count, 2)
      assert.equal((await call('GET', `repositories/${repo.id}`)).tags[0].name, 'React')
      const filteredByTag = await call('GET', 'repositories', {
        scope: 'explore',
        tag: 'react',
        sort: 'stars',
      })
      assert.ok(filteredByTag.items.some((item) => item.id === repo.id))
      assert.ok(filteredByTag.availableTags.includes('React'))
      const createdActivity = await call('GET', 'activity')
      assert.ok(
        createdActivity.items.some(
          (a) => a.action === 'Created a repository' && a.repository_id === repo.id,
        ),
      )
      const token = await call('POST', `repositories/${repo.id}/tokens`)
      const stored = (
        await db.query('SELECT token_hash FROM access_tokens WHERE id=?', [token.id])
      ).rows[0]
      assert.notEqual(stored.token_hash, token.token)
      assert.equal(
        (await handle('POST', ['shared'], { token: token.token }, null)).item.id,
        repo.id,
      )
      await call('DELETE', `repositories/${repo.id}/tokens/${token.id}`)
      await assert.rejects(
        () => handle('POST', ['shared'], { token: token.token }, null),
        (e) => e.status === 403,
      )
      assert.equal((await call('GET', `repositories/${repo.id}/tokens`)).items[0].is_revoked, true)
      const oneShot = await call('POST', `repositories/${repo.id}/tokens`, {
        expires_in_days: 7,
        max_uses: 1,
      })
      assert.equal(
        (await handle('POST', ['shared'], { token: oneShot.token }, null)).item.id,
        repo.id,
      )
      await assert.rejects(
        () => handle('POST', ['shared'], { token: oneShot.token }, null),
        (e) => e.status === 403,
      )
      const audit = await db.query('SELECT count(*) AS n FROM audit_row_changes')
      assert.ok(Number(audit.rows[0].n) > 0)
      await assert.rejects(() => db.query('DELETE FROM audit_row_changes'))
    })
    await t.test(
      'community category/content search, profile username/avatar, password & sessions',
      async () => {
        const gameThread = (
          await call('POST', 'community', {
            title: 'Shader showcase',
            content: 'Unique-raymarch-keyword inside body',
            category: 'games',
          })
        ).item
        const found = await call('GET', 'community', {
          q: 'Unique-raymarch-keyword',
          category: 'games',
        })
        assert.equal(found.items.length, 1)
        assert.equal(
          (await call('GET', 'community', { q: 'Unique-raymarch-keyword', category: 'code' }))
            .items.length,
          0,
        )
        await call('DELETE', `community/${gameThread.id}`)

        const s1 = await call('POST', 'auth/login', {
          email: 'alice@example.test',
          password: 'a-strong-password',
        })
        const s2 = await call('POST', 'auth/login', {
          email: 'alice@example.test',
          password: 'a-strong-password',
        })
        assert.ok((await handle('GET', ['auth', 'sessions'], {}, alice, s1.sessionToken)).items.length >= 2)
        await assert.rejects(
          () =>
            handle(
              'POST',
              ['auth', 'password'],
              { current_password: 'wrong-password', new_password: 'new-strong-password' },
              alice,
              s1.sessionToken,
            ),
          (e) => e.status === 401,
        )
        await handle(
          'POST',
          ['auth', 'password'],
          { current_password: 'a-strong-password', new_password: 'new-strong-password' },
          alice,
          s1.sessionToken,
        )
        assert.equal(await session(s2.sessionToken), undefined)
        assert.equal((await session(s1.sessionToken)).id, alice.id)
        const updatedProfile = (
          await call('PATCH', 'profile', {
            username: 'alice_updated',
            bio: 'Updated bio',
            avatar_url: 'https://example.test/avatar.png',
          })
        ).item
        assert.equal(updatedProfile.username, 'alice_updated')
        assert.equal(updatedProfile.avatar_url, 'https://example.test/avatar.png')
        await call('PATCH', 'profile', { username: 'alice', bio: 'A new biography', avatar_url: '' })
        await handle(
          'POST',
          ['auth', 'password'],
          { current_password: 'new-strong-password', new_password: 'a-strong-password' },
          alice,
          s1.sessionToken,
        )
      },
    )
    await t.test('mutual follows create friends, user stars toggle, and predictive search ranks results', async () => {
      const followRes = await call('POST', 'profile/bob/follow', {}, alice)
      assert.equal(followRes.following, true)
      assert.equal(followRes.isFriend, true)
      const meAlice = await handle('GET', ['auth', 'me'], {}, alice, null)
      assert.ok(meAlice.friends.some((f) => f.username === 'bob'))
      const bobProfile = await call('GET', 'profile/bob', {}, alice)
      assert.equal(bobProfile.isFriend, true)
      assert.ok(bobProfile.followersList.some((p) => p.username === 'alice'))
      assert.ok(bobProfile.friends.some((p) => p.username === 'alice'))
      const aliceProfile = await call('GET', 'profile', {}, alice)
      assert.ok(aliceProfile.followersList.some((p) => p.username === 'bob' && p.isFriend))
      assert.equal(bobProfile.starsCount, 0)
      const star1 = await call('POST', 'profile/bob/star', {}, alice)
      assert.equal(star1.starred, true)
      assert.equal(star1.starsCount, 1)
      await assert.rejects(
        () => call('POST', 'profile/alice/star', {}, alice),
        (e) => e.status === 400,
      )
      const searchRepo = await call('GET', 'search', { q: 'test-rep' }, alice)
      assert.ok(searchRepo.repositories.some((r) => r.id === repo.id && r.tags.includes('React')))
      const searchUser = await call('GET', 'search', { q: 'bo' }, alice)
      assert.ok(
        searchUser.users.some((u) => u.username === 'bob' && u.is_friend && u.stars_count === 1),
      )
      const star2 = await call('POST', 'profile/bob/star', {}, alice)
      assert.equal(star2.starred, false)
      assert.equal(star2.starsCount, 0)
    })
    await t.test('files support 10 MB limit, disk offloading >256 KB, and metadata columns', async () => {
      const largeContent = 'A'.repeat(300 * 1024)
      const created = await call('POST', `repositories/${repo.id}/files`, {
        file_path: 'logs/large-output.txt',
        content: largeContent,
      })
      assert.equal(created.item.file_size, 300 * 1024)
      assert.equal(created.item.mime_type, 'text/plain')
      assert.equal(created.item.is_binary, false)
      assert.ok(created.item.storage_path)
      const hydrated = await call('GET', `repositories/${repo.id}/files/${created.item.id}`)
      assert.equal(hydrated.item.content.length, 300 * 1024)
      const updated = await call('PATCH', `repositories/${repo.id}/files/${created.item.id}`, {
        file_path: 'logs/large-output.txt',
        content: 'small text now',
      })
      assert.equal(updated.item.version, 2)
      assert.equal(updated.item.storage_path, null)
      assert.equal(updated.item.content, 'small text now')
      await call('DELETE', `repositories/${repo.id}/files/${created.item.id}`)
    })
    await t.test('repository delete cascades safely; logout invalidates session', async () => {
      await call('DELETE', `repositories/${repo.id}`)
      await assert.rejects(
        () => call('GET', `repositories/${repo.id}`),
        (e) => e.status === 404,
      )
      const login = await call('POST', 'auth/login', {
        email: 'alice@example.test',
        password: 'a-strong-password',
      })
      await handle('POST', ['auth', 'logout'], {}, alice, login.sessionToken)
      assert.equal(await session(login.sessionToken), undefined)
    })
  } finally {
    await closeDatabase()
    await adminConn.query(`DROP DATABASE IF EXISTS \`${testDbName}\``).catch(() => {})
    await adminConn.end().catch(() => {})
  }
})

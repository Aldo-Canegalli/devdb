'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Plus,
  Search,
  Star,
  GitFork,
  FileText,
  Trash2,
  Pencil,
  ArrowLeft,
  Send,
  Check,
  Lock,
  GitPullRequest,
  Users,
  KeyRound,
  Download,
  Copy,
  Upload,
  MessageSquare,
  ShieldCheck,
  Globe,
  Package,
  FileCode2,
  FileSpreadsheet,
  Image as ImageIcon,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Layout } from './layout'
import { useAuth } from './auth-provider'
import { useI18n } from './i18n-provider'
import { RepositoryCard } from './repository-card'
import { CodeEditor } from './code-editor'
import { FilePreviewModal, MarkdownDocument } from './file-preview-modal'
import {
  MAX_FILE_BYTES,
  classifyFile,
  formatBytes,
  getPlatformLabel,
  isCodeFile,
  isExecutableFile,
} from '@/lib/file-types'
import {
  useData,
  Loading,
  Empty,
  Feedback,
  Modal,
  RecordForm,
  date,
  type Entry,
} from './workspace-ui'
import { api } from '@/services/api'

function renderFileIcon(filePath: string, mimeType?: string | null) {
  const category = classifyFile(filePath, mimeType)
  if (category === 'executable') return <Package size={14} />
  if (category === 'code') return <FileCode2 size={14} />
  if (category === 'image') return <ImageIcon size={14} />
  if (category === 'pdf' || category === 'document') return <FileSpreadsheet size={14} />
  return <FileText size={14} />
}

function downloadTextFile(filename: string, content: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([content || ''], { type: 'text/plain' }))
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value)
    return
  }
  const el = document.createElement('textarea')
  el.value = value
  document.body.appendChild(el)
  el.select()
  document.execCommand('copy')
  el.remove()
}
function formatRepoTypeLabel(type?: string) {
  if (type === 'code') return 'Code'
  if (type === 'game') return 'Game'
  if (type === 'document' || type === 'txt') return 'Document'
  return 'Mixed'
}
function Header({
  eyebrow,
  title,
  copy,
  children,
}: {
  eyebrow: string
  title: string
  copy?: string
  children?: React.ReactNode
}) {
  return (
    <div className="workspace-heading">
      <div>
        <p className="kicker">{eyebrow}</p>
        <h1>{title}</h1>
        {copy && <p className="muted">{copy}</p>}
      </div>
      <div className="toolbar-actions">{children}</div>
    </div>
  )
}
function useAction(reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 3500)
    return () => clearTimeout(timer)
  }, [message])
  async function run(endpoint: string, method = 'POST', body: Entry = {}, confirmMessage?: string) {
    if (confirmMessage && !window.confirm(confirmMessage)) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await api(endpoint, method, body)
      await reload()
      setMessage('Changes saved.')
      return result
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, message, run }
}
function SignInRequiredPanel() {
  const { t } = useI18n()
  return (
    <section className="content-panel signin-panel">
      <div className="auth-prompt-icon">
        <Lock size={20} />
      </div>
      <h2>{t('Sign in required')}</h2>
      <p className="muted">{t('You need to sign in to continue.')}</p>
      <div className="auth-prompt-actions">
        <Link className="primary-button" href="/login">
          {t('Sign in')}
        </Link>
        <Link className="secondary-button" href="/register">
          {t('Create account')}
        </Link>
        <Link className="ghost-button" href="/explore">
          {t('Explore the library')}
        </Link>
      </div>
    </section>
  )
}

export function Workspace({ path }: { path: string[] }) {
  const { user, loading } = useAuth()
  const [module, key] = path
  const requiresAuth =
    ['library', 'messages', 'notifications', 'activity', 'billing', 'settings'].includes(module) ||
    (module === 'profile' && !key)
  let content
  if (requiresAuth && loading) content = <Loading />
  else if (requiresAuth && !user) content = <SignInRequiredPanel />
  else if (module === 'explore' || module === 'library') content = <RepositoryList scope={module} />
  else if (module === 'repositories' && key) content = <RepositoryDetail repoId={key} />
  else if (module === 'community') content = key ? <Discussion threadId={key} /> : <Community />
  else if (module === 'messages') content = <Messages conversationId={key} />
  else if (module === 'notifications') content = <Notifications />
  else if (module === 'activity') content = <Activity />
  else if (module === 'profile' || module === 'settings')
    content = <Profile username={key} settings={module === 'settings'} />
  else if (module === 'billing') content = <Billing />
  else if (module === 'shared') content = <SharedRepository />
  else
    content = (
      <Empty title="Page not found.">
        <Link href="/">Return home</Link>
      </Empty>
    )
  return (
    <Layout>
      <div className="page-wrap workspace-page">{content}</div>
    </Layout>
  )
}
function RepositoryList({ scope }: { scope: string }) {
  const searchParams = useSearchParams()
  const { user, requireAuth } = useAuth()
  const { t } = useI18n()
  const [q, setQ] = useState(searchParams.get('q') || ''),
    [type, setType] = useState(''),
    [tag, setTag] = useState(''),
    [sort, setSort] = useState('newest'),
    [libTab, setLibTab] = useState<'all' | 'owned' | 'forks' | 'collab'>('all'),
    [create, setCreate] = useState(searchParams.get('new') === '1')
  useEffect(() => {
    setQ(searchParams.get('q') || '')
    setCreate(searchParams.get('new') === '1')
  }, [searchParams])
  const { data, loading, error, reload } = useData(
    `repositories?scope=${scope}&q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}&tag=${encodeURIComponent(tag)}&sort=${encodeURIComponent(sort)}`,
  )
  const router = useRouter()
  const rawItems: Entry[] = data?.items || []
  const items =
    scope === 'library'
      ? rawItems.filter((r) => {
          if (libTab === 'owned') return r.owner_id === user?.id && !r.forked_from_id
          if (libTab === 'forks') return Boolean(r.forked_from_id)
          if (libTab === 'collab') return r.owner_id !== user?.id
          return true
        })
      : rawItems
  const forksCount = rawItems.filter((r) => Boolean(r.forked_from_id)).length
  const ownedCount = rawItems.filter((r) => r.owner_id === user?.id && !r.forked_from_id).length
  const collabCount = rawItems.filter((r) => r.owner_id !== user?.id).length
  return (
    <>
      <Header
        eyebrow={t(scope === 'library' ? 'Your space' : 'Discover something new')}
        title={t(scope === 'library' ? 'Your library.' : 'Explore the library.')}
        copy={t(
          scope === 'library'
            ? 'The projects you own and build with others.'
            : 'A living collection of code, games and ideas.',
        )}
      >
        <button
          className="primary-button"
          onClick={() => {
            if (!requireAuth('create a repository')) return
            setCreate(true)
          }}
        >
          <Plus size={16} />
          {t('New repository')}
        </button>
      </Header>
      {scope === 'library' && (
        <div className="tabs library-tabs" role="tablist">
          {(
            [
              ['all', `${t('All')} (${rawItems.length})`],
              ['owned', `${t('Owned')} (${ownedCount})`],
              ['forks', `${t('Forks')} (${forksCount})`],
              ['collab', `${t('Collaborations')} (${collabCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={libTab === key}
              className={libTab === key ? 'tab-active' : ''}
              onClick={() => setLibTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="filter-bar">
        <div className="filter-search">
          <Search size={16} />
          <input
            placeholder={t('Search projects or creators…')}
            aria-label="Filter repositories"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select aria-label="Project type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">{t('All types')}</option>
          <option value="code">{t('Code')}</option>
          <option value="game">{t('Games')}</option>
          <option value="document">{t('Document')}</option>
          <option value="mixed">{t('Mixed')}</option>
        </select>
        <select aria-label="Filter by tag" value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">{t('All tags')}</option>
          {(data?.availableTags || []).map((tagName: string) => (
            <option key={tagName} value={tagName}>
              {tagName}
            </option>
          ))}
        </select>
        <select aria-label="Sort repositories" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">{t('Newest')}</option>
          <option value="stars">{t('Most stars')}</option>
          <option value="forks">{t('Most forks')}</option>
        </select>
        <span className="muted">
          {items.length} {t('projects')}
        </span>
      </div>
      <Feedback error={error} />
      {loading ? (
        <Loading />
      ) : items.length ? (
        <div className="repo-grid catalog-grid">
          {items.map((repo: Entry) => (
            <RepositoryCard key={repo.id} repo={repo} onChange={reload} />
          ))}
        </div>
      ) : (
        !error && (
          <Empty title={t('No projects found.')}>
            {t('Try another search, or create your first repository.')}
          </Empty>
        )
      )}
      {create && (
        <Modal title={t('Start something new')} onClose={() => setCreate(false)}>
          <RepositoryForm
            onCancel={() => setCreate(false)}
            onDone={(d) => router.push(`/repositories/${d.item.id}`)}
          />
        </Modal>
      )}
    </>
  )
}
function RepositoryDetail({ repoId }: { repoId: string }) {
  const { data, loading, error, reload } = useData(`repositories/${repoId}`),
    { user, requireAuth } = useAuth(),
    { t } = useI18n(),
    router = useRouter()
  const [tab, setTab] = useState('Files'),
    [modal, setModal] = useState(''),
    [selected, setSelected] = useState<Entry>({}),
    [preview, setPreview] = useState<Entry | null>(null),
    [fileFilter, setFileFilter] = useState('')
  const act = useAction(reload),
    base = `repositories/${repoId}`,
    repo = data?.item
  const isOwner = repo?.owner_id === user?.id,
    canWrite =
      isOwner ||
      data?.collaborators.some(
        (c: Entry) => c.user_id === user?.id && ['writer', 'maintainer'].includes(c.role),
      )
  if (loading && !data) return <Loading />
  if (!repo)
    return (
      <>
        <Feedback error={error} />
        <Link href="/library" className="text-link">
          Back to library
        </Link>
      </>
    )
  const open = (kind: string, item: Entry = {}) => {
    setSelected(item)
    setModal(kind)
  }
  const close = () => setModal('')
  const done = () => {
    close()
    void reload()
  }
  let formEndpoint = '',
    fields: Parameters<typeof RecordForm>[0]['fields'] = [],
    initial: Entry = selected,
    method = 'POST'
  if (modal === 'Issue') {
    formEndpoint = `${base}/issues`
    fields = [
      { name: 'title', label: 'Title' },
      { name: 'description', label: 'Description', large: true, required: false },
      { name: 'priority', label: 'Priority', options: ['normal', 'low', 'high', 'critical'] },
    ]
  }
  if (modal === 'Collaborator') {
    formEndpoint = `${base}/collaborators`
    fields = [
      { name: 'username', label: 'Existing username' },
      { name: 'role', label: 'Role', options: ['reader', 'writer', 'maintainer', 'tester'] },
    ]
  }
  return (
    <>
      <Link className="text-link back-link" href="/library">
        <ArrowLeft size={14} />
        Your library
      </Link>
      <Header
        eyebrow={`${repo.owner} / ${t(formatRepoTypeLabel(repo.repo_type))}`}
        title={repo.name}
        copy={repo.description}
      >
        <span className="badge">
          <Lock size={12} />
          {repo.visibility}
        </span>
        <button
          disabled={act.busy}
          className={`secondary-button ${repo.starred ? 'starred' : ''}`}
          onClick={() => {
            if (!requireAuth('star repositories')) return
            void act.run(`${base}/star`)
          }}
        >
          <Star size={15} />
          {repo.stars_count} stars
        </button>
        <button
          disabled={act.busy}
          className="secondary-button"
          onClick={() => {
            if (!requireAuth('fork repositories')) return
            open('Fork')
          }}
        >
          <GitFork size={15} />
          {t('Fork')}
        </button>
        {data?.userForks?.length > 0 && (
          <Link
            className="secondary-button"
            href={`/repositories/${data.userForks[0].id}`}
          >
            <GitFork size={15} />
            {t('Your fork')}
          </Link>
        )}
        <a
          className="secondary-button"
          href={`/api/devdb/repositories/${repo.id}/download`}
        >
          <Package size={15} />
          {t('Download ZIP')}
        </a>
        {isOwner && (
          <button
            className="icon-button"
            aria-label="Edit repository"
            onClick={() => open('Repository')}
          >
            <Pencil size={17} />
          </button>
        )}
      </Header>
      {repo.cover_image && (
        <div className="repo-hero-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/devdb/repositories/${repo.id}/cover?v=${encodeURIComponent(repo.cover_image)}`}
            alt={repo.name}
            style={{ objectPosition: repo.cover_position || '50% 50%' }}
          />
        </div>
      )}
      {data?.forkedFrom && (
        <div className="fork-banner">
          <div className="fork-banner-info">
            <GitFork size={16} />
            <span>
              {t('Forked from')}{' '}
              <Link href={`/repositories/${data.forkedFrom.id}`} className="text-link">
                @{data.forkedFrom.owner}/{data.forkedFrom.name}
              </Link>
            </span>
          </div>
          {canWrite && (
            <div className="fork-banner-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={act.busy}
                onClick={() => act.run(`${base}/sync`, 'POST', {})}
              >
                <RefreshCw size={14} />
                {t('Sync fork')}
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={() => open('Pull request', { direction: 'upstream' })}
              >
                <GitPullRequest size={14} />
                {t('Contribute (Open PR)')}
              </button>
            </div>
          )}
        </div>
      )}
      <div className="tag-row">
        {data?.tags.map((t: Entry) => (
          <span className="badge" key={t.id}>
            {t.name}
            {isOwner && (
              <button
                className="text-link"
                aria-label={`Remove tag ${t.name}`}
                disabled={act.busy}
                onClick={() => act.run(`${base}/tags/${t.id}`, 'DELETE')}
              >
                ×
              </button>
            )}
          </span>
        ))}
        {isOwner && (
          <button className="text-link" onClick={() => open('Tag')}>
            + Add tag
          </button>
        )}
      </div>
      <Feedback error={error || act.error} message={act.message} />
      <div className="tabs" role="tablist">
        {[
          'Files',
          'Issues',
          'Pull requests',
          'Collaborators',
          ...(isOwner ? ['Access', 'Settings'] : []),
        ].map((t) => (
          <button
            role="tab"
            aria-selected={tab === t}
            className={tab === t ? 'tab-active' : ''}
            key={t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'Files' && (() => {
        const allFiles: Entry[] = data?.files || []
        const filteredFiles = fileFilter.trim()
          ? allFiles.filter((f) =>
              String(f.file_path || '')
                .toLowerCase()
                .includes(fileFilter.trim().toLowerCase()),
            )
          : allFiles
        const execFiles = allFiles.filter((f) => isExecutableFile(f.file_path))
        const readmeFile = !fileFilter.trim()
          ? allFiles.find((f) => /^readme(\.md|\.markdown|\.txt)?$/i.test(String(f.file_path || '')))
          : null

        return (
          <section className="content-panel">
            <div className="section-top">
              <h2>
                <FileText size={18} />
                {t('Project files')} <span className="count">{allFiles.length}</span>
              </h2>
              <div className="file-toolbar">
                {allFiles.length > 0 && (
                  <input
                    className="file-filter-input"
                    aria-label="Filter files"
                    placeholder={t('Filter files...')}
                    value={fileFilter}
                    onChange={(e) => setFileFilter(e.target.value)}
                  />
                )}
                {canWrite && (
                  <button className="primary-button" onClick={() => open('File')}>
                    <Plus size={15} />
                    {t('Add file')}
                  </button>
                )}
              </div>
            </div>
            {execFiles.length > 0 && (
              <div className="exec-banner">
                <div className="exec-banner-info">
                  <Package size={20} />
                  <div>
                    <div className="exec-badge-row">
                      {Array.from(
                        new Set(execFiles.map((ef) => getPlatformLabel(ef.file_path))),
                      ).map((plat) => (
                        <span key={plat} className="badge friend-badge">
                          {plat}
                        </span>
                      ))}
                      <span className="badge">{t('Executable Package Ready')}</span>
                    </div>
                    <h3>{execFiles.map((ef) => ef.file_name || ef.file_path).join(', ')}</h3>
                    <p className="muted">
                      {t(
                        'Download the full repository bundle (.zip) to install and run with all accompanying assets.',
                      )}
                    </p>
                  </div>
                </div>
                <a
                  className="primary-button"
                  href={`/api/devdb/repositories/${repo.id}/download`}
                >
                  <Package size={15} />
                  {t('Download full package (.zip)')}
                </a>
              </div>
            )}
            {filteredFiles.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{t('Name')}</th>
                      <th>{t('Version')}</th>
                      <th>{t('Size')}</th>
                      <th>{t('Updated')}</th>
                      <th>{t('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredFiles.map((f: Entry) => (
                      <tr key={f.id}>
                        <td>
                          <button className="text-link" onClick={() => setPreview(f)}>
                            {renderFileIcon(f.file_path, f.mime_type)}
                            {f.file_path}
                          </button>
                          {isExecutableFile(f.file_path) && (
                            <span className="badge" style={{ marginLeft: 8 }}>
                              {getPlatformLabel(f.file_path)}
                            </span>
                          )}
                        </td>
                        <td>v{f.version}</td>
                        <td>{formatBytes(f.file_size)}</td>
                        <td>{date(f.updated_at)}</td>
                        <td>
                          <div className="row-actions">
                            <a
                              className="icon-button"
                              aria-label={`Download ${f.file_name}`}
                              href={`/api/devdb/files/${f.id}/raw?download=1`}
                            >
                              <Download size={14} />
                            </a>
                            {canWrite && (
                              <>
                                {!f.is_binary && (
                                  <button
                                    className="icon-button"
                                    aria-label={`Edit ${f.file_name}`}
                                    onClick={() => open('File', f)}
                                  >
                                    <Pencil size={14} />
                                  </button>
                                )}
                                <button
                                  className="icon-button danger-text"
                                  disabled={act.busy}
                                  aria-label={`Delete ${f.file_name}`}
                                  onClick={() =>
                                    act.run(
                                      `${base}/files/${f.id}`,
                                      'DELETE',
                                      {},
                                      `Delete ${f.file_path}?`,
                                    )
                                  }
                                >
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : allFiles.length ? (
              <Empty title={t('No files match your filter.')} />
            ) : (
              <Empty title={t('A blank canvas.')}>
                {t('Add a README or your first text file to get started.')}
              </Empty>
            )}
            {readmeFile && readmeFile.content && (
              <div className="content-panel readme-panel">
                <h3>
                  <FileText size={16} />
                  {readmeFile.file_path}
                </h3>
                <MarkdownDocument content={readmeFile.content} />
              </div>
            )}
          </section>
        )
      })()}
      {tab === 'Issues' && (
        <section className="content-panel">
          <div className="section-top">
            <h2>
              Issues <span className="count">{data?.issues.length}</span>
            </h2>
            <button
              className="primary-button"
              onClick={() => {
                if (!requireAuth('open an issue')) return
                open('Issue')
              }}
            >
              <Plus size={15} />
              New issue
            </button>
          </div>
          {data?.issues.length ? (
            data.issues.map((i: Entry) => (
              <div className="list-row" key={i.id}>
                <div>
                  <button className="item-title" onClick={() => open('Issue comments', i)}>
                    {i.title}
                  </button>
                  <p className="muted">
                    #{i.id} · {i.author} · {date(i.created_at)}
                  </p>
                  <p className="body-copy">{i.description}</p>
                </div>
                <span className="badge">{i.priority}</span>
                <select
                  aria-label={`Status of ${i.title}`}
                  value={i.status}
                  disabled={act.busy || !(canWrite || i.created_by === user?.id)}
                  onChange={(e) =>
                    act.run(`${base}/issues/${i.id}`, 'PATCH', { status: e.target.value })
                  }
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="closed">Closed</option>
                </select>
                {(canWrite || i.created_by === user?.id) && (
                  <button
                    className="icon-button danger-text"
                    aria-label={`Delete issue ${i.title}`}
                    disabled={act.busy}
                    onClick={() =>
                      act.run(
                        `${base}/issues/${i.id}`,
                        'DELETE',
                        {},
                        'Delete this issue and its comments?',
                      )
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))
          ) : (
            <Empty title="All clear.">Track bugs, ideas and improvements here.</Empty>
          )}
        </section>
      )}
      {tab === 'Pull requests' && (
        <section className="content-panel">
          <div className="section-top">
            <h2>
              <GitPullRequest size={18} />
              Pull requests
            </h2>
          </div>
          <p className="muted">
            {t(
              'Propose new or updated files from a fork or another repository. Review the diff before merging.',
            )}
          </p>
          <button
            className="primary-button"
            onClick={() => {
              if (!requireAuth('create a pull request')) return
              open('Pull request', data?.forkedFrom ? { direction: 'upstream' } : {})
            }}
          >
            <Plus size={15} />
            {t('New pull request')}
          </button>
          {data?.pulls.map((p: Entry) => (
            <div className="list-row" key={p.id}>
              <div>
                <strong>{p.title}</strong>
                <p className="muted">
                  #{p.id} · {p.author} ·{' '}
                  {p.from_owner && p.from_repo_name
                    ? `@${p.from_owner}/${p.from_repo_name}`
                    : `#${p.from_repo_id}`}{' '}
                  →{' '}
                  {p.to_owner && p.to_repo_name
                    ? `@${p.to_owner}/${p.to_repo_name}`
                    : `#${p.to_repo_id}`}
                </p>
                <p className="body-copy">{p.description}</p>
              </div>
              <span className="badge">{p.status}</span>
              <button className="text-link" onClick={() => open('Diff', p)}>
                {t('View changes')}
              </button>
              {p.to_repo_id === repo.id && (
                <button className="text-link" onClick={() => open('Reviews', p)}>
                  Reviews
                </button>
              )}
              {isOwner && p.to_repo_id === repo.id && p.status !== 'merged' && (
                <>
                  <button
                    className="secondary-button"
                    disabled={act.busy}
                    onClick={() =>
                      act.run(`${base}/pulls/${p.id}`, 'PATCH', {
                        status: p.status === 'closed' ? 'open' : 'closed',
                      })
                    }
                  >
                    {p.status === 'closed' ? 'Reopen' : 'Close'}
                  </button>
                  {p.status === 'open' && (
                    <button
                      className="primary-button"
                      disabled={act.busy}
                      onClick={() =>
                        act.run(
                          `${base}/pulls/${p.id}`,
                          'PATCH',
                          { status: 'merged', overwrite: true },
                          'Merge new and modified files into this repository?',
                        )
                      }
                    >
                      Merge
                    </button>
                  )}
                </>
              )}
              {p.status !== 'merged' && (isOwner || p.created_by === user?.id) && (
                <button
                  className="icon-button danger-text"
                  disabled={act.busy}
                  aria-label={`Delete pull request ${p.title}`}
                  onClick={() =>
                    act.run(`${base}/pulls/${p.id}`, 'DELETE', {}, 'Delete this pull request?')
                  }
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
          {!data?.pulls.length && <Empty title="No pull requests yet." />}
        </section>
      )}
      {tab === 'Collaborators' && (
        <section className="content-panel">
          <div className="section-top">
            <h2>
              <Users size={18} />
              People building this
            </h2>
            {isOwner && (
              <button className="primary-button" onClick={() => open('Collaborator')}>
                <Plus size={15} />
                Add collaborator
              </button>
            )}
          </div>
          <div className="list-row">
            <Link href={`/profile/${repo.owner}`}>{repo.owner}</Link>
            <span className="badge">Owner</span>
          </div>
          {data?.collaborators.map((c: Entry) => (
            <div className="list-row" key={c.id}>
              <Link href={`/profile/${c.username}`}>{c.username}</Link>
              <span className="badge">{c.role}</span>
              {isOwner && (
                <button
                  className="icon-button danger-text"
                  disabled={act.busy}
                  aria-label={`Remove ${c.username}`}
                  onClick={() =>
                    act.run(
                      `${base}/collaborators/${c.id}`,
                      'DELETE',
                      {},
                      'Remove access for this collaborator?',
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
        </section>
      )}
      {tab === 'Access' && <Access repoId={repoId} />}
      {tab === 'Settings' && isOwner && (
        <div className="settings-stack">
          <CoverImagePanel repo={repo} onUpdated={reload} />
          <section className="content-panel danger-panel">
            <h2>Delete repository</h2>
            <p className="muted">This permanently removes the repository and its related records.</p>
            <button
              className="danger-button"
              disabled={act.busy}
              onClick={async () => {
                const r = await act.run(
                  base,
                  'DELETE',
                  {},
                  `Permanently delete ${repo.name} and its related records?`,
                )
                if (r) router.push('/library')
              }}
            >
              Delete repository
            </button>
          </section>
        </div>
      )}
      {modal === 'Repository' && (
        <Modal title={t('Edit repository')} onClose={close}>
          <RepositoryForm
            repo={repo}
            onCancel={close}
            onDone={done}
          />
        </Modal>
      )}
      {modal && formEndpoint && (
        <Modal title={modal} onClose={close}>
          <RecordForm
            endpoint={formEndpoint}
            method={method}
            fields={fields}
            initial={initial}
            onCancel={close}
            onDone={done}
          />
        </Modal>
      )}
      {modal === 'File' && (
        <Modal title={selected.id ? 'Edit file' : 'Add file'} onClose={close}>
          <FileForm
            repoId={repoId}
            file={selected.id ? selected : undefined}
            onCancel={close}
            onDone={done}
          />
        </Modal>
      )}
      {modal === 'Fork' && (
        <Modal title={t('Fork repository')} onClose={close}>
          <ForkForm
            repo={repo}
            onCancel={close}
            onDone={(forked) => {
              close()
              router.push(`/repositories/${forked.id}`)
            }}
          />
        </Modal>
      )}
      {modal === 'Pull request' && (
        <Modal title={t('Pull request')} onClose={close}>
          <PullRequestForm
            repo={repo}
            forkedFrom={data?.forkedFrom || null}
            userForks={data?.userForks || []}
            defaultUpstream={selected?.direction === 'upstream'}
            onCancel={close}
            onDone={(targetId) => {
              close()
              if (targetId && targetId !== repo.id) router.push(`/repositories/${targetId}`)
              else void reload()
            }}
          />
        </Modal>
      )}
      {modal === 'Diff' && selected?.id && (
        <Modal title={`${t('View changes')} — #${selected.id}`} onClose={close}>
          <PullDiffModal repoId={repoId} pullId={selected.id} />
        </Modal>
      )}
      {modal === 'Tag' && (
        <Modal title="Add tag" onClose={close}>
          <TagForm
            repoId={repoId}
            existingTags={(data?.tags || []).map((t: Entry) => t.name)}
            onCancel={close}
            onDone={done}
          />
        </Modal>
      )}
      {modal === 'Reviews' && (
        <Modal title="Pull request reviews" onClose={close}>
          <Reviews repoId={repoId} pullId={selected.id} onClose={close} />
        </Modal>
      )}
      {modal === 'Issue comments' && (
        <Modal title={selected.title} onClose={close}>
          <IssueComments issueId={selected.id} />
        </Modal>
      )}
      {preview && (
        <FilePreviewModal
          file={preview}
          repoId={repo.id}
          canEdit={canWrite && !preview.is_binary}
          onEdit={() => {
            const target = preview
            setPreview(null)
            open('File', target)
          }}
          onClose={() => setPreview(null)}
        />
      )}
    </>
  )
}

const MAX_COVER_BYTES = 2 * 1024 * 1024

function isLightweightImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase()
  const name = file.name.toLowerCase()
  return (
    mime === 'image/jpeg' ||
    mime === 'image/jpg' ||
    mime === 'image/webp' ||
    /\.(jpe?g|webp)$/.test(name)
  )
}

function parseCoverPosition(pos?: string | null): { x: number; y: number } {
  const match = String(pos || '').trim().match(/^(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%$/)
  if (!match) return { x: 50, y: 50 }
  return {
    x: Math.max(0, Math.min(100, Math.round(Number(match[1])))),
    y: Math.max(0, Math.min(100, Math.round(Number(match[2])))),
  }
}

function CoverFrameEditor({
  src,
  alt,
  position,
  onChange,
}: {
  src: string
  alt: string
  position: string
  onChange: (pos: string) => void
}) {
  const { t } = useI18n()
  const { x, y } = parseCoverPosition(position)
  const dragRef = useRef<{ startClientX: number; startClientY: number; startX: number; startY: number } | null>(
    null,
  )

  return (
    <div className="cover-frame-editor">
      <div
        className="cover-frame-stage"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          dragRef.current = {
            startClientX: e.clientX,
            startClientY: e.clientY,
            startX: x,
            startY: y,
          }
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return
          const dx = e.clientX - dragRef.current.startClientX
          const dy = e.clientY - dragRef.current.startClientY
          const nextX = Math.max(0, Math.min(100, Math.round(dragRef.current.startX - dx * 0.45)))
          const nextY = Math.max(0, Math.min(100, Math.round(dragRef.current.startY - dy * 0.65)))
          onChange(`${nextX}% ${nextY}%`)
        }}
        onPointerUp={(e) => {
          if (dragRef.current) {
            dragRef.current = null
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId)
            }
          }
        }}
        onPointerCancel={() => {
          dragRef.current = null
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} style={{ objectPosition: `${x}% ${y}%` }} draggable={false} />
        <div className="cover-frame-hint">
          <span>{t('Drag the image or use the sliders to choose what is visible')}</span>
        </div>
      </div>
      <div className="cover-frame-controls">
        <div className="cover-frame-sliders">
          <div className="cover-slider-row">
            <span>
              {t('Horizontal')} ({x}%)
            </span>
            <input
              type="range"
              min={0}
              max={100}
              aria-label={t('Horizontal')}
              value={x}
              onChange={(e) => onChange(`${Number(e.target.value)}% ${y}%`)}
            />
          </div>
          <div className="cover-slider-row">
            <span>
              {t('Vertical')} ({y}%)
            </span>
            <input
              type="range"
              min={0}
              max={100}
              aria-label={t('Vertical')}
              value={y}
              onChange={(e) => onChange(`${x}% ${Number(e.target.value)}%`)}
            />
          </div>
        </div>
        <div className="cover-frame-presets">
          <button type="button" className="ghost-button" onClick={() => onChange('50% 15%')}>
            {t('Top')}
          </button>
          <button type="button" className="ghost-button" onClick={() => onChange('50% 50%')}>
            {t('Center')}
          </button>
          <button type="button" className="ghost-button" onClick={() => onChange('50% 85%')}>
            {t('Bottom')}
          </button>
        </div>
      </div>
    </div>
  )
}

function CoverImagePanel({
  repo,
  onUpdated,
}: {
  repo: Entry
  onUpdated: () => Promise<void> | void
}) {
  const { t } = useI18n()
  const [position, setPosition] = useState(repo.cover_position || '50% 50%'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('')

  useEffect(() => {
    setPosition(repo.cover_position || '50% 50%')
  }, [repo.cover_position, repo.cover_image])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 3500)
    return () => clearTimeout(timer)
  }, [message])

  async function uploadCover(file: File | undefined) {
    if (!file) return
    if (!isLightweightImageFile(file)) {
      setError(t('Only JPG or WebP cover images are allowed (max 2 MB).'))
      return
    }
    if (file.size > MAX_COVER_BYTES) {
      setError(t('Cover image must be 2 MB or smaller.'))
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const fd = new FormData()
      fd.append('cover', file)
      fd.append('position', position)
      const res = await fetch(`/api/devdb/repositories/${repo.id}/cover`, {
        method: 'POST',
        body: fd,
        credentials: 'include',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Upload failed.')
      await onUpdated()
      setMessage('Changes saved.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function saveFraming() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await fetch(`/api/devdb/repositories/${repo.id}/cover`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ position }),
        credentials: 'include',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not save cover framing.')
      await onUpdated()
      setMessage('Changes saved.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function removeCover() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const res = await fetch(`/api/devdb/repositories/${repo.id}/cover`, {
        method: 'DELETE',
        credentials: 'include',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not remove cover image.')
      setPosition('50% 50%')
      await onUpdated()
      setMessage('Changes saved.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="content-panel">
      <h2>
        <ImageIcon size={18} />
        {t('Presentation image')}
      </h2>
      <p className="muted">
        {t('Upload a lightweight JPG or WebP cover image (max 2 MB) to showcase this repository.')}
      </p>
      {repo.cover_image && (
        <CoverFrameEditor
          src={`/api/devdb/repositories/${repo.id}/cover?v=${encodeURIComponent(repo.cover_image)}`}
          alt={repo.name}
          position={position}
          onChange={setPosition}
        />
      )}
      <div className="cover-upload-actions">
        <label className="file-upload-label">
          <Upload size={14} />
          {busy ? t('Uploading…') : t('Choose JPG / WebP image')}
          <input
            type="file"
            accept=".jpg,.jpeg,.webp,image/jpeg,image/webp"
            disabled={busy}
            onChange={(e) => {
              void uploadCover(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
        {repo.cover_image && (
          <>
            <button
              type="button"
              className="primary-button"
              disabled={busy || position === (repo.cover_position || '50% 50%')}
              onClick={saveFraming}
            >
              {t('Save framing')}
            </button>
            <button
              type="button"
              className="secondary-button danger-text"
              disabled={busy}
              onClick={removeCover}
            >
              <Trash2 size={14} />
              {t('Remove cover')}
            </button>
          </>
        )}
      </div>
      <Feedback error={error} message={message} />
    </section>
  )
}

function RepositoryForm({
  repo,
  onDone,
  onCancel,
}: {
  repo?: Entry
  onDone: (data: Entry) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState(repo?.name || ''),
    [description, setDescription] = useState(repo?.description || ''),
    [repoType, setRepoType] = useState(
      repo?.repo_type === 'txt' ? 'document' : repo?.repo_type || 'code',
    ),
    [visibility, setVisibility] = useState(repo?.visibility || 'public'),
    [coverFile, setCoverFile] = useState<File | null>(null),
    [previewUrl, setPreviewUrl] = useState(''),
    [coverPosition, setCoverPosition] = useState(repo?.cover_position || '50% 50%'),
    [removeExistingCover, setRemoveExistingCover] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function handleCoverPick(picked: File | undefined) {
    if (!picked) return
    if (!isLightweightImageFile(picked)) {
      setError(t('Only JPG or WebP cover images are allowed (max 2 MB).'))
      return
    }
    if (picked.size > MAX_COVER_BYTES) {
      setError(t('Cover image must be 2 MB or smaller.'))
      return
    }
    setError('')
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setCoverFile(picked)
    setRemoveExistingCover(false)
    setCoverPosition('50% 50%')
    setPreviewUrl(URL.createObjectURL(picked))
  }

  const currentCoverSrc =
    previewUrl ||
    (!removeExistingCover && repo?.cover_image
      ? `/api/devdb/repositories/${repo.id}/cover?v=${encodeURIComponent(repo.cover_image)}`
      : '')

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        try {
          const saved = await api(
            repo ? `repositories/${repo.id}` : 'repositories',
            repo ? 'PATCH' : 'POST',
            { name, description, repo_type: repoType, visibility },
          )
          const targetId = repo?.id || saved?.item?.id
          if (targetId && coverFile) {
            const fd = new FormData()
            fd.append('cover', coverFile)
            fd.append('position', coverPosition)
            const up = await fetch(`/api/devdb/repositories/${targetId}/cover`, {
              method: 'POST',
              body: fd,
              credentials: 'include',
            })
            const upData = await up.json().catch(() => ({}))
            if (!up.ok) throw new Error(upData.error || 'Cover upload failed.')
          } else if (targetId && removeExistingCover && repo?.cover_image) {
            await fetch(`/api/devdb/repositories/${targetId}/cover`, {
              method: 'DELETE',
              credentials: 'include',
            })
          } else if (
            targetId &&
            repo?.cover_image &&
            !removeExistingCover &&
            coverPosition !== (repo.cover_position || '50% 50%')
          ) {
            const up = await fetch(`/api/devdb/repositories/${targetId}/cover`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ position: coverPosition }),
              credentials: 'include',
            })
            const upData = await up.json().catch(() => ({}))
            if (!up.ok) throw new Error(upData.error || 'Could not save cover framing.')
          }
          onDone(saved)
        } catch (err) {
          setError((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="form-field">
        <label htmlFor="repo-form-name">{t('Repository name')}</label>
        <input
          id="repo-form-name"
          name="name"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="form-field">
        <label htmlFor="repo-form-desc">{t('Description')}</label>
        <textarea
          id="repo-form-desc"
          name="description"
          rows={4}
          maxLength={4000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="form-field">
        <label htmlFor="repo-form-type">{t('Project type')}</label>
        <select
          id="repo-form-type"
          name="repo_type"
          value={repoType}
          onChange={(e) => setRepoType(e.target.value)}
        >
          <option value="code">{t('Code')}</option>
          <option value="game">{t('Game')}</option>
          <option value="document">{t('Document')}</option>
          <option value="mixed">{t('Mixed')}</option>
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="repo-form-vis">{t('Visibility')}</label>
        <select
          id="repo-form-vis"
          name="visibility"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value)}
        >
          <option value="public">public</option>
          <option value="private">private</option>
          <option value="unlisted">unlisted</option>
        </select>
      </div>
      <div className="form-field">
        <label>{t('Presentation image (JPG / WebP, max 2 MB)')}</label>
        {currentCoverSrc && (
          <CoverFrameEditor
            src={currentCoverSrc}
            alt={name || 'Repository cover'}
            position={coverPosition}
            onChange={setCoverPosition}
          />
        )}
        <div className="cover-upload-actions">
          <label className="file-upload-label">
            <Upload size={14} />
            {coverFile ? coverFile.name : t('Choose JPG / WebP image')}
            <input
              type="file"
              accept=".jpg,.jpeg,.webp,image/jpeg,image/webp"
              onChange={(e) => handleCoverPick(e.target.files?.[0])}
            />
          </label>
          {currentCoverSrc && (
            <button
              type="button"
              className="secondary-button danger-text"
              onClick={() => {
                if (previewUrl) URL.revokeObjectURL(previewUrl)
                setPreviewUrl('')
                setCoverFile(null)
                setCoverPosition('50% 50%')
                setRemoveExistingCover(true)
              }}
            >
              <Trash2 size={14} />
              {t('Remove cover')}
            </button>
          )}
        </div>
      </div>
      <Feedback error={error} />
      <div className="form-actions">
        <button type="button" className="ghost-button" onClick={onCancel} disabled={busy}>
          {t('Cancel')}
        </button>
        <button className="primary-button" disabled={busy}>
          {busy && <span className="spinner" />}
          {t('Save changes')}
        </button>
      </div>
    </form>
  )
}

function FileForm({
  repoId,
  file,
  onDone,
  onCancel,
}: {
  repoId: string
  file?: Entry
  onDone: () => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const [filePath, setFilePath] = useState(file?.file_path || ''),
    [content, setContent] = useState(file?.content || ''),
    [pickedFile, setPickedFile] = useState<File | null>(null),
    [dragActive, setDragActive] = useState(false),
    [forceCodeMode, setForceCodeMode] = useState<boolean | null>(null),
    [loadingExisting, setLoadingExisting] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')

  useEffect(() => {
    if (!file || file.is_binary || file.content || !file.file_size) return
    let active = true
    setLoadingExisting(true)
    api(`repositories/${repoId}/files/${file.id}`)
      .then((res) => {
        if (active && res?.item) setContent(String(res.item.content || ''))
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingExisting(false)
      })
    return () => {
      active = false
    }
  }, [file, repoId])

  function applySelectedFile(picked: File | undefined) {
    if (!picked) return
    if (picked.size > MAX_FILE_BYTES) {
      setError('File must be 10 MB or smaller.')
      return
    }
    setError('')
    setPickedFile(picked)
    if (!filePath) setFilePath(picked.name)
    const cat = classifyFile(picked.name, picked.type)
    if ((cat === 'code' || cat === 'markdown' || cat === 'text') && picked.size <= 512 * 1024) {
      const reader = new FileReader()
      reader.onload = () => setContent(String(reader.result || ''))
      reader.onerror = () => setError('Could not read the selected file.')
      reader.readAsText(picked)
    }
  }

  function handleLocalFile(e: React.ChangeEvent<HTMLInputElement>) {
    applySelectedFile(e.target.files?.[0])
  }

  const autoCode = isCodeFile(filePath || pickedFile?.name || '')
  const useCodeEditor = forceCodeMode ?? autoCode
  const selectedCategory = pickedFile ? classifyFile(pickedFile.name, pickedFile.type) : null
  const isBinaryPicked =
    pickedFile &&
    selectedCategory &&
    selectedCategory !== 'code' &&
    selectedCategory !== 'markdown' &&
    selectedCategory !== 'text'

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        try {
          if (pickedFile) {
            const fd = new FormData()
            fd.append('file', pickedFile)
            fd.append('file_path', filePath || pickedFile.name)
            const res = await fetch(`/api/devdb/repositories/${repoId}/upload`, {
              method: 'POST',
              body: fd,
              credentials: 'include',
            })
            const data = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(data.error || 'Upload failed.')
          } else {
            await api(
              `repositories/${repoId}/files${file ? '/' + file.id : ''}`,
              file ? 'PATCH' : 'POST',
              { file_path: filePath, content },
            )
          }
          onDone()
        } catch (err) {
          setError((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      {!file && (
        <div
          className={`dropzone-box ${dragActive ? 'drag-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragActive(false)
            applySelectedFile(e.dataTransfer.files?.[0])
          }}
        >
          <Upload size={18} />
          <p>
            <strong>{t('Drop a file here or click to upload (up to 10 MB)')}</strong>
          </p>
          <p className="muted">
            {t('Supports source code, documents, PDFs, images, text & .exe packages')}
          </p>
          <label className="file-upload-label">
            <Upload size={14} />
            {t('Choose file')}
            <input type="file" onChange={handleLocalFile} />
          </label>
          {pickedFile && (
            <div className="dropzone-selected">
              <span className="badge friend-badge">
                {pickedFile.name} · {formatBytes(pickedFile.size)}
              </span>
              <button
                type="button"
                className="text-link"
                onClick={() => setPickedFile(null)}
              >
                ×
              </button>
            </div>
          )}
        </div>
      )}
      <div className="form-field">
        <label htmlFor="devdb-file-path">{t('File path (e.g. src/index.ts)')}</label>
        <input
          id="devdb-file-path"
          name="file_path"
          required
          maxLength={255}
          value={filePath}
          onChange={(e) => setFilePath(e.target.value)}
        />
      </div>
      {!isBinaryPicked && (
        <div className="form-field">
          <div className="editor-header-row">
            <label htmlFor="devdb-file-content">{t('Text content')}</label>
            <button
              type="button"
              className="text-link"
              onClick={() => setForceCodeMode(!useCodeEditor)}
            >
              {useCodeEditor ? t('Plain text editor') : t('Code editor (autocomplete)')}
            </button>
          </div>
          {loadingExisting ? (
            <div className="preview-loading">Loading…</div>
          ) : useCodeEditor ? (
            <CodeEditor
              value={content}
              filePath={filePath || 'index.ts'}
              onChange={(val) => {
                setContent(val)
                setPickedFile(null)
              }}
            />
          ) : (
            <textarea
              id="devdb-file-content"
              name="content"
              rows={8}
              maxLength={MAX_FILE_BYTES}
              value={content}
              onChange={(e) => {
                setContent(e.target.value)
                setPickedFile(null)
              }}
            />
          )}
        </div>
      )}
      <Feedback error={error} />
      <div className="form-actions">
        <button type="button" className="ghost-button" onClick={onCancel} disabled={busy}>
          {t('Cancel')}
        </button>
        <button className="primary-button" disabled={busy || loadingExisting}>
          {busy && <span className="spinner" />}
          {busy ? t('Uploading…') : t('Save changes')}
        </button>
      </div>
    </form>
  )
}

function ForkForm({
  repo,
  onDone,
  onCancel,
}: {
  repo: Entry
  onDone: (forked: Entry) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const [name, setName] = useState(`${String(repo.name || 'repo').slice(0, 75)}-fork`),
    [visibility, setVisibility] = useState(repo.visibility || 'public'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        try {
          const r = await api(`repositories/${repo.id}/fork`, 'POST', { name, visibility })
          onDone(r.item)
        } catch (err) {
          setError((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <p className="muted">
        {t('Create a copy of')} <strong>@{repo.owner}/{repo.name}</strong> {t('in your library.')}
      </p>
      <div className="form-field">
        <label htmlFor="fork-name">{t('Fork name')}</label>
        <input
          id="fork-name"
          name="name"
          required
          maxLength={100}
          pattern="[a-zA-Z0-9_.-]+"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="form-field">
        <label htmlFor="fork-visibility">{t('Visibility')}</label>
        <select
          id="fork-visibility"
          name="visibility"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value)}
        >
          <option value="public">{t('Public (visible in Explore)')}</option>
          <option value="private">{t('Private (only you and collaborators)')}</option>
          <option value="unlisted">{t('Unlisted (accessible by link)')}</option>
        </select>
      </div>
      <Feedback error={error} />
      <div className="form-actions">
        <button type="button" className="ghost-button" onClick={onCancel} disabled={busy}>
          {t('Cancel')}
        </button>
        <button className="primary-button" disabled={busy}>
          {busy && <span className="spinner" />}
          <GitFork size={15} />
          {t('Create fork')}
        </button>
      </div>
    </form>
  )
}

function PullDiffModal({ repoId, pullId }: { repoId: string; pullId: number }) {
  const { t } = useI18n()
  const { data, loading, error } = useData(`repositories/${repoId}/pulls/${pullId}/diff`)

  if (loading && !data) return <Loading />
  if (error) return <Feedback error={error} />
  if (!data) return null

  const added: Entry[] = data.added || []
  const modified: Entry[] = data.modified || []
  const totalChanges = added.length + modified.length

  return (
    <div className="diff-modal-body">
      <div className="diff-summary-bar">
        <span className="badge friend-badge">
          +{added.length} {t('Added')}
        </span>
        <span className="badge">
          ~{modified.length} {t('Modified')}
        </span>
        <span className="muted">
          {data.unchangedCount || 0} {t('unchanged')}
        </span>
      </div>
      {!totalChanges && (
        <Empty title={t('No file differences found.')}>
          {t('Both repositories currently have identical files.')}
        </Empty>
      )}
      {added.map((f) => (
        <details key={`add-${f.file_path}`} className="diff-file-card" open>
          <summary>
            <span className="badge friend-badge">+ {t('Added')}</span>
            <strong>{f.file_path}</strong>
            <span className="muted">{formatBytes(f.file_size)}</span>
          </summary>
          {f.is_binary ? (
            <p className="muted diff-binary-note">
              Binary file ({f.mime_type || 'application/octet-stream'})
            </p>
          ) : (
            <pre className="code-preview diff-code-added">{f.after || '(Empty file)'}</pre>
          )}
        </details>
      ))}
      {modified.map((f) => (
        <details key={`mod-${f.file_path}`} className="diff-file-card" open>
          <summary>
            <span className="badge">~ {t('Modified')}</span>
            <strong>{f.file_path}</strong>
            <span className="muted">{formatBytes(f.file_size)}</span>
          </summary>
          {f.is_binary ? (
            <p className="muted diff-binary-note">
              Binary file updated ({f.mime_type || 'application/octet-stream'})
            </p>
          ) : (
            <div className="diff-split">
              <div>
                <p className="diff-side-label">{t('Before (Target)')}</p>
                <pre className="code-preview diff-code-before">{f.before || '(Empty)'}</pre>
              </div>
              <div>
                <p className="diff-side-label">{t('After (Source)')}</p>
                <pre className="code-preview diff-code-added">{f.after || '(Empty)'}</pre>
              </div>
            </div>
          )}
        </details>
      ))}
    </div>
  )
}

function PullRequestForm({
  repo,
  forkedFrom,
  userForks,
  defaultUpstream = false,
  onDone,
  onCancel,
}: {
  repo: Entry
  forkedFrom: Entry | null
  userForks: Entry[]
  defaultUpstream?: boolean
  onDone: (targetId?: number) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  const { data, loading, error: loadError } = useData('repositories?scope=library'),
    router = useRouter(),
    [direction, setDirection] = useState<'upstream' | 'incoming'>(
      forkedFrom && defaultUpstream ? 'upstream' : forkedFrom ? 'upstream' : 'incoming',
    ),
    [selectedSourceId, setSelectedSourceId] = useState(''),
    [compare, setCompare] = useState<Entry | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')

  const forkIds = new Set((userForks || []).map((f) => Number(f.id)))
  const rawSources: Entry[] = (data?.items || []).filter((r: Entry) => r.id !== repo.id)
  const sources = [...rawSources].sort((a, b) => {
    const aIsFork = a.forked_from_id === repo.id || forkIds.has(Number(a.id)) ? 1 : 0
    const bIsFork = b.forked_from_id === repo.id || forkIds.has(Number(b.id)) ? 1 : 0
    return bIsFork - aIsFork
  })

  useEffect(() => {
    if (direction === 'incoming' && sources.length && !selectedSourceId) {
      setSelectedSourceId(String(sources[0].id))
    }
  }, [direction, sources.length, selectedSourceId])

  const effectiveTargetId = direction === 'upstream' && forkedFrom ? forkedFrom.id : repo.id
  const effectiveSourceId =
    direction === 'upstream' && forkedFrom
      ? repo.id
      : Number(selectedSourceId || sources[0]?.id || 0)

  useEffect(() => {
    if (!effectiveTargetId || !effectiveSourceId || effectiveTargetId === effectiveSourceId) {
      setCompare(null)
      return
    }
    let active = true
    api(`repositories/${effectiveTargetId}/compare?from=${effectiveSourceId}`)
      .then((res) => {
        if (active) setCompare(res)
      })
      .catch(() => {
        if (active) setCompare(null)
      })
    return () => {
      active = false
    }
  }, [effectiveTargetId, effectiveSourceId])

  if (loading && !data && direction === 'incoming') return <Loading />
  if (direction === 'incoming' && !sources.length)
    return (
      <>
        <p className="info-box">
          You need another repository in your library to propose changes from. Fork this repository
          or create a new one first.
        </p>
        <div className="form-actions">
          <button type="button" className="ghost-button" onClick={onCancel}>
            {t('Cancel')}
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              onCancel()
              router.push('/library?new=1')
            }}
          >
            <Plus size={15} />
            Create repository
          </button>
        </div>
      </>
    )

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        const fd = new FormData(e.currentTarget)
        const payload = {
          title: String(fd.get('title') || ''),
          description: String(fd.get('description') || ''),
          from_repo_id: effectiveSourceId,
        }
        try {
          await api(`repositories/${effectiveTargetId}/pulls`, 'POST', payload)
          onDone(effectiveTargetId)
        } catch (err) {
          setError((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      {forkedFrom && (
        <div className="pr-direction-tabs" role="tablist">
          <button
            type="button"
            className={`lang-btn ${direction === 'upstream' ? 'active' : ''}`}
            onClick={() => setDirection('upstream')}
          >
            {t('From this fork')} → @{forkedFrom.owner}/{forkedFrom.name}
          </button>
          <button
            type="button"
            className={`lang-btn ${direction === 'incoming' ? 'active' : ''}`}
            onClick={() => setDirection('incoming')}
          >
            {t('Into this repository')}
          </button>
        </div>
      )}
      {direction === 'upstream' && forkedFrom ? (
        <div className="pr-route-box">
          <span>
            <strong>{t('Source repository')}:</strong> @{repo.owner}/{repo.name} (#{repo.id})
          </span>
          <span>
            <strong>{t('Target repository')}:</strong> @{forkedFrom.owner}/{forkedFrom.name} (#
            {forkedFrom.id})
          </span>
        </div>
      ) : (
        <div className="form-field">
          <label htmlFor="pr-source">{t('Source repository')}</label>
          <select
            id="pr-source"
            name="from_repo_id"
            required
            value={String(effectiveSourceId)}
            onChange={(e) => setSelectedSourceId(e.target.value)}
          >
            {sources.map((r: Entry) => {
              const isDirectFork = r.forked_from_id === repo.id || forkIds.has(Number(r.id))
              return (
                <option key={r.id} value={r.id}>
                  {r.name} {isDirectFork ? `(${t('Your fork')}) ` : ''}(#{r.id} — {r.owner})
                </option>
              )
            })}
          </select>
        </div>
      )}
      {compare && (
        <div className="diff-summary-bar">
          <span className="badge friend-badge">
            +{compare.added?.length || 0} {t('Added')}
          </span>
          <span className="badge">
            ~{compare.modified?.length || 0} {t('Modified')}
          </span>
          <span className="muted">
            {compare.unchangedCount || 0} {t('unchanged')}
          </span>
        </div>
      )}
      <div className="form-field">
        <label htmlFor="pr-title">Title</label>
        <input id="pr-title" name="title" required maxLength={200} />
      </div>
      <div className="form-field">
        <label htmlFor="pr-description">Description</label>
        <textarea id="pr-description" name="description" rows={4} maxLength={10000} />
      </div>
      <Feedback error={loadError || error} />
      <div className="form-actions">
        <button type="button" className="ghost-button" onClick={onCancel} disabled={busy}>
          {t('Cancel')}
        </button>
        <button className="primary-button" disabled={busy}>
          {busy && <span className="spinner" />}
          {t('Save changes')}
        </button>
      </div>
    </form>
  )
}

function TagForm({
  repoId,
  existingTags,
  onDone,
  onCancel,
}: {
  repoId: string
  existingTags: string[]
  onDone: () => void
  onCancel: () => void
}) {
  const [name, setName] = useState(''),
    [suggestions, setSuggestions] = useState<Entry[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')

  useEffect(() => {
    api<{ items: Entry[] }>('tags')
      .then((d) => setSuggestions(d.items || []))
      .catch(() => {})
  }, [])

  const existingLower = new Set(existingTags.map((t) => t.toLowerCase()))
  const query = name.trim().toLowerCase()
  const available = suggestions.filter((t) => !existingLower.has(String(t.name).toLowerCase()))
  const matching = query
    ? available.filter((t) => String(t.name).toLowerCase().includes(query))
    : available.slice(0, 8)

  async function submitTag(tagName: string) {
    const clean = tagName.trim()
    if (!clean) return
    setBusy(true)
    setError('')
    try {
      await api(`repositories/${repoId}/tags`, 'POST', { name: clean })
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        await submitTag(name)
      }}
    >
      <div className="form-field">
        <label htmlFor="tag-autocomplete-input">Tag name</label>
        <input
          id="tag-autocomplete-input"
          name="name"
          required
          maxLength={50}
          autoComplete="off"
          placeholder="Type to search existing tags or create a new one…"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      {matching.length > 0 && (
        <div className="tag-suggestions">
          <p className="muted">{query ? 'Matching tags' : 'Popular tags'}</p>
          <div className="tag-chip-row">
            {matching.slice(0, 8).map((t) => (
              <button
                key={t.id}
                type="button"
                className="tag-chip"
                disabled={busy}
                onClick={() => void submitTag(t.name)}
              >
                <span>{t.name}</span>
                <small>{t.usage_count}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      <Feedback error={error} />
      <div className="form-actions">
        <button type="button" className="ghost-button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button className="primary-button" disabled={busy || !name.trim()}>
          {busy && <span className="spinner" />}Save changes
        </button>
      </div>
    </form>
  )
}
function IssueComments({ issueId }: { issueId: number }) {
  const { data, error, loading, reload } = useData(`issues/${issueId}/comments`),
    { user } = useAuth(),
    act = useAction(reload)
  return (
    <>
      <Feedback error={error || act.error} />
      {loading && !data ? (
        <Loading />
      ) : (
        data?.items.map((c: Entry) => (
          <div className="comment" key={c.id}>
            <div className="section-top">
              <strong>{c.author}</strong>
              {c.user_id === user?.id && (
                <button
                  className="icon-button"
                  aria-label="Delete comment"
                  onClick={() =>
                    act.run(
                      `issues/${issueId}/comments/${c.id}`,
                      'DELETE',
                      {},
                      'Delete this comment?',
                    )
                  }
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            <p>{c.content}</p>
          </div>
        ))
      )}
      <Composer
        busy={act.busy}
        onSend={async (content) =>
          !!(await act.run(`issues/${issueId}/comments`, 'POST', { content }))
        }
      />
    </>
  )
}
function Access({ repoId }: { repoId: string }) {
  const { data, error, reload } = useData(`repositories/${repoId}/tokens`),
    act = useAction(reload),
    [token, setToken] = useState(''),
    [expiresDays, setExpiresDays] = useState('30'),
    [maxUses, setMaxUses] = useState(''),
    [copiedKind, setCopiedKind] = useState('')

  function markCopied(kind: string) {
    setCopiedKind(kind)
    setTimeout(() => setCopiedKind(''), 1800)
  }

  return (
    <section className="content-panel">
      <p className="muted">
        Recipients can open{' '}
        <Link href="/shared" className="text-link">
          Shared projects
        </Link>{' '}
        and enter a token.
      </p>
      <Header
        eyebrow="Repository access"
        title="Access tokens"
        copy="Read tokens can optionally expire or cap total uses. The value is shown only once."
      />
      <div className="token-options">
        <label>
          Expires in (days)
          <input
            type="number"
            min={1}
            max={365}
            value={expiresDays}
            onChange={(e) => setExpiresDays(e.target.value)}
          />
        </label>
        <label>
          Max uses (optional)
          <input
            type="number"
            min={1}
            max={10000}
            placeholder="Unlimited"
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
          />
        </label>
        <button
          className="primary-button"
          disabled={act.busy}
          onClick={async () => {
            const r = await act.run(`repositories/${repoId}/tokens`, 'POST', {
              expires_in_days: expiresDays,
              max_uses: maxUses,
            })
            if (r) setToken(r.token)
          }}
        >
          <KeyRound size={15} />
          Generate token
        </button>
      </div>
      <Feedback error={error || act.error} />
      {token && (
        <div className="success-box">
          <p>Copy this token now:</p>
          <code className="token-value">{token}</code>
          <div className="copy-row">
            <button
              className="secondary-button"
              onClick={async () => {
                await copyText(token)
                markCopied('token')
              }}
            >
              <Copy size={14} />
              {copiedKind === 'token' ? 'Copied token' : 'Copy token'}
            </button>
            <button
              className="secondary-button"
              onClick={async () => {
                await copyText(`${window.location.origin}/shared?token=${encodeURIComponent(token)}`)
                markCopied('link')
              }}
            >
              <Copy size={14} />
              {copiedKind === 'link' ? 'Copied link' : 'Copy share link'}
            </button>
            <button className="text-link" onClick={() => setToken('')}>
              Dismiss
            </button>
          </div>
        </div>
      )}
      {data?.items.map((t: Entry) => (
        <div key={t.id} className="list-row">
          <div>
            <strong>{t.id.slice(0, 8)}…</strong>
            <p className="muted">
              Expires {date(t.expires_at)} · {t.uses_count}
              {t.max_uses ? ` / ${t.max_uses}` : ''} uses
            </p>
          </div>
          <span className="badge">{t.is_revoked ? 'Revoked' : 'Active'}</span>
          {!t.is_revoked && (
            <button
              disabled={act.busy}
              className="danger-button"
              onClick={() =>
                act.run(`repositories/${repoId}/tokens/${t.id}`, 'DELETE', {}, 'Revoke this token?')
              }
            >
              Revoke
            </button>
          )}
        </div>
      ))}
    </section>
  )
}
function SharedRepository() {
  const searchParams = useSearchParams()
  const { t } = useI18n()
  const [token, setToken] = useState(searchParams.get('token') || ''),
    [data, setData] = useState<Entry | null>(null),
    [previewFile, setPreviewFile] = useState<Entry | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)

  useEffect(() => {
    const incoming = searchParams.get('token')
    if (incoming) setToken(incoming)
  }, [searchParams])

  return (
    <>
      <Header
        eyebrow={t('Someone shared something with you')}
        title={t('Open a shared project.')}
        copy={t('Enter a repository access token to view its files.')}
      />
      <section className="content-panel">
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError('')
            try {
              setData(await api('shared', 'POST', { token }))
            } catch (e) {
              setError((e as Error).message)
              setData(null)
            } finally {
              setBusy(false)
            }
          }}
        >
          <label>
            {t('Access token')}
            <input
              name="token"
              required
              maxLength={128}
              autoComplete="off"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </label>
          <button className="primary-button" disabled={busy}>
            {t('Open repository')}
          </button>
        </form>
        <Feedback error={error} />
      </section>
      {data && (
        <section className="content-panel">
          <div className="section-top">
            <div>
              <h2>
                {data.item.owner} / {data.item.name}
              </h2>
              <p className="muted">{data.item.description}</p>
            </div>
            <a
              className="secondary-button"
              href={`/api/devdb/repositories/${data.item.id}/download?token=${encodeURIComponent(token)}`}
            >
              <Package size={15} />
              {t('Download ZIP')}
            </a>
          </div>
          {data.files.map((f: Entry) => (
            <details key={f.id} className="shared-file-item">
              <summary>{f.file_path}</summary>
              <div className="shared-file-head">
                <span className="muted">
                  v{f.version} · {formatBytes(f.file_size)}
                </span>
                <div className="row-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setPreviewFile(f)}
                  >
                    Preview
                  </button>
                  <a
                    className="secondary-button"
                    href={`/api/devdb/files/${f.id}/raw?token=${encodeURIComponent(token)}&download=1`}
                  >
                    <Download size={14} />
                    {t('Download file')}
                  </a>
                </div>
              </div>
              {!f.is_binary && <pre className="code-preview">{f.content}</pre>}
            </details>
          ))}
        </section>
      )}
      {previewFile && data?.item && (
        <FilePreviewModal
          file={previewFile}
          repoId={data.item.id}
          shareToken={token}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </>
  )
}
function Reviews({
  repoId,
  pullId,
  onClose,
}: {
  repoId: string
  pullId: number
  onClose: () => void
}) {
  const endpoint = `repositories/${repoId}/reviews/${pullId}`,
    { data, error, loading, reload } = useData(endpoint),
    act = useAction(reload),
    { user } = useAuth()
  return (
    <>
      <Feedback error={error || act.error} />
      {loading && !data ? (
        <Loading />
      ) : (
        data?.items.map((r: Entry) => (
          <div className="comment" key={r.id}>
            <div className="section-top">
              <strong>{r.reviewer}</strong>
              <span className="badge">{r.status.replaceAll('_', ' ')}</span>
              {r.reviewer_id === user?.id && (
                <button
                  aria-label="Delete review"
                  className="icon-button"
                  onClick={() => act.run(endpoint, 'DELETE')}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            <p>{r.comment}</p>
          </div>
        ))
      )}
      <RecordForm
        endpoint={endpoint}
        fields={[
          {
            name: 'status',
            label: 'Review',
            options: ['commented', 'approved', 'changes_requested'],
          },
          { name: 'comment', label: 'Comment', large: true, required: false },
        ]}
        onCancel={onClose}
        onDone={() => {
          void reload()
        }}
      />
    </>
  )
}
function Community() {
  const { requireAuth } = useAuth()
  const { t } = useI18n()
  const [q, setQ] = useState(''),
    [category, setCategory] = useState(''),
    [create, setCreate] = useState(false),
    router = useRouter()
  const { data, error, loading } = useData(
    `community?q=${encodeURIComponent(q)}&category=${encodeURIComponent(category)}`,
  )
  return (
    <>
      <Header
        eyebrow={t('Better together')}
        title={t('The community.')}
        copy={t('Share your progress. Ask a question. Find your people.')}
      >
        <button
          className="primary-button"
          onClick={() => {
            if (!requireAuth('start a discussion')) return
            setCreate(true)
          }}
        >
          <Plus size={15} />
          {t('Start a discussion')}
        </button>
      </Header>
      <div className="filter-bar">
        <div className="filter-search">
          <Search size={16} />
          <input
            aria-label="Search discussions"
            value={q}
            placeholder={t('Find a discussion…')}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          aria-label="Discussion category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          <option value="general">General</option>
          <option value="code">Code</option>
          <option value="games">Games</option>
          <option value="ideas">Ideas</option>
        </select>
      </div>
      <Feedback error={error} />
      {loading ? (
        <Loading />
      ) : (
        <section className="content-panel">
          {data?.items.length ? (
            data.items.map((t: Entry) => (
              <Link className="discussion-row" href={`/community/${t.id}`} key={t.id}>
                <div className="avatar avatar-green">{t.author.slice(0, 2).toUpperCase()}</div>
                <div>
                  <h3>{t.title}</h3>
                  <p className="muted">
                    {t.author} · {date(t.created_at)} · {t.category}
                  </p>
                </div>
                <span className="badge">{t.comments} replies</span>
              </Link>
            ))
          ) : (
            <Empty title="Start the conversation." />
          )}
        </section>
      )}
      {create && (
        <Modal title="Start a discussion" onClose={() => setCreate(false)}>
          <RecordForm
            endpoint="community"
            fields={[
              { name: 'title', label: 'Title' },
              { name: 'content', label: 'What is on your mind?', large: true },
              {
                name: 'category',
                label: 'Category',
                options: ['general', 'code', 'games', 'ideas'],
              },
            ]}
            onCancel={() => setCreate(false)}
            onDone={(r) => router.push(`/community/${r.item.id}`)}
          />
        </Modal>
      )}
    </>
  )
}
function Discussion({ threadId }: { threadId: string }) {
  const { data, error, loading, reload } = useData(`community/${threadId}`),
    { user, requireAuth } = useAuth(),
    act = useAction(reload),
    router = useRouter(),
    [edit, setEdit] = useState(false)
  if (loading && !data) return <Loading />
  if (!data?.item) return <Feedback error={error} />
  const t = data.item
  return (
    <>
      <Link href="/community" className="text-link back-link">
        <ArrowLeft size={14} />
        Community
      </Link>
      <Header eyebrow={t.category} title={t.title} copy={`${t.author} · ${date(t.created_at)}`}>
        {t.author_id === user?.id && (
          <>
            <button className="secondary-button" onClick={() => setEdit(true)}>
              <Pencil size={14} />
              Edit
            </button>
            <button
              className="danger-button"
              disabled={act.busy}
              onClick={async () => {
                const r = await act.run(
                  `community/${threadId}`,
                  'DELETE',
                  {},
                  'Delete this discussion and its replies?',
                )
                if (r) router.push('/community')
              }}
            >
              Delete
            </button>
          </>
        )}
      </Header>
      <Feedback error={error || act.error} message={act.message} />
      <section className="content-panel">
        <p className="discussion-content">{t.content}</p>
      </section>
      <h2 className="subheading">
        Replies <span className="count">{data.comments.length}</span>
      </h2>
      {data.comments.map((c: Entry) => (
        <article className="comment" key={c.id}>
          <div className="section-top">
            <Link href={`/profile/${c.author}`} className="text-link">
              {c.author}
            </Link>
            <span className="muted">{date(c.created_at)}</span>
            {c.author_id === user?.id && (
              <button
                className="icon-button"
                aria-label="Delete reply"
                onClick={() =>
                  act.run(
                    `community/${threadId}/comments/${c.id}`,
                    'DELETE',
                    {},
                    'Delete this reply?',
                  )
                }
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
          <p>{c.content}</p>
        </article>
      ))}
      {t.is_locked ? (
        <p className="muted">This discussion is locked.</p>
      ) : (
        <Composer
          busy={act.busy}
          onSend={async (content) => {
            if (!requireAuth('post a reply')) return false
            return !!(await act.run(`community/${threadId}/comments`, 'POST', { content }))
          }}
        />
      )}
      {edit && (
        <Modal title="Edit discussion" onClose={() => setEdit(false)}>
          <RecordForm
            endpoint={`community/${threadId}`}
            method="PATCH"
            initial={t}
            fields={[
              { name: 'title', label: 'Title' },
              { name: 'content', label: 'Content', large: true },
            ]}
            onCancel={() => setEdit(false)}
            onDone={() => {
              setEdit(false)
              void reload()
            }}
          />
        </Modal>
      )}
    </>
  )
}
function Composer({
  onSend,
  busy,
}: {
  onSend: (content: string) => Promise<boolean>
  busy: boolean
}) {
  const [content, setContent] = useState('')
  return (
    <form
      className="composer"
      onSubmit={async (e) => {
        e.preventDefault()
        if (await onSend(content)) setContent('')
      }}
    >
      <textarea
        aria-label="Message"
        placeholder="Write something thoughtful…"
        required
        maxLength={10000}
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      <button className="primary-button" disabled={busy || !content.trim()}>
        {busy ? <span className="spinner" /> : <Send size={15} />}Send
      </button>
    </form>
  )
}
function Messages({ conversationId }: { conversationId?: string }) {
  const { t } = useI18n()
  const { data, error, loading, reload } = useData('conversations'),
    [create, setCreate] = useState(false),
    router = useRouter()
  return (
    <>
      <Header
        eyebrow={t('Stay connected')}
        title={t('Your messages.')}
        copy={t('Good conversations lead to great things.')}
      >
        <button className="primary-button" onClick={() => setCreate(true)}>
          <Plus size={15} />
          {t('New message')}
        </button>
      </Header>
      <Feedback error={error} />
      <div className="messages-grid">
        <section className="content-panel conversation-list">
          {loading && !data ? (
            <Loading />
          ) : data?.items.length ? (
            data.items.map((c: Entry) => (
              <Link
                key={c.id}
                href={`/messages/${c.id}`}
                className={`conversation ${String(c.id) === conversationId ? 'selected' : ''}`}
              >
                <div className="avatar avatar-green">{c.partner.slice(0, 2).toUpperCase()}</div>
                <div>
                  <strong>{c.partner}</strong>
                  <p>{c.last_message || 'Start the conversation.'}</p>
                </div>
              </Link>
            ))
          ) : (
            <Empty title="Say hello." />
          )}
        </section>
        <section className="content-panel">
          {conversationId ? (
            <Chat key={conversationId} conversationId={conversationId} onSent={reload} />
          ) : (
            <Empty title="A conversation starts here.">
              Choose a message or start a new conversation.
            </Empty>
          )}
        </section>
      </div>
      {create && (
        <Modal title="New conversation" onClose={() => setCreate(false)}>
          <RecordForm
            endpoint="conversations"
            fields={[{ name: 'username', label: 'Existing username' }]}
            onCancel={() => setCreate(false)}
            onDone={(r) => {
              setCreate(false)
              void reload()
              router.push(`/messages/${r.item.id}`)
            }}
          />
        </Modal>
      )}
    </>
  )
}
function Chat({ conversationId, onSent }: { conversationId: string; onSent: () => Promise<void> }) {
  const { data, error, loading, reload } = useData(`conversations/${conversationId}`),
    { user, refresh } = useAuth(),
    act = useAction(reload)
  useEffect(() => {
    api(`conversations/${conversationId}/read`, 'POST', {})
      .then(() => refresh())
      .catch(() => {})
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void reload()
        void api(`conversations/${conversationId}/read`, 'POST', {})
          .then(() => refresh())
          .catch(() => {})
      }
    }, 8000)
    return () => clearInterval(timer)
  }, [conversationId])
  return (
    <>
      <Feedback error={error || act.error} />
      {loading && !data ? (
        <Loading />
      ) : (
        <div className="chat-feed">
          {data?.items.map((m: Entry) => (
            <div className={`chat-message ${m.sender_id === user?.id ? 'own' : ''}`} key={m.id}>
              <strong>{m.author}</strong>
              <p>{m.content}</p>
              <small>
                {date(m.created_at)} {m.sender_id === user?.id && (m.is_read ? '· Read' : '· Sent')}
              </small>
              {m.sender_id === user?.id && (
                <button
                  className="icon-button"
                  aria-label="Delete message"
                  onClick={() =>
                    act.run(
                      `conversations/${conversationId}/messages/${m.id}`,
                      'DELETE',
                      {},
                      'Delete this message?',
                    )
                  }
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <Composer
        busy={act.busy}
        onSend={async (content) => {
          const r = await act.run(`conversations/${conversationId}`, 'POST', { content })
          if (r) await onSent()
          return !!r
        }}
      />
    </>
  )
}
function Notifications() {
  const { t } = useI18n()
  const { data, error, loading, reload } = useData('notifications'),
    { refresh } = useAuth(),
    act = useAction(async () => {
      await reload()
      await refresh().catch(() => {})
    })
  return (
    <>
      <Header
        eyebrow={t('Your inbox')}
        title={t('Stay in the loop.')}
        copy={t('Updates from your projects and community.')}
      >
        <button
          className="secondary-button"
          disabled={act.busy}
          onClick={() => act.run('notifications')}
        >
          <Check size={15} />
          {t('Mark all read')}
        </button>
      </Header>
      <Feedback error={error || act.error} message={act.message} />
      {loading && !data ? (
        <Loading />
      ) : (
        <section className="content-panel">
          {data?.items.length ? (
            data.items.map((n: Entry) => (
              <div className={`list-row notification ${!n.is_read ? 'unread' : ''}`} key={n.id}>
                <div>
                  <strong>{n.title}</strong>
                  <p className="body-copy">{n.message}</p>
                  <span className="muted">{date(n.created_at)}</span>
                  {n.link && n.link.startsWith('/') && !n.link.startsWith('//') && (
                    <Link className="text-link" href={n.link}>
                      Open
                    </Link>
                  )}
                </div>
                {!n.is_read && (
                  <button
                    className="icon-button"
                    aria-label="Mark read"
                    disabled={act.busy}
                    onClick={() => act.run(`notifications/${n.id}`)}
                  >
                    <Check size={15} />
                  </button>
                )}
                <button
                  className="icon-button"
                  aria-label="Delete notification"
                  disabled={act.busy}
                  onClick={() =>
                    act.run(`notifications/${n.id}`, 'DELETE', {}, 'Delete this notification?')
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          ) : (
            <Empty title="You are all caught up." />
          )}
        </section>
      )}
    </>
  )
}
function Activity() {
  const { t } = useI18n()
  const { data, error, loading } = useData('activity')
  return (
    <>
      <Header
        eyebrow={t('Your journey')}
        title={t('Recent activity.')}
        copy={t('A little progress, every day.')}
      />
      <Feedback error={error} />
      {loading ? (
        <Loading />
      ) : (
        <section className="content-panel">
          {data?.items.length ? (
            data.items.map((a: Entry) => (
              <div className="list-row" key={a.id}>
                <span className="activity-dot" />
                <div>
                  <strong>{a.action}</strong>
                  <p className="muted">
                    {a.name || 'Workspace'} · {date(a.created_at)}
                  </p>
                </div>
                <span className="badge">{a.action_type}</span>
              </div>
            ))
          ) : (
            <Empty title="Your story starts here." />
          )}
        </section>
      )}
    </>
  )
}
function LanguagePanel() {
  const { lang, setLang, t } = useI18n()
  return (
    <section className="content-panel language-panel">
      <div>
        <h2>
          <Globe size={18} />
          {t('Interface language')}
        </h2>
        <p className="muted">{t('Switch between English and Spanish across the workspace.')}</p>
      </div>
      <div className="language-toggle-row" role="group" aria-label={t('Interface language')}>
        <button
          type="button"
          className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
          aria-pressed={lang === 'en'}
          onClick={() => setLang('en')}
        >
          {t('English')}
        </button>
        <button
          type="button"
          className={`lang-btn ${lang === 'es' ? 'active' : ''}`}
          aria-pressed={lang === 'es'}
          onClick={() => setLang('es')}
        >
          {t('Spanish')}
        </button>
      </div>
    </section>
  )
}

function Profile({ username, settings }: { username?: string; settings: boolean }) {
  const { data, error, loading, reload } = useData(
      `profile${username ? '/' + encodeURIComponent(username) : ''}`,
    ),
    { user, refresh, requireAuth } = useAuth(),
    { t } = useI18n(),
    router = useRouter(),
    act = useAction(async () => {
      await reload()
      await refresh().catch(() => {})
    }),
    [edit, setEdit] = useState(settings),
    [profileTab, setProfileTab] = useState<'projects' | 'followers' | 'following' | 'friends'>(
      'projects',
    )
  useEffect(() => {
    setEdit(settings)
  }, [settings])
  useEffect(() => {
    setProfileTab('projects')
  }, [username])
  if (loading && !data) return <Loading />
  if (!data?.item) return <Feedback error={error} />
  const p = data.item,
    own = p.id === user?.id,
    followersList: Entry[] = data.followersList || [],
    followingList: Entry[] = data.followingList || [],
    friendsList: Entry[] = data.friends || []

  function jumpToTab(target: 'projects' | 'followers' | 'following' | 'friends') {
    setProfileTab(target)
    document.getElementById('profile-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <>
      <Header
        eyebrow={t(settings ? 'Your preferences' : 'Meet the maker')}
        title={settings ? t('Make it yours.') : p.username}
        copy={`${t('Member since')} ${date(p.created_at)}`}
      >
        {own && !edit && (
          <button className="primary-button" onClick={() => setEdit(true)}>
            <Pencil size={15} />
            {t('Edit profile')}
          </button>
        )}
        {!own && (
          <>
            <button
              className={`secondary-button ${data.starred ? 'starred' : ''}`}
              disabled={act.busy}
              aria-pressed={!!data.starred}
              onClick={() => {
                if (!requireAuth('star creators')) return
                void act.run(`profile/${encodeURIComponent(p.username)}/star`)
              }}
            >
              <Star size={15} fill={data.starred ? 'currentColor' : 'none'} />
              {data.starred ? t('Starred') : t('Star')} ({data.starsCount ?? 0})
            </button>
            <button
              className="secondary-button"
              disabled={act.busy}
              onClick={async () => {
                if (!requireAuth('send messages')) return
                const r = await act.run('conversations', 'POST', { username: p.username })
                if (r?.item?.id) router.push(`/messages/${r.item.id}`)
              }}
            >
              <MessageSquare size={15} />
              {t('Message')}
            </button>
            <button
              className="primary-button"
              disabled={act.busy}
              onClick={() => {
                if (!requireAuth('follow creators')) return
                void act.run(`profile/${encodeURIComponent(p.username)}/follow`)
              }}
            >
              <Users size={15} />
              {data.following ? t('Unfollow') : t('Follow')}
            </button>
          </>
        )}
      </Header>
      <Feedback error={error || act.error} />
      <section className="content-panel profile-panel">
        <div className="avatar avatar-green large-avatar">
          {p.username.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <div className="toolbar-actions">
            <h2>@{p.username}</h2>
            {!own && data.isFriend && <span className="badge friend-badge">{t('Friend')}</span>}
            {!own && !data.isFriend && data.followsYou && (
              <span className="badge">{t('Follows you')}</span>
            )}
          </div>
          <p className="body-copy">{p.bio || 'A creator with something to share.'}</p>
          <div className="profile-stats-row">
            <button
              type="button"
              className={`stat-pill-btn ${profileTab === 'followers' ? 'active' : ''}`}
              aria-pressed={profileTab === 'followers'}
              onClick={() => jumpToTab('followers')}
            >
              <strong>{data.followers}</strong> {t('followers')}
            </button>
            <button
              type="button"
              className={`stat-pill-btn ${profileTab === 'following' ? 'active' : ''}`}
              aria-pressed={profileTab === 'following'}
              onClick={() => jumpToTab('following')}
            >
              <strong>{data.followingCount ?? 0}</strong> {t('following')}
            </button>
            <button
              type="button"
              className={`stat-pill-btn ${profileTab === 'friends' ? 'active' : ''}`}
              aria-pressed={profileTab === 'friends'}
              onClick={() => jumpToTab('friends')}
            >
              <strong>{friendsList.length}</strong> {t('friends')}
            </button>
            <span className="stat-pill-static">
              <strong>{data.starsCount ?? 0}</strong> {t('stars')}
            </span>
            <button
              type="button"
              className={`stat-pill-btn ${profileTab === 'projects' ? 'active' : ''}`}
              aria-pressed={profileTab === 'projects'}
              onClick={() => jumpToTab('projects')}
            >
              <strong>{data.repositories.length}</strong> {t('projects')}
            </button>
          </div>
        </div>
      </section>
      {edit && own && (
        <section className="content-panel">
          <h2>{t('Profile details')}</h2>
          <RecordForm
            endpoint="profile"
            method="PATCH"
            initial={p}
            fields={[
              { name: 'username', label: t('Username') },
              { name: 'bio', label: t('About you'), large: true, required: false },
              { name: 'avatar_url', label: t('Avatar URL (optional)'), required: false },
            ]}
            onCancel={() => setEdit(false)}
            onDone={() => {
              setEdit(false)
              void reload()
              void refresh()
            }}
          />
        </section>
      )}
      {settings && own && (
        <div className="settings-grid">
          <LanguagePanel />
          <ChangePasswordPanel />
          <SessionsPanel />
        </div>
      )}
      <div id="profile-tabs" className="tabs" role="tablist">
        {(
          [
            [
              'projects',
              `${own ? t('Your projects') : t('Public projects')} (${data.repositories.length})`,
            ],
            ['followers', `${t('Followers')} (${data.followers})`],
            ['following', `${t('Following')} (${data.followingCount ?? 0})`],
            ['friends', `${t('Friends')} (${friendsList.length})`],
          ] as const
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            role="tab"
            aria-selected={profileTab === tabKey}
            className={profileTab === tabKey ? 'tab-active' : ''}
            onClick={() => setProfileTab(tabKey)}
          >
            {label}
          </button>
        ))}
      </div>
      {profileTab === 'projects' &&
        (data.repositories.length ? (
          <div className="repo-grid catalog-grid">
            {data.repositories.map((repo: Entry) => (
              <RepositoryCard key={repo.id} repo={repo} onChange={reload} />
            ))}
          </div>
        ) : (
          <Empty title={t('Something good is on the way.')} />
        ))}
      {profileTab === 'followers' && (
        <PeopleList
          items={followersList}
          currentUserId={user?.id}
          busy={act.busy}
          emptyTitle={t('No followers yet.')}
          onFollow={(u) => act.run(`profile/${encodeURIComponent(u)}/follow`)}
        />
      )}
      {profileTab === 'following' && (
        <PeopleList
          items={followingList}
          currentUserId={user?.id}
          busy={act.busy}
          emptyTitle={t('Not following anyone yet.')}
          onFollow={(u) => act.run(`profile/${encodeURIComponent(u)}/follow`)}
        />
      )}
      {profileTab === 'friends' && (
        <PeopleList
          items={friendsList}
          currentUserId={user?.id}
          busy={act.busy}
          emptyTitle={t('No mutual friends yet.')}
          emptyHint={t('When two people follow each other, they appear here as friends.')}
          onFollow={(u) => act.run(`profile/${encodeURIComponent(u)}/follow`)}
        />
      )}
    </>
  )
}

function PeopleList({
  items,
  currentUserId,
  busy,
  emptyTitle,
  emptyHint,
  onFollow,
}: {
  items: Entry[]
  currentUserId?: number
  busy: boolean
  emptyTitle: string
  emptyHint?: string
  onFollow: (username: string) => void
}) {
  const { t } = useI18n()
  const { requireAuth } = useAuth()
  if (!items.length) return <Empty title={emptyTitle}>{emptyHint}</Empty>
  return (
    <section className="content-panel">
      {items.map((person: Entry) => (
        <div className="list-row people-row" key={person.id}>
          <div className="avatar avatar-green">{person.username.slice(0, 2).toUpperCase()}</div>
          <div>
            <div className="toolbar-actions">
              <Link href={`/profile/${encodeURIComponent(person.username)}`} className="item-title">
                @{person.username}
              </Link>
              {person.isFriend && <span className="badge friend-badge">{t('Friend')}</span>}
            </div>
            <p className="muted">{person.bio || 'DevDB builder'}</p>
          </div>
          {person.id !== currentUserId && (
            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => {
                if (!requireAuth('follow creators')) return
                onFollow(person.username)
              }}
            >
              <Users size={14} />
              {person.isFollowing ? t('Unfollow') : t('Follow')}
            </button>
          )}
        </div>
      ))}
    </section>
  )
}
function ChangePasswordPanel() {
  const { t } = useI18n()
  const [currentPassword, setCurrentPassword] = useState(''),
    [newPassword, setNewPassword] = useState(''),
    [confirmPassword, setConfirmPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 4000)
    return () => clearTimeout(timer)
  }, [message])

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setMessage('')
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.')
      return
    }
    setBusy(true)
    try {
      await api('auth/password', 'POST', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setMessage('Password updated. Other sessions have been signed out.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="content-panel">
      <h2>
        <ShieldCheck size={18} />
        {t('Change password')}
      </h2>
      <form onSubmit={onSubmit}>
        <label>
          {t('Current password')}
          <input
            type="password"
            name="current_password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </label>
        <label>
          {t('New password')}
          <input
            type="password"
            name="new_password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </label>
        <label>
          {t('Confirm new password')}
          <input
            type="password"
            name="confirm_password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </label>
        <Feedback error={error} message={message} />
        <button className="primary-button" disabled={busy}>
          {busy && <span className="spinner" />}
          {t('Update password')}
        </button>
      </form>
    </section>
  )
}
function SessionsPanel() {
  const { t } = useI18n()
  const { data, error, loading, reload } = useData('auth/sessions'),
    act = useAction(reload),
    [showAll, setShowAll] = useState(false)

  const sessions: Entry[] = [...(data?.items || [])].sort(
    (a, b) => Number(Boolean(b.current)) - Number(Boolean(a.current)),
  )
  const visibleSessions = showAll ? sessions : sessions.slice(0, 4)
  const hiddenCount = Math.max(0, sessions.length - 4)

  return (
    <section className="content-panel">
      <div className="section-top">
        <h2>
          {t('Active sessions')}
          {sessions.length > 0 && <span className="count">{sessions.length}</span>}
        </h2>
        <button
          className="secondary-button"
          disabled={act.busy}
          onClick={() =>
            act.run('auth/sessions', 'DELETE', {}, 'Sign out of all other active devices?')
          }
        >
          {t('Sign out other devices')}
        </button>
      </div>
      <Feedback error={error || act.error} message={act.message} />
      {loading && !data ? (
        <Loading />
      ) : sessions.length ? (
        <>
          {visibleSessions.map((s: Entry) => (
            <div className="list-row" key={s.id}>
              <div>
                <strong>
                  {t('Session')} {s.id}…
                </strong>
                <p className="muted">
                  {t('Expires')} {date(s.expires_at)}
                </p>
              </div>
              <span className="badge">{s.current ? t('Current device') : t('Active')}</span>
            </div>
          ))}
          {hiddenCount > 0 && (
            <button
              type="button"
              className="sessions-toggle-btn"
              aria-expanded={showAll}
              onClick={() => setShowAll((prev) => !prev)}
            >
              {showAll ? (
                <>
                  <ChevronUp size={15} />
                  {t('Show fewer sessions')}
                </>
              ) : (
                <>
                  <ChevronDown size={15} />
                  {t('Show all sessions')} ({sessions.length})
                </>
              )}
            </button>
          )}
        </>
      ) : (
        <Empty title={t('No active sessions found.')} />
      )}
    </section>
  )
}
function Billing() {
  const { t } = useI18n()
  const { data, error, loading } = useData('billing')
  return (
    <>
      <Header
        eyebrow={t('Your account')}
        title={t('Plans & billing.')}
        copy={t('Your subscription, transactions and invoices in one place.')}
      />
      <Feedback error={error} />
      <p className="info-box">
        Payment processing is not connected. This page displays existing database records; it does
        not charge money or issue fiscal documents.
      </p>
      {loading ? (
        <Loading />
      ) : (
        <>
          {[
            ['subscriptions', 'Subscriptions', ['plan_type', 'amount', 'billing_period', 'status']],
            [
              'transactions',
              'Transactions',
              ['id', 'amount', 'currency', 'payment_method', 'status'],
            ],
            ['invoices', 'Invoices', ['invoice_number', 'invoice_type', 'total', 'status']],
          ].map(([key, title, columns]) => (
            <section className="content-panel" key={String(key)}>
              <h2>{String(title)}</h2>
              {data?.[String(key)]?.length ? (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        {(columns as string[]).map((c) => (
                          <th key={c}>{c.replaceAll('_', ' ')}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data[String(key)].map((r: Entry) => (
                        <tr key={r.id}>
                          {(columns as string[]).map((c) => (
                            <td key={c}>{r[c] ?? '—'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title={`No ${String(title).toLowerCase()} yet.`} />
              )}
            </section>
          ))}
        </>
      )}
    </>
  )
}

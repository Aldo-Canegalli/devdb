'use client'
import Link from 'next/link'
import { Code2, FileText, Gamepad2, GitFork, Star, Layers } from 'lucide-react'
import { api } from '@/services/api'
import { useState } from 'react'
import { useAuth } from './auth-provider'
import { useI18n } from './i18n-provider'
import { RepoCoverArt } from './repo-cover-art'
import { date, type Entry } from './workspace-ui'
const types = {
  code: { label: 'Code', icon: Code2, color: '#b45309' },
  game: { label: 'Game', icon: Gamepad2, color: '#ea580c' },
  document: { label: 'Document', icon: FileText, color: '#a16207' },
  txt: { label: 'Document', icon: FileText, color: '#a16207' },
  mixed: { label: 'Mixed', icon: Layers, color: '#78350f' },
}
export function RepositoryCard({ repo, onChange }: { repo: Entry; onChange?: () => void }) {
  const { requireAuth } = useAuth()
  const { t } = useI18n()
  const config = types[repo.repo_type as keyof typeof types] || types.mixed,
    Icon = config.icon
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  return (
    <article className="repo-card">
      <Link
        href={`/repositories/${repo.id}`}
        className="repo-cover cover-link"
        style={{ background: `linear-gradient(135deg,${config.color},#16100a 80%)` }}
      >
        {repo.cover_image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/devdb/repositories/${repo.id}/cover?v=${encodeURIComponent(repo.cover_image)}`}
              alt={repo.name}
              className="repo-cover-photo"
              style={{ objectPosition: repo.cover_position || '50% 50%' }}
            />
            <div className="repo-cover-scrim" />
          </>
        ) : (
          <>
            <div className="cover-grid" />
            <RepoCoverArt type={repo.repo_type} />
          </>
        )}
        <span className="repo-type">
          <Icon size={13} />
          {t(config.label)}
        </span>
      </Link>
      <div className="repo-body">
        <div className="repo-title-row">
          <div>
            <h3>
              <Link href={`/repositories/${repo.id}`}>{repo.name}</Link>
            </h3>
            <Link href={`/profile/${repo.owner}`} className="repo-owner">
              {repo.owner}
            </Link>
            {repo.forked_from_id && repo.forked_from_name && (
              <div className="repo-fork-origin">
                <GitFork size={11} />
                <span>
                  Forked from{' '}
                  <Link href={`/repositories/${repo.forked_from_id}`} className="text-link">
                    @{repo.forked_from_owner}/{repo.forked_from_name}
                  </Link>
                </span>
              </div>
            )}
          </div>
          <button
            className={`star-button ${repo.starred ? 'starred' : ''}`}
            aria-label={`${repo.starred ? 'Unstar' : 'Star'} ${repo.name}`}
            aria-pressed={!!repo.starred}
            disabled={busy}
            onClick={async () => {
              if (!requireAuth('star repositories')) return
              setBusy(true)
              try {
                await api(`repositories/${repo.id}/star`, 'POST', {})
                onChange?.()
              } catch (e) {
                setError((e as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            <Star size={15} fill={repo.starred ? 'currentColor' : 'none'} />
          </button>
        </div>
        <p className="repo-description">
          {repo.description || 'A new project, ready for your ideas.'}
        </p>
        <div className="repo-meta">
          <span>
            <Star size={14} />
            {repo.stars_count || 0}
          </span>
          <span>
            <GitFork size={14} />
            {repo.forks_count || 0}
          </span>
          <span className="updated">{date(repo.created_at)}</span>
        </div>
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
      </div>
    </article>
  )
}

'use client'
import Link from 'next/link'
import { ArrowUpRight, ChevronRight, CirclePlay, Plus, TrendingUp, Activity } from 'lucide-react'
import { Layout } from '@/components/layout'
import { RepositoryCard } from '@/components/repository-card'
import { useAuth } from '@/components/auth-provider'
import { useI18n } from '@/components/i18n-provider'
import { useData, Loading, Feedback, Empty, type Entry } from '@/components/workspace-ui'
export default function Page() {
  const { user, requireAuth } = useAuth(),
    { t, lang } = useI18n(),
    { data, loading, error, reload } = useData('dashboard')
  return (
    <Layout>
      <div className="page-wrap">
        <section className="hero">
          <div>
            <p className="kicker">
              <span className="pulse" />
              {user
                ? lang === 'es'
                  ? `Hola, ${user.username}`
                  : `Hello, ${user.username}`
                : t('Where builders play')}
            </p>
            <h1>
              {t('Find your next')} <em>{t('favorite')}</em> {t('project.')}
            </h1>
            <p className="hero-copy">
              {t(
                'Explore a living library of code, games, and ideas built by people who love making things.',
              )}
            </p>
            <div className="hero-actions">
              <Link className="primary-button" href="/explore">
                <CirclePlay size={17} />
                {t('Explore the library')}
              </Link>
              {user ? (
                <Link className="ghost-button" href="/profile">
                  {t('View your profile')}
                  <ArrowUpRight size={15} />
                </Link>
              ) : (
                <Link className="ghost-button" href="/login">
                  {t('Sign in')}
                  <ArrowUpRight size={15} />
                </Link>
              )}
            </div>
          </div>
          <div className="hero-orbit">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="orbit-core">
              <TrendingUp size={24} />
              <span>{t('Trending')}</span>
            </div>
            <div className="float-chip chip-one">{t('Explore new ideas')}</div>
            <div className="float-chip chip-two">{t('Build something great')}</div>
          </div>
        </section>
        <Feedback error={error} />
        {loading && !data ? (
          <Loading />
        ) : (
          <>
            <section className="stats-row">
              <div>
                <span className="stat-label">{t('Your collection')}</span>
                <strong>
                  {data?.stats.repositories || 0} <small>{t('repos')}</small>
                </strong>
              </div>
              <div>
                <span className="stat-label">{t('Community stars')}</span>
                <strong>
                  {data?.stats.stars || 0} <small>{t('total')}</small>
                </strong>
              </div>
              <div>
                <span className="stat-label">{t('This week')}</span>
                <strong className="stat-up">
                  {data?.stats.activity || 0} <small>{t('actions')}</small>
                </strong>
              </div>
              <Link className="streak-card stat-link" href="/notifications">
                <Activity size={18} />
                <div>
                  <strong>
                    {data?.stats.unread || 0} {t('unread')}
                  </strong>
                  <span>{t('Your notifications')}</span>
                </div>
              </Link>
            </section>
            <section className="section-block">
              <div className="section-top">
                <div>
                  <p className="kicker">{t('Made for you')}</p>
                  <h2>{t('Trending repositories')}</h2>
                </div>
                <Link className="view-all" href="/explore">
                  {t('View all')}
                  <ChevronRight size={16} />
                </Link>
              </div>
              <div className="repo-grid">
                {data?.repositories.map((repo: Entry) => (
                  <RepositoryCard key={repo.id} repo={repo} onChange={reload} />
                ))}
                {user ? (
                  <Link className="create-card" href="/library?new=1">
                    <span>
                      <Plus size={20} />
                    </span>
                    <strong>{t('Start something new')}</strong>
                    <small>{t('Build a repository from scratch')}</small>
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="create-card create-card-btn"
                    onClick={() => requireAuth('create a repository')}
                  >
                    <span>
                      <Plus size={20} />
                    </span>
                    <strong>{t('Start something new')}</strong>
                    <small>{t('Build a repository from scratch')}</small>
                  </button>
                )}
              </div>
            </section>
            <section className="bottom-grid">
              <div className="discover-card">
                <div>
                  <p className="kicker">{t('Community picks')}</p>
                  <h2>
                    {t('People are building')}
                    <br />
                    <em>{t('beautiful things.')}</em>
                  </h2>
                  <p>{t('See what the community is shipping this week.')}</p>
                  <Link className="text-link" href="/community">
                    {t('Browse community')}
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
                <div className="mini-stack">
                  <div className="mini-window">
                    <div className="window-dots">
                      <i />
                      <i />
                      <i />
                    </div>
                    <div className="window-lines">
                      <b />
                      <b />
                      <b />
                    </div>
                  </div>
                  <div className="mini-window offset">
                    <div className="window-dots">
                      <i />
                      <i />
                      <i />
                    </div>
                    <div className="window-lines green">
                      <b />
                      <b />
                      <b />
                    </div>
                  </div>
                </div>
              </div>
              <div className="quick-card">
                <div className="section-top">
                  <div>
                    <p className="kicker">{t('Your activity')}</p>
                    <h2>{t('Keep going')}</h2>
                  </div>
                  <Link href="/activity" className="icon-button" aria-label={t('All activity')}>
                    <ArrowUpRight size={16} />
                  </Link>
                </div>
                {data?.activity.length ? (
                  data.activity.slice(0, 3).map((a: Entry) => (
                    <div key={a.id} className="activity-row">
                      <Activity size={14} />
                      <p>
                        {a.action}{' '}
                        <Link
                          href={a.repository_id ? `/repositories/${a.repository_id}` : '/activity'}
                          className="text-link"
                        >
                          <strong>{a.name || 'Workspace'}</strong>
                        </Link>
                      </p>
                    </div>
                  ))
                ) : (
                  <Empty title={t('A fresh start.')} />
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </Layout>
  )
}

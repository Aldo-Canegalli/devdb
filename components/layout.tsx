'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Bell,
  BookOpen,
  Compass,
  Home,
  Inbox,
  Menu,
  Settings,
  Users,
  X,
  Plus,
  Activity,
  CreditCard,
  LogOut,
  User,
  Search,
  KeyRound,
  LogIn,
  UserPlus,
  Code2,
  Gamepad2,
  FileText,
  Layers,
  Star,
} from 'lucide-react'
import { useAuth } from './auth-provider'
import { useI18n } from './i18n-provider'
import { api } from '@/services/api'

const navigation = [
  ['Home', '/', Home],
  ['Explore', '/explore', Compass],
  ['Library', '/library', BookOpen],
  ['Community', '/community', Users],
  ['Messages', '/messages', Inbox],
  ['Notifications', '/notifications', Bell],
  ['Activity', '/activity', Activity],
  ['Billing', '/billing', CreditCard],
  ['Settings', '/settings', Settings],
] as const

const repoTypeMeta = {
  code: { label: 'Code', icon: Code2, color: '#b45309' },
  game: { label: 'Game', icon: Gamepad2, color: '#ea580c' },
  document: { label: 'Document', icon: FileText, color: '#a16207' },
  txt: { label: 'Document', icon: FileText, color: '#a16207' },
  mixed: { label: 'Mixed', icon: Layers, color: '#78350f' },
} as const

type SearchRepo = {
  id: number
  name: string
  description: string | null
  repo_type: keyof typeof repoTypeMeta
  owner: string
  stars_count: number
  tags: string[]
}

type SearchUser = {
  id: number
  username: string
  bio: string | null
  stars_count: number
  is_friend: boolean
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false),
    [search, setSearch] = useState(''),
    [results, setResults] = useState<{ repositories: SearchRepo[]; users: SearchUser[] }>({
      repositories: [],
      users: [],
    }),
    [searchLoading, setSearchLoading] = useState(false),
    [dropdownOpen, setDropdownOpen] = useState(false),
    [activeIndex, setActiveIndex] = useState(-1),
    [error, setError] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const searchWrapRef = useRef<HTMLDivElement>(null)
  const path = usePathname(),
    router = useRouter(),
    { user, counts, friends, refresh, requireAuth } = useAuth(),
    { t } = useI18n()
  const initials = user?.username.slice(0, 2).toUpperCase() || ''

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      } else if (e.key === 'Escape') {
        setSidebarOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  useEffect(() => {
    if (!user) return
    const q = search.trim()
    if (!q) {
      setResults({ repositories: [], users: [] })
      setSearchLoading(false)
      setActiveIndex(-1)
      return
    }
    setSearchLoading(true)
    const timer = setTimeout(() => {
      api<{ repositories: SearchRepo[]; users: SearchUser[] }>(
        `search?q=${encodeURIComponent(q)}`,
      )
        .then((data) => {
          setResults({
            repositories: data.repositories || [],
            users: data.users || [],
          })
          setActiveIndex(-1)
        })
        .catch(() => setResults({ repositories: [], users: [] }))
        .finally(() => setSearchLoading(false))
    }, 180)
    return () => clearTimeout(timer)
  }, [search, user])

  const flatLinks = [
    ...results.repositories.map((r) => `/repositories/${r.id}`),
    ...results.users.map((u) => `/profile/${encodeURIComponent(u.username)}`),
  ]

  function navigateTo(href: string) {
    setDropdownOpen(false)
    setActiveIndex(-1)
    router.push(href)
  }

  return (
    <div className="app-shell">
      <div className="ambient-bg" aria-hidden="true">
        <span className="ambient-orb-mid" />
      </div>
      <header className="topbar">
        <div className="brand-wrap">
          <button
            className="mobile-menu"
            aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <Menu size={20} />
          </button>
          <Link href="/" className="brand-logo" aria-label="DevDB Home">
            <img src="/devdb-logo.svg" alt="DevDB" className="brand-svg" />
          </Link>
        </div>
        {user || path !== '/shared' ? (
          <div className="search-wrap" ref={searchWrapRef}>
            <form
              className="global-search"
              onSubmit={(e) => {
                e.preventDefault()
                if (activeIndex >= 0 && flatLinks[activeIndex]) {
                  navigateTo(flatLinks[activeIndex])
                  return
                }
                setDropdownOpen(false)
                router.push(`/explore?q=${encodeURIComponent(search)}`)
              }}
            >
              <Search size={17} />
              <input
                ref={searchRef}
                aria-label={t('Search repositories')}
                placeholder={t('Search repositories, creators, tags…')}
                value={search}
                onFocus={() => {
                  if (search.trim()) setDropdownOpen(true)
                }}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setDropdownOpen(!!e.target.value.trim())
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDropdownOpen(false)
                    setActiveIndex(-1)
                  } else if (e.key === 'ArrowDown' && flatLinks.length) {
                    e.preventDefault()
                    setDropdownOpen(true)
                    setActiveIndex((i) => (i + 1) % flatLinks.length)
                  } else if (e.key === 'ArrowUp' && flatLinks.length) {
                    e.preventDefault()
                    setDropdownOpen(true)
                    setActiveIndex((i) => (i <= 0 ? flatLinks.length - 1 : i - 1))
                  }
                }}
              />
              <kbd>Ctrl K</kbd>
              <button className="text-action" type="submit">
                {t('Search')}
              </button>
            </form>
            {dropdownOpen && search.trim() && (
              <div className="search-dropdown" role="listbox" aria-label="Search suggestions">
                {searchLoading && !flatLinks.length ? (
                  <p className="search-empty">{t('Searching DevDB…')}</p>
                ) : !flatLinks.length ? (
                  <p className="search-empty">{t('No matching repositories or creators found.')}</p>
                ) : (
                  <>
                    {results.repositories.length > 0 && (
                      <div>
                        <p className="search-group-title">Repositories</p>
                        {results.repositories.map((repo, idx) => {
                          const meta = repoTypeMeta[repo.repo_type] || repoTypeMeta.mixed
                          const Icon = meta.icon
                          const isActive = activeIndex === idx
                          return (
                            <Link
                              key={repo.id}
                              href={`/repositories/${repo.id}`}
                              onClick={() => setDropdownOpen(false)}
                              className={`search-result ${isActive ? 'active' : ''}`}
                            >
                              <span
                                className="search-type-dot"
                                style={{ background: meta.color }}
                              >
                                <Icon size={14} />
                              </span>
                              <div className="search-result-main">
                                <strong>{repo.name}</strong>
                                <span>
                                  @{repo.owner} · {t(meta.label)}
                                  {repo.tags.length > 0 ? ` · ${repo.tags.slice(0, 2).join(', ')}` : ''}
                                </span>
                              </div>
                              <span className="search-result-meta">
                                <Star size={12} />
                                {repo.stars_count}
                              </span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                    {results.users.length > 0 && (
                      <div>
                        <p className="search-group-title">People</p>
                        {results.users.map((person, idx) => {
                          const flatIdx = results.repositories.length + idx
                          const isActive = activeIndex === flatIdx
                          return (
                            <Link
                              key={person.id}
                              href={`/profile/${encodeURIComponent(person.username)}`}
                              onClick={() => setDropdownOpen(false)}
                              className={`search-result ${isActive ? 'active' : ''}`}
                            >
                              <span className="avatar avatar-green">
                                {person.username.slice(0, 2).toUpperCase()}
                              </span>
                              <div className="search-result-main">
                                <strong>@{person.username}</strong>
                                <span>
                                  {person.is_friend ? 'Friend · ' : ''}
                                  {person.bio || 'DevDB builder'}
                                </span>
                              </div>
                              <span className="search-result-meta">
                                <Star size={12} />
                                {person.stars_count}
                              </span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </>
                )}
                <Link
                  href={`/explore?q=${encodeURIComponent(search.trim())}`}
                  onClick={() => setDropdownOpen(false)}
                  className="search-footer-link"
                >
                  View all results for &ldquo;{search.trim()}&rdquo;
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="guest-banner">Shared repository access</div>
        )}
        <div className="top-actions">
          {user ? (
            <>
              <Link className="icon-button" aria-label="Messages" href="/messages">
                <Inbox size={19} />
                {counts.unreadMessages > 0 && <i className="unread-dot" />}
              </Link>
              <Link className="icon-button" aria-label="Notifications" href="/notifications">
                <Bell size={19} />
                {counts.unreadNotifications > 0 && <i className="unread-dot" />}
              </Link>
              <Link className="profile-pill" href="/profile">
                <div className="avatar avatar-green">{initials}</div>
                <div className="profile-copy">
                  <strong>{user.username}</strong>
                  <span>@{user.username}</span>
                </div>
              </Link>
            </>
          ) : (
            <div className="guest-actions">
              <Link className="secondary-button" href="/login">
                {t('Sign in')}
              </Link>
              <Link className="primary-button" href="/register">
                {t('Create account')}
              </Link>
            </div>
          )}
        </div>
      </header>
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-mobile-head">
          <span>Menu</span>
          <button
            className="icon-button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        {user ? (
          <>
            <nav className="primary-nav" aria-label="Primary navigation">
              <p className="eyebrow">{t('Workspace')}</p>
              {navigation.map(([label, href, Icon]) => {
                const count =
                  href === '/messages'
                    ? counts.unreadMessages
                    : href === '/notifications'
                      ? counts.unreadNotifications
                      : 0
                return (
                  <Link
                    href={href}
                    key={href}
                    onClick={() => setSidebarOpen(false)}
                    className={`nav-item ${path === href || (href !== '/' && path.startsWith(href)) ? 'nav-active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{t(label)}</span>
                    {count > 0 && <span className="nav-count mint">{count}</span>}
                  </Link>
                )
              })}
            </nav>
            <div className="sidebar-section">
              <div className="section-heading">
                <p className="eyebrow">{t('Your space')}</p>
              </div>
              <Link href="/library?new=1" className="nav-item" onClick={() => setSidebarOpen(false)}>
                <Plus size={18} />
                {t('New repository')}
              </Link>
              <Link href="/profile" className="nav-item" onClick={() => setSidebarOpen(false)}>
                <User size={18} />
                {t('Your profile')}
              </Link>
              <Link href="/shared" className="nav-item" onClick={() => setSidebarOpen(false)}>
                <KeyRound size={18} />
                {t('Shared projects')}
              </Link>
            </div>
            <div className="sidebar-section sidebar-friends">
              <div className="section-heading">
                <p className="eyebrow">{t('Friends')}</p>
                <span className="online-total">{friends.length}</span>
              </div>
              {friends.length ? (
                friends.map((friend) => (
                  <Link
                    key={friend.id}
                    href={`/profile/${encodeURIComponent(friend.username)}`}
                    onClick={() => setSidebarOpen(false)}
                    className="friend-sidebar-item"
                  >
                    <div className="avatar avatar-green">
                      {friend.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <strong>@{friend.username}</strong>
                      <span>{t('Mutual follow')}</span>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="friends-empty">{t('Follow each other to appear here as friends.')}</p>
              )}
            </div>
            <div className="sidebar-footer">
              <button
                className="nav-item"
                onClick={async () => {
                  try {
                    await api('auth/logout', 'POST', {})
                    await refresh()
                  } catch (e) {
                    setError((e as Error).message)
                  }
                }}
              >
                <LogOut size={16} />
                {t('Sign out')}
              </button>
            </div>
          </>
        ) : (
          <>
            <nav className="primary-nav" aria-label="Guest navigation">
              <p className="eyebrow">{t('Discover')}</p>
              <Link
                href="/"
                onClick={() => setSidebarOpen(false)}
                className={`nav-item ${path === '/' ? 'nav-active' : ''}`}
              >
                <Home size={18} />
                <span>{t('Home')}</span>
              </Link>
              <Link
                href="/explore"
                onClick={() => setSidebarOpen(false)}
                className={`nav-item ${path.startsWith('/explore') ? 'nav-active' : ''}`}
              >
                <Compass size={18} />
                <span>{t('Explore')}</span>
              </Link>
              <Link
                href="/community"
                onClick={() => setSidebarOpen(false)}
                className={`nav-item ${path.startsWith('/community') ? 'nav-active' : ''}`}
              >
                <Users size={18} />
                <span>{t('Community')}</span>
              </Link>
              <Link
                href="/shared"
                onClick={() => setSidebarOpen(false)}
                className={`nav-item ${path === '/shared' ? 'nav-active' : ''}`}
              >
                <KeyRound size={18} />
                <span>{t('Shared projects')}</span>
              </Link>
            </nav>
            <div className="sidebar-section">
              <div className="section-heading">
                <p className="eyebrow">{t('Workspace')}</p>
              </div>
              <button
                type="button"
                className="nav-item"
                onClick={() => {
                  setSidebarOpen(false)
                  requireAuth('create a repository')
                }}
              >
                <Plus size={18} />
                <span>{t('New repository')}</span>
              </button>
              <button
                type="button"
                className="nav-item"
                onClick={() => {
                  setSidebarOpen(false)
                  requireAuth('access your library')
                }}
              >
                <BookOpen size={18} />
                <span>{t('Library')}</span>
              </button>
            </div>
            <div className="sidebar-footer guest-sidebar-footer">
              <Link href="/login" onClick={() => setSidebarOpen(false)} className="nav-item">
                <LogIn size={18} />
                <span>{t('Sign in')}</span>
              </Link>
              <Link href="/register" onClick={() => setSidebarOpen(false)} className="nav-item">
                <UserPlus size={18} />
                <span>{t('Create account')}</span>
              </Link>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="error-box">
            {error}
          </p>
        )}
      </aside>
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <main className="main-content">{children}</main>
    </div>
  )
}

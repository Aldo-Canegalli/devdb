'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Eye, EyeOff, Lock, LogIn, UserPlus, X } from 'lucide-react'
import { api } from '@/services/api'
import { useI18n } from './i18n-provider'

export type User = {
  id: number
  username: string
  email: string
  bio: string
  avatar_url: string | null
}

export type AuthCounts = {
  unreadNotifications: number
  unreadMessages: number
}

export type Friend = {
  id: number
  username: string
  bio: string | null
  avatar_url: string | null
}

const defaultCounts: AuthCounts = { unreadNotifications: 0, unreadMessages: 0 }

const Context = createContext<{
  user: User | null
  counts: AuthCounts
  friends: Friend[]
  loading: boolean
  refresh: () => Promise<void>
  setUser: (user: User | null) => void
  requireAuth: (actionLabel?: string) => boolean
}>({
  user: null,
  counts: defaultCounts,
  friends: [],
  loading: true,
  refresh: async () => {},
  setUser: () => {},
  requireAuth: () => false,
})

export const useAuth = () => useContext(Context)

function getSafeNextPath(): string {
  if (typeof window === 'undefined') return '/'
  const next = new URLSearchParams(window.location.search).get('next') || ''
  if (next.startsWith('/') && !next.startsWith('//')) return next
  return '/'
}

export function AuthScreen({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const pathname = usePathname(),
    router = useRouter(),
    { refresh, setUser } = useAuth(),
    { t } = useI18n()
  const [mode, setMode] = useState<'login' | 'register'>(initialMode),
    [username, setUsername] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [showPassword, setShowPassword] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)

  useEffect(() => {
    setMode(initialMode)
    setError('')
  }, [initialMode])

  const isAuthPage = pathname === '/login' || pathname === '/register'

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = mode === 'register' ? { username, email, password } : { email, password }
      const data = await api(`auth/${mode}`, 'POST', payload)
      setUser(data.user)
      await refresh().catch(() => {})
      if (isAuthPage) router.replace(getSafeNextPath())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function handleToggleMode() {
    const next = mode === 'login' ? 'register' : 'login'
    setError('')
    if (isAuthPage) {
      const nextParam = getSafeNextPath()
      router.push(nextParam !== '/' ? `/${next}?next=${encodeURIComponent(nextParam)}` : `/${next}`)
    } else {
      setMode(next)
    }
  }

  return (
    <div className="auth-screen">
      <section className="auth-card">
        <img src="/devdb-logo.svg" alt="DevDB" className="auth-logo" />
        <p className="kicker">A space for things you make</p>
        <h1>{mode === 'login' ? 'Welcome back.' : 'Make something great.'}</h1>
        <p className="muted">Your code, games and ideas. All in one place.</p>
        <form onSubmit={submit}>
          {mode === 'register' && (
            <label>
              {t('Username')}
              <input
                name="username"
                required
                minLength={3}
                maxLength={50}
                pattern="[a-zA-Z0-9_-]+"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <div className="form-field">
            <label htmlFor="auth-password">Password</label>
            <div className="password-input">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'register' ? 10 : 1}
                maxLength={128}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="icon-button password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          {error && (
            <p className="error-box" role="alert">
              {error}
            </p>
          )}
          <button className="primary-button" disabled={busy}>
            {busy ? <span className="spinner" /> : null}
            {mode === 'login' ? t('Sign in') : t('Create account')}
          </button>
        </form>
        <div className="auth-footer-links">
          <button type="button" className="text-link auth-toggle" onClick={handleToggleMode}>
            {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
          </button>
          <Link href="/shared" className="text-link">
            Have an access token? Open a shared project
          </Link>
          <Link href="/" className="text-link">
            {t('Continue browsing')}
          </Link>
        </div>
        <div className="demo-hint">
          <div>
            Local test account
            <br />
            canegalli@devdb.test · DevDB.local.2026!
          </div>
          {mode === 'login' && (
            <button
              type="button"
              className="secondary-button demo-button"
              onClick={() => {
                setEmail('canegalli@devdb.test')
                setPassword('DevDB.local.2026!')
                setError('')
              }}
            >
              Fill demo account
            </button>
          )}
        </div>
      </section>
    </div>
  )
}

function AuthRequiredModal({
  actionLabel,
  onClose,
}: {
  actionLabel: string
  onClose: () => void
}) {
  const { t } = useI18n()
  const pathname = usePathname()
  const ref = useRef<HTMLDialogElement>(null)
  const nextQuery = pathname && pathname !== '/login' && pathname !== '/register'
    ? `?next=${encodeURIComponent(pathname)}`
    : ''

  useEffect(() => {
    ref.current?.showModal()
    return () => ref.current?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="modal auth-prompt-modal"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-head">
        <div className="auth-prompt-title">
          <span className="auth-prompt-icon">
            <Lock size={16} />
          </span>
          <h2>{t('Sign in required')}</h2>
        </div>
        <button className="icon-button" aria-label={t('Close dialog')} onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <div className="modal-body auth-prompt-body">
        <p className="body-copy">
          {t('You need to sign in to continue.')}
          {actionLabel ? ` (${t(actionLabel)})` : ''}
        </p>
        <div className="auth-prompt-actions">
          <Link
            href={`/login${nextQuery}`}
            className="primary-button"
            onClick={onClose}
          >
            <LogIn size={15} />
            {t('Sign in')}
          </Link>
          <Link
            href={`/register${nextQuery}`}
            className="secondary-button"
            onClick={onClose}
          >
            <UserPlus size={15} />
            {t('Create account')}
          </Link>
          <button type="button" className="ghost-button" onClick={onClose}>
            {t('Continue browsing')}
          </button>
        </div>
      </div>
    </dialog>
  )
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [counts, setCounts] = useState<AuthCounts>(defaultCounts),
    [friends, setFriends] = useState<Friend[]>([]),
    [loading, setLoading] = useState(true),
    [promptAction, setPromptAction] = useState<string | null>(null)

  async function refresh() {
    const data = await api('auth/me')
    setUser(data.user)
    setCounts(data.counts || defaultCounts)
    setFriends(data.friends || [])
  }

  useEffect(() => {
    refresh()
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  function requireAuth(actionLabel?: string): boolean {
    if (user) return true
    setPromptAction(actionLabel || '')
    return false
  }

  return (
    <Context.Provider value={{ user, counts, friends, loading, refresh, setUser, requireAuth }}>
      {children}
      {promptAction !== null && (
        <AuthRequiredModal actionLabel={promptAction} onClose={() => setPromptAction(null)} />
      )}
    </Context.Provider>
  )
}

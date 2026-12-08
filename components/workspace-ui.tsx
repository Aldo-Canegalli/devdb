'use client'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { X, FolderOpen } from 'lucide-react'
import { api } from '@/services/api'
import { useI18n } from '@/components/i18n-provider'
export type Entry = Record<string, any>
export function useData<T = Entry>(endpoint: string) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true)
  const version = useRef(0)
  async function reload() {
    const v = ++version.current
    setLoading(true)
    setError('')
    try {
      const d = await api<T>(endpoint)
      if (v === version.current) setData(d)
    } catch (e) {
      if (v === version.current) setError((e as Error).message)
    } finally {
      if (v === version.current) setLoading(false)
    }
  }
  useEffect(() => {
    void reload()
    return () => {
      version.current++
    }
  }, [endpoint])
  return { data, error, loading, reload }
}
export function Loading() {
  return (
    <div aria-label="Loading" role="status" className="skeleton-grid">
      {[0, 1, 2].map((idx) => (
        <div
          className="blueprint-card"
          key={idx}
          style={{ animationDelay: `${idx * 90}ms` }}
        >
          <div className="blueprint-cover">
            <div className="blueprint-grid" />
            <div className="blueprint-scan" />
            <span className="blueprint-pill" />
          </div>
          <div className="blueprint-body">
            <span className="blueprint-line title" />
            <span className="blueprint-line subtitle" />
            <span className="blueprint-line desc" />
            <span className="blueprint-line desc short" />
            <div className="blueprint-meta">
              <span className="blueprint-chip" />
              <span className="blueprint-chip" />
              <span className="blueprint-chip right" />
            </div>
          </div>
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  )
}
export function Empty({
  title = 'Nothing here yet.',
  children,
}: {
  title?: string
  children?: ReactNode
}) {
  return (
    <div className="empty-state">
      <FolderOpen size={30} />
      <h3>{title}</h3>
      <p>{children || 'Start something new. Your next idea belongs here.'}</p>
    </div>
  )
}
export function Feedback({ error, message }: { error?: string; message?: string }) {
  const { t } = useI18n()
  return (
    <div aria-live="polite">
      {error && (
        <p role="alert" className="error-box">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="success-box success-toast">
          {t(message)}
        </p>
      )}
    </div>
  )
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
    return () => ref.current?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="section-top">
        <h2>{title}</h2>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
type SelectOption = string | { value: string; label: string }

export function Field({
  name,
  label,
  value = '',
  type = 'text',
  required = true,
  options,
  large = false,
}: {
  name: string
  label: string
  value?: string
  type?: string
  required?: boolean
  options?: SelectOption[]
  large?: boolean
}) {
  const fieldId = useId()
  const { t } = useI18n()
  const normalizedOptions = options?.map((o) =>
    typeof o === 'string' ? { value: o, label: o.replaceAll('_', ' ') } : o,
  )
  const resolvedValue =
    name === 'repo_type' && value === 'txt' ? 'document' : value
  return (
    <div className="form-field">
      <label htmlFor={fieldId}>{label}</label>
      {normalizedOptions ? (
        <select id={fieldId} name={name} defaultValue={resolvedValue} required={required}>
          {normalizedOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.label)}
            </option>
          ))}
        </select>
      ) : large ? (
        <textarea
          id={fieldId}
          name={name}
          defaultValue={value}
          required={required}
          rows={5}
          maxLength={name === 'content' ? 200000 : 10000}
        />
      ) : (
        <input
          id={fieldId}
          name={name}
          defaultValue={value}
          type={type}
          required={required}
          maxLength={name === 'name' ? 100 : 200}
        />
      )}
    </div>
  )
}
export function RecordForm({
  endpoint,
  method = 'POST',
  initial = {},
  fields,
  onDone,
  onCancel,
}: {
  endpoint: string
  method?: string
  initial?: Entry
  fields: {
    name: string
    label: string
    options?: SelectOption[]
    large?: boolean
    required?: boolean
    type?: string
  }[]
  onDone: (data: Entry) => void
  onCancel: () => void
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const { t } = useI18n()
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        const values = Object.fromEntries(new FormData(e.currentTarget))
        try {
          const data = await api(endpoint, method, values)
          onDone(data)
        } catch (e) {
          setError((e as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      {fields.map((f) => {
        const firstOpt = f.options?.[0]
        const fallback = typeof firstOpt === 'string' ? firstOpt : firstOpt?.value ?? ''
        return <Field key={f.name} {...f} label={t(f.label)} value={String(initial[f.name] ?? fallback)} />
      })}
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
export const date = (value: string) =>
  value
    ? new Date(value).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—'

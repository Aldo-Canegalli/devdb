'use client'
import { useEffect, useState, type ReactNode } from 'react'
import {
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Package,
  Pencil,
} from 'lucide-react'
import { Modal, type Entry } from '@/components/workspace-ui'
import { CodeEditor } from '@/components/code-editor'
import { useI18n } from '@/components/i18n-provider'
import { classifyFile, formatBytes, getPlatformLabel } from '@/lib/file-types'

export type PreviewableFile = Entry

function renderInlineMarkdown(line: string): ReactNode[] {
  const parts = line.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g)
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={idx} className="md-inline-code">
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>
    }
    const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(part)
    if (linkMatch) {
      return (
        <a key={idx} href={linkMatch[2]} target="_blank" rel="noreferrer" className="text-link">
          {linkMatch[1]}
        </a>
      )
    }
    return part
  })
}

export function MarkdownDocument({ content, className = '' }: { content: string; className?: string }) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      blocks.push(
        <pre key={`code-${i}`} className="md-code-block">
          {codeLines.join('\n')}
        </pre>,
      )
      i += 1
      continue
    }
    if (!line.trim()) {
      i += 1
      continue
    }
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line)
    if (headingMatch) {
      const level = headingMatch[1].length
      const text = renderInlineMarkdown(headingMatch[2])
      if (level === 1) blocks.push(<h1 key={`h-${i}`}>{text}</h1>)
      else if (level === 2) blocks.push(<h2 key={`h-${i}`}>{text}</h2>)
      else blocks.push(<h3 key={`h-${i}`}>{text}</h3>)
      i += 1
      continue
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: ReactNode[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(<li key={`li-${i}`}>{renderInlineMarkdown(lines[i].replace(/^\s*[-*]\s+/, ''))}</li>)
        i += 1
      }
      blocks.push(<ul key={`ul-${i}`}>{items}</ul>)
      continue
    }
    blocks.push(<p key={`p-${i}`}>{renderInlineMarkdown(line)}</p>)
    i += 1
  }

  return (
    <div className={`doc-preview-body ${className}`.trim()}>
      {blocks.length ? blocks : <p className="muted">(Empty document)</p>}
    </div>
  )
}

export function FilePreviewModal({
  file,
  repoId,
  shareToken,
  canEdit = false,
  onEdit,
  onClose,
}: {
  file: PreviewableFile
  repoId: number | string
  shareToken?: string
  canEdit?: boolean
  onEdit?: () => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [resolvedContent, setResolvedContent] = useState(file.content ?? ''),
    [loadingText, setLoadingText] = useState(false),
    [copied, setCopied] = useState(false),
    [rawMode, setRawMode] = useState(false)

  const category = classifyFile(file.file_path, file.mime_type)
  const tokenQuery = shareToken ? `?token=${encodeURIComponent(shareToken)}` : ''
  const rawUrl = `/api/devdb/files/${file.id}/raw${tokenQuery}`
  const downloadUrl = `/api/devdb/files/${file.id}/raw${shareToken ? `${tokenQuery}&download=1` : '?download=1'}`
  const zipUrl = `/api/devdb/repositories/${repoId}/download${tokenQuery}`

  useEffect(() => {
    setResolvedContent(file.content ?? '')
    const isText = category === 'code' || category === 'markdown' || category === 'text'
    if (!isText || file.content) return
    if (!file.file_size) return
    let active = true
    setLoadingText(true)
    fetch(rawUrl, { credentials: 'include' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((txt) => {
        if (active) setResolvedContent(txt)
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingText(false)
      })
    return () => {
      active = false
    }
  }, [file.id, file.content, file.file_size, category, rawUrl])

  async function copyContent() {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(resolvedContent)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <Modal title={file.file_path} onClose={onClose}>
      <div className="preview-meta-bar">
        <span className="badge">
          {category === 'code' && <FileCode2 size={12} />}
          {category === 'markdown' && <FileText size={12} />}
          {category === 'image' && <ImageIcon size={12} />}
          {category === 'executable' && <Package size={12} />}
          {(category === 'pdf' || category === 'document') && <FileSpreadsheet size={12} />}
          {category === 'code' && t('Code View')}
          {category === 'markdown' && t('Markdown Document')}
          {category === 'text' && t('Text Viewer')}
          {category === 'image' && t('Image Preview')}
          {category === 'pdf' && t('PDF Preview')}
          {(category === 'document' || category === 'archive' || category === 'binary') &&
            t('Document Preview')}
          {category === 'executable' && t('Executable & Installer Package')}
        </span>
        <span className="muted">
          v{file.version || 1} · {formatBytes(file.file_size)}
          {file.mime_type ? ` · ${file.mime_type}` : ''}
        </span>
        {category === 'markdown' && (
          <button
            type="button"
            className="text-link"
            onClick={() => setRawMode((prev) => !prev)}
          >
            {rawMode ? t('Document Preview') : 'Raw'}
          </button>
        )}
      </div>

      {loadingText ? (
        <div className="preview-loading">Loading…</div>
      ) : category === 'code' ? (
        <div className="code-preview-wrapper">
          <CodeEditor value={resolvedContent} filePath={file.file_path} readOnly height="360px" />
          <pre className="sr-only code-preview">{resolvedContent}</pre>
        </div>
      ) : category === 'markdown' ? (
        rawMode ? (
          <pre className="code-preview">{resolvedContent || '(Empty file)'}</pre>
        ) : (
          <div className="doc-preview-card">
            <MarkdownDocument content={resolvedContent} className="code-preview" />
          </div>
        )
      ) : category === 'text' ? (
        <pre className="code-preview">{resolvedContent || '(Empty file)'}</pre>
      ) : category === 'image' ? (
        <div className="doc-preview-card image-preview-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={rawUrl} alt={file.file_path} className="file-image-preview" />
        </div>
      ) : category === 'pdf' ? (
        <div className="doc-preview-card pdf-preview-wrap">
          <iframe src={rawUrl} title={file.file_path} className="file-pdf-preview" />
        </div>
      ) : category === 'executable' ? (
        <div className="exec-package-card">
          <div className="exec-package-head">
            <Package size={24} />
            <div>
              <div className="exec-badge-row">
                <span className="badge friend-badge">{getPlatformLabel(file.file_path)}</span>
                <span className="badge">{formatBytes(file.file_size)}</span>
              </div>
              <h3>{file.file_name || file.file_path}</h3>
            </div>
          </div>
          <p className="muted">
            {t(
              'Binary executables (.exe, installers) require the full project package to run properly with their libraries and assets.',
            )}
          </p>
          <div className="copy-row">
            <a className="primary-button" href={zipUrl}>
              <Package size={15} />
              {t('Download full package (.zip)')}
            </a>
            <a className="secondary-button" href={downloadUrl}>
              <Download size={14} />
              {t('Download file')}
            </a>
          </div>
        </div>
      ) : (
        <div className="doc-preview-card doc-binary-card">
          <FileSpreadsheet size={28} />
          <div>
            <strong>{file.file_name || file.file_path}</strong>
            <p className="muted">
              {formatBytes(file.file_size)} · {file.mime_type || 'application/octet-stream'}
            </p>
            <p className="muted">
              {t('Download to view this document locally in Word, Excel, or your system viewer.')}
            </p>
          </div>
        </div>
      )}

      <div className="copy-row">
        <a className="secondary-button" href={downloadUrl}>
          <Download size={14} />
          {t('Download file')}
        </a>
        {(category === 'pdf' || category === 'image') && (
          <a className="secondary-button" href={rawUrl} target="_blank" rel="noreferrer">
            <ExternalLink size={14} />
            {t('Open raw file')}
          </a>
        )}
        {(category === 'code' || category === 'markdown' || category === 'text') && (
          <button type="button" className="secondary-button" onClick={copyContent}>
            <Copy size={14} />
            {copied ? t('Copied') : t('Copy content')}
          </button>
        )}
        {canEdit && onEdit && !file.is_binary && (
          <button type="button" className="secondary-button" onClick={onEdit}>
            <Pencil size={14} />
            Edit
          </button>
        )}
      </div>
    </Modal>
  )
}

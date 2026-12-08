'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { oneDark } from '@codemirror/theme-one-dark'
import { EditorState } from '@codemirror/state'
import {
  autocompletion,
  completionKeymap,
  type Completion,
  type CompletionContext,
} from '@codemirror/autocomplete'
import { EditorView, keymap } from '@codemirror/view'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { json } from '@codemirror/lang-json'
import { sql } from '@codemirror/lang-sql'
import { markdown } from '@codemirror/lang-markdown'
import { Play, RotateCcw, Terminal } from 'lucide-react'
import { getFileExtension } from '@/lib/file-types'
import {
  analyzeSql,
  buildSandboxSrcDoc,
  canRunFile,
  getCompilerKind,
  getCompilerLabel,
  runLightweightPython,
  validateJson,
  type ConsoleLine,
} from '@/lib/code-compiler'
import { useI18n } from '@/components/i18n-provider'

const COMMON_SNIPPETS: Completion[] = [
  { label: 'console.log', type: 'function', info: 'Log to console', apply: 'console.log()' },
  { label: 'function', type: 'keyword', info: 'Function declaration', apply: 'function name() {\n  \n}' },
  { label: 'async function', type: 'keyword', info: 'Async function', apply: 'async function name() {\n  \n}' },
  { label: 'const', type: 'keyword', info: 'Block-scoped constant' },
  { label: 'export default', type: 'keyword', info: 'Default module export' },
  { label: 'import', type: 'keyword', info: 'Import module' },
  { label: 'return', type: 'keyword', info: 'Return statement' },
  { label: 'try / catch', type: 'keyword', apply: 'try {\n  \n} catch (error) {\n  \n}' },
  { label: 'if / else', type: 'keyword', apply: 'if () {\n  \n} else {\n  \n}' },
  { label: 'def', type: 'keyword', info: 'Python function', apply: 'def name():\n    pass' },
  { label: 'print', type: 'function', info: 'Print output', apply: 'print()' },
  { label: 'SELECT', type: 'keyword', info: 'SQL query', apply: 'SELECT * FROM table_name WHERE ' },
  { label: 'INSERT INTO', type: 'keyword', info: 'SQL insert', apply: 'INSERT INTO table_name () VALUES ();' },
  { label: 'CREATE TABLE', type: 'keyword', info: 'SQL table definition' },
]

function devdbCompletionSource(context: CompletionContext) {
  const word = context.matchBefore(/[\w.$]+/)
  if (!word || (word.from === word.to && !context.explicit)) return null
  return {
    from: word.from,
    options: COMMON_SNIPPETS,
    validFor: /^[\w.$]*$/,
  }
}

const editorTheme = EditorView.theme({
  '&': {
    backgroundColor: '#0a0704',
    color: '#fef3c7',
    fontSize: '13px',
    borderRadius: '10px',
    border: '1px solid rgba(251, 191, 36, 0.24)',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace)',
    lineHeight: '1.6',
  },
  '.cm-gutters': {
    backgroundColor: '#120c06',
    borderRight: '1px solid rgba(251, 191, 36, 0.12)',
    color: '#a89984',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    color: '#fbbf24',
  },
})

export function CodeEditor({
  value,
  filePath,
  onChange,
  readOnly = false,
  height = '320px',
}: {
  value: string
  filePath: string
  onChange?: (val: string) => void
  readOnly?: boolean
  height?: string
}) {
  const { t } = useI18n()
  const kind = getCompilerKind(filePath)
  const runnable = canRunFile(filePath)
  const [running, setRunning] = useState(false),
    [statusText, setStatusText] = useState(''),
    [lines, setLines] = useState<ConsoleLine[]>([]),
    [sandboxDoc, setSandboxDoc] = useState(''),
    [hasRun, setHasRun] = useState(false)

  const activeRunIdRef = useRef('')
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const runFnRef = useRef<() => void>(() => {})

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const payload = event.data
      if (!payload || payload.source !== 'devdb-runner') return
      if (payload.runId !== activeRunIdRef.current) return
      if (payload.kind === 'done') {
        if (timeoutRef.current) clearTimeout(timeoutRef.current)
        setRunning(false)
        setStatusText(`${payload.ms ?? 0} ms`)
        return
      }
      setLines((prev) => [
        ...prev,
        {
          kind: (['log', 'info', 'warn', 'error'].includes(payload.kind)
            ? payload.kind
            : 'log') as ConsoleLine['kind'],
          text: String(payload.text ?? ''),
        },
      ])
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  function handleRun() {
    if (!runnable) return
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setHasRun(true)
    setLines([])
    setStatusText('')

    if (kind === 'json') {
      const res = validateJson(value)
      setLines(res.lines)
      setStatusText(`${res.summary} · ${res.ms} ms`)
      return
    }
    if (kind === 'sql') {
      const res = analyzeSql(value)
      setLines(res.lines)
      setStatusText(`${res.summary} · ${res.ms} ms`)
      return
    }
    if (kind === 'python') {
      const res = runLightweightPython(value)
      setLines(res.lines)
      setStatusText(`${res.summary} · ${res.ms} ms`)
      return
    }

    const runId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    activeRunIdRef.current = runId

    if (kind === 'html' || kind === 'css') {
      setSandboxDoc(buildSandboxSrcDoc(value, runId, kind))
      setStatusText(t('Live preview'))
      return
    }

    setRunning(true)
    setSandboxDoc(buildSandboxSrcDoc(value, runId, kind === 'ts' ? 'ts' : 'js'))
    timeoutRef.current = setTimeout(() => {
      if (activeRunIdRef.current === runId) {
        activeRunIdRef.current = ''
        setRunning(false)
        setSandboxDoc('')
        setLines((prev) => [
          ...prev,
          { kind: 'error', text: 'Execution timed out after 3000 ms.' },
        ])
        setStatusText('Timed out')
      }
    }, 3000)
  }

  runFnRef.current = handleRun

  function handleClear() {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    activeRunIdRef.current = ''
    setRunning(false)
    setSandboxDoc('')
    setLines([])
    setStatusText('')
    setHasRun(false)
  }

  const extensions = useMemo(() => {
    const ext = getFileExtension(filePath)
    const list = [
      editorTheme,
      EditorView.lineWrapping,
      autocompletion({ activateOnTyping: true }),
      ...(readOnly ? [] : [EditorState.languageData.of(() => [{ autocomplete: devdbCompletionSource }])]),
      keymap.of([
        ...completionKeymap,
        {
          key: 'Mod-Enter',
          run: () => {
            runFnRef.current()
            return true
          },
        },
      ]),
    ]
    if (ext === 'ts' || ext === 'tsx') list.push(javascript({ typescript: true, jsx: ext === 'tsx' }))
    else if (ext === 'js' || ext === 'jsx' || ext === 'mjs' || ext === 'cjs')
      list.push(javascript({ jsx: ext === 'jsx' }))
    else if (ext === 'py') list.push(python())
    else if (ext === 'html' || ext === 'htm' || ext === 'xml') list.push(html())
    else if (ext === 'css' || ext === 'scss') list.push(css())
    else if (ext === 'json') list.push(json())
    else if (ext === 'sql') list.push(sql())
    else if (ext === 'md' || ext === 'markdown') list.push(markdown())
    return list
  }, [filePath, readOnly])

  const isVisualPreview = kind === 'html' || kind === 'css'

  return (
    <div className="code-editor-shell">
      {runnable && (
        <div className="editor-toolbar">
          <div className="editor-toolbar-left">
            <span className="badge">
              <Terminal size={12} />
              {getCompilerLabel(kind)}
            </span>
            {statusText && <span className="runner-status muted">{statusText}</span>}
          </div>
          <div className="editor-toolbar-actions">
            {hasRun && (
              <button type="button" className="text-link" onClick={handleClear}>
                <RotateCcw size={13} />
                {t('Clear')}
              </button>
            )}
            <button
              type="button"
              className="secondary-button runner-run-btn"
              disabled={running}
              onClick={handleRun}
            >
              <Play size={13} />
              {running ? t('Running…') : t('Compile & Run')}
            </button>
          </div>
        </div>
      )}
      <CodeMirror
        value={value}
        height={height}
        theme={oneDark}
        extensions={extensions}
        editable={!readOnly}
        readOnly={readOnly}
        onChange={(val) => onChange?.(val)}
        basicSetup={{
          lineNumbers: true,
          foldGutter: true,
          highlightActiveLine: !readOnly,
          autocompletion: !readOnly,
          closeBrackets: !readOnly,
          bracketMatching: true,
        }}
      />
      {(kind === 'js' || kind === 'ts') && sandboxDoc && (
        <iframe
          key={sandboxDoc}
          title="DevDB JS/TS Sandbox"
          sandbox="allow-scripts"
          srcDoc={sandboxDoc}
          className="runner-hidden-iframe"
        />
      )}
      {hasRun && isVisualPreview && sandboxDoc && (
        <div className="runner-output">
          <div className="runner-output-head">
            <span>{t('Live preview')}</span>
          </div>
          <iframe
            key={sandboxDoc}
            title="DevDB Live Preview"
            sandbox="allow-scripts"
            srcDoc={sandboxDoc}
            className="runner-preview-frame"
          />
        </div>
      )}
      {hasRun && !isVisualPreview && (
        <div className="runner-output" aria-live="polite">
          <div className="runner-output-head">
            <span>{t('Output')}</span>
            {statusText && <span className="muted">{statusText}</span>}
          </div>
          <div className="runner-console">
            {lines.length ? (
              lines.map((line, i) => (
                <div key={i} className={`runner-line runner-${line.kind}`}>
                  {line.text}
                </div>
              ))
            ) : (
              <div className="runner-line muted">
                {running ? t('Running…') : 'Program finished with no console output.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

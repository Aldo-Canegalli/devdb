import { getFileExtension } from '@/lib/file-types'

export type CompilerKind = 'js' | 'ts' | 'html' | 'css' | 'json' | 'sql' | 'python' | 'none'

export interface ConsoleLine {
  kind: 'log' | 'info' | 'warn' | 'error'
  text: string
}

export interface DirectCompileResult {
  ok: boolean
  summary: string
  lines: ConsoleLine[]
  ms: number
}

export function getCompilerKind(filePath: string): CompilerKind {
  const ext = getFileExtension(filePath)
  if (ext === 'js' || ext === 'jsx' || ext === 'mjs' || ext === 'cjs') return 'js'
  if (ext === 'ts' || ext === 'tsx') return 'ts'
  if (ext === 'html' || ext === 'htm') return 'html'
  if (ext === 'css' || ext === 'scss') return 'css'
  if (ext === 'json') return 'json'
  if (ext === 'sql') return 'sql'
  if (ext === 'py') return 'python'
  return 'none'
}

export function canRunFile(filePath: string): boolean {
  return getCompilerKind(filePath) !== 'none'
}

export function getCompilerLabel(kind: CompilerKind): string {
  switch (kind) {
    case 'js':
      return 'JavaScript Sandbox'
    case 'ts':
      return 'TypeScript Compiler'
    case 'html':
      return 'HTML Preview'
    case 'css':
      return 'CSS Live Preview'
    case 'json':
      return 'JSON Validator'
    case 'sql':
      return 'SQL Analyzer'
    case 'python':
      return 'Python Light Runner'
    default:
      return 'Editor'
  }
}

/**
 * Lightweight browser-side TypeScript stripper for common interactive snippets
 * (interfaces, type aliases, parameter/return annotations, `as Type`, `export` prefixes).
 */
export function stripTypeScriptTypes(code: string): string {
  let out = String(code || '')
  // Remove multi-line interface / type blocks
  out = out.replace(/^\s*(?:export\s+)?interface\s+\w+(?:<[^>]+>)?\s*(?:extends[^{]+)?\{[\s\S]*?^\s*\}/gm, '')
  out = out.replace(/^\s*(?:export\s+)?type\s+\w+(?:<[^>]+>)?\s*=\s*\{[\s\S]*?^\s*\};?/gm, '')
  out = out.replace(/^\s*(?:export\s+)?type\s+\w+(?:<[^>]+>)?\s*=[^\n;]+;?/gm, '')
  // Strip `import type ...`
  out = out.replace(/^\s*import\s+type\s+[^\n;]+;?/gm, '')
  // Strip `export default ` / `export ` keywords when running standalone
  out = out.replace(/^\s*export\s+default\s+/gm, '')
  out = out.replace(/^\s*export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '')
  // Strip `as SomeType` assertions
  out = out.replace(/\s+as\s+[A-Za-z_$][\w$<>[\]|&\s,]*(?=[;\n,)\]}])/g, '')
  // Strip return types on functions / arrows: `): ReturnType {` or `): ReturnType =>`
  out = out.replace(
    /\)\s*:\s*[A-Za-z_$][\w$.<>[\]|&\s,]*(?=\s*(?:\{|=>))/g,
    ')',
  )
  // Strip parameter type annotations inside function calls/defs: `(x: number, y?: string)`
  out = out.replace(
    /([,(]\s*(?:\.\.\.)?[A-Za-z_$][\w$]*)\??\s*:\s*[A-Za-z_$][\w$.<>[\]|&\s]*(?=[,)=])/g,
    '$1',
  )
  // Strip variable type annotations: `const x: string =`
  out = out.replace(
    /\b(const|let|var)\s+([A-Za-z_$][\w$]*)\s*:\s*[A-Za-z_$][\w$.<>[\]|&\s]*(?=\s*=)/g,
    '$1 $2',
  )
  return out
}

function escapeScriptClose(source: string): string {
  return String(source || '').replace(/<\/script>/gi, '<\\/script>')
}

export function buildSandboxSrcDoc(
  code: string,
  runId: string,
  mode: 'js' | 'ts' | 'html' | 'css',
): string {
  if (mode === 'html') {
    return String(code || '')
  }

  if (mode === 'css') {
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; padding: 18px; font-family: system-ui, -apple-system, sans-serif; background: #0d0906; color: #fef3c7; }
  .preview-shell { display: grid; gap: 12px; }
  .card { padding: 16px; border-radius: 12px; border: 1px solid rgba(251,191,36,0.22); background: #16100a; }
  button, .btn { padding: 8px 14px; border-radius: 8px; border: 0; background: #fbbf24; color: #1c0e03; font-weight: 700; cursor: pointer; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; background: rgba(251,191,36,0.16); color: #fde68a; }
</style>
<style>${String(code || '').replace(/<\/style>/gi, '<\\/style>')}</style>
</head>
<body>
  <div class="preview-shell">
    <div class="card">
      <span class="badge">DevDB CSS Preview</span>
      <h2>Sample Heading</h2>
      <p>Live stylesheet preview inside isolated sandbox.</p>
      <button class="btn" type="button">Primary Action</button>
    </div>
  </div>
</body>
</html>`
  }

  const compiledJs = mode === 'ts' ? stripTypeScriptTypes(code) : String(code || '')
  const safeRunId = JSON.stringify(runId)
  const safeCode = escapeScriptClose(compiledJs)

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body>
<script>
(function () {
  var RUN_ID = ${safeRunId};
  function send(kind, text, ms) {
    try {
      window.parent.postMessage({ source: 'devdb-runner', runId: RUN_ID, kind: kind, text: text, ms: ms }, '*');
    } catch (_) {}
  }
  function formatArg(val) {
    if (typeof val === 'string') return val;
    if (val instanceof Error) return val.name + ': ' + val.message;
    try { return JSON.stringify(val, null, 2); } catch (_) { return String(val); }
  }
  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    console[level] = function () {
      var parts = [];
      for (var i = 0; i < arguments.length; i++) parts.push(formatArg(arguments[i]));
      send(level, parts.join(' '));
    };
  });
  window.onerror = function (msg, _src, line, col, err) {
    send('error', (err && err.message ? err.message : String(msg)) + (line ? ' (line ' + line + ':' + col + ')' : ''));
    return true;
  };
  var started = performance.now();
  try {
    var fn = new Function(${JSON.stringify(safeCode)});
    var result = fn();
    if (result && typeof result.then === 'function') {
      result.then(function (resolved) {
        if (resolved !== undefined) send('log', '↳ ' + formatArg(resolved));
        send('done', '', Math.round((performance.now() - started) * 100) / 100);
      }).catch(function (err) {
        send('error', formatArg(err));
        send('done', '', Math.round((performance.now() - started) * 100) / 100);
      });
    } else {
      if (result !== undefined) send('log', '↳ ' + formatArg(result));
      send('done', '', Math.round((performance.now() - started) * 100) / 100);
    }
  } catch (err) {
    send('error', formatArg(err));
    send('done', '', Math.round((performance.now() - started) * 100) / 100);
  }
})();
</script>
</body>
</html>`
}

export function validateJson(code: string): DirectCompileResult {
  const started = performance.now()
  try {
    const parsed = JSON.parse(code)
    const keys =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? Object.keys(parsed).length
        : Array.isArray(parsed)
          ? parsed.length
          : 1
    const summary = Array.isArray(parsed)
      ? `Valid JSON array (${keys} items)`
      : parsed && typeof parsed === 'object'
        ? `Valid JSON object (${keys} top-level keys)`
        : `Valid JSON (${typeof parsed})`
    return {
      ok: true,
      summary,
      lines: [{ kind: 'info', text: JSON.stringify(parsed, null, 2) }],
      ms: Math.round((performance.now() - started) * 100) / 100,
    }
  } catch (err) {
    return {
      ok: false,
      summary: 'JSON syntax error',
      lines: [{ kind: 'error', text: (err as Error).message }],
      ms: Math.round((performance.now() - started) * 100) / 100,
    }
  }
}

export function analyzeSql(code: string): DirectCompileResult {
  const started = performance.now()
  const clean = String(code || '').trim()
  if (!clean) {
    return { ok: false, summary: 'Empty SQL script', lines: [{ kind: 'warn', text: 'No SQL statements found.' }], ms: 0 }
  }
  const statements = clean
    .split(/;\s*(?=\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean)

  // Quick balanced quote/paren check
  let parens = 0
  let inSingle = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (ch === "'" && clean[i - 1] !== '\\') inSingle = !inSingle
    else if (!inSingle && ch === '(') parens++
    else if (!inSingle && ch === ')') parens--
    if (parens < 0) {
      return {
        ok: false,
        summary: 'SQL syntax check failed',
        lines: [{ kind: 'error', text: 'Unexpected closing parenthesis `)` in SQL.' }],
        ms: Math.round((performance.now() - started) * 100) / 100,
      }
    }
  }
  if (inSingle || parens !== 0) {
    return {
      ok: false,
      summary: 'SQL syntax check failed',
      lines: [
        {
          kind: 'error',
          text: inSingle ? 'Unclosed single-quoted string literal.' : 'Unbalanced parentheses `(` / `)`.',
        },
      ],
      ms: Math.round((performance.now() - started) * 100) / 100,
    }
  }

  const lines: ConsoleLine[] = statements.map((stmt, idx) => {
    const verb = stmt.split(/\s+/)[0].toUpperCase()
    return { kind: 'info', text: `#${idx + 1} ${verb} statement OK (${stmt.length} chars)` }
  })
  return {
    ok: true,
    summary: `${statements.length} SQL statement(s) parsed`,
    lines,
    ms: Math.round((performance.now() - started) * 100) / 100,
  }
}

function evalSimplePyExpr(expr: string, env: Record<string, unknown>): unknown {
  const trimmed = expr.trim()
  if (/^['"][\s\S]*['"]$/.test(trimmed)) return trimmed.slice(1, -1)
  if (trimmed === 'True') return true
  if (trimmed === 'False') return false
  if (trimmed === 'None') return null
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed)
  if (Object.hasOwn(env, trimmed)) return env[trimmed]
  if (/^f['"][\s\S]*['"]$/.test(trimmed)) {
    const inner = trimmed.slice(2, -1)
    return inner.replace(/\{([^}]+)\}/g, (_, k) => String(evalSimplePyExpr(k, env) ?? ''))
  }
  // Simple arithmetic using env variables
  const mathExpr = trimmed.replace(/\b[A-Za-z_]\w*\b/g, (id) => {
    if (Object.hasOwn(env, id) && typeof env[id] === 'number') return String(env[id])
    return id
  })
  if (/^[0-9+\-*/%().\s]+$/.test(mathExpr)) {
    return Function(`"use strict"; return (${mathExpr})`)()
  }
  if (trimmed.includes('+')) {
    const parts = trimmed.split('+').map((p) => evalSimplePyExpr(p, env))
    if (parts.every((p) => typeof p === 'number')) {
      return (parts as number[]).reduce((a, b) => a + b, 0)
    }
    return parts.map((p) => String(p ?? '')).join('')
  }
  throw new Error(`Unsupported expression: ${trimmed}`)
}

export function runLightweightPython(code: string): DirectCompileResult {
  const started = performance.now()
  const rawLines = String(code || '').replace(/\r\n/g, '\n').split('\n')
  const env: Record<string, unknown> = {}
  const output: ConsoleLine[] = []

  try {
    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i].trim()
      if (!line || line.startsWith('#')) continue
      if (/^(def|class|if|elif|else|for|while|try|except|with)\b/.test(line) && !line.endsWith(':')) {
        throw new Error(`SyntaxError: expected ':' on line ${i + 1}`)
      }
      const printMatch = /^print\((.*)\)$/.exec(line)
      if (printMatch) {
        const inner = printMatch[1].trim()
        if (!inner) {
          output.push({ kind: 'log', text: '' })
        } else {
          const val = evalSimplePyExpr(inner, env)
          output.push({ kind: 'log', text: String(val) })
        }
        continue
      }
      const assignMatch = /^([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(line)
      if (assignMatch) {
        env[assignMatch[1]] = evalSimplePyExpr(assignMatch[2], env)
      }
    }
    if (!output.length) {
      output.push({ kind: 'info', text: 'Syntax check passed (no print output).' })
    }
    return {
      ok: true,
      summary: 'Python syntax & light runner completed',
      lines: output,
      ms: Math.round((performance.now() - started) * 100) / 100,
    }
  } catch (err) {
    return {
      ok: false,
      summary: 'Python check failed',
      lines: [{ kind: 'error', text: (err as Error).message }],
      ms: Math.round((performance.now() - started) * 100) / 100,
    }
  }
}

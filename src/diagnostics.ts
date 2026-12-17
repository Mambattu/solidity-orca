// Parses the human-readable diagnostics that solc, `forge build` and `hardhat compile` all print:
//
//   Error (7576): Undeclared identifier.
//    --> src/Counter.sol:10:9:
//     |
//  10 |         foo = 1;
//     |         ^^^
//
// Pure functions only: no Orca or Node imports, so they run in the plugin worker and under
// `node --test`.

export type Severity = 'error' | 'warning' | 'info'

export interface Diagnostic {
  file: string
  /** 1-based. */
  line: number
  /** 1-based. */
  column: number
  severity: Severity
  /** solc error code such as "7576"; absent for old-style or code-less messages. */
  code?: string
  message: string
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g
const HEADER = /^(?:\w+)?(Error|Warning|Info)(?: \((\d+)\))?: (.*)$/
const LOCATION = /^\s*--> (.+?):(\d+):(\d+):?\s*$/

const severityOf = (word: string): Severity =>
  word === 'Error' ? 'error' : word === 'Warning' ? 'warning' : 'info'

export function stripAnsi(text: string): string {
  return text.replace(ANSI, '')
}

/** Extracts every located diagnostic from compiler output; messages without a location are skipped. */
export function parseDiagnostics(output: string): Diagnostic[] {
  const lines = stripAnsi(output).split(/\r?\n/)
  const found: Diagnostic[] = []
  for (let i = 0; i < lines.length; i++) {
    const header = HEADER.exec(lines[i])
    if (!header) continue
    // The location is the next non-empty line, and must come before the next header.
    let j = i + 1
    while (j < lines.length && lines[j].trim() === '') j++
    const where = j < lines.length ? LOCATION.exec(lines[j]) : null
    if (!where) continue
    found.push({
      file: where[1],
      line: Number(where[2]),
      column: Number(where[3]),
      severity: severityOf(header[1]),
      ...(header[2] ? { code: header[2] } : {}),
      message: header[3].trim()
    })
    i = j
  }
  return found
}

export function countBySeverity(diagnostics: readonly Diagnostic[]): Record<Severity, number> {
  const counts: Record<Severity, number> = { error: 0, warning: 0, info: 0 }
  for (const d of diagnostics) counts[d.severity]++
  return counts
}

/** "file:line:col: error[7576]: message", one per line, errors first. */
export function formatDiagnostics(diagnostics: readonly Diagnostic[]): string {
  const rank: Record<Severity, number> = { error: 0, warning: 1, info: 2 }
  return [...diagnostics]
    .sort((a, b) => rank[a.severity] - rank[b.severity])
    .map((d) => `${d.file}:${d.line}:${d.column}: ${d.severity}${d.code ? `[${d.code}]` : ''}: ${d.message}`)
    .join('\n')
}

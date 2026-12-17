// Worker entry. Thin glue: all decisions live in src/ so they can be unit-tested without Orca.
// Types come from `orca plugin types .` (writes .orca/types/, git-ignored).
import { spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Activate, OrcaWorkerApi } from 'orca/worker'
import { compileProject, type Runner } from './src/compile.ts'
import { countBySeverity } from './src/diagnostics.ts'
import { detectProject, testCommand } from './src/project.ts'

const STATUS_ID = 'solidity-status'
const SKIP_DIRS = new Set(['node_modules', 'lib', 'out', 'cache', 'artifacts', '.git'])
const MAX_FILES = 200
const TIMEOUT_MS = 10 * 60_000

const run: Runner = (command, cwd) =>
  new Promise((resolve) => {
    let output = ''
    let settled = false
    const done = (r: Parameters<typeof resolve>[0]) => {
      if (!settled) {
        settled = true
        resolve(r)
      }
    }
    const child = spawn(command.command, command.args, { cwd, timeout: TIMEOUT_MS })
    child.stdout.on('data', (d) => (output += d))
    child.stderr.on('data', (d) => (output += d))
    child.on('error', (e) => done({ output, exitCode: null, spawnError: e.message }))
    child.on('close', (code) => done({ output, exitCode: code }))
  })

function solidityFiles(root: string): string[] {
  const found: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (found.length >= MAX_FILES) return
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name))
      } else if (entry.name.endsWith('.sol')) {
        found.push(join(dir, entry.name))
      }
    }
  }
  walk(root)
  return found
}

/** The focused workspace's id and directory, or null when none is focused. */
async function focusedWorkspace(orca: OrcaWorkerApi): Promise<{ id: string; path: string } | null> {
  const ctx = await orca.host.call('workspace.readContext', {})
  if (!ctx) return null
  const { workspaces } = await orca.host.call('workspace.list', {})
  // OPEN QUESTION (docs/DESIGN.md): readContext.workspaceId and workspace.list ids may differ
  // (events carry a separate `workspaceListId`). Match by id first, then by branch and name.
  const row =
    workspaces.find((w) => w.id === ctx.workspaceId) ??
    workspaces.find((w) => w.branch === ctx.branch && w.name === ctx.displayName)
  return row ? { id: row.id, path: row.path } : null
}

const activate: Activate = (orca) => {
  const setStatus = (text: string, tone: 'neutral' | 'success' | 'warning' | 'danger', tooltip: string) =>
    orca.host.call('statusBar.update', { id: STATUS_ID, text, tone, tooltip })

  orca.commands.register('solidity.compile', async () => {
    const ws = await focusedWorkspace(orca)
    if (!ws) return 'No workspace is focused.'
    await setStatus('Solidity: building…', 'neutral', 'Compiling')
    const files = detectProject(ws.path, ws.path, existsSync).framework === 'solc' ? solidityFiles(ws.path) : []
    const report = await compileProject({
      fileDir: ws.path,
      workspaceRoot: ws.path,
      files,
      exists: existsSync,
      run
    })
    const counts = countBySeverity(report.diagnostics)
    await orca.storage.set('lastReport', { at: Date.now(), ...report })
    await setStatus(
      report.ok ? 'Solidity: ok' : `Solidity: ${counts.error} error(s)`,
      report.ok ? (counts.warning ? 'warning' : 'success') : 'danger',
      report.summary.split('\n')[0]
    )
    void orca.host.call('notifications.show', {
      title: report.ok ? 'Solidity build succeeded' : 'Solidity build failed',
      body: report.summary.split('\n')[0]
    })
    return report.summary
  })

  orca.commands.register('solidity.test', async () => {
    const ws = await focusedWorkspace(orca)
    if (!ws) return 'No workspace is focused.'
    const cmd = testCommand(detectProject(ws.path, ws.path, existsSync))
    if (!cmd) return 'No Foundry or Hardhat project found; nothing to test.'
    await orca.host.call('terminal.create', {
      workspaceId: ws.id,
      title: 'Solidity tests',
      command: [cmd.command, ...cmd.args].join(' ')
    })
    return `Started \`${cmd.command} ${cmd.args.join(' ')}\` in a new terminal.`
  })
}

export default activate

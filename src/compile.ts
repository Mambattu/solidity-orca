// Orchestrates a compile: choose the command, run it, parse what it printed. The process runner is
// injected so tests need neither forge, hardhat nor solc.

import { parseDiagnostics, countBySeverity, formatDiagnostics, type Diagnostic } from './diagnostics.ts'
import { compileCommand, detectProject, type Command, type Project } from './project.ts'

export interface RunResult {
  /** Combined stdout and stderr. */
  output: string
  /** Null when the process could not start (for example `forge` is not installed). */
  exitCode: number | null
  /** Set when the process failed to start. */
  spawnError?: string
}

export type Runner = (command: Command, cwd: string) => Promise<RunResult>

export interface CompileReport {
  project: Project
  command: Command
  diagnostics: Diagnostic[]
  ok: boolean
  summary: string
}

export async function compileProject(args: {
  fileDir: string
  workspaceRoot: string
  files?: string[]
  exists: (path: string) => boolean
  run: Runner
}): Promise<CompileReport> {
  const project = detectProject(args.fileDir, args.workspaceRoot, args.exists)
  const command = compileCommand(project, args.files)
  const result = await args.run(command, project.root)

  if (result.exitCode === null) {
    return {
      project,
      command,
      diagnostics: [],
      ok: false,
      summary: `Could not run \`${command.command}\`: ${result.spawnError ?? 'failed to start'}. Is it installed and on PATH?`
    }
  }

  const diagnostics = parseDiagnostics(result.output)
  const counts = countBySeverity(diagnostics)
  const ok = result.exitCode === 0 && counts.error === 0
  const head = `${project.framework} (${project.root}): ${counts.error} error(s), ${counts.warning} warning(s)`
  // A non-zero exit with nothing parsed means output we do not understand: show it rather than hide it.
  const body =
    diagnostics.length > 0
      ? formatDiagnostics(diagnostics)
      : result.exitCode === 0
        ? ''
        : result.output.trim().split('\n').slice(-20).join('\n')
  return { project, command, diagnostics, ok, summary: body ? `${head}\n${body}` : head }
}

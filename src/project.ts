// Detects which toolchain owns a Solidity file and how to compile it. Pure: file-system access is
// injected as `exists`, so it is testable without touching disk.

export type Framework = 'foundry' | 'hardhat' | 'solc'

export interface Project {
  framework: Framework
  /** Directory holding foundry.toml / hardhat.config.*, or the starting directory for plain solc. */
  root: string
}

export interface Command {
  command: string
  args: string[]
}

const HARDHAT_CONFIGS = ['hardhat.config.ts', 'hardhat.config.js', 'hardhat.config.cjs', 'hardhat.config.mjs']

const parent = (dir: string): string => {
  const trimmed = dir.replace(/\/+$/, '')
  const cut = trimmed.lastIndexOf('/')
  return cut <= 0 ? '/' : trimmed.slice(0, cut)
}

/**
 * Walks up from `startDir` (a POSIX-style absolute path) to `stopDir` inclusive, returning the
 * nearest directory with a Foundry or Hardhat config. Foundry wins when a directory has both,
 * as in a Hardhat+Foundry hybrid repo, because `forge build` needs no Node install.
 */
export function detectProject(
  startDir: string,
  stopDir: string,
  exists: (path: string) => boolean
): Project {
  let dir = startDir.replace(/\/+$/, '') || '/'
  const stop = stopDir.replace(/\/+$/, '') || '/'
  for (;;) {
    if (exists(`${dir}/foundry.toml`)) return { framework: 'foundry', root: dir }
    if (HARDHAT_CONFIGS.some((name) => exists(`${dir}/${name}`))) {
      return { framework: 'hardhat', root: dir }
    }
    if (dir === stop || dir === '/') break
    dir = parent(dir)
  }
  return { framework: 'solc', root: startDir }
}

export function compileCommand(project: Project, files: readonly string[] = []): Command {
  switch (project.framework) {
    case 'foundry':
      return { command: 'forge', args: ['build', '--root', project.root] }
    case 'hardhat':
      return { command: 'npx', args: ['hardhat', 'compile'] }
    case 'solc':
      return { command: 'solc', args: ['--no-color', '--base-path', project.root, ...files] }
  }
}

export function testCommand(project: Project): Command | null {
  if (project.framework === 'foundry') return { command: 'forge', args: ['test', '--root', project.root] }
  if (project.framework === 'hardhat') return { command: 'npx', args: ['hardhat', 'test'] }
  return null
}

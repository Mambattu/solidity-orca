import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compileCommand, detectProject, testCommand } from '../src/project.ts'

const fs = (...files: string[]) => (p: string) => files.includes(p)

test('finds foundry.toml above the file', () => {
  const p = detectProject('/w/proj/src/lib', '/w', fs('/w/proj/foundry.toml'))
  assert.deepEqual(p, { framework: 'foundry', root: '/w/proj' })
})

test('finds hardhat config variants', () => {
  assert.equal(detectProject('/w/c', '/w', fs('/w/hardhat.config.cjs')).framework, 'hardhat')
})

test('foundry wins in a hybrid repo', () => {
  const p = detectProject('/w/src', '/w', fs('/w/foundry.toml', '/w/hardhat.config.ts'))
  assert.equal(p.framework, 'foundry')
})

test('does not search above the workspace root', () => {
  const p = detectProject('/w/src', '/w', fs('/foundry.toml'))
  assert.deepEqual(p, { framework: 'solc', root: '/w/src' })
})

test('commands per framework', () => {
  assert.deepEqual(compileCommand({ framework: 'foundry', root: '/r' }), { command: 'forge', args: ['build', '--root', '/r'] })
  assert.deepEqual(compileCommand({ framework: 'hardhat', root: '/r' }), { command: 'npx', args: ['hardhat', 'compile'] })
  assert.deepEqual(compileCommand({ framework: 'solc', root: '/r' }, ['A.sol']).args.at(-1), 'A.sol')
  assert.equal(testCommand({ framework: 'solc', root: '/r' }), null)
})

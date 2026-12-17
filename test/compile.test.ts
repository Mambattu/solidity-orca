import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compileProject } from '../src/compile.ts'

const base = { fileDir: '/w/src', workspaceRoot: '/w', exists: (p: string) => p === '/w/foundry.toml' }

test('reports parsed errors and a failed build', async () => {
  const r = await compileProject({
    ...base,
    run: async () => ({ exitCode: 1, output: 'Error (7576): Undeclared identifier.\n --> src/A.sol:3:5:\n' })
  })
  assert.equal(r.ok, false)
  assert.equal(r.project.framework, 'foundry')
  assert.match(r.summary, /1 error\(s\), 0 warning\(s\)/)
  assert.match(r.summary, /src\/A\.sol:3:5: error\[7576\]/)
})

test('a clean build is ok', async () => {
  const r = await compileProject({ ...base, run: async () => ({ exitCode: 0, output: 'Compiler run successful!' }) })
  assert.equal(r.ok, true)
  assert.equal(r.summary, 'foundry (/w): 0 error(s), 0 warning(s)')
})

test('a missing binary is explained, not thrown', async () => {
  const r = await compileProject({ ...base, run: async () => ({ exitCode: null, output: '', spawnError: 'ENOENT' }) })
  assert.equal(r.ok, false)
  assert.match(r.summary, /Could not run `forge`: ENOENT/)
})

test('a failure with unparseable output shows the tail instead of hiding it', async () => {
  const r = await compileProject({ ...base, run: async () => ({ exitCode: 2, output: 'boom: something odd' }) })
  assert.equal(r.ok, false)
  assert.match(r.summary, /boom: something odd/)
})

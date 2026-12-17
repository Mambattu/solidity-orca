import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDiagnostics, countBySeverity, formatDiagnostics } from '../src/diagnostics.ts'

const FORGE = `Compiling 2 files with Solc 0.8.24
Error (7576): Undeclared identifier.
 --> src/Counter.sol:10:9:
  |
10|         foo = 1;
  |         ^^^

Warning (2072): Unused local variable.
  --> src/Counter.sol:12:9:
   |
12 |         uint256 x = 1;
   |         ^^^^^^^^^
`

test('parses errors and warnings with codes and 1-based positions', () => {
  assert.deepEqual(parseDiagnostics(FORGE), [
    { file: 'src/Counter.sol', line: 10, column: 9, severity: 'error', code: '7576', message: 'Undeclared identifier.' },
    { file: 'src/Counter.sol', line: 12, column: 9, severity: 'warning', code: '2072', message: 'Unused local variable.' }
  ])
})

test('parses old-style ParserError without a code and ignores ANSI colors', () => {
  const out = "\u001b[31mParserError\u001b[0m: Expected ';' but got '}'\n --> contracts/A.sol:5:3:\n"
  assert.deepEqual(parseDiagnostics(out), [
    { file: 'contracts/A.sol', line: 5, column: 3, severity: 'error', message: "Expected ';' but got '}'" }
  ])
})

test('skips messages that have no location', () => {
  assert.deepEqual(parseDiagnostics('Error: HH600: Compilation failed\n'), [])
})

test('does not attach a location that belongs to a later header', () => {
  const out = 'Error: first has no location\nWarning (1): second\n --> a.sol:1:1:\n'
  assert.deepEqual(parseDiagnostics(out).map((d) => d.message), ['second'])
})

test('counts and formats, errors first', () => {
  const ds = parseDiagnostics(FORGE).reverse()
  assert.deepEqual(countBySeverity(ds), { error: 1, warning: 1, info: 0 })
  assert.equal(
    formatDiagnostics(ds),
    'src/Counter.sol:10:9: error[7576]: Undeclared identifier.\nsrc/Counter.sol:12:9: warning[2072]: Unused local variable.'
  )
})

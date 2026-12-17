import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findPragma, resolveSolcVersion } from '../src/pragma.ts'

const AVAILABLE = ['0.7.6', '0.8.0', '0.8.19', '0.8.20', '0.8.24', '0.9.0']
const pick = (range: string) => resolveSolcVersion(`pragma solidity ${range};`, AVAILABLE)

test('caret on 0.x keeps the minor', () => {
  assert.equal(pick('^0.8.19'), '0.8.24')
  assert.equal(pick('^0.7.0'), '0.7.6')
})
test('tilde, exact, comparison and AND', () => {
  assert.equal(pick('~0.8.0'), '0.8.24')
  assert.equal(pick('0.8.20'), '0.8.20')
  assert.equal(pick('>=0.8.0 <0.8.20'), '0.8.19')
  assert.equal(pick('>= 0.8.0 < 0.8.20'), '0.8.19')
})
test('OR picks the highest match across alternatives', () => {
  assert.equal(pick('^0.7.0 || ^0.8.0'), '0.8.24')
})
test('unsatisfiable or unsupported ranges give null', () => {
  assert.equal(pick('^0.6.0'), null)
  assert.equal(pick('0.5.0 - 0.6.0'), null)
  assert.equal(resolveSolcVersion('contract A {}', AVAILABLE), null)
})
test('pragma inside a comment is ignored', () => {
  assert.equal(findPragma('// pragma solidity ^0.4.0;\npragma solidity ^0.8.0;'), '^0.8.0')
})

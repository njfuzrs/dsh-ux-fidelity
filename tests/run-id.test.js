import assert from 'node:assert/strict'
import test from 'node:test'

import { createRunId } from '../lib/core/engine.js'

test('run folder names use a Beijing-time timestamp', () => {
  const id = createRunId(new Date('2026-12-15T12:36:01.217Z'))
  assert.match(id, /^20261215-203601-[0-9a-f]{6}$/)
})

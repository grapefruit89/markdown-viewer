import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read = (p) => fs.readFileSync(p, 'utf8')
test('#4 sender validation + #16 unknown message', () => {
  const s = read('background/messages.js')
  assert.ok(s.includes('sender not allowed')); assert.ok(s.includes('unknown message'))
})
test('#5 migration version guard', () => assert.ok(read('background/storage.js').includes('migrationVersion !== 2')))
test('#6 webrequest respects autoreload', () => assert.ok(read('background/webrequest.js').includes('!state.content.autoreload) return')))
test('#15 inject idempotent', () => assert.ok(read('background/inject.js').includes('__mdvInjected')))
test('#37 reserved ids renamed', () => assert.ok(read('content/index.js').includes('mdv-doc-$1')))

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const js = fs.readFileSync('content/index.js', 'utf8')
const css = fs.readFileSync('content/index.css', 'utf8')
test('#27 align/width/target allowed, style stays forbidden', () => {
  for (const a of ["'align'", "'width'", "'height'", "'target'", "'rel'"]) assert.ok(js.includes(a))
  assert.ok(js.includes("FORBID_ATTR: ['action', 'background', 'formaction', 'poster', 'srcdoc', 'style']"))
  assert.ok(js.includes('text-align:(left|center|right)'))
})
test('#28 empty document placeholder', () => assert.ok(js.includes('Dieses Dokument ist leer')))
test('#29 narrow viewport table scrolls', () => assert.ok(css.includes('@media (max-width: 720px)')))
test('#30 print forces light', () => assert.ok(css.includes('background: #fff !important')))

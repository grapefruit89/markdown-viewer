import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
// Extract and run splitTableParagraphs behaviourally (#12)
const src = fs.readFileSync('background/compilers/markdown-it.js', 'utf8')
const fnSrc = src.slice(src.indexOf('var splitTableParagraphs'), src.indexOf('var ctor'))
const split = eval(fnSrc + '; splitTableParagraphs')
test('#12 fence content untouched, longer fence not closed by shorter', () => {
  const md = '````\n| a |\n|-|\n```\ntext\n````\n\n| a |\n|-|\n| 1 |\nafter'
  const out = split(md)
  assert.ok(out.includes('```\ntext\n````'))
  assert.ok(out.includes('| 1 |\n\nafter'))
})
test('#11/#40 mime and formats', () => {
  const detect = fs.readFileSync('background/detect.js', 'utf8')
  for (const m of ['application/x-markdown', 'text/x-yaml', 'text/x-python-script']) assert.ok(detect.includes(m))
  const formats = fs.readFileSync('content/formats.js', 'utf8')
  for (const e of ['txt:', 'jsonc:', 'zsh:', 'cjs:']) assert.ok(formats.includes(e))
})
test('#31 anchors allow attributes before id', () => {
  const js = fs.readFileSync('content/index.js', 'utf8')
  assert.ok(js.includes(String.raw`<h[1-6]\b[^>]*\bid=`))
})
test('#32 generic meta fields', () => {
  const js = fs.readFileSync('content/index.js', 'utf8')
  assert.ok(js.includes('Object.keys(meta).forEach'))
})

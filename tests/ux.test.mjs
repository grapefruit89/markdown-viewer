import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const content = readFileSync(new URL('../content/index.js', import.meta.url), 'utf8')

test('#35 typed cell comparison', () => {
  const start = content.indexOf('var mdvCellValue')
  const end = content.indexOf('var sortTableByHeader')
  const ctx = {}
  vm.createContext(ctx)
  vm.runInContext(content.slice(start, end), ctx)
  assert.ok(ctx.mdvCompareCells('1.234,56 €', '999,00 €') > 0)
  assert.ok(ctx.mdvCompareCells('02.01.2026', '10.12.2025') > 0)
  assert.ok(ctx.mdvCompareCells('5 %', '12 %') < 0)
  assert.ok(ctx.mdvCompareCells('Apfel', 'Birne') < 0)
})

test('#38 anchors push history and respect reduced motion', () => {
  assert.match(content, /history\.pushState/)
  assert.doesNotMatch(content, /history\.replaceState/)
  assert.match(content, /prefers-reduced-motion/)
})

test('#18 detect respects header/path switches', () => {
  const detect = readFileSync(new URL('../background/detect.js', import.meta.url), 'utf8')
  assert.match(detect, /origin\.path !== false/)
  assert.match(detect, /origin\.header !== false/)
})

test('#64 code block copy button: hover/focus, feedback, print hidden', () => {
  const css = readFileSync(new URL('../content/index.css', import.meta.url), 'utf8')
  assert.match(content, /markCodeBlockCopyButtons/)
  assert.match(content, /mdv-code-copy-btn/)
  assert.match(content, /Kopiert ✓/)
  assert.match(content, /blockCode\.textContent/)
  assert.match(css, /pre\.mdv-code-block:hover \.mdv-code-copy-btn/)
  assert.match(css, /focus-within \.mdv-code-copy-btn/)
  assert.match(css, /@media print \{[^}]*\.mdv-code-copy-btn \{ display: none; \}/s)
})

import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync, mkdtempSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'

const root = new URL('..', import.meta.url).pathname

test('#7 exactly one manifest, Chrome 158 baseline', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'))
  assert.equal(manifest.minimum_chrome_version, '158')
  assert.equal(existsSync(join(root, 'manifest.chrome.json')), false)
  assert.equal(existsSync(join(root, 'manifest.firefox.json')), false)
  assert.equal(existsSync(join(root, 'firefox.md')), false)
  assert.match(manifest.homepage_url, /github\.com\/grapefruit89\/markdown-viewer/)
  assert.doesNotMatch(manifest.description, /Mermaid|MathJax/)
})

test('#17 package.sh is deterministic and non-destructive', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mdv-package-'))
  const one = join(dir, 'one.zip')
  const two = join(dir, 'two.zip')
  const run = (out) => execFileSync(
    'bash', ['build/package.sh', '--output', out],
    {cwd: root, encoding: 'utf8'})
  const first = run(one)
  const second = run(two)
  assert.equal(first.match(/sha256: (\w+)/)[1], second.match(/sha256: (\w+)/)[1])
  assert.deepEqual(readFileSync(one), readFileSync(two))
  // Working tree untouched: the files the old script deleted still exist.
  assert.equal(existsSync(join(root, 'themes/md-reader.css')), true)
  assert.equal(existsSync(join(root, 'vendor/dompurify.min.js')), true)
  assert.equal(existsSync(join(root, 'manifest.json')), true)
})

test('#17 package.sh rejects unknown arguments', () => {
  assert.throws(() => execFileSync(
    'bash', ['build/package.sh', 'firefox'],
    {cwd: root, encoding: 'utf8', stdio: 'pipe'}))
})

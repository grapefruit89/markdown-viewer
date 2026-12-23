import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const context = {URL, console}
vm.createContext(context)
vm.runInContext(
  readFileSync(new URL('../content/links.js', import.meta.url), 'utf8'),
  context)
const {mdvPreviewClickAction, mdvFindSystemPaths, mdvHomeDirFromUrl} = context

test('#26 normal click and Enter navigate, Alt+click pins preview', () => {
  assert.equal(mdvPreviewClickAction({button: 0}), 'navigate')
  assert.equal(mdvPreviewClickAction({button: 0, ctrlKey: true}), 'navigate')
  assert.equal(mdvPreviewClickAction({button: 0, metaKey: true}), 'navigate')
  assert.equal(mdvPreviewClickAction({button: 0, shiftKey: true}), 'navigate')
  assert.equal(mdvPreviewClickAction({button: 0, altKey: true}), 'pin-preview')
  assert.equal(mdvPreviewClickAction({button: 2, altKey: true}), 'navigate')
})

test('#36 system paths: unicode, spaces, brackets, encoding', () => {
  const found = mdvFindSystemPaths(
    'Siehe /home/u/Meine Dateien/test.md und (/home/u/x (1).md).', '/home/u')
  assert.deepEqual([...found].map((f) => f.path), [
    '/home/u/Meine Dateien/test.md',
    '/home/u/x (1).md',
  ])
  assert.equal(found[0].href, 'file:///home/u/Meine%20Dateien/test.md')

  const unicode = mdvFindSystemPaths('/home/u/Grüße/Welt.md!', '/home/u')
  assert.equal(unicode[0].path, '/home/u/Grüße/Welt.md')
  assert.equal(unicode[0].href, 'file:///home/u/Gr%C3%BC%C3%9Fe/Welt.md')

  const hash = mdvFindSystemPaths('/home/u/a#b.md, /etc/hosts', '/home/u')
  assert.deepEqual([...hash].map((f) => f.path), ['/home/u/a#b.md', '/etc/hosts'])
  assert.equal(hash[0].href, 'file:///home/u/a%23b.md')
})

test('#36 ~/ paths resolve against the home directory when known', () => {
  const found = mdvFindSystemPaths('~/repos/x.md', '/home/u')
  assert.equal(found[0].path, '~/repos/x.md')
  assert.equal(found[0].resolved, '/home/u/repos/x.md')
  assert.equal(found[0].href, 'file:///home/u/repos/x.md')
  assert.equal(mdvFindSystemPaths('~/repos/x.md', null).length, 0)
  assert.equal(mdvHomeDirFromUrl('file:///home/u/docs/a.md'), '/home/u')
  assert.equal(mdvHomeDirFromUrl('file:///etc/a.md'), null)
})

test('#36 no paths inside words or URLs', () => {
  assert.equal(mdvFindSystemPaths('a/home/u/x.md', '/home/u').length, 0)
  assert.equal(mdvFindSystemPaths('https://example.com/home/u', '/home/u').length, 0)
})

test('#33 sanitizer URI allowlist permits file:, blocks javascript:', () => {
  const source = readFileSync(
    new URL('../content/index.js', import.meta.url), 'utf8')
  const match = /ALLOWED_URI_REGEXP: (\/.+\/i),/.exec(source)
  assert.ok(match, 'ALLOWED_URI_REGEXP present')
  const regexp = eval(match[1])
  assert.match('file:///home/u/img/pixel.png', regexp)
  assert.match('file:///home/u/sub/third.md', regexp)
  assert.match('https://example.com/x', regexp)
  assert.match('sub/third.md', regexp)
  assert.doesNotMatch('javascript:alert(1)', regexp)
  assert.doesNotMatch('data:text/html;base64,PHNjcmlwdD4=', regexp)
  assert.doesNotMatch('vbscript:msgbox', regexp)
})

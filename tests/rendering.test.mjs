import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

function loadCompiler() {
  const context = {console}
  vm.createContext(context)
  vm.runInContext(readFileSync(
    new URL('../vendor/markdown-it.min.js', import.meta.url), 'utf8'), context)
  vm.runInContext(readFileSync(
    new URL('../background/compilers/markdown-it.js', import.meta.url), 'utf8'), context)
  return context.md.compilers['markdown-it']().compile
}

test('#10 footnote, deflist, mark, ins, abbr render', () => {
  const compile = loadCompiler()
  const html = compile([
    'Text[^1] und ==mark== und ++ins++.',
    '',
    '[^1]: Die Note.',
    '',
    'Begriff',
    ': Definition.',
    '',
    'Die HTML-Spezifikation.',
    '',
    '*[HTML]: HyperText Markup Language',
  ].join('\n'))
  assert.match(html, /footnote/)
  assert.match(html, /Die Note/)
  assert.match(html, /<dl>/)
  assert.match(html, /<dt>Begriff<\/dt>/)
  assert.match(html, /<dd>Definition\.<\/dd>/)
  assert.match(html, /<mark>mark<\/mark>/)
  assert.match(html, /<ins>ins<\/ins>/)
  assert.match(html, /<abbr title="HyperText Markup Language">HTML<\/abbr>/)
})

test('#10 attrs syntax stays literal (deliberately off)', () => {
  const compile = loadCompiler()
  const html = compile('# Titel {#_html .evil}')
  assert.doesNotMatch(html, /id="_html"/)
})

test('#41 task list markup for GitHub-style CSS', () => {
  const compile = loadCompiler()
  const html = compile('- [x] fertig\n- [ ] offen\n')
  assert.match(html, /contains-task-list/)
  assert.match(html, /task-list-item/)
  assert.match(html, /type="checkbox"/)
})

test('#21 unknown Prism language degrades once, no message loop', () => {
  let messages = 0
  const context = {
    console,
    MDV_PRISM_FILES: {javascript: '/vendor/prism/prism-javascript.min.js'},
    Prism: {languages: {}, plugins: {autoloader: {}}},
    chrome: {
      runtime: {
        lastError: undefined,
        sendMessage: (req, cb) => { messages++; cb({ok: false}) },
      },
    },
  }
  vm.createContext(context)
  vm.runInContext(readFileSync(
    new URL('../content/prism.js', import.meta.url), 'utf8'), context)
  let done = 0
  for (let i = 0; i < 5; i++) {
    context.Prism.plugins.autoloader.addScript('typescript', () => done++)
  }
  assert.equal(messages, 0)
  assert.equal(done, 5)
  assert.deepEqual({...context.Prism.languages.typescript}, {})
  // Known language is requested exactly once.
  for (let i = 0; i < 3; i++) {
    context.Prism.plugins.autoloader.addScript('javascript', () => {})
  }
  assert.equal(messages, 1)
})

test('#21 prism bridge is defensive without autoloader', () => {
  const context = {console, Prism: {languages: {}, plugins: {}}}
  vm.createContext(context)
  vm.runInContext(readFileSync(
    new URL('../content/prism.js', import.meta.url), 'utf8'), context)
})

test('#66 Prism CSS/Go/Rust bundled, HTML via markup core', () => {
  const formats = readFileSync(new URL('../content/formats.js', import.meta.url), 'utf8')
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'))
  const hashes = readFileSync(new URL('../build/vendor-sha256.txt', import.meta.url), 'utf8')
  for (const lang of ['css', 'go', 'rust']) {
    assert.match(formats, new RegExp(lang + ": '/vendor/prism/prism-" + lang + "\\.min\\.js'"))
    assert.match(hashes, new RegExp('vendor/prism/prism-' + lang + '\\.min\\.js'))
  }
  const matches = manifest.content_scripts[0].matches.join(' ')
  for (const ext of ['css', 'go', 'rs', 'html', 'htm']) {
    assert.match(matches, new RegExp('\\.' + ext + '(?: |$)'))
  }
  const context = {
    console,
    MDV_PRISM_FILES: {},
    Prism: {languages: {markup: {tag: {}}}, plugins: {autoloader: {}}},
    chrome: {runtime: {lastError: undefined, sendMessage: () => { throw new Error('no request') }}},
  }
  vm.createContext(context)
  vm.runInContext(readFileSync(new URL('../content/prism.js', import.meta.url), 'utf8'), context)
  let done = 0
  context.Prism.plugins.autoloader.addScript('html', () => done++)
  assert.equal(done, 1)
  assert.equal(context.Prism.languages.html, context.Prism.languages.markup)
})

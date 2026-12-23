import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

function loadBackground({stored, getDelay = 20}) {
  const calls = {reload: [], inject: [], syncSet: []}
  const context = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    md: {compilers: {}},
    MDV_DEFAULT_MATCH: '\\.(?:md|markdown)(?:#.*|\\?.*)?$',
    chrome: {
      runtime: {lastError: undefined, id: 'a'.repeat(32)},
      storage: {
        sync: {
          get: async () => {
            await new Promise((resolve) => setTimeout(resolve, getDelay))
            return structuredClone(stored)
          },
          set: async (options) => { calls.syncSet.push(structuredClone(options)) },
          remove: async () => {},
        },
        local: {get: (keys, cb) => cb({}), onChanged: {addListener: () => {}}},
        onChanged: {addListener: () => {}},
      },
      tabs: {
        reload: (id) => calls.reload.push(id),
        query: (query, cb) => cb([]),
        sendMessage: () => {},
      },
      scripting: {
        executeScript: (options, cb) => {
          const result = [{
            result: JSON.stringify({
              url: 'file:///tmp/test.md',
              header: 'text/plain',
              loaded: false,
            }),
          }]
          if (cb) cb(result)
          return Promise.resolve(result)
        },
      },
    },
  }
  context.self = context
  vm.createContext(context)
  for (const file of [
    '../content/formats.js',
    '../background/storage.js',
    '../background/detect.js',
    '../background/messages.js',
  ]) {
    vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context)
  }
  const storage = context.md.storage()
  const detect = context.md.detect({
    storage,
    inject: (id, url) => calls.inject.push([id, url]),
  })
  const messages = context.md.messages({
    storage,
    compilers: {'markdown-it': {compile: () => '<p>ok</p>'}},
    xhr: {get: () => {}},
    webrequest: () => {},
    icon: () => {},
    folder: {open: () => {}},
  })
  return {calls, storage, detect, messages}
}

const storedState = {
  enabled: true,
  theme: 'md-reader',
  colorMode: 'auto',
  raw: false,
  match: '\\.(?:md|markdown)(?:#.*|\\?.*)?$',
  themes: {},
  content: {autoreload: true, emoji: false, mathjax: false, mermaid: false, syntax: true, toc: true},
  origins: {'file://': {header: true, path: true, match: '\\.(?:md|markdown)(?:#.*|\\?.*)?$'}},
  settings: {icon: 'default', theme: 'light'},
  custom: {theme: '', color: 'auto'},
  mdvPalette: 2,
  header: null,
}

test('cold start: tab event queues behind storage load, no reload', async () => {
  const {calls, detect} = loadBackground({stored: storedState})
  // Fire before storage has loaded, like a fresh service worker.
  const done = detect.tab(7, {status: 'loading'}, {})
  await done
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.deepEqual(calls.reload, [])
  assert.deepEqual(calls.inject, [[7, 'file:///tmp/test.md']])
})

test('cold start: early popup write is not overwritten by load', async () => {
  const {calls, storage, messages} = loadBackground({stored: storedState})
  const response = new Promise((resolve) => {
    messages({message: 'popup.enabled', enabled: false}, {}, resolve)
  })
  await response
  await storage.ready
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(storage.state.enabled, false)
  assert.ok(calls.syncSet.some((options) => options.enabled === false))
})

test('cold start: popup reads loaded state, not empty state', async () => {
  const {messages} = loadBackground({
    stored: {...storedState, enabled: false},
  })
  const response = await new Promise((resolve) => {
    messages({message: 'popup'}, {}, resolve)
  })
  assert.equal(response.enabled, false)
})

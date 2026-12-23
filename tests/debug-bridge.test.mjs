import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const source = readFileSync(new URL('../background/debug.js', import.meta.url), 'utf8')
const TOKEN = 'test-token-with-at-least-32-characters'
const EXTENSION_ID = 'a'.repeat(32)

function loadDebug(cfg) {
  const sockets = []
  class FakeWebSocket {
    constructor(url) {
      this.url = url
      this.readyState = 1
      this.sent = []
      sockets.push(this)
    }
    send(data) { this.sent.push(JSON.parse(data)) }
    close() {
      this.readyState = 3
      if (this.onclose) this.onclose()
    }
    receive(message) {
      return this.onmessage({data: JSON.stringify(message)})
    }
  }
  const context = {
    console,
    crypto: globalThis.crypto,
    TextEncoder,
    URL,
    WebSocket: FakeWebSocket,
    setTimeout: () => 1,
    clearTimeout: () => {},
    addEventListener: () => {},
    md: {},
    chrome: {
      runtime: {
        id: EXTENSION_ID,
        lastError: undefined,
        getManifest: () => ({version: 'test'}),
      },
      storage: {
        local: {
          get: (keys, callback) => callback(cfg),
        },
        onChanged: {addListener: () => {}},
      },
    },
  }
  context.self = context
  vm.createContext(context)
  vm.runInContext(source, context)
  const debug = context.md.debug({storage: {state: {}}})
  return {debug, sockets}
}

function proof(label, nonce) {
  return createHmac('sha256', TOKEN)
    .update(`${label}:${nonce}:${EXTENSION_ID}`)
    .digest('hex')
}

test('bridge stays off without explicit opt-in and token', () => {
  assert.equal(loadDebug({}).sockets.length, 0)
  assert.equal(loadDebug({mdvDebugBridge: true}).sockets.length, 0)
  assert.equal(loadDebug({
    mdvDebugBridge: true,
    mdvDebugToken: 'too-short',
  }).sockets.length, 0)
})

test('bridge rejects non-loopback URLs', () => {
  const {sockets} = loadDebug({
    mdvDebugBridge: true,
    mdvDebugToken: TOKEN,
    mdvDebugUrl: 'ws://example.com:8765/mdv',
  })
  assert.equal(sockets.length, 0)
})

test('commands require mutual HMAC authentication', async () => {
  const {sockets} = loadDebug({
    mdvDebugBridge: true,
    mdvDebugToken: TOKEN,
  })
  assert.equal(sockets.length, 1)
  const socket = sockets[0]
  socket.onopen()

  await socket.receive({id: 1, cmd: 'ping'})
  assert.equal(socket.sent.length, 0, 'no command before authentication')

  const nonce = 'ab'.repeat(32)
  await socket.receive({type: 'auth-challenge', nonce})
  assert.equal(socket.sent.length, 1)
  assert.equal(socket.sent[0].type, 'hello')
  assert.equal(socket.sent[0].proof, proof('client', nonce))
  assert.equal(JSON.stringify(socket.sent).includes(TOKEN), false)

  await socket.receive({type: 'auth-ok', proof: proof('server', nonce)})
  await socket.receive({id: 2, cmd: 'ping'})
  const response = socket.sent.find((message) => message.id === 2)
  assert.equal(response.ok, true)
  assert.equal(response.result.version, 'test')
})

test('fake server proof is rejected', async () => {
  const {sockets} = loadDebug({
    mdvDebugBridge: true,
    mdvDebugToken: TOKEN,
  })
  const socket = sockets[0]
  socket.onopen()
  const nonce = 'cd'.repeat(32)
  await socket.receive({type: 'auth-challenge', nonce})
  await socket.receive({type: 'auth-ok', proof: '0'.repeat(64)})
  assert.equal(socket.readyState, 3)
  await socket.receive({id: 3, cmd: 'ping'})
  assert.equal(socket.sent.some((message) => message.id === 3), false)
})

test('agent access: status message and expiry', () => {
  const on = loadDebug({
    mdvDebugBridge: true,
    mdvDebugToken: TOKEN,
    mdvDebugExpires: Date.now() + 60000,
  })
  assert.equal(on.sockets.length, 1)
  let status
  assert.equal(on.debug.handleMessage(
    {message: 'debug.status'}, {}, (res) => { status = res }), true)
  assert.equal(status.enabled, true)
  assert.equal(status.authenticated, false)
  assert.ok(status.expiresAt > Date.now())

  const expired = loadDebug({
    mdvDebugBridge: true,
    mdvDebugToken: TOKEN,
    mdvDebugExpires: Date.now() - 1000,
  })
  assert.equal(expired.sockets.length, 0)
})

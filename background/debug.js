md.debug = ({storage}) => {
  var MAX_LOGS = 500
  var DEFAULT_URL = 'ws://127.0.0.1:8765/mdv'
  var logs = []
  var socket = null
  var reconnectTimer = null
  var url = DEFAULT_URL
  // The bridge is a development tool with powerful commands (file probes,
  // tab listing, link clicks). It is therefore OFF by default in every
  // install type and only starts after an explicit opt-in plus a shared
  // token in chrome.storage.local. See tools/README.md.
  var enabled = false
  var token = ''
  var connected = false
  var authenticated = false
  var expectedServerProof = ''
  var expiresAt = 0
  var expiryTimer = null

  var validToken = (value) =>
    typeof value === 'string' && value.length >= 32

  var validUrl = (value) => {
    try {
      var parsed = new URL(String(value || ''))
      return parsed.protocol === 'ws:' &&
        (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' ||
          parsed.hostname === '[::1]') &&
        parsed.pathname === '/mdv' &&
        !parsed.username && !parsed.password &&
        !parsed.search && !parsed.hash
    }
    catch (err) {
      return false
    }
  }

  var updateBadge = () => {
    try {
      if (!chrome.action || !chrome.action.setBadgeText) return
      chrome.action.setBadgeText({text: authenticated ? '●' : enabled ? '○' : ''})
      if (chrome.action.setBadgeBackgroundColor) {
        chrome.action.setBadgeBackgroundColor({color: authenticated ? '#16a34a' : '#d97706'})
      }
    }
    catch (err) {}
  }

  var hex = (buffer) => Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0')).join('')

  var proofFor = async (label, nonce) => {
    var key = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(token),
      {name: 'HMAC', hash: 'SHA-256'}, false, ['sign'])
    var signature = await crypto.subtle.sign(
      'HMAC', key,
      new TextEncoder().encode(label + ':' + nonce + ':' + chrome.runtime.id))
    return hex(signature)
  }

  var proofsEqual = (a, b) => {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
      return false
    }
    var diff = 0
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
    return diff === 0
  }

  var safeData = (data) => {
    if (data === undefined) return null
    try {
      return JSON.parse(JSON.stringify(data))
    }
    catch (err) {
      try { return String(data) }
      catch (e) { return null }
    }
  }

  var sendSocket = (payload, allowUnauthenticated) => {
    if (!socket || socket.readyState !== 1) return false
    if (!authenticated && !allowUnauthenticated) return false
    try {
      socket.send(JSON.stringify(payload))
      return true
    }
    catch (err) {
      return false
    }
  }

  var add = (level, source, message, data) => {
    if (!enabled) return null
    var entry = {
      ts: Date.now(),
      level: String(level || 'info'),
      source: String(source || 'background'),
      message: String(message === undefined ? '' : message),
      data: safeData(data),
    }
    logs.push(entry)
    if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS)
    sendSocket({type: 'log', entry})
    return entry
  }

  var snapshot = () => {
    var manifest = {}
    try { manifest = chrome.runtime.getManifest() } catch (err) {}
    return {
      enabled,
      connected,
      authenticated,
      url,
      manifest: {
        name: manifest.name,
        version: manifest.version,
        update_url: manifest.update_url || null,
      },
      state: safeData(storage.state),
      logs: logs.slice(),
    }
  }

  var fileAccess = () => new Promise((resolve) => {
    try {
      if (!chrome.extension || typeof chrome.extension.isAllowedFileSchemeAccess !== 'function') {
        resolve(null)
        return
      }
      var handled = false
      var done = (allowed) => {
        if (handled) return
        handled = true
        resolve(chrome.runtime.lastError ? null : allowed)
      }
      var result = chrome.extension.isAllowedFileSchemeAccess(done)
      if (result && typeof result.then === 'function') result.then(done, () => done(null))
    }
    catch (err) {
      resolve(null)
    }
  })

  var expired = () => expiresAt > 0 && Date.now() > expiresAt

  var handleCommand = async (cmd, args) => {
    if (expired()) {
      configure({})
      throw new Error('agent access expired')
    }
    args = args || {}
    if (cmd === 'ping') {
      return {pong: Date.now(), version: chrome.runtime.getManifest().version}
    }
    if (cmd === 'getState') return snapshot()
    if (cmd === 'getLogs') return {logs: logs.slice()}
    if (cmd === 'clearLogs') {
      logs = []
      return {ok: true}
    }
    if (cmd === 'tabs') {
      var tabs = await chrome.tabs.query({})
      return {
        tabs: tabs.map((t) => ({
          id: t.id,
          windowId: t.windowId,
          active: !!t.active,
          url: t.url || null,
          title: t.title || null,
          status: t.status || null,
        })),
      }
    }
    if (cmd === 'reloadTab') {
      if (!args.tabId) throw new Error('tabId required')
      await chrome.tabs.reload(args.tabId, {bypassCache: !!args.bypassCache})
      add('info', 'debug', 'reloadTab', {tabId: args.tabId})
      return {ok: true}
    }
    if (cmd === 'fileAccess') {
      return {allowed: await fileAccess()}
    }
    if (cmd === 'probeFile') {
      if (!args.url) throw new Error('url required')
      var res = await fetch(args.url, {cache: 'no-store'})
      var body = await res.text()
      return {ok: res.ok, status: res.status, length: body.length, head: body.slice(0, 200)}
    }
    if (cmd === 'clickLink') {
      if (!args.tabId || !args.href) throw new Error('tabId and href required')
      var clickRes = await chrome.scripting.executeScript({
        target: {tabId: args.tabId},
        args: [args.href],
        func: (href) => {
          var links = Array.from(document.querySelectorAll('#_html a[href]'))
          var a = links.find((el) => el.getAttribute('href') === href) ||
            links.find((el) => (el.getAttribute('href') || '').indexOf(href) !== -1)
          if (!a) return {clicked: false, count: links.length}
          a.click()
          return {clicked: true, href: a.getAttribute('href'), text: a.textContent}
        }
      })
      return {result: clickRes && clickRes[0] ? clickRes[0].result : null}
    }
    if (cmd === 'domProbe') {
      if (!args.tabId) throw new Error('tabId required')
      var probeRes = await chrome.scripting.executeScript({
        target: {tabId: args.tabId},
        func: () => {
          var colorNodes = Array.from(document.querySelectorAll('#_html .mdv-color-word, #_link-preview .mdv-color-word'))
          var colorWords = colorNodes.slice(0, 24).map((n) => {
            var cs = getComputedStyle(n)
            var sw = getComputedStyle(n, '::before')
            return {
              text: n.textContent,
              key: n.getAttribute('data-mdv-color'),
              color: cs.color,
              weight: cs.fontWeight,
              swatch: sw.backgroundColor,
              ring: sw.borderColor,
            }
          })
          var colorInfo = {colorCount: colorNodes.length, colorWords: colorWords}
          var el = document.querySelector('#_link-preview')
          if (!el) return Object.assign({preview: null}, colorInfo)
          var r = el.getBoundingClientRect()
          var codebox = el.querySelector('.mdv-preview-codebox')
          var path = el.querySelector('.mdv-preview-path')
          var code = el.querySelector('.mdv-preview-code')
          var head = el.querySelector('.mdv-preview-head')
          return Object.assign(colorInfo, {
            preview: {
              className: el.className,
              width: r.width, height: r.height, left: r.left, top: r.top,
              scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
              scrollHeight: el.scrollHeight, clientHeight: el.clientHeight,
              overflowX: getComputedStyle(el).overflowX,
            },
            head: head ? {height: head.getBoundingClientRect().height, text: head.textContent} : null,
            path: path ? {text: path.textContent, href: path.getAttribute('href')} : null,
            codebox: codebox ? (() => {
              var cr = codebox.getBoundingClientRect()
              return {
                width: cr.width, height: cr.height,
                scrollWidth: codebox.scrollWidth, clientWidth: codebox.clientWidth,
              }
            })() : null,
            code: code ? {
              scrollWidth: code.scrollWidth, clientWidth: code.clientWidth,
              scrollHeight: code.scrollHeight, clientHeight: code.clientHeight,
            } : null,
          })
        }
      })
      return {result: probeRes && probeRes[0] ? probeRes[0].result : null}
    }
    if (cmd === 'log') {
      add(args.level || 'info', args.source || 'debug', args.message || '', args.data)
      return {ok: true}
    }
    throw new Error('unknown command: ' + cmd)
  }

  var disconnect = () => {
    authenticated = false
    connected = false
    expectedServerProof = ''
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (socket) {
      var old = socket
      socket = null
      try { old.close() } catch (err) {}
    }
  }

  var connect = () => {
    if (!enabled || !validToken(token) || !validUrl(url) || socket) return
    try {
      socket = new WebSocket(url)
    }
    catch (err) {
      socket = null
      scheduleReconnect()
      return
    }
    var current = socket
    socket.onopen = () => {
      // Wait for the server challenge. Nothing is sent yet, so a fake
      // local server learns neither the token nor any log/state data.
      connected = true
    }
    socket.onmessage = async (event) => {
      if (socket !== current) return
      var msg
      try { msg = JSON.parse(event.data) }
      catch (err) { return }
      if (!msg) return

      if (!authenticated) {
        if (msg.type === 'auth-challenge' &&
            typeof msg.nonce === 'string' && /^[0-9a-f]{64}$/.test(msg.nonce)) {
          try {
            expectedServerProof = await proofFor('server', msg.nonce)
            var clientProof = await proofFor('client', msg.nonce)
            sendSocket({
              type: 'hello',
              version: chrome.runtime.getManifest().version,
              extensionId: chrome.runtime.id,
              proof: clientProof,
            }, true)
          }
          catch (err) {
            disconnect()
            scheduleReconnect()
          }
        }
        else if (msg.type === 'auth-ok' &&
            proofsEqual(msg.proof, expectedServerProof)) {
          // Mutual authentication: only a server that knows the token
          // can produce this proof, so commands are accepted from here.
          authenticated = true
          expectedServerProof = ''
          add('info', 'debug', 'bridge connected', {url})
          updateBadge()
        }
        else if (msg.type === 'auth-ok') {
          disconnect()
          scheduleReconnect()
        }
        // Anything else before authentication is ignored.
        return
      }

      if (!msg.id) return
      try {
        var result = await handleCommand(msg.cmd, msg.args)
        sendSocket({id: msg.id, ok: true, result})
      }
      catch (err) {
        sendSocket({id: msg.id, ok: false, error: err && err.message ? err.message : String(err)})
      }
    }
    socket.onclose = () => {
      if (socket !== current) return
      var wasAuthenticated = authenticated
      authenticated = false
      connected = false
      expectedServerProof = ''
      socket = null
      updateBadge()
      if (wasAuthenticated) add('warn', 'debug', 'bridge disconnected', {url})
      scheduleReconnect()
    }
    socket.onerror = () => {
      // onclose handles reconnect; avoid log spam here.
    }
  }

  var scheduleReconnect = () => {
    if (!enabled || !validToken(token) || !validUrl(url) || reconnectTimer) return
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, 3000)
  }

  var handleMessage = (req, sender, sendResponse) => {
    if (req && req.message === 'debug.status') {
      try {
        sendResponse({
          enabled, connected, authenticated,
          expiresAt: expiresAt || null,
        })
      } catch (err) {}
      return true
    }
    if (!req || req.message !== 'debug.log') return false
    if (!enabled) {
      try { sendResponse({ok: false, error: 'debug bridge disabled'}) } catch (err) {}
      return true
    }
    add(req.level || 'info', req.source || 'content', req.text || '', req.data)
    try { sendResponse({ok: true}) } catch (err) {}
    return true
  }

  self.addEventListener('error', (event) => {
    add('error', 'service-worker', event.message || 'error', {
      filename: event.filename || null,
      lineno: event.lineno || null,
      colno: event.colno || null,
    })
  })
  self.addEventListener('unhandledrejection', (event) => {
    add('error', 'service-worker', 'unhandledrejection', String(event.reason))
  })

  var scheduleExpiry = () => {
    if (expiryTimer) clearTimeout(expiryTimer)
    expiryTimer = null
    if (!enabled || !expiresAt) return
    expiryTimer = setTimeout(() => {
      expiryTimer = null
      // Automatic end of agent access: disconnect, clear badge and
      // delete token/opt-in from storage.
      configure({})
      try {
        chrome.storage.local.remove(
          ['mdvDebugBridge', 'mdvDebugToken', 'mdvDebugExpires'])
      } catch (err) {}
    }, Math.max(0, expiresAt - Date.now()))
  }

  var configure = (cfg) => {
    cfg = cfg || {}
    expiresAt = typeof cfg.mdvDebugExpires === 'number' ? cfg.mdvDebugExpires : 0
    var nextEnabled = cfg.mdvDebugBridge === true && validToken(cfg.mdvDebugToken) &&
      !expired()
    var nextUrl = cfg.mdvDebugUrl === undefined ? DEFAULT_URL : String(cfg.mdvDebugUrl)
    if (!validUrl(nextUrl)) nextEnabled = false
    var changed = nextEnabled !== enabled ||
      (cfg.mdvDebugToken || '') !== token || nextUrl !== url
    enabled = nextEnabled
    token = validToken(cfg.mdvDebugToken) ? cfg.mdvDebugToken : ''
    url = validUrl(nextUrl) ? nextUrl : DEFAULT_URL
    if (!enabled) {
      disconnect()
      logs = []
      updateBadge()
      scheduleExpiry()
      return
    }
    updateBadge()
    scheduleExpiry()
    if (changed && socket) disconnect()
    connect()
  }

  try {
    chrome.storage.local.get(
      ['mdvDebugBridge', 'mdvDebugToken', 'mdvDebugUrl', 'mdvDebugExpires'],
      (cfg) => {
        if (chrome.runtime.lastError) return
        configure(cfg)
      })
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return
      if (!changes.mdvDebugBridge && !changes.mdvDebugToken &&
          !changes.mdvDebugUrl && !changes.mdvDebugExpires) return
      chrome.storage.local.get(
        ['mdvDebugBridge', 'mdvDebugToken', 'mdvDebugUrl', 'mdvDebugExpires'],
        (cfg) => {
          if (!chrome.runtime.lastError) configure(cfg)
        })
    })
  }
  catch (err) {
    // Storage unavailable: stay disabled.
    enabled = false
    token = ''
  }

  return {log: add, handleMessage, getLogs: () => logs.slice(), snapshot}
}

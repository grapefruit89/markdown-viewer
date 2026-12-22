md.debug = ({storage}) => {
  var MAX_LOGS = 500
  var logs = []
  var socket = null
  var reconnectTimer = null
  var url = 'ws://127.0.0.1:8765/mdv'
  var enabled = false
  var connected = false

  try {
    // Only auto-enable in unpacked/dev installs (no Chrome Web Store update URL).
    enabled = !chrome.runtime.getManifest().update_url
  }
  catch (err) {
    enabled = false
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

  var sendSocket = (payload) => {
    if (!socket || socket.readyState !== 1) return false
    try {
      socket.send(JSON.stringify(payload))
      return true
    }
    catch (err) {
      return false
    }
  }

  var add = (level, source, message, data) => {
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
      connected,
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

  var handleCommand = async (cmd, args) => {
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

  var connect = () => {
    if (!enabled || socket) return
    try {
      socket = new WebSocket(url)
    }
    catch (err) {
      socket = null
      scheduleReconnect()
      return
    }
    socket.onopen = () => {
      connected = true
      sendSocket({
        type: 'hello',
        version: chrome.runtime.getManifest().version,
        extensionId: chrome.runtime.id,
      })
      add('info', 'debug', 'bridge connected', {url})
    }
    socket.onmessage = async (event) => {
      var msg
      try { msg = JSON.parse(event.data) }
      catch (err) { return }
      if (!msg || !msg.id) return
      try {
        var result = await handleCommand(msg.cmd, msg.args)
        sendSocket({id: msg.id, ok: true, result})
      }
      catch (err) {
        sendSocket({id: msg.id, ok: false, error: err && err.message ? err.message : String(err)})
      }
    }
    socket.onclose = () => {
      var wasConnected = connected
      connected = false
      socket = null
      if (wasConnected) add('warn', 'debug', 'bridge disconnected', {url})
      scheduleReconnect()
    }
    socket.onerror = () => {
      // onclose handles reconnect; avoid log spam here.
    }
  }

  var scheduleReconnect = () => {
    if (!enabled || reconnectTimer) return
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, 3000)
  }

  var handleMessage = (req, sender, sendResponse) => {
    if (!req || req.message !== 'debug.log') return false
    add(req.level || 'info', req.source || 'content', req.message || '', req.data)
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

  try {
    chrome.storage.local.get({mdvDebugBridge: enabled, mdvDebugUrl: url}, (cfg) => {
      if (chrome.runtime.lastError) return
      enabled = cfg.mdvDebugBridge !== false
      if (cfg.mdvDebugUrl) url = String(cfg.mdvDebugUrl)
      if (enabled) connect()
    })
  }
  catch (err) {
    // storage unavailable; keep disabled
  }

  return {log: add, handleMessage, getLogs: () => logs.slice(), snapshot}
}

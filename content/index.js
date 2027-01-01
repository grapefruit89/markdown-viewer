
var $ = document.querySelector.bind(document)
var format = mdvFormatForUrl(location.href) || {kind: 'markdown', language: 'markdown'}

var runtimeAlive = () => {
  try {
    return typeof chrome !== 'undefined' && !!chrome.runtime && !!chrome.runtime.id
  }
  catch (err) {
    return false
  }
}

var extensionUrlCache = {}
var extensionUrl = (path) => {
  if (extensionUrlCache[path]) return extensionUrlCache[path]
  if (!runtimeAlive()) return ''
  try {
    var url = chrome.runtime.getURL(path)
    extensionUrlCache[path] = url
    return url
  }
  catch (err) {
    return ''
  }
}

var sendRuntimeMessage = (message, callback) => {
  if (!runtimeAlive()) {
    if (callback) {
      try { callback(undefined, new Error('Extension context invalidated')) } catch (err) {}
    }
    return false
  }
  try {
    chrome.runtime.sendMessage(message, (res) => {
      var err = null
      try { err = chrome.runtime.lastError || null } catch (e) { err = e }
      if (callback) callback(res, err)
    })
    return true
  }
  catch (err) {
    if (callback) {
      try { callback(undefined, err) } catch (e) {}
    }
    return false
  }
}

// Debug logging is opt-in only (see tools/README.md). The content script
// only ever learns the boolean flag, never the bridge token, and there is
// deliberately no window.postMessage debug interface for web pages.
var debugBridgeEnabled = false

var debugLog = (level, message, data) => {
  if (!debugBridgeEnabled) return
  try {
    sendRuntimeMessage({
      message: 'debug.log',
      level: level || 'info',
      source: 'content',
      text: String(message === undefined ? '' : message),
      data: data === undefined ? null : data,
    })
  }
  catch (err) {}
}

try {
  chrome.storage.local.get(['mdvDebugBridge'], (cfg) => {
    debugBridgeEnabled = !chrome.runtime.lastError &&
      !!cfg && cfg.mdvDebugBridge === true
  })
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.mdvDebugBridge) {
      debugBridgeEnabled = changes.mdvDebugBridge.newValue === true
    }
  })
}
catch (err) {
  debugBridgeEnabled = false
}

window.addEventListener('error', (event) => {
  debugLog('error', event.message || 'error', {
    filename: event.filename || null,
    lineno: event.lineno || null,
    colno: event.colno || null,
  })
})
window.addEventListener('unhandledrejection', (event) => {
  debugLog('error', 'unhandledrejection', {reason: String(event.reason)})
})

// Inline SVG/MathML stay forbidden by decision (#27): documents use
// images instead; this avoids a large sanitizer surface.
var SANITIZE_CONFIG = {
  ALLOWED_TAGS: [
    'a', 'abbr', 'article', 'aside', 'b', 'blockquote', 'br', 'caption', 'code',
    'col', 'colgroup', 'dd', 'del', 'details', 'div', 'dl', 'dt', 'em',
    'figcaption', 'figure', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'header', 'hr', 'i', 'img', 'input', 'ins', 'kbd', 'li', 'main', 'mark',
    'nav', 'ol', 'p', 'picture', 'pre', 'q', 's', 'samp', 'section', 'small', 'source', 'span',
    'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th',
    'thead', 'time', 'tr', 'u', 'ul', 'var', 'wbr',
  ],
  ALLOWED_ATTR: [
    'alt', 'aria-hidden', 'checked', 'cite', 'class', 'colspan', 'datetime',
    'align', 'decoding', 'disabled', 'height', 'href', 'id', 'loading', 'name', 'open', 'rel',
    'dir', 'label', 'lang', 'reversed', 'role', 'rowspan', 'scope', 'sizes', 'src',
    'target', 'value', 'width',
    'srcset', 'start', 'title', 'type',
  ],
  ALLOW_ARIA_ATTR: true,
  ALLOW_DATA_ATTR: false,
  FORBID_TAGS: [
    'base', 'button', 'embed', 'form', 'frame', 'frameset', 'iframe', 'link',
    'math', 'meta', 'noscript', 'object', 'option', 'script', 'select', 'style',
    'svg', 'template', 'textarea',
  ],
  FORBID_ATTR: ['action', 'background', 'formaction', 'poster', 'srcdoc', 'style'],
  FORBID_CONTENTS: [
    'embed', 'iframe', 'math', 'noscript', 'object', 'script', 'style', 'svg',
    'template',
  ],
  KEEP_CONTENT: true,
  ALLOW_UNKNOWN_PROTOCOLS: false,
  // DOMPurify's default URI allowlist plus file: — this is a local
  // file viewer, and preview rewriting produces absolute file: URLs
  // that must survive sanitizing (issue #33). javascript:, data: and
  // every other scheme stay blocked.
  ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|file|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
}

var RESERVED_VIEWER_IDS = [
  '_html', '_markdown', '_toc', '_toc-toolbar', '_raw-toggle', '_viewer-settings',
  '_theme', '_prism',
]

var removeReservedNames = (node) => {
  if (!node || typeof node.getAttribute !== 'function') return
  if (RESERVED_VIEWER_IDS.indexOf(node.getAttribute('id')) !== -1) {
    node.removeAttribute('id')
  }
  if (RESERVED_VIEWER_IDS.indexOf(node.getAttribute('name')) !== -1) {
    node.removeAttribute('name')
  }
}

if (typeof DOMPurify !== 'undefined' && typeof DOMPurify.addHook === 'function') {
  DOMPurify.addHook('afterSanitizeAttributes', removeReservedNames)
}

var originalBody = null
var originalTitle = ''
var faviconLink = null
var viewerMounted = false

var restoreVisibility = () => {
  document.documentElement.style.visibility = ''
  var pre = document.querySelector('pre')
  if (pre) {
    pre.style.visibility = ''
    pre.style.display = ''
  }
}

var restoreOriginalPage = () => {
  if (state.reload && state.reload.interval) {
    clearInterval(state.reload.interval)
    state.reload.interval = null
  }
  if (faviconLink && faviconLink.parentNode) {
    faviconLink.parentNode.removeChild(faviconLink)
  }
  if (viewerMounted) {
    try {
      m.mount(document.body, null)
    }
    catch (err) {}
  }
  if (originalBody) {
    document.documentElement.replaceChild(originalBody, document.body)
    originalBody = null
  }
  if (originalTitle) document.title = originalTitle
  viewerMounted = false
  restoreVisibility()
}

var sanitizeHtml = (html) => {
  var source = html == null ? '' : String(html)
  if (typeof DOMPurify === 'undefined' || typeof DOMPurify.sanitize !== 'function') {
    return _escape(source)
  }
  // markdown-it emits table alignment as style="text-align:…"; style is
  // forbidden, so convert it to the align attribute first (#27).
  // Reserved viewer IDs cannot be spoofed by documents (#37)
  source = source.replace(/\bid="(_html|_toc|_toc-toolbar|_raw-toggle|_meta|_link-preview|_toolbar|_progress)"/g,
    'id="mdv-doc-$1"')
  source = source.replace(/<(th|td)([^>]*) style="text-align:(left|center|right)"/g,
    '<$1$2 align="$3"')
  try {
    return DOMPurify.sanitize(source, SANITIZE_CONFIG)
  }
  catch (err) {
    return _escape(source)
  }
}

var state = {
  theme: 'md-reader',
  colorMode: args.colorMode || 'auto',
  raw: args.raw,
  content: {
    autoreload: true,
    syntax: true,
    toc: true,
  },
  icon: args.icon,
  html: '',
  markdown: '',
  toc: '',
  meta: null,
  metaRaw: '',
  format,
  reload: {
    interval: null,
    ms: 500,
    md: false,
  },
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.message === 'reload') {
    location.reload()
  }
  else if (req.message === 'colorMode') {
    state.colorMode = req.colorMode
    m.redraw()
  }
  else if (req.message === 'raw') {
    state.raw = req.raw
    state.reload.md = true
    m.redraw()
  }
  else if (req.message === 'autoreload') {
    clearInterval(state.reload.interval)
  }
})

var colorMedia = window.matchMedia('(prefers-color-scheme: dark)')
var onColorSchemeChange = () => {
  if ((state.colorMode || 'auto') === 'auto' && state.html) {
    m.redraw()
  }
}
if (colorMedia.addEventListener) colorMedia.addEventListener('change', onColorSchemeChange)
else if (colorMedia.addListener) colorMedia.addListener(onColorSchemeChange)

var setColorMode = (mode) => {
  state.colorMode = mode
  m.redraw()
  sendRuntimeMessage({message: 'popup.colorMode', colorMode: mode})
}

var SVG_SUN = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>'
var SVG_MOON = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9"></path><path d="M20 3v4"></path><path d="M22 5h-4"></path></svg>'
var SVG_SETTINGS = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="21" x2="14" y1="4" y2="4"></line><line x1="10" x2="3" y1="4" y2="4"></line><line x1="21" x2="12" y1="12" y2="12"></line><line x1="8" x2="3" y1="12" y2="12"></line><line x1="21" x2="16" y1="20" y2="20"></line><line x1="12" x2="3" y1="20" y2="20"></line><line x1="14" x2="14" y1="2" y2="6"></line><line x1="8" x2="8" y1="10" y2="14"></line><line x1="16" x2="16" y1="18" y2="22"></line></svg>'

var resolvedColor = () =>
  state.colorMode === 'light' || state.colorMode === 'dark'
    ? state.colorMode
    : (colorMedia.matches ? 'dark' : 'light')

var renderToolbar = () => {
  var nextMode = resolvedColor() === 'dark' ? 'light' : 'dark'
  var nextLabel = nextMode === 'light' ? 'Zu hellem Design wechseln' : 'Zu dunklem Design wechseln'
  return m('#_toc-toolbar', {role: 'toolbar', 'aria-label': 'Darstellung'},
    m('button', {
      type: 'button',
      class: 'mdv-icon-btn',
      title: nextLabel,
      'aria-label': nextLabel,
      onclick: () => setColorMode(nextMode)
    }, m.trust(nextMode === 'light' ? SVG_SUN : SVG_MOON)),
    m('button', {
      type: 'button',
      class: 'mdv-icon-btn',
      title: 'Einstellungen',
      'aria-label': 'Einstellungen',
      popovertarget: '_viewer-settings'
    }, m.trust(SVG_SETTINGS))
  )
}

var renderSettings = () =>
  m('div#_viewer-settings', {popover: 'auto'},
    m('.mdv-settings-head',
      m('strong', 'Einstellungen'),
      m('button.mdv-settings-close', {
        type: 'button',
        autofocus: 'autofocus',
        popovertarget: '_viewer-settings',
        popovertargetaction: 'hide',
        title: 'Schließen',
        'aria-label': 'Einstellungen schließen'
      }, '×')
    ),
    m('p.mdv-settings-note', 'Darstellung und Inhaltsfunktionen sind fest eingestellt.'),
    m('.mdv-settings-footer',
      m('button.mdv-settings-btn', {
        type: 'button',
        onclick: () => sendRuntimeMessage({message: 'popup.advanced'})
      }, 'Optionen')
    )
  )

var COLOR_PALETTE = {
  // [light text, dark text, true swatch color]
  'schwarz': ['#111827', '#e5e7eb', '#111111'],
  'grau': ['#5f6b7a', '#b0b8c4', '#808080'],
  'dunkelgrau': ['#374151', '#9ca3af', '#4b5563'],
  'hellgrau': ['#6b7280', '#d1d5db', '#d1d5db'],
  'anthrazit': ['#374151', '#cbd5e1', '#2f3640'],
  'weiss': ['#5b6472', '#f8fafc', '#ffffff'],
  'knochenweiss': ['#8a7a5c', '#efe6d0', '#e8dcc4'],
  'silk white': ['#7b8794', '#f1f5f9', '#f1f3f5'],
  'milky white': ['#7b8794', '#f5f3ec', '#f3f0e8'],
  'silber': ['#64748b', '#d1d5db', '#c0c0c0'],
  'gold': ['#8a6d1a', '#fbbf24', '#d4af37'],
  'gelb': ['#8a6d1a', '#fde047', '#facc15'],
  'orange': ['#b45309', '#fb923c', '#f97316'],
  'rot': ['#b91c1c', '#f87171', '#dc2626'],
  'dunkelrot': ['#7f1d1d', '#fca5a5', '#7f1d1d'],
  'hellrot': ['#dc2626', '#fecaca', '#f87171'],
  'rosa': ['#be185d', '#f472b6', '#f472b6'],
  'pink': ['#be185d', '#f472b6', '#ec4899'],
  'magenta': ['#a21caf', '#e879f9', '#d946ef'],
  'lila': ['#7c3aed', '#c4b5fd', '#a855f7'],
  'violett': ['#7c3aed', '#c4b5fd', '#8b5cf6'],
  'dunkelviolett': ['#5b21b6', '#ddd6fe', '#5b21b6'],
  'blau': ['#1d4ed8', '#60a5fa', '#3b82f6'],
  'dunkelblau': ['#1e3a8a', '#93c5fd', '#1e3a8a'],
  'hellblau': ['#0284c7', '#7dd3fc', '#7dd3fc'],
  'himmelblau': ['#0284c7', '#7dd3fc', '#38bdf8'],
  'marineblau': ['#1e3a8a', '#93c5fd', '#172554'],
  'türkis': ['#0e7490', '#22d3ee', '#14b8a6'],
  'cyan': ['#0e7490', '#22d3ee', '#06b6d4'],
  'petrol': ['#0f766e', '#2dd4bf', '#115e59'],
  'grün': ['#15803d', '#4ade80', '#22c55e'],
  'dunkelgrün': ['#166534', '#86efac', '#166534'],
  'hellgrün': ['#4d7c0f', '#bef264', '#86efac'],
  'oliv': ['#4d7c0f', '#a3e635', '#6b7f2a'],
  'braun': ['#92400e', '#d6a77a', '#8b5a2b'],
  'dunkelbraun': ['#78350f', '#d6a77a', '#5c3a21'],
  'hellbraun': ['#92400e', '#e0b084', '#c89b6a'],
  'beige': ['#8a7654', '#e6d5b8', '#d8c3a5'],
  'creme': ['#8a7654', '#f0e2c4', '#f5ecd7'],
  'elfenbein': ['#8a7654', '#f0e2c4', '#f3ead3'],
}
COLOR_PALETTE.black = COLOR_PALETTE.schwarz
COLOR_PALETTE.white = COLOR_PALETTE.weiss
COLOR_PALETTE.grey = COLOR_PALETTE.grau
COLOR_PALETTE.gray = COLOR_PALETTE.grau
COLOR_PALETTE.green = COLOR_PALETTE.grün
COLOR_PALETTE.red = COLOR_PALETTE.rot
COLOR_PALETTE.yellow = COLOR_PALETTE.gelb
COLOR_PALETTE.blue = COLOR_PALETTE.blau
COLOR_PALETTE.brown = COLOR_PALETTE.braun
COLOR_PALETTE.purple = COLOR_PALETTE.violett
COLOR_PALETTE.violet = COLOR_PALETTE.violett
COLOR_PALETTE.silver = COLOR_PALETTE.silber
COLOR_PALETTE.turquoise = COLOR_PALETTE.türkis
COLOR_PALETTE.teal = COLOR_PALETTE.petrol
COLOR_PALETTE.cream = COLOR_PALETTE.creme
COLOR_PALETTE.ivory = COLOR_PALETTE.elfenbein
COLOR_PALETTE['schwarz matt'] = COLOR_PALETTE.schwarz
COLOR_PALETTE['orange matt'] = COLOR_PALETTE.orange
COLOR_PALETTE['matte black'] = COLOR_PALETTE.schwarz
COLOR_PALETTE['matte white'] = COLOR_PALETTE.weiss
COLOR_PALETTE['matte orange'] = COLOR_PALETTE.orange
COLOR_PALETTE['dark black'] = COLOR_PALETTE.schwarz
COLOR_PALETTE['bone white'] = COLOR_PALETTE.knochenweiss
COLOR_PALETTE['silbern'] = COLOR_PALETTE.silber
COLOR_PALETTE['golden'] = COLOR_PALETTE.gold

var COLOR_TERMS = [
  'schwarz matt', 'orange matt',
  'matte black', 'matte white', 'matte orange',
  'silk white', 'bone white', 'milky white', 'dark black',
  'knochenweiß', 'knochenweiss',
  'dunkelblau', 'hellblau', 'himmelblau', 'marineblau',
  'dunkelgrün', 'hellgrün', 'dunkelgrau', 'hellgrau',
  'dunkelrot', 'hellrot', 'dunkelbraun', 'hellbraun', 'dunkelviolett',
  'schwarz', 'weiss', 'weiß', 'grau', 'anthrazit', 'silber', 'silbern',
  'gold', 'golden', 'gelb', 'orange', 'rot', 'rosa', 'pink', 'magenta',
  'lila', 'violett', 'blau', 'türkis', 'cyan', 'petrol', 'grün', 'oliv',
  'braun', 'beige', 'creme', 'elfenbein',
  'black', 'white', 'grey', 'gray', 'green', 'red', 'yellow', 'blue',
  'brown', 'purple', 'violet', 'silver', 'turquoise', 'teal', 'cream', 'ivory',
]

var COLOR_RE = (() => {
  var terms = Array.from(new Set(COLOR_TERMS.map((term) => term.toLowerCase())))
    .sort((a, b) => b.length - a.length)
  var pattern = terms.map((term) =>
    term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  ).join('|')
  return new RegExp('(?<![\\p{L}\\p{N}_])(' + pattern + ')(?:e|en|em|er|es|n)?(?![\\p{L}\\p{N}_])', 'giu')
})()

var normalizeColorText = (text) => String(text || '')
  .toLowerCase()
  .replace(/ß/g, 'ss')
  .replace(/\s+/g, ' ')
  .trim()

var colorKeyForMatch = (text) => {
  var key = normalizeColorText(text)
  if (COLOR_PALETTE[key]) return key
  var stems = [
    key.replace(/(?:en|em|er|es|e)$/, ''),
    key.replace(/n$/, ''),
  ]
  for (var i = 0; i < stems.length; i++) {
    if (stems[i] && COLOR_PALETTE[stems[i]]) return stems[i]
  }
  return ''
}

var colorizeTextNode = (node) => {
  var text = node.nodeValue
  if (!text || !/\p{L}/u.test(text)) return
  var parent = node.parentElement
  if (!parent) return
  if (parent.closest('code, pre, script, style, textarea, kbd, samp, .mdv-color-word')) return
  COLOR_RE.lastIndex = 0
  var match
  var last = 0
  var frag = null
  while ((match = COLOR_RE.exec(text))) {
    var key = colorKeyForMatch(match[0])
    if (!key) continue
    if (!frag) frag = document.createDocumentFragment()
    if (match.index > last) frag.appendChild(document.createTextNode(text.slice(last, match.index)))
    var palette = COLOR_PALETTE[key]
    var span = document.createElement('span')
    span.className = 'mdv-color-word'
    span.setAttribute('data-mdv-color', key)
    span.style.setProperty('--mdv-cw-light', palette[0])
    span.style.setProperty('--mdv-cw-dark', palette[1])
    span.textContent = match[0]
    frag.appendChild(span)
    last = match.index + match[0].length
  }
  if (!frag) return
  if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)))
  node.parentNode.replaceChild(frag, node)
}

var colorizeElement = (root) => {
  if (!root) return
  var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  var nodes = []
  var node
  while ((node = walker.nextNode())) nodes.push(node)
  for (var i = 0; i < nodes.length; i++) colorizeTextNode(nodes[i])
}

var colorizeColors = (root) => {
  if (!root) return
  var tables = root.querySelectorAll('table')
  for (var t = 0; t < tables.length; t++) {
    var table = tables[t]
    var headerRow = table.querySelector('thead tr') || table.querySelector('tr')
    if (!headerRow) continue
    var headers = Array.from(headerRow.children)
    var colorIndex = -1
    for (var h = 0; h < headers.length; h++) {
      if (/farbe/i.test(headers[h].textContent || '')) {
        colorIndex = h
        break
      }
    }
    if (colorIndex < 0) continue
    var rows = table.querySelectorAll('tbody tr')
    if (!rows.length) {
      rows = Array.from(table.querySelectorAll('tr')).filter((tr) => tr !== headerRow)
    }
    for (var r = 0; r < rows.length; r++) {
      var cell = rows[r].children[colorIndex]
      if (cell) colorizeElement(cell)
    }
  }
}

var linkifyTextNode = (node) => {
  var text = node.nodeValue
  if (!text || (text.indexOf('/') === -1 && text.indexOf('~') === -1)) return
  var parent = node.parentElement
  if (!parent) return
  if (parent.closest('a, code, kbd, samp, pre, script, style, textarea, button, .mdv-path-link, .mdv-meta-raw')) return
  var found = mdvFindSystemPaths(text, mdvHomeDirFromUrl(location.href))
  if (!found.length) return
  var frag = document.createDocumentFragment()
  var last = 0
  found.forEach((item) => {
    if (item.start > last) frag.appendChild(document.createTextNode(text.slice(last, item.start)))
    var a = document.createElement('a')
    a.className = 'mdv-path-link'
    a.href = item.href
    a.setAttribute('data-path', item.resolved)
    a.setAttribute('title', 'Im Dateimanager öffnen')
    a.textContent = item.path
    frag.appendChild(a)
    last = item.end
  })
  if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)))
  node.parentNode.replaceChild(frag, node)
}

var linkifySystemPaths = (root) => {
  if (!root) return
  var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  var nodes = []
  var node
  while ((node = walker.nextNode())) nodes.push(node)
  for (var i = 0; i < nodes.length; i++) linkifyTextNode(nodes[i])
}

var CALLOUT_ICONS = {
  abstract: '◆', summary: '◆', info: 'ℹ', note: '✎', warning: '⚠',
  todo: '☐', tip: '✦', example: '▤', danger: '⚡', bug: '⚑',
  success: '✓', question: '?', quote: '❝', important: '★', caution: '⛔',
}
var CALLOUT_LABELS = {
  abstract: 'Abstract', summary: 'Zusammenfassung', info: 'Info', note: 'Notiz',
  warning: 'Warnung', todo: 'Offen', tip: 'Tipp', example: 'Beispiel',
  danger: 'Achtung', bug: 'Bug', success: 'Erfolg', question: 'Frage', quote: 'Zitat',
  important: 'Wichtig', caution: 'Vorsicht',
}
// GitHub alerts and Obsidian aliases map to a canonical callout type
// for icon, label and color (issue #41).
var CALLOUT_ALIASES = {
  tldr: 'abstract', hint: 'tip', important: 'important', caution: 'caution',
  check: 'success', done: 'success', failure: 'danger', fail: 'danger',
  missing: 'danger', error: 'danger', cite: 'quote', faq: 'question',
  help: 'question', attention: 'warning',
}

var renderCallouts = (root) => {
  if (!root) return
  Array.from(root.querySelectorAll('blockquote')).forEach((quote) => {
    if (quote.classList.contains('mdv-callout')) return
    var first = quote.firstElementChild
    if (!first || first.tagName !== 'P') return
    var html = first.innerHTML
    var match = /^\[!([A-Za-z0-9_-]+)\]([+-]?)\s*(.*?)(?:<br\s*\/?>|$)/is.exec(html)
    if (!match) return
    var rawType = match[1].toLowerCase()
    var type = CALLOUT_ALIASES[rawType] || rawType
    var marker = match[2]
    var titleHtml = match[3].trim()
    var title = titleHtml.replace(/<[^>]+>/g, '').trim() || CALLOUT_LABELS[type] || type
    var rest = html.slice(match[0].length)
    if (rest) first.innerHTML = rest
    else first.remove()
    var collapsible = marker === '-' || marker === '+'
    var container = document.createElement(collapsible ? 'details' : 'div')
    container.className = 'mdv-callout mdv-callout-' + type
    if (collapsible && marker !== '-') container.open = true
    var head = document.createElement(collapsible ? 'summary' : 'div')
    head.className = 'mdv-callout-title'
    var icon = document.createElement('span')
    icon.className = 'mdv-callout-icon'
    icon.setAttribute('aria-hidden', 'true')
    icon.textContent = CALLOUT_ICONS[type] || '◆'
    var label = document.createElement('span')
    label.className = 'mdv-callout-label'
    if (titleHtml && title !== (CALLOUT_LABELS[type] || type)) label.innerHTML = titleHtml
    else label.textContent = title
    head.appendChild(icon)
    head.appendChild(label)
    var content = document.createElement('div')
    content.className = 'mdv-callout-content'
    while (quote.firstChild) content.appendChild(quote.firstChild)
    container.appendChild(head)
    container.appendChild(content)
    quote.parentNode.replaceChild(container, quote)
  })
}

var markCopyableCodes = (root) => {
  if (!root) return
  Array.from(root.querySelectorAll('code')).forEach((code) => {
    if (code.closest('pre, .mdv-meta-raw, a')) return
    if (code.classList.contains('mdv-copyable')) return
    code.classList.add('mdv-copyable')
    code.setAttribute('title', 'Alt+Klick oder Enter: kopieren')
    code.setAttribute('tabindex', '0')
    code.setAttribute('role', 'button')
    code.setAttribute('aria-label', 'Code kopieren: ' + (code.textContent || '').slice(0, 60))
  })
}

var markCodeBlockCopyButtons = (root) => {
  if (!root) return
  Array.from(root.querySelectorAll('pre > code')).forEach((code) => {
    var pre = code.parentElement
    if (!pre || pre.querySelector(':scope > .mdv-code-copy-btn')) return
    pre.classList.add('mdv-code-block')
    var btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'mdv-code-copy-btn'
    btn.textContent = 'Kopieren'
    btn.title = 'Code kopieren'
    btn.setAttribute('aria-label', 'Codeblock kopieren')
    pre.appendChild(btn)
  })
}

var copyTextToClipboard = (text, done) => {
  var finish = () => {
    if (done) {
      try { done() } catch (err) {}
    }
  }
  var fallback = () => {
    var area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try { document.execCommand('copy') } catch (err) {}
    document.body.removeChild(area)
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(finish, () => { fallback(); finish() })
  }
  else {
    fallback()
    finish()
  }
}

var linkCheckCache = new Map()
var linkCheckPending = {}
var checkLocalLinks = (root) => {
  if (!root) return
  Array.from(root.querySelectorAll('a[href]')).forEach((a) => {
    if (a.classList.contains('mdv-path-link')) return
    var href = a.getAttribute('href') || ''
    if (!/\.json(?:[?#].*)?$/i.test(href)) return
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) && !/^file:/i.test(href)) return
    var url
    try { url = new URL(href, location.href).href } catch (err) { return }
    if (!/^file:/i.test(url)) return
    var apply = (ok) => {
      a.classList.toggle('mdv-link-missing', ok === false)
      if (ok === false) a.setAttribute('title', 'Datei nicht gefunden')
    }
    if (linkCheckCache.has(url)) {
      apply(linkCheckCache.get(url))
      return
    }
    if (linkCheckPending[url]) return
    linkCheckPending[url] = true
    sendRuntimeMessage({message: 'file.exists', url: url}, (res, err) => {
      delete linkCheckPending[url]
      var ok = !err && res && res.ok
      linkCheckCache.set(url, ok)
      Array.from(root.querySelectorAll('a[href]')).forEach((link) => {
        try {
          if (new URL(link.getAttribute('href') || '', location.href).href === url) {
            link.classList.toggle('mdv-link-missing', !ok)
            if (!ok) link.setAttribute('title', 'Datei nicht gefunden')
          }
        }
        catch (e) {}
      })
    })
  })
}

var mdvCellValue = (text) => {
  var t = String(text || '').trim()
  var date = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t)
  if (date) return {kind: 'date', value: Date.UTC(+date[3], +date[2] - 1, +date[1])}
  var iso = /^\d{4}-\d{2}-\d{2}/.test(t) ? Date.parse(t) : NaN
  if (!isNaN(iso)) return {kind: 'date', value: iso}
  var num = t.replace(/[\s\u00a0]/g, '').replace(/€|EUR|%$/g, '')
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(num)) num = num.replace(/\./g, '').replace(',', '.')
  else if (/^-?\d+,\d+$/.test(num)) num = num.replace(',', '.')
  if (/^-?\d+(\.\d+)?$/.test(num)) return {kind: 'number', value: parseFloat(num)}
  return {kind: 'text', value: t}
}
var mdvCompareCells = (a, b) => {
  var av = mdvCellValue(a)
  var bv = mdvCellValue(b)
  if (av.kind !== 'text' && av.kind === bv.kind) return av.value - bv.value
  if (av.kind !== 'text' && bv.kind === 'text') return -1
  if (av.kind === 'text' && bv.kind !== 'text') return 1
  return String(av.value).localeCompare(String(bv.value), 'de',
    {numeric: true, sensitivity: 'base'})
}
var sortTableByHeader = (th) => {
  var table = th.closest ? th.closest('table') : null
  if (!table) return
  var tbody = table.querySelector('tbody')
  if (!tbody) return
  var allRows = Array.from(tbody.querySelectorAll('tr'))
  if (allRows.length < 2) return
  if (!table.dataset.mdvOriginalOrder) {
    allRows.forEach((row, i) => { row.dataset.mdvOrder = i })
    table.dataset.mdvOriginalOrder = '1'
  }
  var isSummary = (row) =>
    /summe|gesamt|total/i.test(row.textContent || '')
  var rows = allRows.filter((row) => !isSummary(row))
  var summary = allRows.filter(isSummary)
  var col = th.cellIndex
  var nextDir = th.classList.contains('mdv-sort-asc') ? 'desc'
    : th.classList.contains('mdv-sort-desc') ? 'none' : 'asc'
  Array.from(table.querySelectorAll('thead th')).forEach((head) => {
    head.classList.remove('mdv-sort-asc', 'mdv-sort-desc')
    head.removeAttribute('aria-sort')
  })
  if (nextDir === 'none') {
    rows.sort((a, b) => (+a.dataset.mdvOrder) - (+b.dataset.mdvOrder))
  }
  else {
    th.classList.add('mdv-sort-' + nextDir)
    th.setAttribute('aria-sort', nextDir === 'asc' ? 'ascending' : 'descending')
    var cellAt = (row) => {
      var index = 0
      for (var cell of row.children) {
        if (index + cell.colSpan > col) return cell
        index += cell.colSpan
      }
      return null
    }
    rows.sort((a, b) => {
      var cmp = mdvCompareCells(
        cellAt(a) ? cellAt(a).textContent : '',
        cellAt(b) ? cellAt(b).textContent : '')
      return nextDir === 'asc' ? cmp : -cmp
    })
  }
  rows.concat(summary).forEach((row) => tbody.appendChild(row))
}
var markSortableTables = (root) => {
  Array.from(root.querySelectorAll('thead th')).forEach((th) => {
    if (th.querySelector('.mdv-sort-btn')) return
    var btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'mdv-sort-btn'
    btn.textContent = '↕'
    btn.title = 'Spalte sortieren'
    btn.setAttribute('aria-label',
      'Spalte ' + (th.textContent || '').trim() + ' sortieren')
    th.appendChild(btn)
  })
}

var markLocalFileLinks = (root) => {
  Array.from(root.querySelectorAll('a[href]')).forEach((a) => {
    if (a.classList.contains('mdv-path-link') || a.hasAttribute('title')) return
    try {
      var parsed = new URL(a.getAttribute('href') || '', location.href)
      if (parsed.protocol === 'file:' &&
          parsed.href.split('#')[0] !== location.href.split('#')[0]) {
        a.setAttribute('title', 'Öffnen · Alt+Klick: Vorschau')
      }
    }
    catch (err) {}
  })
}

var enhanceRendered = (root) => {
  renderCallouts(root)
  markLocalFileLinks(root)
  Array.from(root.querySelectorAll('table')).forEach((table) => table.classList.add('mdv-table'))
  markSortableTables(root)
  colorizeColors(root)
  linkifySystemPaths(root)
  markCopyableCodes(root)
  markCodeBlockCopyButtons(root)
  checkLocalLinks(root)
}

var colorizePreviewMarkdown = () => {
  if (previewState.kind !== 'markdown') return
  var panel = document.getElementById('_link-preview')
  if (!panel) return
  var root = panel.querySelector('.mdv-preview-md')
  if (root) {
    renderCallouts(root)
    colorizeColors(root)
    linkifySystemPaths(root)
  }
}

var oncreate = {
  html: (vnode) => {
    if (vnode && vnode.dom && vnode.dom.id === '_html' && state.format.kind === 'markdown') {
      enhanceRendered(vnode.dom)
    }
    update()
  }
}

var onupdate = {
  html: (vnode) => {
    if (vnode && vnode.dom && vnode.dom.id === '_html' && state.format.kind === 'markdown') {
      enhanceRendered(vnode.dom)
    }
    if (state.reload.md) {
      state.reload.md = false
      update(true)
    }
  }
}

var tocRaf = null
var tocPinned = null
var tocPinTimer = null
var tocPinAt = 0
var RAW_HEADING_OFFSET = 72

var rawHeadingCache = { source: null, html: null, map: null }

var renderedHeadingIds = (html) => {
  var ids = []
  var re = /<h[1-6]\b[^>]*\bid="([^"]*)"/gi
  var match
  while ((match = re.exec(html || ''))) ids.push(match[1])
  return ids
}

var rawHeadingOffsets = (source) => {
  var lines = String(source || '').split('\n')
  var offsets = []
  var pos = 0
  for (var i = 0; i < lines.length; i++) {
    offsets.push(pos)
    pos += lines[i].length + 1
  }
  var start = 0
  if (lines.length && /^(?:---|\+\+\+)[ \t]*\r?$/.test(lines[0])) {
    var delim = lines[0].replace(/\r$/, '').trim()
    for (var j = 1; j < lines.length; j++) {
      if (lines[j].replace(/\r$/, '').trim() === delim) {
        start = j + 1
        break
      }
    }
  }
  var headings = []
  var fence = null
  for (var k = start; k < lines.length; k++) {
    var line = lines[k].replace(/\r$/, '')
    if (fence) {
      var close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)
      if (close && close[1].charAt(0) === fence.char && close[1].length >= fence.length) fence = null
      continue
    }
    var open = /^ {0,3}(`{3,}|~{3,})/.exec(line)
    if (open) {
      fence = {char: open[1].charAt(0), length: open[1].length}
      continue
    }
    if (/^ {0,3}#{1,6}(?:[ \t]+|$)/.test(line)) {
      headings.push(offsets[k])
      continue
    }
    if (line.trim() && k + 1 < lines.length &&
        /^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[k + 1].replace(/\r$/, ''))) {
      headings.push(offsets[k])
      k++
    }
  }
  return headings
}

var getRawHeadingMap = () => {
  if (rawHeadingCache.source === state.markdown && rawHeadingCache.html === state.html) {
    return rawHeadingCache.map
  }
  var ids = renderedHeadingIds(state.html)
  var offsets = rawHeadingOffsets(state.markdown)
  var map = {}
  var count = Math.min(ids.length, offsets.length)
  for (var i = 0; i < count; i++) map[ids[i]] = { offset: offsets[i] }
  rawHeadingCache = { source: state.markdown, html: state.html, map: map }
  return map
}

var rawOffsetRect = (offset) => {
  var code = document.querySelector('#_markdown code')
  if (!code) return null
  var walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT)
  var pos = 0
  var node
  var target = null
  var local = 0
  while ((node = walker.nextNode())) {
    var len = node.nodeValue.length
    if (offset < pos + len) {
      target = node
      local = offset - pos
      break
    }
    pos += len
  }
  if (!target) return null
  var range = document.createRange()
  range.setStart(target, local)
  range.setEnd(target, local + 1)
  return range.getBoundingClientRect()
}

var rawTopCache = {}

var rawAbsoluteTop = (offset) => {
  if (rawTopCache[offset] != null) return rawTopCache[offset]
  var rect = rawOffsetRect(offset)
  if (!rect) return null
  var top = rect.top + window.scrollY
  rawTopCache[offset] = top
  return top
}

var scrollToRawHeading = (id) => {
  if (!id || state.format.kind !== 'markdown' || !state.raw) return false
  var map = getRawHeadingMap()
  var info = map && map[id]
  if (!info) return false
  var top = rawAbsoluteTop(info.offset)
  if (top == null) return false
  window.scrollTo(0, Math.max(0, top - RAW_HEADING_OFFSET))
  return true
}

var anchorHighlightTimer = null
var clearAnchorHighlight = () => {
  document.querySelectorAll('.mdv-anchor-target').forEach((el) => {
    el.classList.remove('mdv-anchor-target')
  })
}
var highlightAnchorTarget = (targets) => {
  var list = Array.isArray(targets) ? targets : [targets]
  list = list.filter(Boolean)
  if (!list.length) return
  clearAnchorHighlight()
  void list[0].offsetWidth
  list.forEach((target) => target.classList.add('mdv-anchor-target'))
  clearTimeout(anchorHighlightTimer)
  anchorHighlightTimer = setTimeout(() => {
    list.forEach((target) => target.classList.remove('mdv-anchor-target'))
  }, 1600)
}
var scrollToAnchor = (id, highlight) => {
  if (!id) return false
  var el = document.getElementById(id)
  if (!el) return false
  var target = el
  var highlightTargets = [el]
  if (el.tagName === 'TH' && el.id.indexOf('mdv-table-') === 0) {
    var table = el.closest ? el.closest('table') : null
    if (table) {
      var colIndex = el.cellIndex
      var cells = Array.from(table.querySelectorAll('tr'))
        .map((tr) => tr.children[colIndex])
        .filter(Boolean)
      if (cells.length) highlightTargets = cells
    }
  }
  else if (el.closest && el.closest('tr')) {
    target = el.closest('tr')
    highlightTargets = [target]
  }
  var rect = target.getBoundingClientRect()
  var viewport = window.innerHeight || document.documentElement.clientHeight
  var maxScroll = Math.max(0, document.documentElement.scrollHeight - viewport)
  // Center only table rows; headings land near the top like native anchors.
  var isRow = target.tagName === 'TR'
  var targetTop = rect.top + window.scrollY + (isRow ? rect.height / 2 : 0)
  var top = Math.min(maxScroll, Math.max(0,
    isRow ? targetTop - viewport / 2 : targetTop - 16))
  var reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({top: top, behavior: reduced ? 'auto' : 'smooth'})
  if (highlight) highlightAnchorTarget(highlightTargets)
  return true
}
var decodeAnchorId = (value) => {
  try { return decodeURIComponent(value) }
  catch (err) { return value }
}

var updateTocActive = () => {
  if (!state.content.toc) return
  var links = Array.from(document.querySelectorAll('#_toc a'))
  if (!links.length) return
  var rawMap = state.format.kind === 'markdown' && state.raw ? getRawHeadingMap() : null
  var items = []
  links.forEach((a) => {
    if (a.classList.contains('mdv-toc-column') || a.classList.contains('mdv-toc-row')) return
    var href = a.getAttribute('href') || ''
    if (href.charAt(0) !== '#') return
    var id = href.slice(1)
    try {
      id = decodeURIComponent(id)
    }
    catch (err) {}
    var top = null
    if (rawMap) {
      var info = rawMap[id]
      if (info) {
        var rawTop = rawAbsoluteTop(info.offset)
        if (rawTop != null) top = rawTop
      }
    }
    else {
      var el = document.getElementById(id)
      if (el) top = el.getBoundingClientRect().top + window.scrollY
    }
    if (top !== null) items.push({a, top})
  })
  if (!items.length) return
  var active = tocPinned && links.includes(tocPinned) ? tocPinned : null
  if (!active) {
    var offset = 80
    var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    var thresholds = items.map(({top}) => Math.max(0, top - offset))
    var reachable = -1
    thresholds.forEach((t, i) => {
      if (t <= maxScroll) reachable = i
    })
    if (reachable < items.length - 1) {
      var from = reachable >= 0 ? thresholds[reachable] : 0
      var start = reachable + 1
      var count = items.length - start
      if (maxScroll > from) {
        for (var i = start; i < items.length; i++) {
          thresholds[i] = from + (maxScroll - from) * ((i - start + 1) / count)
        }
      }
    }
    var y = window.scrollY + 1
    active = items[0].a
    for (var j = 0; j < items.length; j++) {
      if (thresholds[j] <= y) active = items[j].a
      else break
    }
  }
  var activeIndex = -1
  links.forEach((a, i) => {
    var isActive = a === active
    a.classList.toggle('active', isActive)
    a.classList.remove('active-trail')
    if (isActive) activeIndex = i
  })
  if (activeIndex > 0) {
    var tocLevelOf = (a) => {
      var m = /(?:^|\s)mdv-toc-l(\d+)(?:\s|$)/.exec(a.className || '')
      return m ? parseInt(m[1], 10) : 9
    }
    var currentLevel = tocLevelOf(links[activeIndex])
    for (var k = activeIndex - 1; k >= 0; k--) {
      var level = tocLevelOf(links[k])
      if (level < currentLevel) {
        links[k].classList.add('active-trail')
        currentLevel = level
        if (currentLevel <= 1) break
      }
    }
  }
  var toc = document.getElementById('_toc')
  if (active && toc && active !== updateTocActive.last) {
    updateTocActive.last = active
    var ar = active.getBoundingClientRect()
    var tr = toc.getBoundingClientRect()
    if (ar.top < tr.top + 16) toc.scrollTop -= tr.top + 16 - ar.top
    else if (ar.bottom > tr.bottom - 16) toc.scrollTop += ar.bottom - (tr.bottom - 16)
  }
}
var pinTocActive = (a) => {
  tocPinned = a
  tocPinAt = Date.now()
  clearTimeout(tocPinTimer)
  tocPinTimer = setTimeout(() => {
    tocPinned = null
  }, 700)
  updateTocActive()
}
var clearTocPin = () => {
  tocPinned = null
  clearTimeout(tocPinTimer)
}
document.addEventListener('copy', (e) => {
  if (state.format.kind !== 'json' || !state.raw || !e.clipboardData) return
  var code = document.querySelector('#_markdown code')
  var selection = window.getSelection()
  if (!code || !selection || selection.isCollapsed) return
  var selected = selection.toString()
  if (selected === code.textContent || selected === code.textContent.replace(/\n$/, '')) {
    e.clipboardData.setData('text/plain', state.markdown)
    e.preventDefault()
  }
})
document.addEventListener('keydown', (e) => {
  var code = e.target && e.target.closest ? e.target.closest('#_html code.mdv-copyable') : null
  if (!code || (e.key !== 'Enter' && e.key !== ' ')) return
  e.preventDefault()
  code.classList.add('mdv-copied')
  code.setAttribute('aria-label', 'Code kopiert')
  setTimeout(() => code.classList.remove('mdv-copied'), 900)
  copyTextToClipboard(code.textContent || '')
})
document.addEventListener('click', (e) => {
  var pathLink = e.target && e.target.closest ? e.target.closest('a.mdv-path-link') : null
  if (pathLink) {
    e.preventDefault()
    e.stopImmediatePropagation()
    openPathInFileManager(pathLink.getAttribute('data-path') || '')
    return
  }
  var copyCode = e.target && e.target.closest ? e.target.closest('#_html code.mdv-copyable') : null
  var selection = window.getSelection ? String(window.getSelection()) : ''
  if (copyCode && e.altKey && !selection && !(e.target.closest && e.target.closest('a'))) {
    e.preventDefault()
    e.stopImmediatePropagation()
    var copyText = copyCode.textContent || ''
    copyCode.classList.add('mdv-copied')
    setTimeout(() => copyCode.classList.remove('mdv-copied'), 900)
    copyTextToClipboard(copyText)
    return
  }
  var codeCopyBtn = e.target && e.target.closest ? e.target.closest('#_html .mdv-code-copy-btn') : null
  if (codeCopyBtn) {
    e.preventDefault()
    e.stopImmediatePropagation()
    var blockCode = codeCopyBtn.parentElement &&
      codeCopyBtn.parentElement.querySelector(':scope > code')
    if (!blockCode) return
    var originalLabel = codeCopyBtn.textContent
    copyTextToClipboard((blockCode.textContent || '').replace(/\n$/, ''), () => {
      codeCopyBtn.textContent = 'Kopiert ✓'
      codeCopyBtn.classList.add('mdv-copied')
      setTimeout(() => {
        codeCopyBtn.textContent = originalLabel
        codeCopyBtn.classList.remove('mdv-copied')
      }, 1400)
    })
    return
  }
  var sortBtn = e.target && e.target.closest ? e.target.closest('#_html .mdv-sort-btn') : null
  if (sortBtn) {
    e.preventDefault()
    sortTableByHeader(sortBtn.closest('th'))
    return
  }
  var a = e.target && e.target.closest ? e.target.closest('#_toc a') : null
  if (a) {
    var href = a.getAttribute('href') || ''
    if (state.format.kind === 'markdown' && state.raw) {
      if (href.charAt(0) === '#') {
        var id = decodeAnchorId(href.slice(1))
        if (scrollToRawHeading(id)) {
          e.preventDefault()
          pinTocActive(a)
          try {
            history.pushState(null, '', href)
          }
          catch (err) {}
          return
        }
      }
    }
    else if (href.charAt(0) === '#' && state.format.kind === 'markdown') {
      var renderedId = decodeAnchorId(href.slice(1))
      if (scrollToAnchor(renderedId, true)) {
        e.preventDefault()
        pinTocActive(a)
        try {
          history.pushState(null, '', href)
        }
        catch (err) {}
        return
      }
    }
    pinTocActive(a)
    return
  }
  var contentLink = e.target && e.target.closest ? e.target.closest('#_html a[href]') : null
  if (!contentLink) return
  var contentHref = contentLink.getAttribute('href') || ''
  if (contentHref.charAt(0) !== '#') return
  var contentId = decodeAnchorId(contentHref.slice(1))
  if (scrollToAnchor(contentId, true)) {
    e.preventDefault()
    try {
      history.pushState(null, '', contentHref)
    }
    catch (err) {}
  }
})
window.addEventListener('wheel', clearTocPin, {passive: true})
window.addEventListener('touchstart', clearTocPin, {passive: true})
window.addEventListener('keydown', (e) => {
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) clearTocPin()
}, true)
window.addEventListener('scroll', () => {
  if (tocPinned && Date.now() - tocPinAt > 150) tocPinned = null
  if (tocRaf) return
  tocRaf = requestAnimationFrame(() => {
    tocRaf = null
    updateTocActive()
  })
}, {passive: true})

var update = (update) => {
  rawTopCache = {}
  document.documentElement.style.visibility = ''
  scroll(update)
  if (state.format.kind === 'markdown' && state.content.toc) {
    setTimeout(() => {
      updateTocActive()
      if (state.raw && location.hash) {
        var id = location.hash.slice(1)
        try {
          id = decodeURIComponent(id)
        }
        catch (err) {}
        scrollToRawHeading(id)
      }
    }, 60)
  }
  if (state.content.syntax && typeof Prism !== 'undefined') {
    setTimeout(() => {
      Prism.highlightAll()
      rawTopCache = {}
    }, 20)
  }
}

var jsonNode = (value, key, comma) => {
  var prefix = key === null ? ''
    : '<span class="mdv-json-key">' + _escape(JSON.stringify(key)) + '</span><span class="mdv-json-punctuation">: </span>'
  var suffix = comma ? '<span class="mdv-json-punctuation">,</span>' : ''
  if (value === null) {
    return '<div class="mdv-json-line">' + prefix + '<span class="mdv-json-null">null</span>' + suffix + '</div>'
  }
  if (typeof value !== 'object') {
    var text = typeof value === 'string' ? JSON.stringify(value) : String(value)
    var kind = typeof value === 'string' ? 'string' : typeof value === 'number' ? 'number' : 'boolean'
    return '<div class="mdv-json-line">' + prefix + '<span class="mdv-json-' + kind + '">' + _escape(text) + '</span>' + suffix + '</div>'
  }
  var isArray = Array.isArray(value)
  var count = isArray ? value.length : Object.keys(value).length
  if (!count) {
    return '<div class="mdv-json-line">' + prefix + '<span class="mdv-json-punctuation">' + (isArray ? '[]' : '{}') + '</span>' + suffix + '</div>'
  }
  var open = isArray ? '[' : '{'
  var close = isArray ? ']' : '}'
  var label = count + (isArray
    ? (count === 1 ? ' Element' : ' Elemente')
    : (count === 1 ? ' Eintrag' : ' Einträge'))
  var children = isArray
    ? value.map((item, index) => jsonNode(item, null, index < value.length - 1)).join('')
    : Object.keys(value).map((name, index, names) =>
        jsonNode(value[name], name, index < names.length - 1)).join('')
  return '<details class="mdv-json-branch" open><summary>' +
    prefix +
    '<span class="mdv-json-punctuation">' + open + '</span>' +
    '<span class="mdv-json-summary">' + label + '</span>' +
    '<span class="mdv-json-punctuation">' + close + '</span>' +
    suffix +
    '</summary><div class="mdv-json-children">' + children + '</div></details>'
}

var renderJson = (source) => {
  try {
    return '<div class="mdv-json-reader">' + jsonNode(JSON.parse(source), null, false) + '</div>'
  }
  catch (err) {
    var message = err && err.message ? err.message : String(err)
    return '<div class="mdv-json-reader mdv-json-invalid">' +
      '<div class="mdv-json-error" role="alert"><strong>Ungültiges JSON</strong><span>' + _escape(message) + '</span></div>' +
      '<pre class="language-json"><code class="language-json">' + _escape(source) + '</code></pre>' +
      '</div>'
  }
}

var splitYamlFrontmatter = (source) => {
  var match = /^(---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$))/.exec(source)
  if (!match) return null
  return {frontmatter: match[1], body: source.slice(match[1].length)}
}

var sourceCode = (source, language, extraClass) =>
  '<pre class="language-' + language + (extraClass ? ' ' + extraClass : '') + '"><code class="language-' + language + '">' + _escape(source) + '</code></pre>'

var renderSource = (source) => {
  if (state.format.language === 'nix') {
    var front = splitYamlFrontmatter(source)
    if (front) {
      return '<div class="mdv-source">' +
        sourceCode(front.frontmatter, 'yaml', 'mdv-source-frontmatter') +
        sourceCode(front.body, 'nix') +
        '</div>'
    }
  }
  return '<div class="mdv-source">' + sourceCode(source, state.format.language) + '</div>'
}

var render = (source) => {
  state.markdown = source
  state.meta = null
  state.metaRaw = ''
  if (state.format.kind === 'json') {
    state.html = renderJson(source)
    state.toc = ''
    m.redraw()
    return
  }
  if (state.format.kind === 'source') {
    state.html = renderSource(source)
    state.toc = ''
    m.redraw()
    return
  }
  sendRuntimeMessage({
    message: 'markdown',
    markdown: frontmatter(state.markdown)
  }, (res, err) => {
    if (err || !res || typeof res.html !== 'string') {
      if (originalBody) restoreOriginalPage()
      else restoreVisibility()
      return
    }
    var html = sanitizeHtml(res.html)
    if (!html.replace(/<[^>]*>/g, '').trim() &&
        !(state.meta && Object.keys(state.meta).length)) {
      html = '<p class="mdv-empty">Dieses Dokument ist leer.</p>'
    }
    if (state.meta && Object.keys(state.meta).length) {
      html = insertMetaCard(html, renderMetaCard(state.meta, state.metaRaw))
    }
    state.toc = sanitizeHtml(toc.render(html))
    state.html = sanitizeHtml(anchors(html))
    originalBody = null
    m.redraw()
  })
}

var rawLabel = () => {
  if (state.format.kind === 'json') {
    return state.raw ? 'Strukturierte Ansicht anzeigen' : 'Raw-JSON anzeigen'
  }
  if (state.format.kind === 'source') {
    return state.raw ? 'Formatierte Ansicht anzeigen' : 'Raw-Quelltext anzeigen'
  }
  return state.raw ? 'Gerenderte Ansicht anzeigen' : 'Raw-Markdown anzeigen'
}

var previewState = {
  rendered: false,
  visible: false,
  title: '',
  kind: '',
  payload: '',
  language: '',
  copyText: '',
  codeHtml: '',
  truncated: false,
  truncatedLabel: '',
  copied: false,
  style: 'display:none',
  anchor: null,
  pinned: false,
  expanded: false,
  url: '',
  token: 0,
}
var previewCache = new Map()
var previewShowTimer = null
var previewHideTimer = null
var previewCopyTimer = null
var previewBound = false
var previewSuppressAnchor = null
var previewPrismPending = {}
var previewPrismUnavailable = {}

var cancelPreviewHide = () => {
  clearTimeout(previewHideTimer)
  previewHideTimer = null
}

var hidePreviewNow = () => {
  clearTimeout(previewShowTimer)
  previewShowTimer = null
  clearTimeout(previewCopyTimer)
  cancelPreviewHide()
  previewState.pinned = false
  previewState.token++
  if (!previewState.rendered) return
  previewState.rendered = false
  previewState.visible = false
  previewState.title = ''
  previewState.kind = ''
  previewState.payload = ''
  previewState.language = ''
  previewState.copyText = ''
  previewState.codeHtml = ''
  previewState.truncated = false
  previewState.truncatedLabel = ''
  previewState.copied = false
  previewState.style = 'display:none'
  previewState.anchor = null
  previewState.pinned = false
  previewState.expanded = false
  previewState.url = ''
  m.redraw()
}

var scheduleHidePreview = () => {
  if (previewState.pinned) return
  clearTimeout(previewShowTimer)
  previewShowTimer = null
  cancelPreviewHide()
  previewHideTimer = setTimeout(hidePreviewNow, 450)
}

var positionPreview = (anchor) => {
  var panel = document.getElementById('_link-preview')
  if (!panel || !previewState.visible) return
  if (previewState.expanded) {
    var container = document.getElementById('_html')
    var cr = container ? container.getBoundingClientRect() : null
    var width = Math.min(cr && cr.width ? cr.width : 900, window.innerWidth - 24)
    if (width < 280) width = Math.max(240, window.innerWidth - 24)
    var left = cr ? cr.left : (window.innerWidth - width) / 2
    left = Math.max(12, Math.min(left, window.innerWidth - width - 12))
    panel.style.width = width + 'px'
    panel.style.height = '90vh'
    panel.style.maxHeight = '90vh'
    panel.style.left = left + 'px'
    panel.style.top = Math.max(12, (window.innerHeight - panel.offsetHeight) / 2) + 'px'
    panel.style.visibility = 'visible'
    return
  }
  if (!anchor || !anchor.isConnected) return
  var r = anchor.getBoundingClientRect()
  var pw = panel.offsetWidth
  var ph = panel.offsetHeight
  var maxLeft = Math.max(12, window.innerWidth - pw - 12)
  var left = Math.min(Math.max(12, r.left), maxLeft)
  var top = r.bottom + 8
  if (top + ph > window.innerHeight - 12) top = Math.max(12, r.top - ph - 8)
  panel.style.left = left + 'px'
  panel.style.top = top + 'px'
  panel.style.visibility = 'visible'
}

var renderPreview = (anchor, data) => {
  clearTimeout(previewCopyTimer)
  previewState.rendered = true
  previewState.visible = true
  previewState.title = data.title || ''
  previewState.kind = data.kind || 'text'
  previewState.payload = data.payload || ''
  previewState.language = data.language || ''
  previewState.copyText = data.copyText != null
    ? data.copyText
    : (typeof data.payload === 'string' ? data.payload : '')
  previewState.truncated = !!data.truncated
  previewState.truncatedLabel = data.truncatedLabel || ''
  previewState.copied = false
  previewState.codeHtml = previewState.kind === 'code'
    ? buildPreviewCodeHtml(previewState.payload, previewState.language)
    : ''
  previewState.style = (previewState.expanded ? 'display:flex;' : 'display:block;') +
    'left:0;top:0;visibility:hidden'
  previewState.anchor = anchor
  if (previewState.kind === 'code') {
    ensurePreviewPrism(previewState.language, () => {
      if (!previewState.visible || previewState.kind !== 'code' ||
          previewState.language !== data.language) return
      previewState.codeHtml = buildPreviewCodeHtml(previewState.payload, previewState.language)
      m.redraw()
    })
  }
  m.redraw()
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (previewState.visible) positionPreview(anchor)
  }))
}

var previewUrlTitle = (url) => {
  try {
    var u = new URL(url)
    var name = decodeURIComponent(u.pathname.split('/').pop() || '')
    return name || u.hostname
  }
  catch (err) {
    return url
  }
}

var previewHeaderTitle = () => {
  if (!previewState.expanded) return previewState.title
  if (!previewState.url) return previewState.title
  try {
    var u = new URL(previewState.url)
    if (u.protocol === 'file:') return decodeURIComponent(u.pathname)
  }
  catch (err) {}
  return previewState.url
}

var previewFolderUrl = (url) => {
  try {
    var u = new URL(url)
    if (u.protocol !== 'file:') return ''
    u.hash = ''
    u.search = ''
    u.pathname = u.pathname.replace(/[^/]*$/, '')
    return u.href
  }
  catch (err) {
    return ''
  }
}

var openPathInFileManager = (path, fallbackUrl) => {
  if (!path) return false
  if (!fallbackUrl) {
    try {
      fallbackUrl = new URL('file://' + (path.charAt(0) === '/' ? path : '/' + path)).href
    }
    catch (err) {
      fallbackUrl = ''
    }
  }
  sendRuntimeMessage({
    message: 'folder.open',
    path: path,
    fallbackUrl: fallbackUrl,
  }, (res, err) => {
    if (err || !res || !res.ok) {
      debugLog('warn', 'folder open failed', {
        path: path,
        error: err ? String(err) : (res && res.err) || 'unknown',
      })
    }
  })
  return true
}

var openFolderInFileManager = (folderUrl) => {
  var path = ''
  try {
    var u = new URL(folderUrl)
    if (u.protocol === 'file:') path = decodeURIComponent(u.pathname)
  }
  catch (err) {}
  if (!path) return false
  return openPathInFileManager(path, folderUrl)
}

var previewLanguageLabel = () => {
  var lang = String(previewState.language || '').toLowerCase()
  if (!lang) return 'Code'
  var names = {
    json: 'JSON', markdown: 'Markdown', javascript: 'JavaScript', mjs: 'JavaScript',
    typescript: 'TypeScript', python: 'Python', bash: 'Bash', sh: 'Shell',
    yaml: 'YAML', yml: 'YAML', toml: 'TOML', nix: 'Nix', css: 'CSS',
    html: 'HTML', markup: 'Markup', xml: 'XML', svg: 'SVG',
  }
  return names[lang] || (lang.charAt(0).toUpperCase() + lang.slice(1))
}

var PREVIEW_MAX_CHARS = 12000
var PREVIEW_LANGUAGE_BY_EXT = {
  html: 'markup', htm: 'markup', xml: 'markup', svg: 'markup',
  css: 'css', js: 'javascript', mjs: 'javascript', json: 'json',
  nix: 'nix', yaml: 'yaml', yml: 'yaml', sh: 'bash', bash: 'bash',
  py: 'python', toml: 'toml',
}

var previewLanguageForUrl = (url) => {
  try {
    var format = mdvFormatForUrl(url)
    if (format && format.language && format.kind !== 'markdown') return format.language
    var path = new URL(url).pathname
    var ext = ((/\.([^./]+)$/.exec(path) || [])[1] || '').toLowerCase()
    return PREVIEW_LANGUAGE_BY_EXT[ext] || ''
  }
  catch (err) {
    return ''
  }
}

var previewTruncate = (source) => {
  var text = String(source == null ? '' : source).replace(/\r\n?/g, '\n')
  var totalLines = text ? text.replace(/\n$/, '').split('\n').length : 0
  var sizeLabel = Math.max(1, Math.round(text.length / 1024)) + ' KB'
  if (text.length <= PREVIEW_MAX_CHARS) {
    return {text: text, truncated: false, totalLines: totalLines, sizeLabel: sizeLabel}
  }
  var cut = text.slice(0, PREVIEW_MAX_CHARS)
  var lastBreak = cut.lastIndexOf('\n')
  if (lastBreak > PREVIEW_MAX_CHARS * .7) cut = cut.slice(0, lastBreak)
  return {text: cut, truncated: true, totalLines: totalLines, sizeLabel: sizeLabel}
}

var previewCodeData = (name, source, language) => {
  var info = previewTruncate(source)
  return {
    title: name,
    kind: 'code',
    language: language || '',
    payload: info.text,
    copyText: String(source == null ? '' : source),
    truncated: info.truncated,
    truncatedLabel: info.truncated
      ? '… gekürzt · ' + info.totalLines + ' Zeilen · ' + info.sizeLabel
      : '',
  }
}

var buildPreviewCodeHtml = (source, language) => {
  var text = String(source == null ? '' : source).replace(/\r\n?/g, '\n')
  if (text.charAt(text.length - 1) === '\n') text = text.slice(0, -1)
  var lines = text.split('\n')
  if (!lines.length) lines = ['']
  var grammar = language && typeof Prism !== 'undefined' && Prism.languages
    ? Prism.languages[language]
    : null
  var html = []
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i]
    var rendered
    if (grammar) {
      try {
        rendered = Prism.highlight(line, grammar, language)
      }
      catch (err) {
        rendered = _escape(line)
      }
    }
    else {
      rendered = _escape(line)
    }
    html.push(
      '<div class="mdv-preview-line">' +
        '<span class="mdv-preview-ln" aria-hidden="true">' + (i + 1) + '</span>' +
        '<code class="mdv-preview-lc">' + (rendered || ' ') + '</code>' +
      '</div>'
    )
  }
  return '<div class="mdv-preview-lines">' + html.join('') + '</div>'
}

var ensurePreviewPrism = (language, done) => {
  if (!language || typeof Prism === 'undefined' || !Prism.languages) return false
  if (Prism.languages[language] || previewPrismPending[language] ||
      previewPrismUnavailable[language]) return false
  previewPrismPending[language] = true
  sendRuntimeMessage({message: 'prism', language: language}, (res, err) => {
    delete previewPrismPending[language]
    if (err || !Prism.languages[language]) previewPrismUnavailable[language] = true
    if (!err && done) done()
  })
  return true
}

var copyPreviewText = () => {
  var text = previewState.copyText || ''
  var finish = () => {
    previewState.copied = true
    m.redraw()
    clearTimeout(previewCopyTimer)
    previewCopyTimer = setTimeout(() => {
      previewState.copied = false
      if (previewState.visible) m.redraw()
    }, 1400)
  }
  var fallback = () => {
    var area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try {
      document.execCommand('copy')
    }
    catch (err) {}
    document.body.removeChild(area)
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(finish, () => {
      fallback()
      finish()
    })
  }
  else {
    fallback()
    finish()
  }
}

var previewFromBody = (url, body) => {
  var u
  try { u = new URL(url) }
  catch (err) { return {title: url, kind: 'text', payload: body.slice(0, 1200)} }
  var name = previewUrlTitle(url)
  if (u.protocol === 'file:') {
    var format = mdvFormatForUrl(url)
    var ext = ((/\.([^./]+)$/.exec(u.pathname) || [])[1] || '').toLowerCase()
    if (format && format.kind === 'json' || ext === 'json') {
      try {
        var pretty = JSON.stringify(JSON.parse(body), null, 2)
        return previewCodeData(name, pretty, 'json')
      }
      catch (err) {
        return previewCodeData(name, body, 'json')
      }
    }
    return previewCodeData(name, body, previewLanguageForUrl(url))
  }
  try {
    var doc = new DOMParser().parseFromString(body, 'text/html')
    var title = ((doc.querySelector('title') && doc.querySelector('title').textContent) || '').trim()
    var meta = doc.querySelector('meta[property="og:description"], meta[name="description"], meta[property="og:title"]')
    var desc = meta ? (meta.getAttribute('content') || '').trim() : ''
    var text = (desc || (doc.body && doc.body.innerText) || '').replace(/\s+/g, ' ').trim().slice(0, 1200)
    return {title: title || u.hostname, kind: 'text', payload: text || 'Keine Vorschau verfügbar.'}
  }
  catch (err) {
    return {title: u.hostname, kind: 'text', payload: body.slice(0, 1200)}
  }
}

// Preview HTML must not leak into the host document (issue #33):
// relative URLs resolve against the preview file, element IDs are
// prefixed so anchors cannot jump into the preview, and in-preview
// fragment links point at the prefixed IDs.
var rewritePreviewHtml = (html, baseUrl) => {
  var template = document.createElement('template')
  template.innerHTML = html
  var root = template.content
  root.querySelectorAll('[id]').forEach((el) => {
    el.id = 'mdv-preview-' + el.id
  })
  root.querySelectorAll('a[href], img[src], source[src], video[src], audio[src]').forEach((el) => {
    var attr = el.hasAttribute('href') ? 'href' : 'src'
    var value = el.getAttribute(attr) || ''
    if (!value) return
    if (value.charAt(0) === '#') {
      el.setAttribute(attr, '#mdv-preview-' + value.slice(1))
      return
    }
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) return
    try { el.setAttribute(attr, new URL(value, baseUrl).href) }
    catch (err) {}
  })
  root.querySelectorAll('[srcset]').forEach((el) => {
    var rewritten = (el.getAttribute('srcset') || '').split(',').map((part) => {
      var bits = part.trim().split(/\s+/)
      if (!bits[0] || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(bits[0])) return part.trim()
      try { bits[0] = new URL(bits[0], baseUrl).href } catch (err) {}
      return bits.join(' ')
    }).join(', ')
    el.setAttribute('srcset', rewritten)
  })
  return template.innerHTML
}

var applyPreview = (anchor, url, body, token) => {
  var u
  try { u = new URL(url) }
  catch (err) { renderPreview(anchor, previewFromBody(url, body)); return }
  var name = previewUrlTitle(url)
  var format = mdvFormatForUrl(url)
  if (u.protocol === 'file:' && format && format.kind === 'markdown') {
    var stripped = parseFrontmatter(body).body
    sendRuntimeMessage({message: 'markdown', markdown: stripped}, (res, err) => {
      if (previewState.token !== token) return
      if (err || !res || typeof res.html !== 'string') {
        renderPreview(anchor, previewCodeData(name, body, 'markdown'))
        return
      }
      renderPreview(anchor, {title: name, kind: 'markdown', payload: rewritePreviewHtml(res.html, url)})
    })
    return
  }
  var data = previewFromBody(url, body)
  renderPreview(anchor, data)
  if (previewCache.size > 60) previewCache.clear()
  previewCache.set(url, data)
}

var externalPreview = (url, a) => {
  var u = new URL(url)
  var host = u.hostname.replace(/^www\./, '')
  var file = decodeURIComponent(u.pathname.split('/').pop() || '')
  var order = /[?&]orderId=(\d+)/.exec(u.search)
  var isAliExpress = /(^|\.)aliexpress\.com$/i.test(u.hostname)
  var linkText = ((a && a.textContent) || '').trim()
  if (order) {
    var label = 'Bestellung: ' + order[1]
    return {
      title: isAliExpress ? 'AliExpress' : host,
      kind: 'external',
      payload: {
        label: label,
        url: url,
        button: isAliExpress ? 'Bestellung öffnen' : 'Link öffnen',
        note: 'Externe Vorschau nicht verfügbar'
      }
    }
  }
  var title = host + (file && file !== '/' ? ' · ' + file : '')
  var desc = linkText && linkText !== 'Öffnen' && linkText !== '</>'
    ? linkText
    : (file && file !== '/' ? file : host)
  return {
    title: title,
    kind: 'external',
    payload: {
      label: desc,
      url: url,
      button: 'Link öffnen',
      note: 'Externe Vorschau nicht verfügbar'
    }
  }
}

var openPreview = (a, opts) => {
  var pin = !!(opts && opts.pin)
  clearTimeout(previewShowTimer)
  previewShowTimer = null
  if (!runtimeAlive()) {
    if (pin) hidePreviewNow()
    else scheduleHidePreview()
    return
  }
  var href = a.getAttribute('href') || ''
  if (!href || href.charAt(0) === '#' || /^(javascript|mailto|tel):/i.test(href)) {
    scheduleHidePreview()
    return
  }
  var url
  try { url = new URL(href, location.href).href }
  catch (err) { return }
  if (url.split('#')[0] === location.href.split('#')[0]) {
    scheduleHidePreview()
    return
  }
  try {
    var target = new URL(url)
    if (target.protocol === 'file:' && target.pathname.endsWith('/')) {
      scheduleHidePreview()
      return
    }
  }
  catch (err) {}
  cancelPreviewHide()
  previewState.pinned = pin
  previewState.expanded = pin
  previewState.url = url
  var token = ++previewState.token
  var title = previewUrlTitle(url)
  if (previewCache.has(url)) {
    renderPreview(a, previewCache.get(url))
    return
  }
  var parsed
  try { parsed = new URL(url) }
  catch (err) { parsed = null }
  if (parsed && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
    var external = externalPreview(url, a)
    if (previewCache.size > 60) previewCache.clear()
    previewCache.set(url, external)
    renderPreview(a, external)
    return
  }
  renderPreview(a, {title: title, kind: 'text', payload: 'Vorschau wird geladen…'})
  sendRuntimeMessage({message: 'autoreload', location: url}, (res, err) => {
    if (previewState.token !== token) return
    if (err || res.err || typeof res.body !== 'string') {
      var rawErr = err || (res && res.err)
      var errText = typeof rawErr === 'string'
        ? rawErr
        : (rawErr && rawErr.message ? rawErr.message : 'Keine Vorschau verfügbar.')
      debugLog('warn', 'preview fetch failed', {url: url, error: errText})
      renderPreview(a, {title: title, kind: 'text', payload: errText})
      return
    }
    applyPreview(a, url, res.body, token)
  })
}

var bindPreviewEvents = () => {
  if (previewBound) return
  previewBound = true
  document.addEventListener('mouseover', (e) => {
    var el = e.target
    if (!el || !el.closest) return
    if (el.closest('#_link-preview')) {
      cancelPreviewHide()
      return
    }
    if (previewState.pinned) return
    var a = el.closest('#_html a[href]')
    if (!a) return
    if (a === previewSuppressAnchor) return
    cancelPreviewHide()
    if (previewState.visible && previewState.anchor === a) return
    clearTimeout(previewShowTimer)
    previewShowTimer = setTimeout(() => openPreview(a), 320)
  })
  document.addEventListener('mouseout', (e) => {
    var el = e.target
    if (!el || !el.closest) return
    var out = el.closest('#_html a[href]')
    if (out && out === previewSuppressAnchor) previewSuppressAnchor = null
    if (out || el.closest('#_link-preview')) scheduleHidePreview()
  })
  document.addEventListener('click', (e) => {
    var el = e.target
    if (!el || !el.closest) return
    if (el.closest('a.mdv-path-link')) return
    var previewPanel = el.closest('#_link-preview')
    if (previewPanel) {
      if (previewState.expanded && !el.closest('button, a, input, select, textarea')) {
        var scrollArea = el.closest('.mdv-preview-body, .mdv-preview-code')
        if (scrollArea) {
          var br = scrollArea.getBoundingClientRect()
          var sbw = scrollArea.offsetWidth - scrollArea.clientWidth
          if (sbw > 0 && e.clientX >= br.right - sbw) return
        }
        // The expanded overlay covers the link, so the closing
        // Alt+click lands here, not on the anchor. Suppress hover
        // for that anchor until the pointer leaves it, otherwise
        // mouseover reopens the preview right away.
        previewSuppressAnchor = previewState.anchor
        hidePreviewNow()
      }
      return
    }
    var a = el.closest('#_html a[href]')
    if (a && !e.defaultPrevented &&
        mdvPreviewClickAction(e) === 'pin-preview') {
      var href = a.getAttribute('href') || ''
      var isLocalFile = false
      try {
        var parsed = new URL(href, location.href)
        isLocalFile = parsed.protocol === 'file:' &&
          parsed.href.split('#')[0] !== location.href.split('#')[0] &&
          !parsed.pathname.endsWith('/')
      }
      catch (err) {}
      if (isLocalFile) {
        e.preventDefault()
        if (previewState.visible && previewState.anchor === a && previewState.pinned) {
          hidePreviewNow()
          // Pointer is still on the link; do not let hover reopen it
          // until the pointer leaves and comes back.
          previewSuppressAnchor = a
          return
        }
        openPreview(a, {pin: true})
        return
      }
    }
    // Normal click / Enter navigates to the target (issue #26);
    // just close any transient preview on the way out.
    if (previewState.visible) hidePreviewNow()
  })
  window.addEventListener('scroll', hidePreviewNow, {passive: true})
  // Print (#30): closed <details> content is hidden by Chrome's
  // rendering model, CSS cannot reveal it. Open for print, restore after.
  var printClosedDetails = []
  var openDetailsForPrint = () => {
    // beforeprint and matchMedia both fire; second call must not
    // overwrite the captured list with [] (already-open details).
    if (printClosedDetails.length) return
    printClosedDetails = Array.from(
      document.querySelectorAll('#_html details:not([open])'))
    printClosedDetails.forEach((d) => { d.open = true })
  }
  var restoreDetailsAfterPrint = () => {
    printClosedDetails.forEach((d) => { d.open = false })
    printClosedDetails = []
  }
  window.addEventListener('beforeprint', openDetailsForPrint)
  window.addEventListener('afterprint', restoreDetailsAfterPrint)
  var printQuery = window.matchMedia('print')
  if (printQuery.addEventListener) {
    printQuery.addEventListener('change', (e) => {
      if (e.matches) openDetailsForPrint()
      else restoreDetailsAfterPrint()
    })
  }
  window.addEventListener('resize', () => {
    rawTopCache = {}
    hidePreviewNow()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hidePreviewNow()
  })
}

function mount () {
  var pre = $('pre')
  if (!pre) {
    // Empty file: Chrome shows no <pre>; create one so viewer chrome,
    // placeholder and raw access still mount (#28).
    pre = document.createElement('pre')
    document.body.appendChild(pre)
  }
  originalTitle = document.title
  if (state.format.kind === 'markdown') {
    originalBody = document.body.cloneNode(true)
  }
  pre.style.display = 'none'
  var source = pre.innerText
  faviconLink = favicon()

  m.mount($('body'), {
    oninit: () => {
      render(source)
    },
    view: () => {
      var dom = []

      if (state.html) {
        var color = resolvedColor()

        $('body').classList.remove(...Array.from($('body').classList).filter((name) => /^_theme|_color/.test(name)))
        var themeUrl = extensionUrl('/themes/md-reader.css')
        if (themeUrl) {
          dom.push(m('link#_theme', {
            rel: 'stylesheet', type: 'text/css',
            href: themeUrl,
          }))
        }
        $('body').classList.add(`_theme-${state.theme}`, `_color-${color}`)

        if (state.content.syntax) {
          var prismUrl = extensionUrl(`/vendor/${color === 'dark' ? 'prism-okaidia' : 'prism'}.min.css`)
          if (prismUrl) {
            dom.push(m('link#_prism', {
              rel: 'stylesheet', type: 'text/css',
              href: prismUrl,
            }))
          }
        }

        var theme = 'markdown-theme'
        var isMarkdown = state.format.kind === 'markdown'

        if (state.raw) {
          var rawClass = theme + (isMarkdown ? '' : ' mdv-reader-raw')
          if (state.format.kind === 'source') {
            dom.push(m('#_markdown', {oncreate: oncreate.html, onupdate: onupdate.html, class: rawClass},
              m.trust(sanitizeHtml(state.html))
            ))
          }
          else {
            dom.push(m('#_markdown', {oncreate: oncreate.html, onupdate: onupdate.html, class: rawClass},
              m.trust(sanitizeHtml(sourceCode(state.markdown, isMarkdown ? 'markdown' : 'json')))
            ))
          }
        }
        else {
          var viewClass = theme + (state.format.kind === 'json' ? ' mdv-json-view' : state.format.kind === 'source' ? ' mdv-source-view' : '')
          dom.push(m('#_html', {oncreate: oncreate.html, onupdate: onupdate.html, class: viewClass},
            m.trust(sanitizeHtml(state.html))
          ))
        }

        dom.push(renderToolbar())
        dom.push(renderSettings())

        if (isMarkdown) {
          dom.push(m('#_toc.tex2jax-ignore', {
            oncreate: () => updateTocActive(),
            onupdate: () => updateTocActive()
          }, m.trust(sanitizeHtml(state.toc))))
          $('body').classList.add('_toc-left')
        }
        else {
          $('body').classList.remove('_toc-left')
        }

        var label = rawLabel()
        dom.push(m('button#_raw-toggle', {
          type: 'button',
          class: state.raw ? '_active' : '',
          title: label,
          'aria-label': label,
          onclick: () => {
            state.raw = !state.raw
            m.redraw()
            sendRuntimeMessage({message: 'popup.raw', raw: state.raw})
          }
        }, '</>'))

        if (previewState.rendered) {
          var previewContent = previewState.kind === 'markdown'
            ? m('.mdv-preview-md', m.trust(sanitizeHtml(previewState.payload)))
            : previewState.kind === 'external'
              ? m('.mdv-preview-external',
                  previewState.payload.label
                    ? m('.mdv-preview-ext-label', previewState.payload.label)
                    : null,
                  m('a.mdv-preview-ext-btn', {
                    href: previewState.payload.url,
                    target: '_blank',
                    rel: 'noopener noreferrer'
                  }, previewState.payload.button || 'Link öffnen'),
                  previewState.payload.note
                    ? m('.mdv-preview-ext-note', previewState.payload.note)
                    : null
                )
              : previewState.kind === 'code'
                ? m('.mdv-preview-codebox',
                    m('.mdv-preview-codebox-head',
                      m('span.mdv-preview-lang', previewLanguageLabel()),
                      m('button.mdv-preview-copy', {
                        type: 'button',
                        title: 'Inhalt kopieren',
                        onclick: (e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          copyPreviewText()
                        }
                      }, previewState.copied ? 'Kopiert' : 'Kopieren')
                    ),
                    m('.mdv-preview-code', m.trust(sanitizeHtml(previewState.codeHtml))),
                    previewState.truncated
                      ? m('.mdv-preview-truncated', previewState.truncatedLabel || '… gekürzt')
                      : null
                  )
                : m('.mdv-preview-text', previewState.payload)
          var folderUrl = previewState.expanded ? previewFolderUrl(previewState.url) : ''
          var previewTitleNode = folderUrl
            ? m('a.mdv-preview-path', {
                href: folderUrl,
                target: '_blank',
                rel: 'noopener noreferrer',
                title: 'Ordner im Dateimanager öffnen',
                onclick: (e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  openFolderInFileManager(folderUrl)
                }
              },
                m('span.mdv-preview-path-text', previewHeaderTitle()),
                m('span.mdv-preview-folder-hint', 'Ordner öffnen')
              )
            : m('span.mdv-preview-title', {title: previewHeaderTitle()}, previewHeaderTitle())
          dom.push(m('#_link-preview', {
            class: previewState.expanded ? 'mdv-preview-expanded' : '',
            style: previewState.style,
            onmouseover: cancelPreviewHide,
            onmouseout: scheduleHidePreview,
            oncreate: () => {
              if (previewState.visible) colorizePreviewMarkdown()
            },
            onupdate: () => {
              if (previewState.visible) {
                positionPreview(previewState.anchor)
                colorizePreviewMarkdown()
              }
            }
          },
            m('.mdv-preview-head', previewTitleNode),
            m('.mdv-preview-body', previewContent)
          ))
        }

      }

      return dom
    }
  })
  viewerMounted = true
  bindPreviewEvents()
}

var anchors = (html) =>
  html.replace(/(<h[1-6]\b[^>]*\bid="([^"]*)"[^>]*>)/g, (header, _, id) =>
    header +
    '<a class="anchor" name="' + id + '" href="#' + id + '" aria-label="Link zu diesem Abschnitt">#</a>'
  )

var toc = (() => {
  var stripTags = (value) => String(value || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
  var renderNode = (node) => {
    var title = node.title.replace(/<a[^>]+>/g, '').replace(/<\/a>/g, '')
    var extraClass = node.isRow ? ' mdv-toc-row' : ''
    return '<div class="mdv-toc-item mdv-toc-l' + node.level + extraClass + '">' +
      '<a class="mdv-toc-link mdv-toc-l' + node.level + extraClass + '" href="#' + node.id + '">' + title + '</a>' +
      (node.children.length
        ? '<div class="mdv-toc-children">' + node.children.map(renderNode).join('') + '</div>'
        : '') +
      '</div>'
  }
  var extractRows = (tableHtml) => {
    var headMatch = /<thead\b[\s\S]*?<\/thead>/i.exec(tableHtml)
    var headHtml = headMatch ? headMatch[0] : ''
    var headers = []
    var thRe = /<th\b[^>]*>([\s\S]*?)<\/th>/gi
    var thMatch
    while ((thMatch = thRe.exec(headHtml))) {
      headers.push(stripTags(thMatch[1]).replace(/\s+/g, ' ').trim())
    }
    var labelIndex = -1
    for (var i = 0; i < headers.length; i++) {
      if (/hersteller\s*\/\s*typ/i.test(headers[i])) {
        labelIndex = i
        break
      }
    }
    var bodyMatch = /<tbody\b[\s\S]*?<\/tbody>/i.exec(tableHtml)
    var bodyHtml = bodyMatch ? bodyMatch[0] : tableHtml
    var rows = []
    var trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi
    var trMatch
    while ((trMatch = trRe.exec(bodyHtml))) {
      var rowHtml = trMatch[1]
      var anchorMatch = /\bid="([^"]+)"/.exec(rowHtml)
      if (!anchorMatch) continue
      var cells = []
      var tdRe = /<td\b[^>]*>([\s\S]*?)<\/td>/gi
      var tdMatch
      while ((tdMatch = tdRe.exec(rowHtml))) cells.push(tdMatch[1])
      if (!cells.length) continue
      var labelHtml = labelIndex >= 0 && cells[labelIndex] != null ? cells[labelIndex] : ''
      if (!labelHtml) {
        var linkMatch = /<a\b[^>]*href="[^"]*\.json[^"]*"[^>]*>([\s\S]*?)<\/a>/i.exec(rowHtml)
        if (linkMatch) labelHtml = linkMatch[1]
      }
      if (!labelHtml) labelHtml = cells[1] != null ? cells[1] : cells[0]
      var label = stripTags(labelHtml).replace(/\s+/g, ' ').trim()
      if (!label) continue
      var num = stripTags(cells[0]).replace(/\s+/g, ' ').trim()
      if (/^#\d+$/.test(num)) label = num + ' · ' + label
      rows.push({id: anchorMatch[1], title: label})
    }
    return rows
  }
  return {
    render: (html) => {
      var events = []
      var re = /<h([1-6])\b[^>]*\bid="([^"]*)"[^>]*>([\s\S]*?)<\/h[1-6]>|<table\b[\s\S]*?<\/table>/gi
      var match
      while ((match = re.exec(html))) {
        if (match[1]) {
          events.push({type: 'heading', level: parseInt(match[1], 10), id: match[2], title: match[3]})
        }
        else {
          events.push({type: 'table', html: match[0]})
        }
      }
      var roots = []
      var stack = []
      var currentHeading = null
      var addNode = (node) => {
        while (stack.length && stack[stack.length - 1].level >= node.level) stack.pop()
        if (stack.length) stack[stack.length - 1].children.push(node)
        else roots.push(node)
        stack.push(node)
      }
      events.forEach((ev) => {
        if (ev.type === 'heading') {
          var node = {level: ev.level, id: ev.id, title: ev.title, children: [], isRow: false}
          addNode(node)
          currentHeading = node
          return
        }
        if (!currentHeading) return
        extractRows(ev.html).forEach((row) => {
          addNode({
            level: currentHeading.level + 1,
            id: row.id,
            title: row.title,
            children: [],
            isRow: true,
          })
        })
      })
      return '<div class="mdv-toc-heading">Inhalt</div>' +
        roots.map(renderNode).join('')
    }
  }
})()

var escapeHtml = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

var parseYamlScalar = (value) => {
  var v = String(value == null ? '' : value).trim()
  if (!v) return ''
  if ((v.charAt(0) === '"' && v.charAt(v.length - 1) === '"') ||
      (v.charAt(0) === "'" && v.charAt(v.length - 1) === "'")) {
    if (v.charAt(0) === '"') {
      try { return JSON.parse(v) } catch (err) {}
    }
    return v.slice(1, -1)
  }
  if (v.charAt(0) === '[' && v.charAt(v.length - 1) === ']') {
    return v.slice(1, -1).split(',').map((part) => parseYamlScalar(part)).filter((part) => part !== '')
  }
  if (/^(true|false)$/i.test(v)) return /^true$/i.test(v)
  if (/^-?\d+(?:\.\d+)?$/.test(v)) return Number(v)
  return v
}

var parseFrontmatter = (md) => {
  var match = /^(---|\+\+\+)[ \t]*\r?\n([\s\S]*?)\r?\n\1[ \t]*(?:\r?\n|$)/.exec(md)
  if (!match) return {data: {}, raw: '', body: md}
  var raw = match[2]
  var data = {}
  var lines = raw.split(/\r?\n/)
  var currentKey = null
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i]
    if (!line.trim() || /^\s*#/.test(line)) continue
    var listMatch = /^\s*-\s+(.*)$/.exec(line)
    if (listMatch && currentKey) {
      if (!Array.isArray(data[currentKey])) data[currentKey] = []
      data[currentKey].push(parseYamlScalar(listMatch[1]))
      continue
    }
    var kv = /^(\s*)([A-Za-z0-9_.-]+)\s*[:=]\s*(.*)$/.exec(line)
    if (kv && kv[1].length && currentKey &&
        (!Array.isArray(data[currentKey]) || !data[currentKey].length)) {
      if (Array.isArray(data[currentKey])) delete data[currentKey]
      data[currentKey + '.' + kv[2]] = parseYamlScalar(kv[3])
      continue
    }
    if (kv) kv = [kv[0], kv[2], kv[3]]
    if (!kv) continue
    currentKey = kv[1]
    var val = kv[2].trim()
    data[currentKey] = val === '' ? [] : parseYamlScalar(val)
  }
  return {data, raw, body: md.slice(match[0].length)}
}

var renderMetaValue = (key, value) => {
  if (Array.isArray(value)) {
    if (key === 'duesen_mm') {
      return value.map((item) => escapeHtml(String(item).replace('.', ',')) + ' mm').join(' · ')
    }
    if (key === 'related') {
      return value.map((item) => '<code>' + escapeHtml(item) + '</code>').join(' · ')
    }
    return value.map((item) => escapeHtml(item)).join(' · ')
  }
  if (key === 'preset_root') return '<code>' + escapeHtml(value) + '</code>'
  return escapeHtml(value)
}

var renderMetaCard = (meta, raw) => {
  if (!meta || !Object.keys(meta).length) return ''
  var parts = ['<div class="mdv-meta-card">']
  var top = []
  if (meta.type) top.push('<span class="mdv-meta-badge mdv-meta-type">' + escapeHtml(meta.type) + '</span>')
  if (meta.status) top.push('<span class="mdv-meta-badge mdv-meta-status">' + escapeHtml(meta.status) + '</span>')
  if (Array.isArray(meta.tags) && meta.tags.length) {
    top.push('<span class="mdv-meta-tags">' + meta.tags.map((tag) => '<span class="mdv-meta-tag">#' + escapeHtml(tag) + '</span>').join('') + '</span>')
  }
  if (top.length) parts.push('<div class="mdv-meta-top">' + top.join('') + '</div>')
  if (meta.summary) parts.push('<p class="mdv-meta-summary">' + escapeHtml(meta.summary) + '</p>')
  var fieldDefs = [
    ['drucker', 'Drucker'],
    ['platte', 'Platte'],
    ['duesen_mm', 'Düsen'],
    ['slicer', 'Slicer'],
    ['preset_root', 'Preset-Pfad'],
    ['spool_count', 'Spulen'],
    ['preset_count', 'Presets'],
    ['created', 'Erstellt'],
    ['updated', 'Aktualisiert'],
    ['reviewed', 'Geprüft'],
    ['related', 'Verwandt'],
  ]
  var fields = []
  var known = new Set(fieldDefs.map(([key]) => key)
    .concat(['type', 'status', 'tags', 'summary', 'aliases', 'title']))
  Object.keys(meta).forEach((key) => {
    if (!known.has(key)) fieldDefs.push([key, key])
  })
  fieldDefs.forEach(([key, label]) => {
    var value = meta[key]
    if (value === undefined || value === null || value === '' ||
        (Array.isArray(value) && !value.length)) return
    fields.push('<div class="mdv-meta-field"><span class="mdv-meta-label">' + label + '</span><span class="mdv-meta-value">' + renderMetaValue(key, value) + '</span></div>')
  })
  if (fields.length) parts.push('<div class="mdv-meta-grid">' + fields.join('') + '</div>')
  if (Array.isArray(meta.aliases) && meta.aliases.length) {
    parts.push('<div class="mdv-meta-aliases"><span class="mdv-meta-label">Aliase</span><span class="mdv-meta-value">' + meta.aliases.map((item) => escapeHtml(item)).join(' · ') + '</span></div>')
  }
  if (raw) {
    parts.push('<details class="mdv-meta-raw"><summary>YAML-Metadaten</summary><pre><code>' + escapeHtml(raw) + '</code></pre></details>')
  }
  parts.push('</div>')
  return parts.join('')
}

var insertMetaCard = (html, card) => {
  if (!card) return html
  var close = /<\/h1>/i.exec(html)
  if (close) {
    var end = close.index + close[0].length
    return html.slice(0, end) + card + html.slice(end)
  }
  return card + html
}

var frontmatter = (md) => {
  var parsed = parseFrontmatter(md)
  state.meta = parsed.data
  state.metaRaw = parsed.raw
  if (parsed.data.title) document.title = String(parsed.data.title)
  return parsed.body
}

var favicon = () => {
  var iconUrl = extensionUrl(`/icons/${state.icon}/16x16.png`)
  if (!iconUrl) return null
  var favicon = document.createElement('link')
  favicon.rel = 'icon'
  favicon.href = iconUrl
  $('head').appendChild(favicon)
  return favicon
}

var _escape = (str) =>
  str.replace(/[&<>]/g, (tag) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;'
  }[tag] || tag))

var start = () => {
  try {
    mount()
  }
  catch (err) {
    console.error(err)
    if (originalBody) restoreOriginalPage()
    else restoreVisibility()
  }
}

if (document.readyState === 'complete') {
  start()
}
else {
  var timeout = setInterval(() => {
    if (document.readyState === 'complete') {
      clearInterval(timeout)
      start()
    }
  }, 0)
}


md.detect = ({storage: {state, ready}, inject}) => {

  // application/octet-stream stays rejected by decision (#11):
  // it carries no format information and would match any download.
  var headers = {
    markdown: ['text/markdown', 'text/x-markdown', 'application/x-markdown', 'text/plain'],
    json: ['application/json', 'text/json', 'text/plain'],
    source: {
      nix: ['text/plain', 'text/x-nix', 'application/x-nix'],
      yaml: ['text/plain', 'text/yaml', 'text/x-yaml', 'application/yaml', 'application/x-yaml'],
      bash: ['text/plain', 'text/x-shellscript', 'application/x-sh', 'application/x-shellscript'],
      javascript: ['text/plain', 'text/javascript', 'application/javascript', 'application/x-javascript'],
      python: ['text/plain', 'text/x-python', 'text/x-python-script', 'application/x-python'],
      toml: ['text/plain', 'application/toml', 'text/toml', 'application/x-toml'],
    },
  }

  var mimeOf = (content) =>
    String(content || '').split(';')[0].trim().toLowerCase()

  var isHtmlMime = (mime) =>
    mime === 'text/html' ||
    mime === 'application/xhtml+xml' ||
    mime === 'text/xml' ||
    mime === 'application/xml'

  var headerCompatible = (format, content) => {
    if (!format) return false
    var mime = mimeOf(content)
    if (!mime || isHtmlMime(mime)) return false
    if (format.kind === 'markdown') {
      return headers.markdown.indexOf(mime) !== -1
    }
    if (format.kind === 'json') {
      return headers.json.indexOf(mime) !== -1 ||
        /^application\/[a-z0-9.+-]+\+json$/.test(mime)
    }
    return (headers.source[format.language] || []).indexOf(mime) !== -1
  }

  var tab = async (id, info, tab) => {
    if (info.status !== 'loading') return

    // Cold start: wait for the persisted state instead of dropping the
    // event (or reloading the tab) because state is still empty.
    await ready

    if (!state.enabled) {
      return
    }

    {
      // try
      chrome.scripting.executeScript({
        target: {tabId: id},
        func: () =>
          JSON.stringify({
            url: window.location.href,
            header: document.contentType,
            loaded: !!window.state,
          })
      }, (res) => {
        if (chrome.runtime.lastError || !res || !res[0]) {
          // origin not allowed
          return
        }

        try {
          var win = JSON.parse(res[0].result)
          if (!win) {
            return
          }
        }
        catch (err) {
          // JSON parse error
          return
        }

        if (win.loaded) {
          // anchor
          return
        }

        if (detect(win.header, win.url)) {
          inject(id, win.url)
        }
      })
    }
  }

  var originFor = (location) => {
    if (!state.origins) return null
    var host = location.hostname.replace(/^[^.]+\.(.*)/, '$1')
    var hostWithPort = location.host.replace(/^[^.]+\.(.*)/, '$1')
    var candidates = [
      location.origin,
      location.protocol + '//' + location.hostname,
      location.protocol + '//' + location.host,
      location.protocol + '//*.' + host,
      location.protocol + '//*.' + hostWithPort,
      '*://' + location.hostname,
      '*://' + location.host,
      '*://*.' + host,
      '*://*.' + hostWithPort,
      '*://*',
    ]
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] && state.origins[candidates[i]]) {
        return state.origins[candidates[i]]
      }
    }
    return null
  }

  var pathMatches = (origin, location) => {
    if (!origin || !origin.match) return false
    try {
      return new RegExp(origin.match).test(location.href)
    }
    catch (err) {
      return false
    }
  }

  var detect = (content, url) => {
    var location
    try {
      location = new URL(url)
    }
    catch (err) {
      return undefined
    }

    if (!['file:', 'http:', 'https:'].includes(location.protocol)) {
      return undefined
    }

    var origin = originFor(location)
    if (!origin) return undefined

    if (origin.path !== false && !pathMatches(origin, location)) return undefined

    var format = mdvFormatForUrl(url)
    if (!format) return undefined

    // Local files have no reliable HTTP header; keep their path-based format.
    if (location.protocol === 'file:') {
      return origin
    }

    // HTTP/HTTPS: extension and Content-Type must agree.
    if (origin.header !== false && !headerCompatible(format, content)) return undefined

    return origin
  }

  return {tab}
}

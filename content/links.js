// Pure link helpers, shared by content/index.js and the Node tests.

// A click on a local file link navigates (issue #26). The pinned
// preview is an explicit extra: Alt+click (or Alt+Enter). Hover shows
// the transient preview. Ctrl/Cmd/Shift keep native browser meaning.
function mdvPreviewClickAction (event) {
  if (!event || event.button !== 0) return 'navigate'
  if (event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    return 'pin-preview'
  }
  return 'navigate'
}

function mdvHomeDirFromUrl (href) {
  try {
    var match = /^(\/home\/[^/]+)(?:\/|$)/.exec(new URL(href).pathname)
    return match ? decodeURIComponent(match[1]) : null
  }
  catch (err) {
    return null
  }
}

// Finds absolute system paths (/home/…, /etc/…, …) and ~/… paths in
// prose. Segments may contain Unicode, parentheses, '#' and spaces
// (a space only joins when what follows still looks like a path part).
// Trailing sentence punctuation and unbalanced closing brackets are
// not part of the path. href is URL-encoded (issue #36).
function mdvFindSystemPaths (text, homeDir) {
  var segment = '[^\\s<>"\'`/]+(?: (?:[^\\s<>"\'`/]*\\.[A-Za-z0-9]{1,10}|[^\\s<>"\'`/]+(?=\\/)))*'
  var pattern = new RegExp(
    '(?<![\\w./~-])((?:\\/(?:home|mnt|media|etc|usr|var|opt|srv|boot|tmp|run|dev|proc|sys|root)|~)' +
    '(?:\\/' + segment + ')*\\/?)', 'g')
  var results = []
  var match
  while ((match = pattern.exec(text))) {
    var raw = match[1]
    var path = raw.replace(/(?:\.{2,}|[.,;:!?])+$/, '')
    // Drop unbalanced closing brackets, e.g. "(siehe /home/u/x.md)".
    for (var pair of [['(', ')'], ['[', ']'], ['{', '}']]) {
      while (path.endsWith(pair[1]) &&
             path.split(pair[1]).length > path.split(pair[0]).length) {
        path = path.slice(0, -1).replace(/(?:\.{2,}|[.,;:!?])+$/, '')
      }
    }
    if (!path || path === '~') continue
    var resolved = path
    if (path === '~' || path.startsWith('~/')) {
      if (!homeDir) continue
      resolved = homeDir + path.slice(1)
    }
    results.push({
      path: path,
      resolved: resolved,
      start: match.index,
      end: match.index + path.length,
      href: 'file://' + resolved.split('/').map(encodeURIComponent).join('/'),
    })
    pattern.lastIndex = match.index + path.length
  }
  return results
}

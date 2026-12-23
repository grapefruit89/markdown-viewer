// Runs at document_start on local files with a known viewer format.
// Hides the raw text before first paint so a hard reload (Ctrl+F5)
// never flashes unrendered Markdown (FOUC, issue #3). The background
// injection and content/index.js restore visibility once rendered;
// if the viewer is disabled or does not match, we restore immediately.
;(() => {
  var format = typeof mdvFormatForUrl === 'function'
    ? mdvFormatForUrl(location.href)
    : null
  if (!format) return

  var root = document.documentElement
  if (!root) return

  var restore = () => {
    root.style.visibility = ''
    root.removeAttribute('data-mdv-early-hidden')
  }

  root.style.visibility = 'hidden'
  root.setAttribute('data-mdv-early-hidden', '1')

  // Safety net: never leave a page hidden if injection does not happen.
  setTimeout(restore, 8000)

  try {
    chrome.storage.sync.get(['enabled', 'origins'], (res) => {
      if (chrome.runtime.lastError) {
        restore()
        return
      }
      var origin = res && res.origins && res.origins['file://']
      var enabled = !res || res.enabled !== false
      var matches = true
      if (origin && origin.match) {
        try { matches = new RegExp(origin.match).test(location.href) }
        catch (err) { matches = false }
      }
      if (!enabled || !origin || !matches) restore()
    })
  }
  catch (err) {
    restore()
  }
})()


md.inject = ({storage: {state}}) => async (id, url) => {

  var format = mdvFormatForUrl(url)
  if (!format) return

  var grammars = mdvPrismFiles(format)
  var isFile = /^file:/i.test(url)

  var restoreVisibility = () => chrome.scripting.executeScript({
    target: {tabId: id},
    func: () => {
      var root = document.documentElement
      if (root) root.style.visibility = ''
      var pre = document.querySelector('pre')
      if (pre) {
        pre.style.visibility = ''
        pre.style.display = ''
      }
    },
    injectImmediately: true
  }).catch(() => {})

  var hidden = false

  try {
    var result = await chrome.scripting.executeScript({
      target: {tabId: id},
      args: [{
        expectedUrl: url,
        isFile,
        theme: state.theme,
        colorMode: state.colorMode,
        raw: state.raw,
        content: state.content,
        icon: state.settings.icon,
      }],
      func: (_args) => {
        var root = document.documentElement
        if (!root) return false
        if (window.location.href !== _args.expectedUrl) return false
        if (!_args.isFile) {
          var mime = (document.contentType || '').split(';')[0].trim().toLowerCase()
          if (!mime || mime === 'text/html' || mime === 'application/xhtml+xml' ||
              mime === 'text/xml' || mime === 'application/xml') {
            return false
          }
        }
        if (window.__mdvInjected) return false
        window.__mdvInjected = true
        args = _args
        var originalPre = null
        var restore = () => {
          if (root) root.style.visibility = ''
          if (originalPre) {
            originalPre.style.visibility = ''
            originalPre.style.display = ''
          }
        }
        root.style.visibility = 'hidden'
        setTimeout(restore, 8000)
        var hide = () => {
          var pre = document.querySelector('pre')
          if (pre) {
            originalPre = pre
            pre.style.visibility = 'hidden'
          }
        }
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', hide, {once: true})
        }
        else {
          hide()
        }
        return true
      },
      injectImmediately: true
    })

    hidden = Boolean(result && result[0] && result[0].result === true)
    if (!hidden) return

    await chrome.scripting.insertCSS({
      target: {tabId: id},
      files: [
        '/content/tokens.css',
        '/content/index.css',
        '/content/themes.css',
      ]
    })

    await chrome.scripting.executeScript({
      target: {tabId: id},
      files: [
        '/vendor/dompurify.min.js',
        '/vendor/mithril.min.js',
        '/vendor/prism.min.js',
        ...grammars,
        '/vendor/prism-autoloader.min.js',
        '/content/prism.js',
        '/content/formats.js',
        '/content/scroll.js',
        '/content/links.js',
        '/content/index.js',
        '/content/autoreload.js',
      ].filter(Boolean).flat(),
      injectImmediately: true
    })
  }
  catch (err) {
    if (hidden) {
      try {
        await restoreVisibility()
      }
      catch (e) {}
    }
  }

}

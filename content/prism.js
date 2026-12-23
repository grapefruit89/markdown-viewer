
// Prism autoloader bridge (issue #21). Only bundled grammars are
// requested from the background. Unknown languages degrade once and
// for good to plain text: registering an empty grammar stops the
// autoloader from asking again in an endless message loop.
;(() => {
  if (typeof Prism === 'undefined' || !Prism.plugins ||
      !Prism.plugins.autoloader) return
  var requested = {}
  Prism.plugins.autoloader.addScript = (language, done) => {
    var known = typeof MDV_PRISM_FILES !== 'undefined' &&
      Object.prototype.hasOwnProperty.call(MDV_PRISM_FILES, language)
    if (!known) {
      if (!Prism.languages[language]) Prism.languages[language] = {}
      if (done) done()
      return
    }
    if (requested[language]) {
      if (done) done()
      return
    }
    requested[language] = true
    chrome.runtime.sendMessage({
      message: 'prism',
      language
    }, (res) => {
      void chrome.runtime.lastError
      if (!Prism.languages[language]) Prism.languages[language] = {}
      if (done) done(res)
    })
  }
})()

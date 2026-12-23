
importScripts('/vendor/markdown-it.min.js')
importScripts('/content/formats.js')
importScripts('/background/compilers/markdown-it.js')

importScripts('/background/storage.js')
importScripts('/background/webrequest.js')
importScripts('/background/detect.js')
importScripts('/background/inject.js')
importScripts('/background/messages.js')
importScripts('/background/xhr.js')
importScripts('/background/folder.js')
importScripts('/background/icon.js')
importScripts('/background/debug.js')

;(() => {
  var storage = md.storage(md)
  var debug = md.debug({storage})
  var inject = md.inject({storage})
  var detect = md.detect({storage, inject})
  var webrequest = md.webrequest({storage})
  var xhr = md.xhr()
  var folder = md.folder()
  var icon = md.icon({storage})

  var compilers = Object.keys(md.compilers)
    .reduce((all, compiler) => (
      all[compiler] = md.compilers[compiler]({storage}),
      all
    ), {})

  var messages = md.messages({storage, compilers, xhr, webrequest, icon, folder})

  chrome.tabs.onUpdated.addListener(detect.tab)
  chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
    if (debug.handleMessage(req, sender, sendResponse)) return true
    return messages(req, sender, sendResponse)
  })

  storage.ready.then(() => icon())
})()

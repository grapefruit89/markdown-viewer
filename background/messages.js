
md.messages = ({storage: {defaults, state, set, ready}, compilers, xhr, webrequest, icon, folder}) => {

  var handle = (req, sender, sendResponse) => {
    // Sender validation (#4): content messages only from tabs,
    // popup/options messages only from extension pages.
    if (sender && sender.id && chrome.runtime && sender.id !== chrome.runtime.id) { sendResponse({ok:false,error:'sender not allowed'}); return true }
    var fromTab = !!(sender && sender.tab && sender.tab.id !== undefined)
    var fromExtension = !!(sender && sender.url &&
      sender.url.indexOf('chrome-extension://') === 0)
    var contentMessages = ['markdown', 'autoreload', 'file.exists', 'folder.open', 'prism',
      'popup.colorMode', 'popup.raw']
    var extensionMessages = ['popup', 'popup.enabled', 'popup.advanced', 'options.origins', 'origin.add',
      'origin.remove', 'origin.update', 'options.settings', 'options.icon']
    if (contentMessages.indexOf(req.message) !== -1 && !fromTab) {
      sendResponse({ok: false, error: 'sender not allowed'}); return true
    }
    if (extensionMessages.indexOf(req.message) !== -1 && fromTab && !fromExtension) {
      sendResponse({ok: false, error: 'sender not allowed'}); return true
    }
    if (contentMessages.indexOf(req.message) === -1 &&
        extensionMessages.indexOf(req.message) === -1) {
      sendResponse({ok: false, error: 'unknown message'}); return true
    }

    // content
    if (req.message === 'markdown') {
      var html = compilers['markdown-it'].compile(req.markdown)
      sendResponse({message: 'html', html})
    }
    else if (req.message === 'autoreload') {
      xhr.get(req.location, (err, body) => {
        sendResponse({err, body})
      })
    }
    else if (req.message === 'file.exists') {
      fetch(req.url, {cache: 'no-store'}).then((res) => {
        sendResponse({ok: !!res.ok})
      }).catch((err) => {
        sendResponse({ok: false, err: String(err && err.message ? err.message : err)})
      })
      return true
    }
    else if (req.message === 'folder.open') {
      if (!folder || typeof folder.open !== 'function') {
        sendResponse({ok: false, err: 'folder helper unavailable'})
        return true
      }
      folder.open(req.path, req.fallbackUrl, (err, res) => {
        sendResponse({ok: !err, err: err || null, result: res || null})
      })
      return true
    }
    else if (req.message === 'prism') {
      var prismFile = Object.prototype.hasOwnProperty.call(MDV_PRISM_FILES, req.language)
        ? MDV_PRISM_FILES[req.language]
        : null
      if (!prismFile) {
        sendResponse({ok: false, error: 'unknown language'})
        return true
      }
      chrome.scripting.executeScript({
        target: {tabId: sender.tab.id},
        files: [prismFile],
        injectImmediately: true
      }, sendResponse)
    }

    // popup
    else if (req.message === 'popup') {
      sendResponse({enabled: state.enabled})
    }
    else if (req.message === 'popup.enabled') {
      set({enabled: req.enabled !== false}).then(
        () => sendResponse({ok: true}),
        (err) => sendResponse({ok: false, error: String(err && err.message ? err.message : err)}))
      return true
    }
    else if (req.message === 'popup.colorMode') {
      set({colorMode: req.colorMode})
      notifyContent({message: 'colorMode', colorMode: req.colorMode})
      sendResponse()
    }
    else if (req.message === 'popup.raw') {
      set({raw: req.raw})
      notifyContent({message: 'raw', raw: req.raw})
      sendResponse()
    }
    else if (req.message === 'popup.advanced') {
      chrome.runtime.openOptionsPage()
      sendResponse()
    }

    // origins view
    else if (req.message === 'options.origins') {
      sendResponse({
        origins: state.origins,
        match: state.match,
      })
    }
    // origins options
    else if (req.message === 'origin.add') {
      state.origins[req.origin] = {
        header: true,
        path: true,
        match: defaults.match,
      }
      set({origins: state.origins})
      sendResponse()
    }
    else if (req.message === 'origin.remove') {
      delete state.origins[req.origin]
      set({origins: state.origins})
      webrequest()
      sendResponse()
    }
    else if (req.message === 'origin.update') {
      state.origins[req.origin] = req.options
      set({origins: state.origins})
      webrequest()
      sendResponse()
    }

    // settings view
    else if (req.message === 'options.settings') {
      sendResponse(Object.assign({}, state.settings, {colorMode: state.colorMode || 'auto'}))
    }
    // settings options
    else if (req.message === 'options.icon') {
      set({settings: req.settings})
      icon()
      sendResponse()
    }

    return true
  }

  // Queue every message behind the initial storage load so popup and
  // options never read or write a half-initialized state.
  var queue = Promise.resolve()
  var dispatch = (req, sender, sendResponse) => {
    queue = queue.then(() => ready).then(() => {
      try { handle(req, sender, sendResponse) }
      catch (err) {
        try { sendResponse({ok: false, error: String(err && err.message ? err.message : err)}) } catch (e) {}
      }
    })
    return true
  }

  function notifyContent (req, res) {
    chrome.tabs.query({}, (tabs) => {
      ;(tabs || []).forEach((tab) => {
        if (!tab.id) return
        chrome.tabs.sendMessage(tab.id, req, (response) => {
          void chrome.runtime.lastError
          if (res) res(response)
        })
      })
    })
  }

  return dispatch
}

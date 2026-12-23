;(() => {
  var current = ''

  var response = (md) => {
    if (!current) {
      current = md
    }
    else if (current !== md) {
      state.reload.md = true
      current = md
      render(md)
    }
  }

  var stop = () => {
    if (state.reload.interval) {
      clearInterval(state.reload.interval)
      state.reload.interval = null
    }
  }

  var get = () => {
    if (!chrome.runtime || !chrome.runtime.id) {
      stop()
      return
    }
    if (location.protocol === 'file:') {
      try {
        chrome.runtime.sendMessage({
          message: 'autoreload',
          location: location.href
        }, (res) => {
          if (chrome.runtime.lastError) {
            stop()
            return
          }
          if (!res || res.err) {
            // Transient errors keep polling (#13)
            console.warn(res && res.err)
          }
          else {
            response(res.body)
          }
        })
      }
      catch (err) {
        if (/context invalidated/i.test(err && err.message)) {
          stop()
        }
        else {
          console.error(err)
        }
      }
    }
    else {
      var base = location.href.split('#')[0]
      var url = base + (base.indexOf('?') === -1 ? '?' : '&') + 'preventCache=' + Date.now()
      fetch(url, {cache: 'no-store', credentials: 'same-origin'})
        .then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.text() })
        .then((body) => response(body))
        .catch((err) => console.warn(err))
    }
  }

  get()
  state.reload.interval = setInterval(get, state.reload.ms)
})()

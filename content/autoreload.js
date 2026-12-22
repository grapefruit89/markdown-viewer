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
            console.error(res && res.err)
            stop()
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
      var url = location.href + (location.href.indexOf('?') === -1 ? '?' : '&') + 'preventCache=' + Date.now()
      fetch(url, {cache: 'no-store'})
        .then((res) => res.text())
        .then((body) => response(body))
        .catch((err) => {
          console.error(err)
          stop()
        })
    }
  }

  get()
  state.reload.interval = setInterval(get, state.reload.ms)
})()

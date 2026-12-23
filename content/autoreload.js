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

  var inFlight = false
  var failures = 0
  var get = () => {
    if (inFlight) return
    inFlight = true
    var done = (ok) => { inFlight = false; failures = ok ? 0 : Math.min(failures + 1, 5) }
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
            done(false); console.warn(res && res.err)
          }
          else {
            done(true); response(res.body)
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
        .then((body) => { done(true); response(body) })
        .catch((err) => { done(false); console.warn(err) })
    }
  }

  get()
  state.reload.interval = setInterval(() => { if (!failures || Math.random() < 1 / Math.pow(2, failures)) get() }, state.reload.ms)
})()

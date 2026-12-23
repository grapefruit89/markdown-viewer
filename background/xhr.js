md.xhr = () => {

  var get = (url, done) => {
    var base = url.split('#')[0]
    var target = /^file:/i.test(url) ? url
      : base + (base.indexOf('?') === -1 ? '?' : '&') + 'preventCache=' + Date.now()

    var called = false
    var finish = (err, body) => {
      if (called) return
      called = true
      try {
        done(err, body)
      }
      catch (e) {
        console.error(e)
      }
    }

    fetch(target, {cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(10000)})
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.text()
      })
      .then((body) => body.length > 2*1024*1024 ? finish('document too large') : finish(null, body))
      .catch((err) => finish(err && err.message ? String(err.message) : String(err)))
  }

  return {get}
}

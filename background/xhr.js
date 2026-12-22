md.xhr = () => {

  var get = (url, done) => {
    var target = /^file:/i.test(url)
      ? url
      : url + (url.indexOf('?') === -1 ? '?' : '&') + 'preventCache=' + Date.now()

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

    fetch(target, {cache: 'no-store'})
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.text()
      })
      .then((body) => finish(null, body))
      .catch((err) => finish(err && err.message ? String(err.message) : String(err)))
  }

  return {get}
}

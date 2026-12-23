md.folder = () => {
  var HOST = 'de.moritz.mdv_folder'

  var open = (path, fallbackUrl, done) => {
    var finish = (err, res) => {
      if (done) {
        try { done(err || null, res || null) } catch (e) {}
      }
    }
    var settled = false
    var timer = setTimeout(() => { if (!settled) { settled = true; finish('native host timeout', null) } }, 5000)
    try {
      chrome.runtime.sendNativeMessage(HOST, {cmd: 'openFolder', path: path}, (res) => {
        if (settled) return; settled = true; clearTimeout(timer)
        var nativeErr = chrome.runtime.lastError ? chrome.runtime.lastError.message : null
        if (!nativeErr && res && res.ok) {
          finish(null, res)
          return
        }
        var reason = nativeErr || (res && res.error) || 'native host failed'
        if (!fallbackUrl) {
          finish(reason, res)
          return
        }
        try {
          chrome.tabs.create({url: fallbackUrl}, () => {
            var tabErr = chrome.runtime.lastError ? chrome.runtime.lastError.message : null
            finish(tabErr || null, {ok: !tabErr, fallback: true, reason})
          })
        }
        catch (err) {
          finish(String(err), res)
        }
      })
    }
    catch (err) {
      finish(String(err))
    }
  }

  return {open}
}

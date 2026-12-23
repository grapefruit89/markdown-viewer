md.folder = () => {
  var HOST = 'de.moritz.mdv_folder'

  var open = (path, fallbackUrl, done) => {
    var finish = (err, res) => {
      if (done) {
        try { done(err || null, res || null) } catch (e) {}
      }
    }
    try {
      chrome.runtime.sendNativeMessage(HOST, {cmd: 'openFolder', path: path}, (res) => {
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

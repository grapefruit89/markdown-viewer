var input = document.querySelector('#viewer-enabled')
var fileHint = document.querySelector('#file-access-hint')
var fileLink = document.querySelector('#file-access-link')
var fileDetail = document.querySelector('#file-access-detail')

fileLink.href = 'chrome://extensions/?id=' + encodeURIComponent(chrome.runtime.id)
fileLink.addEventListener('click', (e) => {
  e.preventDefault()
  chrome.tabs.create({url: fileLink.href})
})

var refreshFileAccess = () => {
  if (!chrome.extension || typeof chrome.extension.isAllowedFileSchemeAccess !== 'function') {
    fileHint.hidden = true
    return
  }
  var handled = false
  var done = (allowed) => {
    if (handled) return
    handled = true
    if (chrome.runtime.lastError || typeof allowed !== 'boolean') {
      fileHint.hidden = true
      return
    }
    fileHint.hidden = false
    fileHint.classList.toggle('is-enabled', allowed)
    fileDetail.textContent = allowed
      ? 'Zugriff auf Datei-URLs ist aktiviert.'
      : 'Aktiviere dafür einmalig den Zugriff auf Datei-URLs.'
  }
  try {
    var result = chrome.extension.isAllowedFileSchemeAccess(done)
    if (result && typeof result.then === 'function') {
      result.then(done, () => {
        if (!handled) {
          handled = true
          fileHint.hidden = true
        }
      })
    }
  }
  catch (err) {
    fileHint.hidden = true
  }
}

refreshFileAccess()
window.addEventListener('focus', refreshFileAccess)

chrome.runtime.sendMessage({message: 'popup'}, (res) => {
  if (chrome.runtime.lastError || !res) return
  input.checked = res.enabled !== false
  input.disabled = false
})

input.addEventListener('change', () => {
  chrome.runtime.sendMessage({
    message: 'popup.enabled',
    enabled: input.checked
  })
})

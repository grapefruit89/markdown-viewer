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
    fileHint.hidden = allowed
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

var popupError = document.querySelector('#popup-error')
var showPopupError = (text) => {
  popupError.textContent = text
  popupError.hidden = !text
}
chrome.runtime.sendMessage({message: 'popup'}, (res) => {
  if (chrome.runtime.lastError || !res) {
    showPopupError('Erweiterung antwortet nicht. Bitte erneut öffnen.')
    return
  }
  input.checked = res.enabled !== false
  input.disabled = false
})
input.addEventListener('change', () => {
  var wanted = input.checked
  chrome.runtime.sendMessage({
    message: 'popup.enabled',
    enabled: wanted
  }, (res) => {
    if (chrome.runtime.lastError || (res && res.ok === false)) {
      input.checked = !wanted
      showPopupError('Änderung konnte nicht gespeichert werden.')
    }
    else showPopupError('')
  })
})
document.querySelector('#open-options').addEventListener('click', () => {
  if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage()
  else chrome.tabs.create({url: chrome.runtime.getURL('options/index.html')})
})

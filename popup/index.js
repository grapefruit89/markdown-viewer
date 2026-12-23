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

// Agent access: one switch in the popup is the whole setup. Enabling
// generates a fresh token, stores opt-in + token + expiry in
// chrome.storage.local (the bridge reacts to the storage change),
// and offers the exact command the agent runs to connect. Disabling
// removes token and opt-in, which disconnects the bridge at once.
var agentInput = document.querySelector('#agent-enabled')
var agentDetail = document.querySelector('#agent-detail')
var agentStatus = document.querySelector('#agent-status')
var agentCopy = document.querySelector('#agent-copy')
var agentToken = ''

var newAgentToken = () => {
  var bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

var agentCommand = () =>
  'MDV_DEBUG_TOKEN=' + agentToken + ' python3 tools/mdv-debug-server.py'

var refreshAgentStatus = () => {
  chrome.runtime.sendMessage({message: 'debug.status'}, (res) => {
    if (chrome.runtime.lastError || !res) return
    agentInput.checked = !!res.enabled
    agentDetail.hidden = !res.enabled
    if (!res.enabled) return
    var minutes = res.expiresAt
      ? Math.max(0, Math.round((res.expiresAt - Date.now()) / 60000))
      : null
    agentStatus.textContent = res.authenticated
      ? 'Agent verbunden' + (minutes !== null ? ' · noch ' + minutes + ' Min.' : '')
      : 'Warte auf Agenten …' + (minutes !== null ? ' · noch ' + minutes + ' Min.' : '')
    agentStatus.classList.toggle('is-connected', !!res.authenticated)
  })
}

chrome.storage.local.get(['mdvDebugBridge', 'mdvDebugToken'], (cfg) => {
  if (chrome.runtime.lastError) return
  agentToken = cfg.mdvDebugToken || ''
  agentInput.checked = cfg.mdvDebugBridge === true && !!agentToken
  agentDetail.hidden = !agentInput.checked
  refreshAgentStatus()
})
setInterval(refreshAgentStatus, 2000)

agentInput.addEventListener('change', () => {
  if (agentInput.checked) {
    agentToken = newAgentToken()
    chrome.storage.local.set({
      mdvDebugBridge: true,
      mdvDebugToken: agentToken,
      mdvDebugExpires: Date.now() + 60 * 60 * 1000,
    }, refreshAgentStatus)
  }
  else {
    agentToken = ''
    chrome.storage.local.remove(
      ['mdvDebugBridge', 'mdvDebugToken', 'mdvDebugExpires'],
      refreshAgentStatus)
  }
})

agentCopy.addEventListener('click', async () => {
  if (!agentToken) return
  try {
    await navigator.clipboard.writeText(agentCommand())
    agentCopy.textContent = 'Kopiert ✓'
  }
  catch (err) {
    agentCopy.textContent = agentCommand()
  }
  setTimeout(() => {
    agentCopy.textContent = 'Verbindungsbefehl kopieren'
  }, 2000)
})

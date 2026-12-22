
md.icon = ({storage: {state}}) => () => {
  var tries = 0
  var apply = () => {
    if (!state || !state.settings || !state.settings.icon) {
      if (tries++ < 30) setTimeout(apply, 100)
      return
    }
    chrome.action.setIcon({
      path: [16, 19, 38, 48, 128].reduce((all, size) => (
        all[size] = `/icons/${state.settings.icon}/${size}x${size}.png`,
        all
      ), {})
    }, () => void chrome.runtime.lastError)
  }
  setTimeout(apply, 0)
}

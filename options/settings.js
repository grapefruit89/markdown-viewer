
var Settings = () => {
  var defaults = {
    icon: 'default',
    theme: 'light',
    _icons: ['default', 'light', 'dark'],
  }

  var state = Object.assign({}, defaults)

  chrome.runtime.sendMessage({message: 'options.settings'}, (res) => {
    Object.assign(state, res)
    document.querySelector('body').classList.add(state.theme)
    m.redraw()
  })

  var events = {
    icon: (e) => {
      state.icon = state._icons[e.target.selectedIndex]
      chrome.runtime.sendMessage({
        message: 'options.icon',
        settings: {
          icon: state.icon,
          theme: state.theme,
        },
      })
    },
  }

  var render = () => [
    m('.row',
      m('.col-xxl-6.col-xl-6.col-lg-6.col-md-6.col-sm-12',
        m('span.m-label',
          'Extension Icon'
        )
      ),
      m('.col-xxl-6.col-xl-6.col-lg-6.col-md-6.col-sm-12',
        m('select.mdc-elevation--z2 m-select', {
          onchange: events.icon
          },
          state._icons.map((icon) =>
            m('option', {selected: state.icon === icon}, icon)
          )
        )
      ),
    ),
  ]

  return {state, render}
}

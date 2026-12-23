
var Settings = () => {
  var defaults = {
    icon: 'default',
    theme: 'light',
    colorMode: 'auto',
    _colorModes: ['auto', 'light', 'dark'],
    _icons: ['default', 'light', 'dark'],
  }

  var state = Object.assign({}, defaults)

  chrome.runtime.sendMessage({message: 'options.settings'}, (res) => {
    Object.assign(state, res)
    document.querySelector('body').classList.add(state.colorMode || 'auto')
    m.redraw()
  })

  var events = {
    colorMode: (e) => {
      state.colorMode = state._colorModes[e.target.selectedIndex]
      document.querySelector('body').classList.remove('auto', 'light', 'dark')
      document.querySelector('body').classList.add(state.colorMode)
      chrome.runtime.sendMessage({message: 'popup.colorMode', colorMode: state.colorMode})
    },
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
        m('span.m-label', 'Farbmodus')
      ),
      m('.col-xxl-6.col-xl-6.col-lg-6.col-md-6.col-sm-12',
        m('select.mdc-elevation--z2 m-select', {
          onchange: events.colorMode,
          'aria-label': 'Farbmodus',
          },
          state._colorModes.map((mode) =>
            m('option', {selected: state.colorMode === mode},
              {auto: 'Automatisch', light: 'Hell', dark: 'Dunkel'}[mode])
          )
        )
      ),
    ),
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

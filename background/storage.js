
// chrome.storage.sync.clear()
// chrome.permissions.getAll((p) => chrome.permissions.remove({origins: p.origins}))

md.storage = () => {

  var defaults = md.storage.defaults()

  var state = {}

  // Resolves once the persisted state is loaded and migrated. Detection,
  // messages and writes queue behind this promise, so a cold service
  // worker never acts on an empty state (issue #3).
  var ready = (async () => {
    var res = {}
    try {
      res = await chrome.storage.sync.get(null) || {}
    }
    catch (err) {
      res = {}
    }
    md.storage.bug(res)

    Object.assign(state, JSON.parse(JSON.stringify(
      !Object.keys(res).length ? defaults : res)))

    // mutate once per version, not on every start (#5)
    if (state.migrationVersion !== 2) {
      md.storage.migrations(state)
      state.migrationVersion = 2
    }

    if (res.marked !== undefined || res.remark !== undefined ||
        res['markdown-it'] !== undefined || res.compiler !== undefined) {
      try {
        await chrome.storage.sync.remove(
          ['marked', 'remark', 'markdown-it', 'compiler'])
      }
      catch (err) {}
    }

    try {
      await chrome.storage.sync.set(state)
    }
    catch (err) {}
    return state
  })()

  async function set (options) {
    // Queue behind the initial load: an early popup/options write must
    // not be overwritten by the load finishing afterwards.
    await ready
    Object.assign(state, options)
    await chrome.storage.sync.set(options)
  }

  return {defaults, state, set, ready}
}

md.storage.defaults = () => {
  var match = MDV_DEFAULT_MATCH

  return {
    enabled: true,
    theme: 'md-reader',
    colorMode: 'auto',
    raw: false,
    match,
    themes: {},
    content: {
      autoreload: true,
      syntax: true,
      toc: true,
    },
    origins: {
      'file://': {
        header: true,
        path: true,
        match,
      }
    },
    settings: {
      icon: 'default',
      theme: 'light',
    },
    custom: {
      theme: '',
      color: 'auto',
    }
  }
}

md.storage.bug = () => {
  // Permission cleanup disabled: browser-managed required host permissions
  // (e.g. file:///*) reject removal with an unhandled promise error.
}

md.storage.migrations = (state) => {
  // v3.6 -> v3.7
  if (state.origins && typeof state.origins['file://'] === 'object') {
    state.origins['file://'].csp = false
  }
  if (typeof state.theme === 'string') {
    state.theme = {name: state.theme}
  }
  if (state.themes === undefined) {
    state.themes = []
  }
  if (state.themes === undefined || state.themes instanceof Array) {
    state.themes = {wide: false}
  }
  if (typeof state.theme === 'object') {
    state.theme = state.theme.name
  }
  // v4.0 -> v5.0
  Object.keys(state.origins || {}).forEach((origin) => {
    state.origins[origin].csp = false
    state.origins[origin].encoding = ''
  })
  if (state.themes.wide !== undefined) {
    delete state.themes.wide
  }
  if (state.themes.width !== undefined) {
    delete state.themes.width
  }
  if (state.icon === undefined) {
    state.icon = false
  }
  // v5.0 -> v5.1
  if (state.header !== null) {
    Object.keys(state.origins || {}).forEach((origin) => {
      state.origins[origin].header = true
      state.origins[origin].path = true
      delete state.origins[origin].csp
      delete state.origins[origin].encoding
    })
    state.header = null
  }
  if (state.content && state.content.scroll !== undefined) {
    delete state.content.scroll
  }
  if (state.settings === undefined) {
    state.settings = {
      icon: state.icon === true ? 'light' : 'dark',
      theme: 'light'
    }
  }
  // v5.2 -> v5.3
  if (state.custom === undefined) {
    state.custom = {
      theme: '',
      color: 'auto'
    }
  }
  // mdv: switch existing installs to the MD Reader palette once
  if (state.mdvPalette !== 2) {
    state.theme = 'md-reader'
    state.mdvPalette = 2
  }
  state.theme = 'md-reader'
  if (!['auto', 'light', 'dark'].includes(state.colorMode)) {
    state.colorMode = 'auto'
  }
  if (typeof state.enabled !== 'boolean') {
    state.enabled = true
  }
  delete state.compiler
  delete state.marked
  delete state.remark
  delete state['markdown-it']
  state.content = {
    autoreload: true,
    syntax: true,
    toc: true,
  }
  var oldMatch = '\\.(?:markdown|mdown|mkdn|md|mkd|mdwn|mdtxt|mdtext|text)(?:#.*|\\?.*)?$'
  if (state.match === oldMatch) {
    state.match = MDV_DEFAULT_MATCH
  }
  Object.keys(state.origins || {}).forEach((origin) => {
    if (state.origins[origin].match === oldMatch) {
      state.origins[origin].match = MDV_DEFAULT_MATCH
    }
  })
}

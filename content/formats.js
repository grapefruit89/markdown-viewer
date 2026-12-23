
// Central file format and Prism language mapping.
var MDV_LANGUAGE_BY_EXTENSION = {
  markdown: 'markdown',
  mdown: 'markdown',
  mkdn: 'markdown',
  md: 'markdown',
  mkd: 'markdown',
  mdwn: 'markdown',
  mdtxt: 'markdown',
  mdtext: 'markdown',
  text: 'markdown',
  txt: 'markdown',
  json: 'json',
  jsonc: 'json',
  nix: 'nix',
  yaml: 'yaml',
  yml: 'yaml',
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  py: 'python',
  toml: 'toml',
}

var MDV_FORMAT_BY_LANGUAGE = {
  markdown: {kind: 'markdown', language: 'markdown'},
  json: {kind: 'json', language: 'json'},
  nix: {kind: 'source', language: 'nix'},
  yaml: {kind: 'source', language: 'yaml'},
  bash: {kind: 'source', language: 'bash'},
  javascript: {kind: 'source', language: 'javascript'},
  python: {kind: 'source', language: 'python'},
  toml: {kind: 'source', language: 'toml'},
}

var MDV_DEFAULT_MATCH = '\\.(?:' +
  Object.keys(MDV_LANGUAGE_BY_EXTENSION).join('|') +
  ')(?:#.*|\\?.*)?$'

var MDV_PRISM_FILES = {
  markdown: '/vendor/prism/prism-markdown.min.js',
  json: '/vendor/prism/prism-json.min.js',
  nix: '/vendor/prism/prism-nix.min.js',
  yaml: '/vendor/prism/prism-yaml.min.js',
  bash: '/vendor/prism/prism-bash.min.js',
  javascript: '/vendor/prism/prism-javascript.min.js',
  python: '/vendor/prism/prism-python.min.js',
  toml: '/vendor/prism/prism-toml.min.js',
}

function mdvFormatForUrl (url) {
  try {
    var path = new URL(url).pathname
    var match = /\.([^./]+)$/.exec(path)
    var extension = match && match[1].toLowerCase()
    var language = extension && MDV_LANGUAGE_BY_EXTENSION[extension]
    return language ? MDV_FORMAT_BY_LANGUAGE[language] : null
  }
  catch (err) {
    return null
  }
}

function mdvPrismFiles (format) {
  if (!format) return []
  var languages = format.language === 'nix' ? ['yaml', 'nix'] : [format.language]
  return languages.map((language) => MDV_PRISM_FILES[language]).filter(Boolean)
}

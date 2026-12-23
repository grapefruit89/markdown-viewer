
var md = {compilers: {}}

md.compilers['markdown-it'] = (() => {
  var defaults = {
    breaks: true,
    html: true,
    linkify: true,
    langPrefix: 'language-',
    sub: true,
    sup: true,
    tasklists: true,
  }

  var splitTableParagraphs = (markdown) => {
    var lines = markdown.split('\n')
    var out = []
    var inFence = false
    var inTable = false
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i]
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence
        inTable = false
        out.push(line)
        continue
      }
      if (!inFence) {
        var hasPipe = line.indexOf('|') !== -1
        if (inTable && line.trim() && !hasPipe) {
          out.push('')
          inTable = false
        }
        if (!inTable && hasPipe) {
          var next = lines[i + 1] || ''
          if (next.indexOf('|') !== -1 && next.indexOf('-') !== -1 && /^[\s|:-]+$/.test(next)) {
            inTable = true
          }
        }
        if (inTable && !line.trim()) {
          inTable = false
        }
      }
      out.push(line)
    }
    return out.join('\n')
  }

  var ctor = () => ({
    defaults,
    compile: (markdown) =>
      mdit.mdit({
        breaks: defaults.breaks,
        html: defaults.html,
        linkify: defaults.linkify,
        langPrefix: defaults.langPrefix,
      })
        .use(mdit.anchor, {
          slugify: (s) => new mdit.slugger().slug(s)
        })
        .use(mdit.sub)
        .use(mdit.sup)
        .use(mdit.tasklists)
        .use(mdit.footnote)
        .use(mdit.deflist)
        .use(mdit.mark)
        .use(mdit.ins)
        .use(mdit.abbr)
        .use(mdit.cjk)
        // mdit.attrs stays OFF on purpose (issue #10): attribute syntax
        // could spoof viewer IDs/classes; DOMPurify would strip the
        // dangerous parts, but the feature is not worth the surface.
        .render(splitTableParagraphs(markdown))
  })

  return Object.assign(ctor, {defaults})
})()

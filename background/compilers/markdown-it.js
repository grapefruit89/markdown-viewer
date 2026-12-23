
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
    var fence = null
    var inTable = false
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i]
      var fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line)
      if (fenceMatch) {
        var marker = fenceMatch[1]
        if (!fence) fence = marker
        else if (marker.charAt(0) === fence.charAt(0) &&
                 marker.length >= fence.length &&
                 /^\s*(`{3,}|~{3,})\s*$/.test(line)) fence = null
        inTable = false
        out.push(line)
        continue
      }
      var inFence = !!fence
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
    compile: (markdown) => {
      if (typeof markdown !== 'string') throw new Error('markdown must be a string')
      if (markdown.length > 2 * 1024 * 1024) throw new Error('document too large (2 MB limit)')
      return mdit.mdit({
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
    }
  })

  return Object.assign(ctor, {defaults})
})()

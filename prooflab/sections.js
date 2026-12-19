// Separate explicitly numbered tasks without rewriting the source mathematics.
(function () {
  'use strict'
  const roman = ['i','ii','iii','iv','v','vi','vii','viii','ix','x','xi','xii']
  const labels = /\(([0-9]{1,4}|[ivx]{1,7}|[a-h]|[Ⅰ-Ⅻⅰ-ⅻ])\)|([①-⑳⑴-⒇])|([0-9]{1,4})([.)、])/gi
  const prompt = /[?？]|求|证|證|计算|算出|判断|判定|讨论|说明|写出|指出|比较|确定|画出|给出|化简|推导|解方程|解不等式|[问問]|示せ|示し|せよ|答え|調べ|述べ|なさい|ください|\b(?:find|prove|show|give|write|solve|determine|derive|compute|evaluate|calculate|explain|describe|decide|verify|state|establish|sketch|draw|maximi[sz]e|minimi[sz]e|simplify|obtain|what|how|why|which|question)\b/i
  const intro = /^(?:已知|设|若|假设|对于|次の|また|ただし|let\b|if\b|given\b|suppose\b|assume\b|please\b)/i

  function scanText(source) {
    // Keep offsets into the original string, even for fullwidth text and TeX.
    return source.replace(/[０-９（）Ａ-Ｚａ-ｚ．]/g, ch => ch.normalize('NFKC'))
      .replace(/`[^`\r\n]*`|\$\$[\s\S]*?\$\$|\$[^$\r\n]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\\begin\{([a-z*]+)\}[\s\S]*?\\end\{\1\}/gi,
        math => math.replace(/[^\r\n]/g, '~'))
  }

  function label(match) {
    const token = (match[1] || match[2] || match[3]).normalize('NFKC').replace(/[()]/g, '').toLowerCase()
    if (/^\d+$/.test(token)) {
      const kind = match[4] || (match[2] ? 'circled' : 'number')
      return { kind, n: token.startsWith('0') ? 0 : Number(token), id: '(' + token + ')' }
    }
    const letter = /^[a-h]$/.test(token)
    return { kind: letter ? 'letter' : 'roman', n: letter ? token.charCodeAt(0)-96 : roman.indexOf(token)+1, id: '(' + token + ')' }
  }

  function split(problem,includeStem=false) {
    if (typeof problem !== 'string' || problem.length > 64000) return []
    const s = scanText(problem)
    const markers = []
    for (const match of s.matchAll(labels)) {
      const start = match.index, end = start + match[0].length
      const before = s.slice(Math.max(0, start-80), start)
      const line = /(?:^|[\r\n])[^\S\r\n]*$/.test(before)
      if (!line && /\b(?:eq|fig|no)\.\s*$/i.test(before)) continue
      if (match[3]) {
        // Plain 1. / 2. labels must start lines. Never split decimal numbers.
        if (!line || (match[4] === '.' && /\d/.test(s[end]))) continue
      } else if (!line && !/[;；。.!！?？:：]\s*$/.test(before)) {
        // Weaker inline boundaries need an instruction. Ignore f(1), references
        // to previous parts and equation tags at the end of a formula.
        const after = s.slice(end, end+60)
        const next = after.split(/[\r\n;；。()]/, 1)[0].trim()
        const beginsGroup = /^\s*\((?:i|a|ⅰ|Ⅰ)\)/i.test(after)
        const adjacent = markers.length && markers.at(-1).end === start - before.match(/\s*$/)[0].length
        if (!adjacent && (!/[\s,，]$/.test(before) || (!beginsGroup && !intro.test(next) && next.search(prompt) !== 0) ||
            /(?:由|利用|根据|根据第|\b(?:from|by|use|using|in|see|part|equation|condition|and|or))\s*$/i.test(before))) continue
      }
      if (markers.length >= 24) return []
      markers.push({ ...label(match), start, end })
    }
    if (markers.length < 2) return []

    // Require complete, consecutive numbering at each level. Never silently
    // drop an empty part or return a partial answer for a longer question.
    const roots = []
    for (const [i, mark] of markers.entries()) {
      const end = markers[i+1]?.start ?? s.length
      const top = mark.kind === markers[0].kind
      const siblings = top ? roots : roots.at(-1).children
      if (mark.n !== siblings.length + 1 || (siblings.length && mark.kind !== siblings[0].kind)) return []
      siblings.push({ ...mark, text: problem.slice(mark.end, end).trim(), view: s.slice(mark.end, end).trim(), children: [] })
    }
    if (roots.length < 2) return []
    const result = []
    for (const root of roots) {
      const nested = root.children.length > 0
      if (root.children.length === 1) return []
      for (const leaf of nested ? root.children : [root]) {
        if (!leaf.text || result.length >= 12) return []
        const id = nested ? root.id + leaf.id : root.id
        const question = nested && root.text ? root.text + '\n' + leaf.text : leaf.text
        // Bare equation lists and numbered assumptions are not separate tasks.
        if (!prompt.test(leaf.view) && !(nested && prompt.test(root.view))) return []
        const part={id,question}
        if(includeStem)part.stem=problem.slice(0,markers[0].start).trim()
        result.push(part)
      }
    }
    return result
  }
  window.ProofSections = { split }
})()

/* Small, safe Markdown renderer for agreements (no library).
   Supports headings, bold/italic/code, links (http, https, mailto only), bullet and numbered lists,
   quotes, rules, code blocks and GitHub-style pipe tables (with alignment and \| escapes).
   Safety: raw HTML (tags, comments, script/style blocks) is removed first, then all text is escaped,
   so uploaded files cannot run scripts, add event handlers or create javascript: links. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.UVMarkdown = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function stripHtml(src) {
    return String(src || '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(script|style|iframe|object|embed|svg|math|template)\b[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<\/?[a-zA-Z!?][^>]*>/g, '');
  }

  function render(src) {
    const inline = t => esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/gi, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    const lines = stripHtml(src).replace(/\r\n?/g, '\n').split('\n'), out = [];
    const isRow = l => /^\s*\|.*\|\s*$/.test(l);
    const isSep = l => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-') && l.includes('|');
    const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
    const aligns = l => cells(l).map(c => /^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : '');
    const BLOCK = /^(#{1,4}\s|\s*>|\s*([-*•])\s+|\s*\d+[.)]\s+|\s*(-{3,}|\*{3,}|_{3,})\s*$|\s*```)/;
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if (/^\s*```/.test(l)) {
        const code = []; i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { code.push(lines[i]); i++; }
        i++; out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); continue;
      }
      if (isRow(l) && i + 1 < lines.length && isSep(lines[i + 1])) {
        const head = cells(l), al = aligns(lines[i + 1]); i += 2; const body = [];
        while (i < lines.length && isRow(lines[i])) { body.push(cells(lines[i])); i++; }
        const n = head.length, td = (tag, c, k) => `<${tag}${al[k] ? ` style="text-align:${al[k]}"` : ''}>${inline(c)}</${tag}>`;
        const row = (tag, r) => `<tr>${Array.from({ length: n }, (_, k) => td(tag, r[k] || '', k)).join('')}</tr>`;
        out.push(`<div class="mdtable${n >= 4 ? ' wide' : ''}"><table><thead>${row('th', head)}</thead><tbody>${body.map(r => row('td', r)).join('')}</tbody></table></div>`);
        continue;
      }
      if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { out.push(`<h${m[1].length + 1}>${inline(m[2])}</h${m[1].length + 1}>`); i++; continue; }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
      if (/^\s*>/.test(l)) { const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '')); i++; } out.push(`<blockquote>${q.map(x => inline(x)).join('<br>')}</blockquote>`); continue; }
      if (/^\s*([-*•])\s+/.test(l)) { const it = []; while (i < lines.length && /^\s*([-*•])\s+/.test(lines[i])) { it.push(lines[i].replace(/^\s*([-*•])\s+/, '')); i++; } out.push(`<ul>${it.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); continue; }
      if (/^\s*\d+[.)]\s+/.test(l)) { const it = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { it.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; } out.push(`<ol>${it.map(x => `<li>${inline(x)}</li>`).join('')}</ol>`); continue; }
      const p = [];
      while (i < lines.length && lines[i].trim() && !BLOCK.test(lines[i]) && !(isRow(lines[i]) && i + 1 < lines.length && isSep(lines[i + 1]))) { p.push(lines[i]); i++; }
      out.push(`<p>${p.map(x => inline(x)).join('<br>')}</p>`);
    }
    return out.join('');
  }
  return { render, stripHtml };
});

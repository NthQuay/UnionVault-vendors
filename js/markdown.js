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

  // Parse Markdown into blocks (used for both the on-screen render and the PDF).
  function parse(src) {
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
        i++; out.push({ t: 'code', text: code.join('\n') }); continue;
      }
      if (isRow(l) && i + 1 < lines.length && isSep(lines[i + 1])) {
        const head = cells(l), al = aligns(lines[i + 1]); i += 2; const rows = [];
        while (i < lines.length && isRow(lines[i])) { rows.push(cells(lines[i])); i++; }
        const n = head.length, pad = r => Array.from({ length: n }, (_, k) => r[k] || '');
        out.push({ t: 'table', head, rows: rows.map(pad), al: Array.from({ length: n }, (_, k) => al[k] || '') });
        continue;
      }
      if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { out.push({ t: 'h', level: m[1].length, text: m[2] }); i++; continue; }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push({ t: 'hr' }); i++; continue; }
      if (/^\s*>/.test(l)) { const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '')); i++; } out.push({ t: 'quote', lines: q }); continue; }
      if (/^\s*([-*•])\s+/.test(l)) { const it = []; while (i < lines.length && /^\s*([-*•])\s+/.test(lines[i])) { it.push(lines[i].replace(/^\s*([-*•])\s+/, '')); i++; } out.push({ t: 'ul', items: it }); continue; }
      if (/^\s*\d+[.)]\s+/.test(l)) { const it = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { it.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; } out.push({ t: 'ol', items: it }); continue; }
      const p = [];
      while (i < lines.length && lines[i].trim() && !BLOCK.test(lines[i]) && !(isRow(lines[i]) && i + 1 < lines.length && isSep(lines[i + 1]))) { p.push(lines[i]); i++; }
      out.push({ t: 'p', lines: p });
    }
    return out;
  }

  function render(src) {
    const inline = t => esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/gi, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return parse(src).map(b => {
      if (b.t === 'code') return `<pre><code>${esc(b.text)}</code></pre>`;
      if (b.t === 'table') {
        const td = (tag, c, k) => `<${tag}${b.al[k] ? ` style="text-align:${b.al[k]}"` : ''}>${inline(c)}</${tag}>`;
        const row = (tag, r) => `<tr>${r.map((c, k) => td(tag, c, k)).join('')}</tr>`;
        return `<div class="mdtable${b.head.length >= 4 ? ' wide' : ''}"><table><thead>${row('th', b.head)}</thead><tbody>${b.rows.map(r => row('td', r)).join('')}</tbody></table></div>`;
      }
      if (b.t === 'h' && b.level === 1) {
        // "Title: Party and Party" becomes a centred title block: title small, then each party on its own line with a small "and".
        const m = b.text.match(/^(.+?):\s*(.+?)\s+and\s+(.+)$/i);
        if (m) return `<div class="md-title"><span class="k">${inline(m[1])}</span><span class="n">${inline(m[2])}</span><span class="a">and</span><span class="n">${inline(m[3])}</span></div>`;
      }
      if (b.t === 'h') return `<h${b.level + 1}>${inline(b.text)}</h${b.level + 1}>`;
      if (b.t === 'hr') return '<hr>';
      if (b.t === 'quote') return `<blockquote>${b.lines.map(inline).join('<br>')}</blockquote>`;
      if (b.t === 'ul' || b.t === 'ol') return `<${b.t}>${b.items.map(x => `<li>${inline(x)}</li>`).join('')}</${b.t}>`;
      return `<p>${b.lines.map(inline).join('<br>')}</p>`;
    }).join('');
  }

  // ── details typed in by the partner at signing, filled into {{vendor_...}} tags in the agreement ──
  const TAGS = { vendor_legal_name: 'legal_name', vendor_abn: 'abn', vendor_address: 'address', vendor_notice_email: 'notice_email' };
  const TODO = '[to be completed at signing]';
  const hasTags = src => /\{\{\s*vendor_/i.test(String(src || ''));
  const unknownTags = src => [...new Set((String(src || '').match(/\{\{[^}]*\}\}/g) || []).filter(t => !(t.replace(/[{}\s]/g, '').toLowerCase() in TAGS)))];
  const abnValid = p => { const d = String(p || '').replace(/\s/g, ''); if (!/^\d{11}$/.test(d)) return false; const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]; return d.split('').reduce((s, c, i) => s + (Number(c) - (i === 0 ? 1 : 0)) * w[i], 0) % 89 === 0; };
  const spaceAbn = d => String(d).replace(/\s/g, '').replace(/^(\d{2})(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4');
  const clean = v => String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').replace(/[*`\[\]|<>{}\\]/g, ' ').replace(/\s+/g, ' ').trim();
  function fill(src, details) {
    const d = details || {};
    return String(src || '').replace(/\{\{\s*(vendor_[a-z_]+)\s*\}\}/gi, (all, k) => {
      const f = TAGS[k.toLowerCase()]; if (!f) return all;
      const v = clean(f === 'abn' ? spaceAbn(d[f] || '') : d[f]); return v || TODO;
    });
  }

  const sigWhen = iso => new Date(iso).toLocaleString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Australia/Brisbane', timeZoneName: 'short' });
  const cell = x => String(x == null ? '' : x).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
  function agreementMarkdown(a, partnerName) {
    const t = a.terms, rows = [];
    if (a.partner_confirmed_at) rows.push([partnerName || 'Partner', a.partner_signed_name || '—', sigWhen(a.partner_confirmed_at)]);
    if (a.union_vault_confirmed_at) rows.push(['Union Vault', a.union_vault_signed_name || '—', sigWhen(a.union_vault_confirmed_at)]);
    let md = fill(t.body_md, a.partner_details).replace(/\s+$/, '');
    if (!rows.length) return md + '\n';
    const waiting = [!a.partner_confirmed_at ? (partnerName || 'The partner') : null, !a.union_vault_confirmed_at ? 'Union Vault' : null].filter(Boolean);
    md += '\n\n---\n\n## Electronic signatures\n\nThis agreement (version ' + cell(t.version) + ') was signed electronically in the Vendor Portal. Each signatory typed their full name and ticked the box "By checking this box, I agree to the terms of this agreement". The portal recorded the typed name, the date and the time.\n\n| Party | Signed by (typed name) | Date and time |\n| --- | --- | --- |\n' + rows.map(r => '| ' + r.map(cell).join(' | ') + ' |').join('\n') + '\n';
    if (waiting.length) md += '\n' + waiting.join(' and ') + ' ' + (waiting.length > 1 ? 'have' : 'has') + ' not signed yet.\n';
    return md;
  }
  return { render, parse, stripHtml, agreementMarkdown, fill, hasTags, unknownTags, abnValid, spaceAbn, TODO };
});

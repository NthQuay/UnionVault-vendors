/* Builds a PDF of an agreement (text, tables and the electronic-signature note) with jsPDF + jspdf-autotable (both in js/vendor/).
   UVPdf.build(agreement, partnerName, jsPDF, MD) -> jsPDF document. UVPdf.load() loads the libraries on first use in the browser. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.UVPdf = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const GOLD = [196, 166, 122], INK = [44, 42, 39], MUTED = [142, 133, 118], LINE = [224, 214, 196];
  // standard PDF fonts only cover Latin-1 plus the common typographic marks; anything else becomes "?"
  const safe = s => String(s == null ? '' : s).replace(/[^\u0009\u000A -~ -ÿ‘’“”–—•…€™]/g, '?');
  // **bold**, *italic*, `code` and [text](url) -> styled runs
  function runs(text) {
    const out = []; const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g; let last = 0, m;
    const push = (t, st) => { if (t) out.push({ t: safe(t), st }); };
    while ((m = re.exec(text))) {
      push(text.slice(last, m.index), 'normal'); const x = m[0];
      if (x.startsWith('**')) push(x.slice(2, -2), 'bold'); else if (x[0] === '*') push(x.slice(1, -1), 'italic');
      else if (x[0] === '`') push(x.slice(1, -1), 'normal'); else push(x.slice(1, x.indexOf(']')), 'normal');
      last = m.index + x.length;
    }
    push(text.slice(last), 'normal'); return out;
  }
  const plain = t => runs(t).map(r => r.t).join('');

  function build(a, partnerName, jsPDF, MD) {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 54, MAXW = W - 2 * M, FS = 10.5, LH = 15;
    let y = M;
    const need = h => { if (y + h > H - M) { doc.addPage(); y = M; } };
    const setFont = (st, size) => { doc.setFont('helvetica', st); doc.setFontSize(size); };
    // word-wrapped paragraph of styled runs, starting at x with width w
    function para(text, x, w, size, baseStyle, color) {
      const words = []; runs(text).forEach(r => r.t.split(/(\s+)/).forEach(p => { if (p) words.push({ t: p, st: baseStyle === 'bold' ? 'bold' : r.st }); }));
      const lh = size * 1.4; let line = [], lw = 0;
      const flush = () => { need(lh); let cx = x; line.forEach(wd => { setFont(wd.st, size); doc.setTextColor(...color); doc.text(wd.t, cx, y + size); cx += wd.w; }); y += lh; line = []; lw = 0; };
      words.forEach(wd => {
        setFont(wd.st, size); wd.w = doc.getTextWidth(wd.t);
        if (/^\s+$/.test(wd.t)) { if (line.length) { line.push(wd); lw += wd.w; } return; }
        if (lw + wd.w > w && line.length) { while (line.length && /^\s+$/.test(line[line.length - 1].t)) line.pop(); flush(); }
        line.push(wd); lw += wd.w;
      });
      if (line.length) { while (line.length && /^\s+$/.test(line[line.length - 1].t)) line.pop(); flush(); }
    }
    const t = a.terms, md = MD.agreementMarkdown(a, partnerName), blocks = MD.parse((/^\s*#{1,4}\s/.test(t.body_md || '') ? '' : '# ' + t.title + '\n\n') + md);
    doc.setProperties({ title: safe(t.title) });
    setFont('normal', 8.5); doc.setTextColor(...MUTED);
    doc.text(safe('Version ' + t.version + '  |  effective ' + String(t.effective_from).slice(0, 10)), M, y + 8); y += 26;
    blocks.forEach(b => {
      if (b.t === 'h') { const sz = [0, 20, 15, 12.5, 11.5][b.level] || 11.5; y += b.level === 1 ? 2 : 8; need(sz * 2.4); para(b.text, M, MAXW, sz, 'bold', INK); y += 4; }
      else if (b.t === 'p') { para(b.lines.join(' '), M, MAXW, FS, 'normal', INK); y += 6; }
      else if (b.t === 'quote') { const y0 = y; para(b.lines.join(' '), M + 14, MAXW - 14, FS, 'normal', INK); doc.setDrawColor(...GOLD); doc.setLineWidth(2); doc.line(M + 4, y0 + 2, M + 4, y - 2); y += 6; }
      else if (b.t === 'ul' || b.t === 'ol') { b.items.forEach((it, k) => { need(LH); setFont('normal', FS); doc.setTextColor(...INK); doc.text(b.t === 'ul' ? '•' : (k + 1) + '.', M + 6, y + FS); para(it, M + 24, MAXW - 24, FS, 'normal', INK); y += 2; }); y += 4; }
      else if (b.t === 'hr') { need(20); y += 8; doc.setDrawColor(...LINE); doc.setLineWidth(0.8); doc.line(M, y, W - M, y); y += 14; }
      else if (b.t === 'code') { b.text.split('\n').forEach(l => { need(13); doc.setFont('courier', 'normal'); doc.setFontSize(9); doc.setTextColor(...INK); doc.text(safe(l), M + 6, y + 9); y += 13; }); y += 6; }
      else if (b.t === 'table') {
        doc.autoTable({ startY: y, margin: { left: M, right: M }, head: [b.head.map(plain)], body: b.rows.map(r => r.map(plain)),
          styles: { font: 'helvetica', fontSize: 9, cellPadding: 5, textColor: INK, lineColor: LINE, lineWidth: 0.6, valign: 'top' },
          headStyles: { fillColor: GOLD, textColor: [255, 255, 255], fontStyle: 'bold' }, bodyStyles: { fillColor: [255, 255, 255] }, alternateRowStyles: { fillColor: [255, 255, 255] },
          columnStyles: Object.fromEntries(b.al.map((al, k) => [k, { halign: al || 'left' }])) });
        y = doc.lastAutoTable.finalY + 12;
      }
    });
    const n = doc.getNumberOfPages();
    for (let p = 1; p <= n; p++) { doc.setPage(p); setFont('normal', 8); doc.setTextColor(...MUTED); doc.text('Page ' + p + ' of ' + n, W / 2, H - 28, { align: 'center' }); }
    return doc;
  }

  // browser only: load the two libraries once, when the first PDF is requested
  let loading = null;
  function load() {
    if (typeof window === 'undefined') return Promise.reject(new Error('browser only'));
    if (window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable) return Promise.resolve(window.jspdf.jsPDF);
    const add = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
    return loading || (loading = add('js/vendor/jspdf.umd.min.js').then(() => add('js/vendor/jspdf.plugin.autotable.min.js')).then(() => window.jspdf.jsPDF).catch(e => { loading = null; throw e; }));
  }
  return { build, load, runs, safe };
});

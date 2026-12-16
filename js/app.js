// Union Vault Vendors portal. Plain JavaScript, no build step. All data comes from the shared Supabase project
// through functions/policies defined in supabase/migrations/ in this repo (plus 20261110/20261111 in the main repo).
(function () {
  'use strict';
  const C = window.PORTAL_CONFIG, app = document.getElementById('app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pctText = r => (r == null ? null : Math.round(Number(r) * 100) + '%');
  // "Month-to-month · $12.99/mo", "3-month · $10.39/mo" … (monthly equivalent of what the client pays per billing period)
  const planText = (months, cents) => {
    if (!months) return '<span class="sub">—</span>';
    const per = cents == null ? '' : ' · ' + '$' + (Number(cents) / months / 100).toFixed(2) + '/mo';
    return (months === 1 ? 'Month-to-month' : months + '-month') + per;
  };
  const money = c => (Number(c) < 0 ? '-' : '') + '$' + (Math.abs(Number(c || 0)) / 100).toFixed(2);
  const fmtDay = iso => new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
  const fmtWhen = iso => new Date(iso).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const LINKS = { website: 'Website', contact: 'Contact form', instagram: 'Instagram', book: 'Book online', call: 'Call', email: 'Email' };
  const LCOL = { website: 'var(--c-web)', contact: 'var(--c-contact)', call: 'var(--c-call)', email: 'var(--c-email)', instagram: 'var(--c-ig)', book: 'var(--gold)' };
  const qs = new URLSearchParams(location.search);
  const demoKind = qs.get('demo');
  if (qs.get('theme') === 'dark' || qs.get('theme') === 'light') document.documentElement.dataset.theme = qs.get('theme');

  // ── data access (real = supabase-js; demo = fixtures) ──
  let api;
  // Demo mode (?demo=vendor|admin) is admin-only: it is switched on in boot() after a real admin sign-in is confirmed.
  {
    const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    api = {
      session: async () => (await sb.auth.getSession()).data.session,
      // Our own branded sign-in email (vendor-signin function, sent from "Union Vault Vendors"). If that is unreachable,
      // fall back to Supabase's built-in magic link so nobody is ever locked out.
      signIn: async email => {
        try { const r = await fetch(C.supabaseUrl + '/functions/v1/vendor-signin', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.supabaseKey }, body: JSON.stringify({ email }) }); if (r.ok) return; } catch (_) { /* fall through */ }
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + '/', shouldCreateUser: false } }); if (error) throw error;
      },
      signOut: async () => { await sb.auth.signOut(); location.reload(); },
      rpc: async (name, args) => { const { data, error } = await sb.rpc(name, args || {}); if (error) throw error; return data; },
      sendReady: async (body) => { const { data, error } = await sb.functions.invoke('send-agreement-ready', { body }); if (error) { let m = ''; try { m = (await error.context.json()).error; } catch (_) {} throw new Error(m || error.message); } return data; },
      sendNotice: async (partnerId) => { const { data, error } = await sb.functions.invoke('send-agreement-notice', { body: { partner_id: partnerId } }); if (error) throw error; return data; },
      select: async (table, o) => {
        let q = sb.from(table).select('*');
        if (o && o.eq) Object.entries(o.eq).forEach(([k, v]) => { q = q.eq(k, v); });
        if (o && o.order) q = q.order(o.order, { ascending: false });
        if (o && o.limit) q = q.limit(o.limit);
        const { data, error } = await q; if (error) throw error; return data;
      },
      requestAccess: async f => { const r = await fetch(C.supabaseUrl + '/functions/v1/vendor-request', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.supabaseKey }, body: JSON.stringify(f) }); if (!r.ok) throw new Error('request failed'); return r.json(); },
      reviewRequest: async (id, approve, note) => { const { data: { session } } = await sb.auth.getSession(); const r = await fetch(C.supabaseUrl + '/functions/v1/vendor-request-review', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.supabaseKey, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ id, approve, note }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'review failed'); return j; },
      upload: async (path, blob) => { const { error } = await sb.storage.from('vendor-media').upload(path, blob, { contentType: 'image/jpeg', upsert: false }); if (error) throw error; return path; },
      notifyBank: async () => { try { await sb.functions.invoke('bank-change-notify', { body: {} }); } catch (_) { /* the change is saved either way */ } },
      sendStatement: async (id, dry, resend) => { const { data, error } = await sb.functions.invoke('send-statement', { body: { statement_id: id, dry_run: !!dry, resend: !!resend } }); if (error) throw error; return data; },
      uploadStmtReceipt: async (path, file) => { const { error } = await sb.storage.from('statement-receipts').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }); if (error) throw error; return path; },
      receiptUrl: async path => { const { data, error } = await sb.storage.from('statement-receipts').createSignedUrl(path, 300); if (error) throw error; return data.signedUrl; },
      uploadReceipt: async (path, file) => { const { error } = await sb.storage.from('payout-receipts').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }); if (error) throw error; return path; }
    };
  }
  // A stored photo is a storage path (real) or a blob:/data: URL (demo, or just picked this session).
  const photoUrl = p => !p ? '' : /^(blob:|data:)/.test(p) ? p.replace(/'/g, '%27').replace(/"/g, '%22') : `${C.supabaseUrl}/storage/v1/object/public/vendor-media/${p}`;

  const S = { user: null, role: null, tab: null, msg: null, stmt: null, loginBusy: false, loginEmail: '', reqOpen: false, reqForm: null, reqDone: null, reqErr: null, reqBusy: false, ledgerPartner: null, userDetail: null, userQuery: '', ledgerPeriod: null, range: '30', draft: null, orig: null, vendorId: null, uploading: false, exportVendor: null, exportFrom: null, exportTo: null };
  // Vendors with a SIGNED, WRITTEN agreement to pay Union Vault a commission on bookings referred
  // through the app (the opposite direction to the referrals/commission_entries machinery above,
  // which is Union Vault paying the vendor). Today that's Storyline only — hardcoded here rather
  // than a new table, since this is a single bespoke arrangement, not a general program yet.
  const REFERRAL_PARTNERS = [{ id: 'storyline', name: 'Storyline Ceremonies', agreed: true }, { id: 'jordanleef', name: 'Jordan Leef Photography', agreed: false }];
  const initials = n => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'UV';
  // Navigation: pages are grouped into a few sections. Phone = bottom bar of sections + a small row of pages
  // for the open section; desktop = left sidebar. Pages keep their own keys (S.tab), so nothing else changes.
  const NAV_ICON = { home: '<path d="M3 11l9-8 9 8v10H3z"/>', people: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6"/>', money: '<path d="M3 7a2 2 0 012-2h12v4"/><path d="M3 7v11a2 2 0 002 2h14a1 1 0 001-1v-9a1 1 0 00-1-1H5a2 2 0 01-2-2z"/><circle cx="16.5" cy="14.5" r="1"/>', agree: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/>', dir: '<path d="M4 6h16M4 12h16M4 18h10"/>', sys: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', list: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15l5-5 5 5 3-3 5 5"/>', ref: '<path d="M5 12l5 5L20 6"/>' };
  const NAV_GROUPS = {
    admin: [['home', 'Home', ['overview']], ['people', 'People', ['users', 'requests']], ['money', 'Money', ['ledger', 'payouts', 'statements', 'bookings']], ['agree', 'Agreements', ['agreements']], ['dir', 'Directory', ['order']], ['sys', 'System', ['audit', 'export']]],
    vendor: [['home', 'Home', ['overview']], ['list', 'Listing', ['listing']], ['ref', 'Referrals', ['signups', 'clicks']], ['money', 'Money', ['statements']], ['agree', 'Agreement', ['agreement']]]
  };
  const navGroups = tabs => { const lab = Object.fromEntries(tabs); return (NAV_GROUPS[S.role] || []).map(([k, l, pages]) => ({ k, l, pages: pages.filter(p => p in lab).map(p => [p, lab[p]]) })).filter(g => g.pages.length); };
  const shell = (tabs, body) => {
    const groups = navGroups(tabs), cur = groups.find(g => g.pages.some(p => p[0] === S.tab)) || groups[0] || { pages: [] };
    const badge = g => (g.k === 'people' && S.nReq) ? `<span class="bd">${S.nReq}</span>` : '';
    const role = S.role === 'admin' ? 'admin' : 'vendor';
    return `${api.demo ? '<div class="demo">Sample data for design review</div>' : ''}
    <div class="hd"><div class="top rl ${role}"><div class="brand">UnionVault<span class="rl2">${role === 'admin' ? 'Admin' : 'Vendors'}</span></div>
    <div class="who"><span class="em">${esc(S.user && S.user.email)}</span><span class="av ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/></svg></span><a href="#" data-act="signout">Sign out</a></div></div>
    ${cur.pages.length > 1 ? `<div class="subnav rl ${role}">${cur.pages.map(([k, l]) => `<button class="ptab${S.tab === k ? ' on' : ''}" data-act="tab" data-tab="${k}">${l}</button>`).join('')}</div>` : ''}</div>
    <div class="lay rl ${role}"><nav class="side">${groups.map(g => `<div class="sg">${g.l}</div>${g.pages.map(([k, l]) => `<button class="si${S.tab === k ? ' on' : ''}" data-act="tab" data-tab="${k}">${l}</button>`).join('')}`).join('')}</nav>
    <div class="wrap">${S.msg ? `<div class="note ${S.msg.kind || ''}">${esc(S.msg.text)}</div>` : ''}${body}${['overview', 'agreement'].includes(S.tab) ? `<div class="sub" style="margin-top:30px;font-size:12px"><a href="terms.html" target="_blank" rel="noopener">Vendor Terms</a> · <a href="privacy.html" target="_blank" rel="noopener">Vendor Privacy Notice</a></div>` : ''}</div></div>
    <nav class="bn rl ${role}">${groups.map(g => `<button class="bi${g === cur ? ' on' : ''}" data-act="tab" data-tab="${g.pages[0][0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${NAV_ICON[g.k] || ''}</svg>${g.l}${badge(g)}</button>`).join('')}</nav>`;
  };
  const stat = (icon, l, n, s, col) => `<div class="stat"${col ? ` style="--c:${col}"` : ''}><div class="ic">${icon}</div><div class="l">${l}</div><div class="n">${n}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;

  // ── login ──
  // The Union Vault logo (black on light, white on dark). Files live on the main site.
  const logoHtml = w => `<img class="lg lg-l" src="https://unionvault.app/assets/email-logo-black.png" width="${w}" alt="Union Vault"><img class="lg lg-d" src="https://unionvault.app/assets/email-logo-white.png" width="${w}" alt="">`;
  function loginView(sent) {
    app.innerHTML = `<div class="login"><div class="loginlogo">${logoHtml(92)}<span class="pill" style="margin:6px 0 0">Vendors</span></div>
      <h1 style="margin-top:22px">Sign in</h1><p>Enter the email address we have for you. We’ll send a one-tap sign-in link.</p>
      ${S.msg ? `<div class="note ${S.msg.kind || ''}">${esc(S.msg.text)}</div>` : ''}
      ${S.loginBusy ? `<form id="loginform"><div class="field"><input type="email" id="email" value="${esc(S.loginEmail)}" readonly aria-busy="true"></div><button class="btn primary" style="width:100%;margin-top:8px" disabled><span class="spin" aria-hidden="true"></span>Sending your link…</button><div class="sub" style="margin-top:10px" role="status">Hang tight, this takes a few seconds. Please don’t tap again.</div></form>`
        : sent ? `<div class="sentbox" role="status"><div class="sentic" aria-hidden="true">✉️</div><b>Check your inbox</b><div class="sub" style="margin-top:4px">If <b>${esc(S.loginEmail)}</b> has a vendor account, a sign-in link is on its way. It can take a minute, and it’s worth checking your spam folder. You don’t need to tap anything else here.</div><a href="#" data-act="login-again" style="font-size:12.5px;display:inline-block;margin-top:10px">Use a different email</a></div>`
        : `<form id="loginform"><div class="field"><input type="email" id="email" placeholder="you@business.com" autocomplete="email" value="${esc(S.loginEmail)}" required></div><button class="btn primary" style="width:100%;margin-top:8px">Email me a sign-in link</button></form>`}
      <p style="font-size:13px;margin-top:24px">Not a Union Vault vendor yet? <a href="#" data-act="req-open">Request vendor access</a></p>
      <p style="font-size:12px;margin-top:6px">Questions? <a href="mailto:support@unionvault.app">support@unionvault.app</a></p>
      <p style="font-size:12px;margin-top:6px"><a href="terms.html">Vendor Terms</a> · <a href="privacy.html">Vendor Privacy Notice</a></p></div>${S.reqOpen ? requestModal() : ''}`;
  }
  // Pop-up form for a business that wants to be listed. Reviewed by the admin (Requests tab) before any login exists.
  function requestModal() {
    const d = S.reqDone, v = S.reqForm || {};
    return `<div class="mov" data-act="req-bg"><div class="mcard" role="dialog" aria-modal="true" aria-label="Request vendor access">
      <button class="mclose" data-act="req-close" aria-label="Close">×</button>
      ${d ? `<div style="text-align:center;padding:18px 0 6px"><div style="font-size:34px">✅</div><h2 style="font-size:26px;margin:6px 0">Request received</h2><p class="sub" style="font-size:13.5px">Thanks, ${esc(d)}. We’ll review it and email you at the address you gave. If approved, you’ll get a sign-in link for your vendor account.</p><button class="btn primary" data-act="req-close" style="margin-top:10px">Close</button></div>`
      : `<h2 style="font-size:28px;margin-bottom:2px">Request vendor access</h2><p class="sub" style="margin-bottom:12px">Tell us a little about your business. We review every request and email you with the outcome.</p>
      ${S.reqErr ? `<div class="note err">${esc(S.reqErr)}</div>` : ''}
      <form id="reqform" autocomplete="on" novalidate>
        <div class="row"><div class="field"><label for="rq-name">Your name</label><input id="rq-name" name="name" maxlength="80" required autocomplete="name" value="${esc(v.name)}"></div><div class="field"><label for="rq-biz">Business name</label><input id="rq-biz" name="business" maxlength="100" required autocomplete="organization" value="${esc(v.business)}"></div></div>
        <div class="row"><div class="field"><label for="rq-email">Email</label><input id="rq-email" name="email" type="email" maxlength="120" required autocomplete="email" value="${esc(v.email)}"></div><div class="field"><label for="rq-phone">Phone</label><input id="rq-phone" name="phone" type="tel" maxlength="40" required autocomplete="tel" value="${esc(v.phone)}"></div></div>
        <div class="field"><label for="rq-web">Website or Instagram</label><input id="rq-web" name="website" maxlength="200" placeholder="https://…" autocomplete="url" value="${esc(v.website)}"></div>
        <div class="field"><label for="rq-about">What is your business?</label><textarea id="rq-about" name="about" rows="4" maxlength="1000" required placeholder="e.g. Marriage celebrant and MC in Brisbane, ceremonies anywhere in South East Queensland…">${esc(v.about)}</textarea></div>
        <div class="field"><div class="lbl" style="margin-top:6px">What would you like? <span style="text-transform:none;letter-spacing:0">(choose at least one)</span></div>
          <label class="chk"><input type="checkbox" name="want_listing" ${v.want_listing ? 'checked' : ''}><span><b>Appear as a vendor on Union Vault</b><small>Couples planning on the app can find and contact you.</small></span></label>
          <label class="chk"><input type="checkbox" name="want_affiliate" ${v.want_affiliate ? 'checked' : ''}><span><b>Get an affiliate link</b><small>Earn commission when couples you refer subscribe to Union Vault.</small></span></label></div>
        <div style="position:absolute;left:-9999px" aria-hidden="true"><label>Leave this empty<input name="company_site" tabindex="-1" autocomplete="off"></label></div>
        <div class="sub" style="margin:2px 0 12px">We use these details only to review your request. See our <a href="terms.html" target="_blank" rel="noopener">Vendor Terms</a> and <a href="privacy.html" target="_blank" rel="noopener">Vendor Privacy Notice</a>.</div>
        <button class="btn primary" style="width:100%" ${S.reqBusy ? 'disabled' : ''}>${S.reqBusy ? 'Sending…' : 'Send request'}</button>
      </form>`}
    </div></div>`;
  }

  // ── dates & ranges ──
  const iso = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dayDiff = (a, b) => Math.round((b - a) / 86400000);
  const qStart = d => new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1);
  const qName = d => 'Q' + (Math.floor(d.getMonth() / 3) + 1) + ' ' + d.getFullYear();
  const fDate = (d, long) => d.toLocaleDateString('en-AU', long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
  const RANGES = [['7', '7 days'], ['30', '30 days'], ['quarter', 'This quarter'], ['all', 'All time']];

  function rangeBounds(rows) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const first = rows.length ? parse(rows[0].day) : addDays(today, -29);
    let start = S.range === '7' ? addDays(today, -6) : S.range === 'quarter' ? qStart(today) : S.range === 'all' ? first : addDays(today, -29);
    if (S.range === 'all' && dayDiff(start, today) < 6) start = addDays(today, -6);
    return { start, end: today, days: dayDiff(start, today) + 1 };
  }
  // Per-day totals for a window, optionally grouped by week for long windows.
  function series(rows, start, end) {
    const byDay = {}; rows.forEach(r => { (byDay[r.day] = byDay[r.day] || {}); byDay[r.day][r.link] = (byDay[r.day][r.link] || 0) + Number(r.clicks); });
    const days = []; for (let d = new Date(start); d <= end; d = addDays(d, 1)) days.push(new Date(d));
    const weekly = days.length > 120, pts = [];
    days.forEach(d => {
      const key = iso(d), by = byDay[key] || {};
      let p = weekly && pts.length && d.getDay() !== 1 ? pts[pts.length - 1] : null;
      if (!p) { p = { from: new Date(d), to: new Date(d), by: {}, total: 0 }; pts.push(p); }
      p.to = new Date(d);
      Object.entries(by).forEach(([l, n]) => { p.by[l] = (p.by[l] || 0) + n; p.total += n; });
    });
    return { pts, weekly };
  }
  const totalIn = (rows, a, b) => rows.reduce((t, r) => { const d = parse(r.day); return d >= a && d <= b ? t + Number(r.clicks) : t; }, 0);
  const byLinkIn = (rows, a, b) => rows.reduce((m, r) => { const d = parse(r.day); if (d >= a && d <= b) m[r.link] = (m[r.link] || 0) + Number(r.clicks); return m; }, {});

  // ── chart: smooth monotone area chart with date axis and hover tooltip ──
  let CHART = null;
  function niceMax(m) { if (m <= 5) return 5; const p = Math.pow(10, Math.floor(Math.log10(m))); for (const k of [1, 2, 2.5, 5, 10]) if (m <= k * p) return k * p; return 10 * p; }
  function monotone(xs, ys) {   // Fritsch–Carlson monotone cubic → SVG path (never overshoots, so no false dips)
    const n = xs.length; if (n < 2) return `M${xs[0]},${ys[0]}`;
    const dx = [], m = [], t = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = xs[i + 1] - xs[i]; m[i] = (ys[i + 1] - ys[i]) / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
    for (let i = 0; i < n - 1; i++) { if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; } const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; } }
    let d = `M${xs[0].toFixed(1)},${ys[0].toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) d += ` C${(xs[i] + dx[i] / 3).toFixed(1)},${(ys[i] + t[i] * dx[i] / 3).toFixed(1)} ${(xs[i + 1] - dx[i] / 3).toFixed(1)},${(ys[i + 1] - t[i + 1] * dx[i] / 3).toFixed(1)} ${xs[i + 1].toFixed(1)},${ys[i + 1].toFixed(1)}`;
    return d;
  }
  function chartSvg(sr) {
    const { pts, weekly } = sr, W = 640, H = 190, pl = 30, pb = 22, pr = 8, pt = 10;
    const mx = niceMax(Math.max(0, ...pts.map(p => p.total)));
    const X = i => pl + (pts.length < 2 ? 0 : i * (W - pl - pr) / (pts.length - 1)), Y = v => H - pb - v * (H - pb - pt) / mx;
    const xs = pts.map((_, i) => X(i)), ys = pts.map(p => Y(p.total));
    let g = '';
    (mx >= 4 ? [0, Math.round(mx / 2), mx] : [0, mx]).forEach(v => { g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--border)"/><text x="0" y="${Y(v) + 4}" font-size="10" fill="var(--muted)">${v}</text>`; });
    const ticks = Math.min(5, pts.length);
    for (let k = 0; k < ticks; k++) { const i = ticks === 1 ? 0 : Math.round(k * (pts.length - 1) / (ticks - 1)); g += `<text x="${X(i)}" y="${H - 5}" font-size="10" fill="var(--muted)" text-anchor="${k === 0 ? 'start' : k === ticks - 1 ? 'end' : 'middle'}">${fDate(pts[i].from)}</text>`; }
    const line = monotone(xs, ys), last = pts.length - 1;
    CHART = { pts, weekly, W, H, pl, pr, X, Y };
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Clicks over time"><defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity=".45"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs>${g}
      <path d="${line} L${X(last)},${H - pb} L${X(0)},${H - pb}Z" fill="url(#gr)"/><path d="${line}" fill="none" stroke="var(--gold-deep)" stroke-width="2.5" stroke-linejoin="round"/>
      <line id="ch-line" y1="${pt - 4}" y2="${H - pb}" stroke="var(--gold)" stroke-dasharray="3 3" opacity="0"/><circle id="ch-dot" r="5" fill="var(--gold-deep)" stroke="var(--card)" stroke-width="2" opacity="0"/></svg><div class="tip" id="ch-tip"></div>`;
  }
  function chartHover(e, box) {
    if (!CHART) return; const svg = box.querySelector('svg'), r = svg.getBoundingClientRect();
    const vx = (e.clientX - r.left) / r.width * CHART.W, n = CHART.pts.length;
    const i = Math.max(0, Math.min(n - 1, Math.round((vx - CHART.pl) / ((CHART.W - CHART.pl - CHART.pr) || 1) * (n - 1)))), p = CHART.pts[i];
    const x = CHART.X(i), y = CHART.Y(p.total), L = box.querySelector('#ch-line'), D = box.querySelector('#ch-dot'), T = box.querySelector('#ch-tip');
    L.setAttribute('x1', x); L.setAttribute('x2', x); L.setAttribute('opacity', 1); D.setAttribute('cx', x); D.setAttribute('cy', y); D.setAttribute('opacity', 1);
    const when = CHART.weekly ? `Week of ${fDate(p.from, true)}` : fDate(p.from, true);
    const parts = Object.entries(p.by).filter(([, v]) => v).map(([l, v]) => `${LINKS[l] || l} ${v}`).join(' · ');
    T.innerHTML = `${esc(when)} · <b>${p.total} click${p.total === 1 ? '' : 's'}</b>${parts ? `<br><small>${esc(parts)}</small>` : ''}`;
    T.style.left = (x / CHART.W * r.width) + 'px'; T.style.top = (y / CHART.H * r.height) + 'px'; T.style.opacity = 1;
  }

  // ── vendor data ──
  async function loadVendorData() {
    const [rows, recent, sum, refs, prof] = await Promise.all([api.rpc('vendor_clicks_all'), api.rpc('vendor_recent_clicks', { p_limit: 12 }), api.rpc('partner_summary'), api.rpc('partner_referrals'), api.select('vendor_profiles')]);
    S.avatar = initials(sum && sum.name);
    return { rows: (rows || []).map(r => ({ day: String(r.day).slice(0, 10), link: r.link, clicks: Number(r.clicks) })), recent, sum, refs, prof: (prof || [])[0] || {} };
  }
  const ago = iso => { const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000)); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

  async function vendorOverview() {
    const { rows, recent, sum, prof } = await loadVendorData();
    const hasL = sum.has_listing !== false, hasR = sum.referral_enabled !== false;      // what this partner asked for
    const { start, end, days } = rangeBounds(rows), all = S.range === 'all';
    const by = byLinkIn(rows, start, end), total = Object.values(by).reduce((a, b) => a + b, 0);
    const prevEnd = addDays(start, -1), prevStart = addDays(start, -days), prevTotal = totalIn(rows, prevStart, prevEnd);
    const delta = all || !prevTotal ? '' : (() => { const p = Math.round((total - prevTotal) / prevTotal * 100); return `<span class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}%</span> vs previous ${S.range === 'quarter' ? days + ' days' : days + ' days'}`; })();
    const pct = n => total ? Math.round((n / total) * 100) + '% of clicks' : '';
    const sr = series(rows, start, end);
    const allTime = rows.reduce((t, r) => t + r.clicks, 0), firstDay = rows.length ? parse(rows[0].day) : null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const qrows = []; if (firstDay) for (let q = qStart(today); q >= qStart(firstDay) && qrows.length < 4; q = new Date(q.getFullYear(), q.getMonth() - 3, 1)) { const e = new Date(q.getFullYear(), q.getMonth() + 3, 0); qrows.push(`${qName(q)}${q.getTime() === qStart(today).getTime() ? ' so far' : ''}: <b>${totalIn(rows, q, e)}</b>`); }
    const order = ['website', 'contact', 'call', 'email', 'instagram', 'book'].filter(l => by[l]);
    const live = prof.published ? '✓ Listing live' : '● Not published yet';
    const rate = prof.rating_score ? `<span class="badge">★ ${esc(Number(prof.rating_score).toFixed(1))} · ${esc(prof.rating_count)} reviews</span>` : '';
    const clicksHtml = `    <div class="seg" role="tablist">${RANGES.map(([k, l]) => `<button class="${S.range === k ? 'on' : ''}" data-act="range" data-range="${k}">${l}</button>`).join('')}</div>
    <div class="grid">${stat('👆', 'Total clicks', total.toLocaleString('en-AU'), delta)}${stat('🌐', 'Website', by.website || 0, pct(by.website || 0), 'var(--c-web)')}${stat('✉️', 'Contact form', by.contact || 0, pct(by.contact || 0), 'var(--c-contact)')}${stat('📞', 'Calls / emails', (by.call || 0) + (by.email || 0), pct((by.call || 0) + (by.email || 0)), 'var(--c-call)')}</div>
    <div class="two"><div class="card"><h3>Clicks over time</h3><div class="sub">${fDate(start, true)} – ${fDate(end, true)} · ${sr.weekly ? 'weekly' : 'daily'}</div>
      <div class="chartbox" data-chart="1">${total ? chartSvg(sr) : '<div class="sub" style="padding:30px 0">No clicks in this period yet.</div>'}</div></div>
      <div class="card"><h3>Where clicks go</h3><div class="sub">Share by button</div>
        ${order.map(l => `<div class="bar" style="--bc:${LCOL[l]}"><span>${esc(LINKS[l])}</span><div class="t"><i style="width:${total ? Math.round(by[l] / total * 100) : 0}%"></i></div><b>${by[l]}</b></div>`).join('') || '<div class="sub" style="margin-top:10px">Nothing yet.</div>'}
        <div style="border-top:1px solid var(--border);margin-top:14px;padding-top:12px"><div class="sub">All time</div><span class="n" style="font:600 30px Georgia,serif">${allTime.toLocaleString('en-AU')}</span> <span class="sub">clicks${firstDay ? ' since ' + fDate(firstDay, false) + ' ' + firstDay.getFullYear() : ''}</span>${qrows.length ? `<br><span class="sub">${qrows.join(' · ')}</span>` : ''}</div></div></div>`;
    const activityHtml = `<div class="card"><h3>Latest activity</h3><table class="act">${newest(recent, 'clicked_at').slice(0, 5).map(r => `<tr><td><span class="dot" style="--bc:${LCOL[r.link] || 'var(--gold)'}"></span>${esc(LINKS[r.link] || r.link)}</td><td class="mono sub">${esc(r.visitor_id)}</td><td class="sub" style="text-align:right">${ago(r.clicked_at)}</td></tr>`).join('') || '<tr><td class="sub">No clicks yet.</td></tr>'}</table>
      <div class="sub" style="margin-top:8px">Visitors are shown by an anonymous ID only. IDs differ for each vendor.</div></div>`;
    return `<div class="hero"><div class="logo">${prof.logo_path ? `<img src="${esc(photoUrl(prof.logo_path))}" alt="">` : esc(S.avatar)}</div>
      <div><h1>Welcome back 👋</h1><p>${esc(sum.name)}${prof.category_label ? ' · ' + esc(prof.category_label) : ''}</p>${hasL ? `<span class="badge">${live}</span>${rate}` : '<span class="badge">Affiliate partner</span>'}</div>
      ${hasL ? '<button class="cta" data-act="tab" data-tab="listing">View your listing →</button>' : '<button class="cta" data-act="tab" data-tab="referrals">See your referrals →</button>'}</div>
    ${hasL ? clicksHtml : ''}
    <div class="two even"${hasL ? '' : ' style="grid-template-columns:1fr"'}>${hasR ? `<div class="card"><h3>Referrals</h3><div class="sub">Couples you’ve sent to Union Vault</div>
      <div style="display:flex;gap:26px;margin-top:10px;flex-wrap:wrap"><div><div style="font:600 34px Georgia,serif">${sum.signups}</div><div class="sub">sign-ups</div></div><div><div style="font:600 34px Georgia,serif">${sum.active_subscribers}</div><div class="sub">paying</div></div><div><div style="font:600 34px Georgia,serif;color:var(--green)">${money(sum.earned_cents)}</div><div class="sub">commission, all time · ${pctText(sum.rate) ? pctText(sum.rate) + ' of fees, ex-GST' : 'rate to be agreed'}</div></div></div>
      <div style="margin-top:10px"><a href="#" data-act="tab" data-tab="referrals">Your referral link and sign-ups →</a></div></div>` : ''}
      ${hasL ? activityHtml : ''}</div>`;
  }

  async function vendorSignups() {
    const { sum, refs } = await loadVendorData();
    const link = `${C.appUrl}/?ref=${encodeURIComponent(sum.code)}`;
    const stRows = (await api.rpc('partner_statements')) || [];
    const qLab = r => qName(parse(String(r.period_start).slice(0, 10)));
    const unpaidQs = stRows.filter(r => !r.paid && Number(r.earned_cents) > 0).map(qLab).reverse();   // oldest first
    const owedWhen = unpaidQs.length ? (unpaidQs.length === 1 ? unpaidQs[0] : unpaidQs[0] + ' – ' + unpaidQs[unpaidQs.length - 1]) : '';
    const nowQ = qStart(new Date()), nowQRow = stRows.find(r => String(r.period_start).slice(0, 10) === iso(nowQ));
    const nowQEnd = new Date(nowQ.getFullYear(), nowQ.getMonth() + 3, 0);
    S._refs = newest(refs, 'signed_up_at').map(r => ({ ...r, _st: r.cancel_state === 'ended' ? 'cancelled' : r.cancel_state === 'requested' ? 'cancelling' : r.subscription_status === 'active' ? 'paying' : r.subscription_status === 'trialing' ? 'trial' : r.subscription_status === 'past_due' ? 'issue' : r.subscription_status === 'canceled' ? 'cancelled' : 'other' }));
    return `<div class="head"><div><h1>Sign-ups</h1><div class="sub">Couples you send to Union Vault with your link</div></div>
      <div class="linkbox"><span style="color:var(--muted)">Your referral link</span><br><b id="reflink">${esc(link)}</b> · <a href="#" data-act="copy" data-text="${esc(link)}">Copy</a></div></div>
      <div class="grid">${stat('🧑‍🤝‍🧑', 'Sign-ups', sum.signups, '')}${stat('💳', 'Paying subscribers', sum.active_subscribers, 'active now', 'var(--c-call)')}${stat('💰', 'Commission · ' + qName(nowQ) + ' so far', money(nowQRow ? nowQRow.earned_cents : 0), (sum.rate == null ? 'rate to be agreed' : pctText(sum.rate) + ' of fees, ex-GST') + ' · to ' + fmtDay(nowQEnd), 'var(--gold)')}${stat('🗓️', 'Awaiting payout' + (owedWhen ? ' · ' + esc(owedWhen) : ''), money(sum.unpaid_cents), 'paid quarterly in arrears', 'var(--c-email)')}</div>
      <div class="eyebrow">Referred sign-ups</div><div id="su">${signupsInner()}</div>
      <div class="sub" style="margin-top:8px">Referred users are shown by an anonymous ID only, with no names or emails.</div>`;
  }
  const SU_FILTERS = [['all', 'All'], ['paying', 'Paying'], ['trial', 'Free trial'], ['cancelling', 'Cancelling'], ['cancelled', 'Cancelled']];
  const SU_TAG = { paying: ['Paying', 't-ok'], trial: ['Free trial', 't-wait'], cancelling: ['Cancelling', 't-wait'], cancelled: ['Cancelled', 't-no'], issue: ['Payment issue', 't-wait'], other: ['Signed up', 't-no'] };
  function signupsInner() {
    const all = S._refs || [], f = S.suF || 'all', rows = all.filter(r => f === 'all' || r._st === f);
    const n = k => k === 'all' ? all.length : all.filter(r => r._st === k).length;
    return `<div class="fsel"><label>Show<select id="su-f">${SU_FILTERS.map(([k, l]) => `<option value="${k}"${f === k ? ' selected' : ''}>${l} (${n(k)})</option>`).join('')}</select></label></div>
      <div class="rows">${rows.map(r => { const [lab, cls] = SU_TAG[r._st] || SU_TAG.other;
        return `<div class="rw"><div class="rw-l"><div class="mono">${esc(r.anon_id)}</div><div class="sub">${r.plan_months ? planText(r.plan_months, r.plan_amount_cents) : 'No plan yet'}</div></div><div class="rw-r"><span class="tag ${cls}">${lab}</span><div class="sub">${fmtDay(r.signed_up_at)}</div></div></div>`; }).join('') || '<div class="rw sub">No sign-ups here yet.</div>'}</div>`;
  }
  async function vendorStatements() {
    const { sum } = await loadVendorData();
    S.vName = sum && sum.name;
    const stRows = (await api.rpc('partner_statements')) || [];
    let stm = []; try { stm = (await api.rpc('vendor_statements')) || []; } catch (_) { /* statements not installed yet */ }
    S._pay = null; try { S._pay = await api.rpc('payment_details_view'); } catch (_) { /* payment details not installed yet */ }
    const agr = await api.rpc('my_agreement');
    const firstQ = stRows.length ? qName(parse(String(stRows[stRows.length - 1].period_start).slice(0, 10))) : '';
    return `<div class="head"><div><h1>Statements</h1><div class="sub">Your quarterly referral commission</div></div></div>${agr && agr.status !== 'active' && agr.status !== 'ended' ? '<div class="note" style="margin-bottom:10px">Your statements appear here once your agreement is active, which needs both you and Union Vault to confirm it on the <b>Agreement</b> tab. Commission keeps building up in the meantime, and nothing is lost.</div>' : ''}${S._pay ? payCard(S._pay.partner, 'vendor') : ''}${vendorStatementCards(stm)}<div class="eyebrow" style="margin-top:14px">Referral commission</div><div class="sub" style="margin-bottom:8px">All time${firstQ ? ', since ' + esc(firstQ) : ''}: <b>${money(sum.earned_cents)}</b> earned</div>${statementsHtml(stRows)}`;
  }
  async function vendorClicks() {
    const html = await clickListHtml();
    return `<div class="head"><div><h1>Click list</h1><div class="sub">Couples who clicked through to your listing, and your bookings</div></div></div>${html}`;
  }
  // ── quarterly statements (clauses 7.2 and 8): shown to the vendor, issued by the admin ──
  const stLabel = s => s.kind === 'final' ? 'Final statement to ' + dayLong(s.period_end) : qName(parse(String(s.period_start).slice(0, 10))) + ' statement';
  const dayLong = d => d ? new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  const todayIso = () => iso(new Date());
  const stState = s => s.status === 'void' ? ['t-wait', 'Replaced'] : s.status === 'paid' ? ['t-ok', 'Paid'] : s.status === 'settled' ? ['t-ok', 'Nothing payable'] : s.payer === 'uv' && !s.sc_invoice_received_at ? ['t-wait', 'Waiting for invoice'] : String(s.effective_due || s.due_date).slice(0, 10) < todayIso() ? ['t-no', 'Overdue'] : ['t-wait', 'Due ' + fmtDay(s.effective_due || s.due_date)];
  const stOutcome = (s, who) => {
    const n = money(Math.abs(s.net_cents));
    const dd = s.payer === 'uv' ? s.effective_due : s.due_date;
    const due = dd ? dayLong(dd) : s.payer === 'uv' ? '14 days after Union Vault receives the invoice for the Referral Commission' : '14 days after it is issued';
    if (s.payer === 'none') return 'Nothing is payable for this period.';
    if (who === 'vendor') return s.payer === 'uv' ? `Union Vault owes you ${n}, due ${due}.` : `You owe Union Vault ${n}, due ${due}.`;
    return s.payer === 'uv' ? `You owe ${esc(s.partner_name || 'the partner')} ${n}, due ${due}.` : `${esc(s.partner_name || 'The partner')} owes you ${n}, due ${due}.`;
  };
  const stRef = s => s.kind === 'final' ? 'SCxUV-FINAL-' + String(s.period_end).slice(0, 4) : 'SCxUV-Q' + (Math.floor((Number(String(s.period_start).slice(5, 7)) - 1) / 3) + 1) + '-' + String(s.period_start).slice(0, 4);
  const detTable = (d, extra) => `<table class="mini"><tr><td>Account name</td><td>${esc(d.account_name)}</td></tr><tr><td>BSB / Account</td><td>${esc(d.bsb)} / ${esc(d.account_number)}</td></tr>${d.payid ? `<tr><td>PayID</td><td>${esc(d.payid)}</td></tr>` : ''}${extra || ''}</table>`;
  const changedWarn = d => d && d.changed ? `<div style="margin-top:8px;color:var(--red);font-size:13px"><b>These details changed on ${esc(dayLong(d.changed_at))}.</b> Confirm them by phone before paying.</div>` : '';
  // "Pay to" box on a statement: d = the payee's details, missing = what to say if they have not been added
  const payToBox = (d, s, missing) => `<div style="background:var(--surface);border-radius:10px;padding:10px 12px;margin:8px 0"><div class="eyebrow">Pay to</div>${d ? detTable(d, `<tr><td>Reference to use</td><td><b>${esc(stRef(s))}</b></td></tr>`) + changedWarn(d) : `<div class="sub">${esc(missing)}</div>`}</div>`;
  // Each party's own details: who = 'uv' (admin) or 'vendor'
  const payCard = (d, who) => {
    const ed = S.editPay === who, v = k => esc((d && d[k]) || '');
    const title = who === 'uv' ? 'Union Vault payment details' : 'Your payment details';
    const sub = who === 'uv' ? 'Shown to a partner whenever they owe Union Vault, and included in the statement email. Only admins can change them.' : 'Where Union Vault pays you. You can change them here whenever you need to.';
    const head = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><b>${title}</b>${ed ? '' : `<button class="btn sm" data-act="pay-edit" data-who="${who}">${d ? 'Edit' : 'Add details'}</button>`}</div>`;
    if (!ed) return `<div class="card" style="margin-bottom:14px">${head}<div class="sub" style="margin:2px 0 6px">${sub}</div>${d ? detTable(d) + `<div class="sub" style="margin-top:8px">Last ${d.changed_at ? 'changed' : 'saved'} ${esc(dayLong(d.changed_at || d.updated_at))}.</div>` : '<div class="note">Not added yet.</div>'}</div>`;
    return `<div class="card" style="margin-bottom:14px">${head}<div class="sub" style="margin:2px 0 10px">${sub}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px"><label class="sub">Account name<input id="pd-n" value="${v('account_name')}" maxlength="100"></label><label class="sub">BSB<input id="pd-b" value="${v('bsb')}" maxlength="7" inputmode="numeric" placeholder="000-000"></label><label class="sub">Account number<input id="pd-a" value="${v('account_number')}" maxlength="9" inputmode="numeric"></label>${who === 'uv' ? `<label class="sub">PayID (optional)<input id="pd-p" value="${v('payid')}" maxlength="100"></label>` : ''}</div>
      <div style="margin-top:10px"><button class="btn primary" data-act="pay-save" data-who="${who}">Save payment details</button> <button class="btn" data-act="pay-cancel">Cancel</button></div>
      <div class="sub" style="margin-top:6px">${d ? 'When you save a change, ' + (who === 'uv' ? 'your partners are' : 'Union Vault is') + ' emailed that the details changed (the numbers are not in the email), and the change is recorded.' : 'Check the numbers carefully before saving.'}</div></div>`;
  };
  const stTotals = s => { const k = s.partner_name ? -1 : 1; return `<table class="mini"><tr><td>Referral Commission (Union Vault owes ${s.partner_name ? 'the partner' : 'you'})</td><td style="text-align:right">${money(k * s.referral_cents)}</td></tr>
    <tr><td>Booking Commission (${s.partner_name ? 'the partner owes' : 'you owe'} Union Vault)</td><td style="text-align:right">${money(-k * s.booking_cents)}</td></tr>
    ${Number(s.adjustment_cents) ? `<tr><td>Adjustment: bookings cancelled after an earlier statement</td><td style="text-align:right">${money(-k * s.adjustment_cents)}</td></tr>` : ''}
    <tr><td><b>Net</b></td><td style="text-align:right"><b>${money(k * s.net_cents)}</b></td></tr></table>`; };
  const stLines = (lines, admin) => { const L = lines || [], k = admin ? -1 : 1; if (!L.length) return '<div class="sub">No activity in this period.</div>'; const row = l => l.type === 'referral' ? ['Referral Commission', (l.kind === 'reversal' ? 'Refund or reversal, ' : 'Subscription, ') + fmtDay(l.at) + (l.plan_months ? ' · ' + (l.plan_months === 1 ? 'monthly' : l.plan_months === 12 ? 'yearly' : l.plan_months + '-month') + ' plan' : '') + (l.paid_cents != null ? ' · ' + money(l.paid_cents) + ' ex GST' + (l.kind === 'reversal' ? ' refunded' : ' paid') : ''), k * l.commission_cents]
      : l.type === 'booking' ? ['Booking Commission', (SERVICES[l.service] || l.service) + ' · ' + 'Booking Fee ' + money(l.vendor_fee_cents) + ' ex GST · deposit paid ' + (l.deposit_paid_date ? fmtDay(l.deposit_paid_date) : '—') + (l.booked_date ? ' · booked ' + fmtDay(l.booked_date) : ''), -k * l.commission_cents]
      : ['Adjustment', (SERVICES[l.service] || l.service) + ' · ' + (l.reason || ''), -k * l.commission_cents];
    return `<div class="tablewrap"><table><tr><th>Type</th><th>Detail</th><th style="text-align:right">Amount</th></tr>${L.map(l => { const [a, b, c] = row(l); return `<tr><td>${esc(a)}</td><td class="sub">${esc(b)}</td><td style="text-align:right">${money(c)}</td></tr>`; }).join('')}</table></div>`; };
  // SC's own invoice for the Referral Commission (8.4(d)): SC uploads it, UV can also record the day it received it by email
  const scInvoiceBox = (s, admin) => {
    if (s.status === 'void' || s.payer !== 'uv' || !(s.referral_cents > 0)) return '';   // when SC owes UV, UV's invoice already deducts the Referral Commission
    const got = s.sc_invoice_received_at ? `<div class="sub" style="margin-top:6px">Invoice for the ${money(s.referral_cents)} Referral Commission received ${esc(dayLong(s.sc_invoice_received_at))}${s.sc_invoice_path ? ` · <a href="#" data-act="stmt-receipt" data-path="${esc(s.sc_invoice_path)}">view the file</a>` : ''}. ${s.status === 'paid' ? '' : s.payer === 'uv' ? 'Payment is due ' + esc(dayLong(s.effective_due)) + ' (14 days from the later of the statement date and this date).' : ''}</div>` : '';
    if (s.status !== 'issued') return got;
    if (admin) return got + `<div class="bkform" style="margin-top:10px"><div class="sub" style="margin-bottom:6px">${s.sc_invoice_received_at ? 'Change the date Union Vault received the invoice' : 'The partner has not sent its invoice for the ' + money(s.referral_cents) + ' Referral Commission yet. If it arrived by email, record the date you received it.'}</div><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end"><label class="sub">Date received<br><input id="si-d-${esc(s.id)}" type="date" max="${todayIso()}" style="width:160px"></label><button class="btn" data-act="stmt-inv-recv" data-id="${esc(s.id)}">Record</button></div></div>`;
    return got + (s.sc_invoice_received_at ? '' : `<div class="bkform" style="margin-top:10px"><div class="sub" style="margin-bottom:6px">Please send your invoice for the ${money(s.referral_cents)} Referral Commission within 14 days of this statement (a tax invoice if you are registered for GST; the amount is GST-inclusive, so Union Vault does not add GST). Union Vault does not have to pay until it has your invoice.</div><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end"><label class="sub">Your invoice (PDF or image)<br><input id="si-f-${esc(s.id)}" type="file" accept="image/*,application/pdf" style="width:250px"></label><button class="btn primary" data-act="stmt-inv-up" data-id="${esc(s.id)}" data-partner="${esc(s.partner_id)}">Upload invoice</button></div></div>`);
  };
  const payForm = s => `<div class="bkform" style="margin-top:10px"><div class="sub" style="margin-bottom:6px">After you pay, record it here: the date, the bank reference and the bank receipt (PDF or screenshot).</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end"><label class="sub">Date paid<br><input id="sp-d-${esc(s.id)}" type="date" max="${todayIso()}" style="width:160px"></label>
      <label class="sub">Bank reference<br><input id="sp-r-${esc(s.id)}" maxlength="100" style="width:180px"></label>
      <label class="sub">Bank receipt<br><input id="sp-f-${esc(s.id)}" type="file" accept="image/*,application/pdf" style="width:230px"></label>
      <button class="btn primary" data-act="stmt-pay" data-id="${esc(s.id)}" data-partner="${esc(s.partner_id)}">Record payment</button></div></div>`;
  const paidLine = s => `<div class="sub" style="margin-top:8px">Paid ${esc(dayLong(s.paid_date))} · reference ${esc(s.payment_reference || '—')} · recorded by ${s.payment_recorded_by === 'sc' ? 'the partner' : 'Union Vault'} · <a href="#" data-act="stmt-receipt" data-path="${esc(s.receipt_path || '')}">View bank receipt</a></div>`;
  // Invoice from Union Vault for the Booking Commission on a statement (clause 8.4(c)). Not GST-registered, so it is headed "Invoice" and shows no GST.
  const invoiceBtn = s => s.invoice_no && s.status !== 'void' ? `<div style="margin-top:10px"><button class="btn sm" data-act="stmt-invoice" data-id="${esc(s.id)}">View invoice ${esc(s.invoice_no)}</button></div>` : '';
  function invoiceDoc(s, toName, uv) {
    const F = s.invoice_from || { legal_name: 'Union Vault', abn: '', address: '', email: 'admin@unionvault.app' }, T = s.invoice_to || {};
    const abnTxt = a => a ? String(a).replace(/^(\d{2})(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4') : '';
    const L = (s.lines || []).filter(l => l.type === 'booking' || l.type === 'adjustment');
    const rowsHtml = L.map(l => l.type === 'booking'
      ? `<tr><td>Booking Commission: ${esc(SERVICES[l.service] || l.service || '')}<br><span class="sub">Couple ref ${esc(l.couple_ref || '')} · deposit paid ${l.deposit_paid_date ? esc(fmtDay(l.deposit_paid_date)) : '—'} · clause 6</span></td><td>${money(l.vendor_fee_cents)}</td><td>5%</td><td class="r">${money(l.commission_cents)}</td></tr>`
      : `<tr><td>Adjustment: ${esc(SERVICES[l.service] || l.service || '')}<br><span class="sub">${esc(l.reason || '')}</span></td><td></td><td></td><td class="r">${money(l.commission_cents)}</td></tr>`).join('');
    const total = Number(s.invoice_cents), net = Math.abs(Number(s.net_cents)), ref = Number(s.referral_cents);
    // what is actually payable: the invoice total less the Referral Commission Union Vault owes the partner (clause 8.1)
    const balance = s.payer === 'sc' ? net : 0;
    const settle = s.payer === 'uv' ? `Nothing is payable by you. Union Vault pays you the net ${money(net)} (Referral Commission ${money(ref)} less this invoice ${money(total)}).` : s.payer === 'none' ? 'Nothing is payable: the amounts set off exactly.' : '';
    const bank = s.payer === 'sc' && uv ? `<div class="box"><b>Pay to</b><br>${esc(uv.account_name)} · BSB ${esc(uv.bsb)} · Account ${esc(uv.account_number)}${uv.payid ? ' · PayID ' + esc(uv.payid) : ''}</div>` : '';
    const when = s.kind === 'final' ? 'Final statement to ' + dayLong(s.period_end) : 'Period: ' + dayLong(s.period_start) + ' to ' + dayLong(s.period_end);
    return `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(s.invoice_no)}</title><style>
      body{font:14px/1.5 Arial,sans-serif;color:#2a2620;max-width:760px;margin:30px auto;padding:0 24px}h1{font:normal 40px Georgia,serif;margin:0;letter-spacing:.5px}
      .top{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:2px solid #b49a6e;padding-bottom:14px}.logo{font:normal 22px Georgia,serif;text-align:right}.logo small{display:block;font:12px Arial;color:#6f675a}
      .meta{display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px;margin:18px 0}.meta b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.8px;color:#8a6a2c;margin-bottom:3px}
      table{border-collapse:collapse;width:100%;margin:12px 0}th{font-size:11px;text-transform:uppercase;letter-spacing:.8px;color:#6f675a}th,td{padding:8px 6px;border-bottom:1px solid #e6dfd2;text-align:left;vertical-align:top}.r{text-align:right}
      .box{background:#f3efe8;border-radius:10px;padding:12px 16px;margin:12px 0}.sub{color:#6f675a;font-size:12.5px}.bal td{font-size:16px;border-bottom:2px solid #b49a6e}@media print{.noprint{display:none}}</style></head><body>
      <div class="noprint" style="text-align:right;margin-bottom:10px"><button onclick="window.print()" style="padding:8px 14px">Print or save as PDF</button></div>
      <div class="top"><div><h1>Invoice</h1><div class="sub">Not a tax invoice. No GST is charged: the supplier is not registered for GST.</div></div>
        <div class="logo">${esc(F.legal_name)}<small>Trading as Union Vault<br>${F.abn ? 'ABN ' + esc(abnTxt(F.abn)) + '<br>' : ''}${F.address ? esc(F.address) + '<br>' : ''}${esc(F.email || 'admin@unionvault.app')}</small></div></div>
      <div class="meta"><div><b>Bill to</b>${esc(T.legal_name || toName || '')}${T.abn ? '<br><span class="sub">ABN ' + esc(abnTxt(T.abn)) + '</span>' : ''}${T.address ? '<br><span class="sub">' + esc(T.address) + '</span>' : ''}</div>
        <div><b>Invoice</b>No. ${esc(s.invoice_no)}<br>Issued ${esc(dayLong(s.issued_at))}<br>${esc(when)}</div>
        <div><b>Payment</b>${s.payer === 'sc' && s.due_date ? 'Due ' + esc(dayLong(s.due_date)) : 'Set off, see below'}<br>Reference ${esc(stRef(s))}<br>Currency: AUD</div></div>
      <table><tr><th>Description</th><th>Booking Fee (ex GST)</th><th>Rate</th><th class="r">Amount</th></tr>${rowsHtml}
        <tr><td colspan="3">Subtotal</td><td class="r">${money(total)}</td></tr><tr><td colspan="3">GST (not registered)</td><td class="r">$0.00</td></tr>
        <tr><td colspan="3"><b>Invoice total</b></td><td class="r"><b>${money(total)}</b></td></tr>
        <tr><td colspan="3">Less: Referral Commission owed by Union Vault to you, set off under clause 8.1</td><td class="r">-${money(ref)}</td></tr>
        <tr class="bal"><td colspan="3"><b>Balance payable by you</b></td><td class="r"><b>${money(balance)}</b></td></tr></table>
      ${settle ? `<p>${settle}</p>` : ''}${bank}
      <p class="sub">Issued under the partnership agreement between Union Vault and ${esc(T.legal_name || toName || 'the partner')} (clause 8.4(c)). The statement in the Vendor Portal is the full record. Queries: ${esc(F.email || 'admin@unionvault.app')}.</p></body></html>`;
  }
  // a final statement goes straight to the partner by email: from the end date they cannot log in to read it
  async function autoSendFinal(id) {
    try { const r = await api.sendStatement(id, false, false); return r && r.ok ? { ok: true } : { ok: false, why: (r && r.error) || 'unknown problem' }; } catch (err) { return { ok: false, why: err.message || String(err) }; }
  }
  function vendorStatementCards(rows) {
    if (!rows.length) return '';
    S._stRows = rows;
    return `<div class="eyebrow">Quarterly statements</div><div class="sub" style="margin:0 0 10px">Issued within 14 days after each Quarter. Amounts are in Australian dollars. The Referral Commission you receive is GST-inclusive; Union Vault does not add GST.</div>${rows.map(s => { const [cls, txt] = stState(s); return `<div class="card">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(stLabel(s))}</b><span class="tag ${cls}">${esc(txt)}</span></div>
      <div class="sub" style="margin:2px 0 8px">Issued ${esc(dayLong(s.issued_at))}</div>${stTotals(s)}<div style="margin-top:8px"><b>${s.status === 'void' ? 'This statement was replaced by a corrected one. Please use the newer statement.' : esc(stOutcome(s, 'vendor'))}</b></div>${invoiceBtn(s)}
      ${s.status === 'void' ? '<div class="sub" style="margin-top:6px">Reason: ' + esc(s.void_reason || '') + '</div>' : ''}${scInvoiceBox(s, false)}
      ${s.status === 'paid' ? paidLine(s) : s.status === 'issued' && s.payer === 'sc' ? payToBox(S._pay && S._pay.uv, s, 'Union Vault has not added its payment details yet. Please ask Union Vault before paying.') + payForm(s) : s.status === 'issued' ? '<div class="sub" style="margin-top:6px">Union Vault will record its payment here, with the bank receipt.</div>' : ''}
      <details style="margin-top:10px"><summary class="sub" style="cursor:pointer">Every line in this statement</summary>${stLines(s.lines)}</details></div>`; }).join('')}`;
  }
  // Admin: statements ready to issue, and those already issued
  async function adminStatements() {
    const due = (await api.rpc('admin_statements_due')) || [], rows = (await api.rpc('admin_statements')) || [], P = S.stPrev; S._stRows = rows;
    let uvPay = null; const pPay = {}; try { uvPay = (await api.rpc('payment_details_view')).uv; S._uvPay = uvPay; for (const id of new Set(rows.filter(s => s.status === 'issued' && s.payer === 'uv').map(s => s.partner_id))) pPay[id] = (await api.rpc('payment_details_view', { p_partner: id })).partner; } catch (_) { /* payment details not installed yet */ }
    const prev = !P ? '' : P.error ? `<div class="note">${esc(({ exists: 'That statement has already been issued.', quarter_not_finished: 'That quarter has not finished yet.', terms_not_accepted: 'This partner has not signed the current agreement.', agreement_not_ended: 'The agreement has not ended yet.' })[P.error] || 'Could not prepare that statement.')}</div>`
      : `<div class="card" style="border-color:var(--gold)"><div class="eyebrow">Preview (nothing is saved or sent yet)</div><b>${esc(P.partner_name)} · ${esc(stLabel(P))}</b><div style="margin:8px 0">${stTotals({ ...P, partner_name: P.partner_name })}</div><div><b>${stOutcome(P, 'admin')}</b></div>
        <details style="margin-top:10px" open><summary class="sub" style="cursor:pointer">Every line</summary>${stLines(P.lines, true)}</details>
        <div style="margin-top:12px"><button class="btn primary" data-act="stmt-issue" data-partner="${esc(P.partner_id)}" data-q="${esc(String(P.period_start).slice(0, 10))}" data-final="${P.kind === 'final' ? '1' : ''}">Issue this statement</button> <button class="btn" data-act="stmt-prev-close">Close</button></div>
        <div class="sub" style="margin-top:6px">Once issued the figures are frozen. You can then preview the email and send it.</div></div>`;
    return `<div class="head"><div><h1>Statements</h1><div class="sub">Each finished Quarter: Referral Commission against Booking Commission, netted into one amount.</div></div></div>${payCard(uvPay, 'uv')}${prev}
      <div class="eyebrow">Ready to issue</div>${due.length ? `<div class="tablewrap"><table><tr><th>Partner</th><th>Period</th><th></th></tr>${due.map(d => `<tr><td><b>${esc(d.name)}</b></td><td>${esc(stLabel(d))}</td><td style="text-align:right"><button class="btn sm" data-act="stmt-preview" data-partner="${esc(d.partner_id)}" data-q="${esc(String(d.period_start).slice(0, 10))}" data-final="${d.kind === 'final' ? '1' : ''}">Preview</button></td></tr>`).join('')}</table></div>` : '<div class="note">Nothing is waiting to be issued.</div>'}
      <div class="eyebrow">Issued</div>${rows.length ? rows.map(s => { const [cls, txt] = stState(s); return `<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(s.partner_name)} · ${esc(stLabel(s))}</b><span class="tag ${cls}">${esc(txt)}</span></div>
        <div class="sub" style="margin:2px 0 8px">Issued ${esc(dayLong(s.issued_at))} · ${s.email_sent_at ? 'emailed ' + esc(dayLong(s.email_sent_at)) : '<b>not emailed yet</b>'}</div>${stTotals(s)}<div style="margin-top:8px"><b>${s.status === 'void' ? 'Void: replaced by a corrected statement. Reason: ' + esc(s.void_reason || '') : stOutcome(s, 'admin')}</b></div>${invoiceBtn(s)}${scInvoiceBox(s, true)}
        ${s.status === 'paid' ? paidLine(s) : s.status === 'issued' && s.payer === 'uv' ? payToBox(pPay[s.partner_id], s, 'This partner has not added their bank details yet.') + payForm(s) : s.status === 'issued' && s.payer === 'sc' && s.kind === 'final' ? '<div class="sub" style="margin-top:8px">The partner can no longer log in. When they pay, record the payment for them here (they email you the reference and receipt).</div>' + payForm(s) : ''}
        ${s.status === 'void' ? '' : `<div style="margin-top:10px"><button class="btn" data-act="stmt-email" data-id="${esc(s.id)}"${s.email_sent_at ? ' data-resend="1"' : ''}>${s.email_sent_at ? 'Resend email' : 'Preview and send email'}</button>${s.status === 'issued' ? ` <button class="btn" data-act="stmt-void" data-id="${esc(s.id)}" data-label="${esc(s.partner_name + ' · ' + stLabel(s))}">Void and reissue</button>` : ''}</div>`}
        <details style="margin-top:8px"><summary class="sub" style="cursor:pointer">Every line</summary>${stLines(s.lines, true)}</details></div>`; }).join('') : '<div class="note">No statements issued yet.</div>'}`;
  }
  // Click List (agreement clause 7): first names, wedding date and the start of the email, for vendors with a signed agreement.
  // Available at all times, every quarter, with a CSV download. The email domain is hidden on the server.
  const clRange = () => {
    const t = new Date(); t.setHours(0, 0, 0, 0); const cur = qStart(t), prev = new Date(cur.getFullYear(), cur.getMonth() - 3, 1);
    const a = S.clQ || 'all';
    if (a === 'all') return { from: null, to: null, name: 'all-time' };
    const st = a === 'prev' ? prev : cur; return { from: st, to: new Date(st.getFullYear(), st.getMonth() + 3, 1), name: qName(st).replace(' ', '-') };
  };
  const clFiltered = () => { const r = clRange(); return (S._cl || []).filter(x => !r.from || (new Date(x.clicked_at) >= r.from && new Date(x.clicked_at) < r.to)); };
  async function clickListHtml() {
    let ok = false; try { ok = !!(await api.rpc('vendor_click_list_access')); } catch (_) { /* older database */ }
    if (!ok) { S._cl = null; return ''; }
    S._cl = (await api.rpc('vendor_click_list')) || [];
    S._bk = {}; try { ((await api.rpc('vendor_bookings')) || []).forEach(b => { S._bk[b.couple_ref] = b; }); } catch (_) { /* booking reports not installed yet */ }
    return `<div class="eyebrow">Click list</div><div id="cl">${clickListInner()}</div>`;
  }
  // Latest click shown; older ones tucked into a dropdown so the list stays short.
  const clickLine = c => `${fmtWhen(c.clicked_at)} <span class="sub">· ${esc(LINKS[c.link] || c.link)}</span>`;
  const clickCell = cl => cl.length < 2 ? clickLine(cl[0]) : `${clickLine(cl[0])}<details style="margin-top:4px"><summary class="sub" style="cursor:pointer">${cl.length - 1} earlier click${cl.length === 2 ? '' : 's'}</summary>${cl.slice(1).map(clickLine).join('<br>')}</details>`;
  // every list in the portal shows the most recent first
  const newest = (rows, key) => (rows || []).slice().sort((a, b) => new Date(b[key]) - new Date(a[key]));
  const SERVICES = { celebrancy_package: 'Celebrancy package', standalone_mc: 'Stand-alone MC' };
  const bkCommission = fee => Math.round(fee * 5) / 100;   // fee in cents -> 5% in cents (display only; the database calculates the real figure)
  function bookingForm(ref, bk, on) {
    const fee = bk && bk.status === 'active' ? (bk.vendor_fee_cents / 100).toFixed(2) : '', svc = bk ? bk.service : 'celebrancy_package';
    return `<div class="bkform"><div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end">
      <label class="sub">Service<br><select id="bk-svc">${Object.entries(SERVICES).map(([k, l]) => `<option value="${k}" ${k === svc ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="sub">Booking Fee, ex GST ($)<br><input id="bk-fee" type="number" min="1" step="0.01" inputmode="decimal" value="${fee}" placeholder="e.g. 1000.00" style="width:190px"></label>
      <label class="sub">Date the couple booked<br><input id="bk-bkd" type="date" max="${iso(new Date())}" value="${bk && bk.booked_date ? String(bk.booked_date).slice(0, 10) : ''}" style="width:170px"></label>
      <label class="sub">Deposit due date<br><input id="bk-dep" type="date" value="${bk && bk.deposit_due_date ? String(bk.deposit_due_date).slice(0, 10) : ''}" style="width:170px"></label>
      <div><div class="sub">Booking Commission (5%)</div><b id="bk-comm">${fee ? money(Math.round(Number(fee) * 5)) : '—'}</b></div>
      <div><button class="btn primary" data-act="bk-save" data-ref="${ref}">${on ? 'Save changes' : 'Save booking'}</button> <button class="btn" data-act="bk-cancel">Cancel</button> ${on ? `<a href="#" data-act="bk-withdraw" data-ref="${ref}" style="margin-left:8px;white-space:nowrap">Booking cancelled</a>` : ''}</div></div>
      <div class="sub" style="margin-top:8px">Changes are kept in a history that Union Vault can see. One booking per couple. A Booking Commission is payable when the couple books within 6 months after their last click through to you before the booking date. A booking made later is flagged, shown to you and Union Vault, and not counted.</div></div>`;
  }
  // One row per couple: every click by the same account is listed under it, newest first.
  const clGroupsRaw = () => {
    const m = new Map();
    clFiltered().forEach(r => {
      const k = r.couple_ref || [r.first_names, r.wedding_date, r.email_start].join('|');
      if (!m.has(k)) m.set(k, { first_names: r.first_names, wedding_date: r.wedding_date, email_start: r.email_start, clicks: [] });
      m.get(k).clicks.push(r);
    });
    const g = [...m.values()];
    g.forEach(x => x.clicks.sort((a, b) => new Date(b.clicked_at) - new Date(a.clicked_at)));
    return g.sort((a, b) => new Date(b.clicks[0].clicked_at) - new Date(a.clicks[0].clicked_at));
  };
  const clGroups = () => { const f = S.clF || 'all'; return clGroupsRaw().filter(g => f === 'all' || (f === 'confirm' ? !!clStatus(g) && depState(clStatus(g)) !== 'paid' : (f === 'booked') === !!clStatus(g))); };
  const depState = bk => !bk ? null : bk.deposit_paid_date ? 'paid' : (bk.deposit_due_date && String(bk.deposit_due_date).slice(0, 10) <= iso(new Date())) ? 'confirm' : 'pending';
  const clStatus = g => { const ref = g.clicks[0].couple_ref, bk = ref && (S._bk || {})[ref]; return bk && bk.status === 'active' ? bk : null; };
  function clickListInner() {
    const q = S.clQ || 'all', f = S.clF || 'all';
    const base = clGroupsRaw(), nBooked = base.filter(clStatus).length, nConf = base.filter(g => { const b = clStatus(g); return b && depState(b) !== 'paid'; }).length, nDue = base.filter(g => depState(clStatus(g)) === 'confirm').length;
    const groups = clGroups(), n = groups.reduce((t, g) => t + g.clicks.length, 0);
    const wd = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : 'no date entered';
    const chip = (act, key, cur, label, attr) => `<button class="fchip${cur === key ? ' on' : ''}" data-act="${act}" data-${attr}="${key}">${label}</button>`;
    return `${nDue ? `<div class="note" style="border-color:var(--gold)"><b>${nDue} deposit${nDue === 1 ? '' : 's'} to confirm</b></div>` : ''}<div class="stats2"><div class="sc"><div class="l">Couples</div><div class="n">${base.length}</div></div><div class="sc"><div class="l">Booked</div><div class="n">${nBooked}</div></div></div>
      <div class="fsel"><label>Show<select id="cl-f"><option value="all"${f === 'all' ? ' selected' : ''}>All couples (${base.length})</option><option value="follow"${f === 'follow' ? ' selected' : ''}>To follow up (${base.length - nBooked})</option><option value="booked"${f === 'booked' ? ' selected' : ''}>Booked (${nBooked})</option><option value="confirm"${f === 'confirm' ? ' selected' : ''}>Deposit to confirm (${nConf})</option></select></label>
        <label>Period<select id="cl-q">${[['all', 'All time'], ['cur', 'This quarter'], ['prev', 'Last quarter']].map(([k, l]) => `<option value="${k}"${q === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="sub" style="margin:2px 0 10px">${groups.length} couple${groups.length === 1 ? '' : 's'} (${n} click${n === 1 ? '' : 's'}) from signed-in couples. Tap a couple for their clicks and to record a booking. Always available, for every quarter, until the agreement ends.</div>
      <div class="rowsb">${groups.map(g => {
        const ref = g.clicks[0].couple_ref, bk = clStatus(g), was = ref && (S._bk || {})[ref], open = S.clOpen === ref, form = S.bkOpen === ref;
        const name = g.first_names ? esc(g.first_names) : 'No name entered';
        const ds = depState(bk), sub = bk ? `${wd(g.wedding_date)} · Commission ${money(bk.commission_cents)}` : `${wd(g.wedding_date)} · clicked ${fmtDay(g.clicks[0].clicked_at)}`;
        const body = !open ? '' : `<div class="bd"><div class="sub">Partial email</div><div class="mono">${esc(g.email_start || 'not available')}</div>
          <div class="sub" style="margin-top:8px">Clicks, newest first</div><div class="clk">${g.clicks.map(clickLine).join('<br>')}</div>
          ${bk ? `<div class="bk-ok"><b>${ds === 'paid' ? '✓ Booked · deposit paid' : 'Booked · deposit not yet paid'}</b><div>${esc(SERVICES[bk.service])} · Booking Fee ${money(bk.vendor_fee_cents)} ex GST<br>Deposit due ${bk.deposit_due_date ? esc(fmtDay(bk.deposit_due_date)) : '—'}${ds === 'paid' ? '<br>Deposit paid ' + esc(fmtDay(bk.deposit_paid_date)) + ' · counts in ' + esc(qName(parse(String(bk.settles_quarter).slice(0, 10)))) : ''}<br>Booked ${bk.booked_date ? esc(fmtDay(bk.booked_date)) : '—'}<br>Booking Commission ${money(bk.commission_cents)}</div>${bk.outside_window ? `<div class="note" style="margin-top:8px;border-color:var(--gold)"><b>Booked more than 6 months after the couple’s last click on your listing.</b> No Booking Commission is counted on it.</div>` : ''}
            ${ds !== 'paid' ? `<div style="margin-top:8px"><button class="btn primary" style="width:100%" data-act="dep-open" data-ref="${ref}">Deposit paid</button><div class="sub" style="margin-top:4px">The Booking Commission counts in the Quarter in which you confirm the deposit here.</div></div>` : ''}
            ${S.depOpen === ref ? `<div class="bkform"><label class="sub">Date the deposit was paid<br><input id="dep-date" type="date" max="${iso(new Date())}" value="${bk.deposit_paid_date ? String(bk.deposit_paid_date).slice(0, 10) : iso(new Date())}"></label> <button class="btn primary" data-act="dep-save" data-ref="${ref}">Save</button> <button class="btn" data-act="dep-cancel">Cancel</button></div>` : ''}
            <div style="margin-top:6px"><a href="#" data-act="bk-open" data-ref="${ref}">Edit</a>${ds === 'paid' ? ` · <a href="#" data-act="dep-open" data-ref="${ref}">Change paid date</a> · <a href="#" data-act="dep-clear" data-ref="${ref}">Not paid after all</a>` : ''} · <a href="#" data-act="bk-hist" data-ref="${ref}">History${bk.edits ? ' (' + bk.edits + ' edit' + (bk.edits === 1 ? '' : 's') + ')' : ''}</a></div></div>`
            : ref ? `<div style="margin-top:12px"><button class="btn primary" style="width:100%" data-act="bk-open" data-ref="${ref}">Mark as booked</button>${was ? '<div class="sub" style="margin-top:6px">Withdrawn earlier</div>' : ''}</div>` : ''}
          ${form ? bookingForm(ref, was, !!bk) : ''}${S.bkHist === ref ? '<div id="bkhist" class="sub">Loading…</div>' : ''}</div>`;
        return `<div class="rowb${open ? ' open' : ''}"><div class="hd" data-act="cl-open" data-ref="${ref}" role="button" tabindex="0"><div class="g"><div class="nm">${name}</div><div class="s">${sub}</div></div><span class="tag ${ds === 'paid' ? 't-ok' : ds === 'confirm' ? 't-warn' : ds ? 't-wait' : 't-no'}">${ds === 'paid' ? '✓ Deposit paid' : ds === 'confirm' ? 'Confirm deposit' : ds ? 'Deposit due ' + esc(fmtDay(bk.deposit_due_date)) : 'Not booked'}</span><span class="caret">${open ? '▾' : '▸'}</span></div>${body}</div>`;
      }).join('') || '<div class="rw sub">No couples here yet.</div>'}</div>
      <div style="margin-top:12px"><button class="btn primary" data-act="cl-csv" ${groups.length ? '' : 'disabled'}>Download CSV</button></div>
      <div class="sub" style="margin-top:8px">Couples are told before they click that you will see their first names, wedding date and the part of their email before the @. Use this only to match enquiries and calculate commission, as set out in your agreement.</div>`;
  }
  // One row per calendar quarter; "View" opens the lines (anonymous client ID, what they paid, your commission).
  function statementsHtml(rows) {
    if (!(rows || []).length) return '<div class="card sub">No commission yet. Statements appear here once the couples you refer start paying.</div>';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return `<div class="tablewrap"><table><tr><th>Quarter</th><th>Commission</th><th>Status</th><th></th></tr>${rows.map(r => {
      const ps = parse(String(r.period_start).slice(0, 10)), pe = parse(String(r.period_end).slice(0, 10)), key = iso(ps), open = S.stmt === key;
      const st = r.paid ? `Paid${r.paid_at ? ' ' + fmtDay(r.paid_at) : ''}${r.reference ? ' · ' + esc(r.reference) : ''}` : pe < today ? 'Awaiting payout' : 'In progress';
      return `<tr><td>${esc(qName(ps))}</td><td>${money(r.earned_cents)}</td><td>${st}</td><td style="text-align:right"><a href="#" data-act="stmt" data-p="${key}">${open ? 'Hide' : 'View lines'}</a></td></tr>${open ? '<tr><td colspan="4" id="stmtlines" class="sub">Loading…</td></tr>' : ''}`;
    }).join('')}</table></div><div class="sub" style="margin-top:8px">Paid quarterly in arrears, after allowing for refunds. A refund after a payout is taken off your next one.</div>`;
  }
  async function loadStatementLines() {
    const el = document.getElementById('stmtlines'); if (!el || !S.stmt) return;
    const lines = await api.rpc('partner_statement_lines', { p_period: S.stmt });
    const kind = { first: 'First payment', renewal: 'Renewal', reversal: 'Refund / reversal', cancel_requested: 'Cancellation requested', cancelled: 'Subscription cancelled', resumed: 'Subscription resumed' };
    const money2 = (l, v) => (['first', 'renewal', 'reversal'].includes(l.kind) ? money(v) : '<span class="sub">—</span>');
    el.className = ''; el.style.padding = '0';
    el.innerHTML = `<table style="background:var(--surface)"><tr><th>Date</th><th>Referred client</th><th>Event</th><th>Plan</th><th style="text-align:right">They paid</th><th style="text-align:right">Your commission</th></tr>${newest(lines, 'occurred_at').map(l => `<tr><td>${fmtDay(l.occurred_at)}</td><td class="mono">${esc(l.anon_id)}</td><td>${kind[l.kind] || esc(l.kind)}</td><td>${['first', 'renewal'].includes(l.kind) ? planText(l.plan_months, l.paid_cents) : '<span class="sub">—</span>'}</td><td style="text-align:right">${money2(l, l.paid_cents)}</td><td style="text-align:right">${money2(l, l.commission_cents)}</td></tr>`).join('') || '<tr><td colspan="6" class="sub">No lines.</td></tr>'}</table>`;
  }

  // ── listing editor ──
  const TEXT_FIELDS = [['name', 'Business name'], ['category_label', 'Category'], ['phone', 'Phone'], ['email', 'Email'], ['area', 'Service area'], ['hours', 'Opening hours'], ['website_url', 'Website link'], ['contact_url', 'Contact form link'], ['instagram_url', 'Instagram link']];
  const UNITS = { package: 'per package', hour: 'per hour', day: 'per day', person: 'per person', event: 'per event' };
  const UNIT_SUFFIX = { package: '', hour: '/ hour', day: '/ day', person: '/ person', event: '/ event' };
  const newPkg = () => ({ name: '', included: '', price_type: 'fixed', price_min: '', price_max: '', unit: 'package', note: '', visible: true, popular: false });
  const dollars = n => '$' + Number(n || 0).toLocaleString('en-AU');
  function priceHtml(p) {
    if (p.price_type === 'request') return '<span class="price" style="font-size:16px">Price on request</span>';
    const main = p.price_type === 'range' ? `${dollars(p.price_min)} – ${dollars(p.price_max)}` : (p.price_type === 'from' ? 'from ' : '') + dollars(p.price_min);
    const u = UNIT_SUFFIX[p.unit || 'package']; return `<span class="price">${esc(main)}${u ? ` <small>${u}</small>` : ''}</span>`;
  }
  function pkgPreview(d) {
    const list = (d.packages || []).filter(p => p.visible && p.name);
    if (!d.packages_visible || !list.length) return '';
    return `<div class="card"><div class="lbl" style="margin-top:0">Packages</div>${list.map(p => `<div class="pkc${p.popular ? ' feat' : ''}">${p.popular ? '<span class="ribbon">Most popular</span>' : ''}<div class="top2"><b>${esc(p.name)}</b>${priceHtml(p)}</div>${p.included ? `<div class="sub">${esc(p.included)}</div>` : ''}${p.note ? `<div class="sub" style="margin-top:4px">${esc(p.note)}</div>` : ''}</div>`).join('')}<div class="sub" style="margin-top:10px">Prices are a guide set by the vendor. Message us for a quote.</div></div>`;
  }
  function cardPreview(d, prof) {
    const ph = (d.photos || [])[0], rt = prof.rating_score ? `<div class="stars" style="margin:6px 0">★★★★★ <span class="sub" style="letter-spacing:0">${esc(Number(prof.rating_score).toFixed(1))} · ${esc(prof.rating_count)} Google reviews</span></div>` : '';
    const gal = (d.photos || []).slice(1, 5).map(p => `<div style="background-image:url('${esc(photoUrl(p))}')"></div>`).join('');
    return `<div class="card pvcard"><div class="cover"${ph ? ` style="background-image:url('${esc(photoUrl(ph))}')"` : ''}></div><div class="bd"><div class="tagline">${esc(prof.tag || 'Preferred vendor')}</div>
      <div style="font:600 22px Georgia,serif">${esc(d.name)}</div><div class="sub">${esc(d.category_label)}</div>${rt}
      ${d.area ? `<div style="margin:6px 0"><span class="sub">Services:</span> ${esc(d.area)}</div>` : ''}<div class="sub">${esc([d.hours, d.phone].filter(Boolean).join(' · '))}</div>
      ${gal ? `<div class="gal">${gal}</div>` : ''}${d.bio ? `<div style="margin-top:8px;font-size:13px">${esc(d.bio)}</div>` : ''}</div></div>`;
  }
  function strength(d) {
    const checks = [d.photos.length >= 1, d.photos.length >= 3, !!d.logo_path, (d.bio || '').length >= 80, !!d.area, !!(d.phone || d.email), d.packages.some(p => p.visible && p.name)];
    return Math.round(checks.filter(Boolean).length / checks.length * 100);
  }
  const pkgEditor = (p, i, n) => `<div class="pk${p.visible ? '' : ' off'}" data-pk="${i}"><div class="hd"><b style="flex:1">${esc(p.name) || 'Package ' + (i + 1)} ${p.popular ? '<span class="ribbon" style="margin-left:6px">Most popular</span>' : ''}</b>
    <button class="btn sm" data-act="pk-up" data-i="${i}" ${i === 0 ? 'disabled' : ''} title="Move up" aria-label="Move up">↑</button><button class="btn sm" data-act="pk-down" data-i="${i}" ${i === n - 1 ? 'disabled' : ''} title="Move down" aria-label="Move down">↓</button>
    <span class="sub">${p.visible ? 'Show' : 'Hidden'}</span><button class="tog${p.visible ? ' on' : ''}" data-act="pk-vis" data-i="${i}" role="switch" aria-checked="${p.visible}" aria-label="Show this package"></button></div>
    <label>Name</label><input data-pkf="name" data-i="${i}" maxlength="80" value="${esc(p.name)}">
    <label>What’s included</label><textarea rows="2" data-pkf="included" data-i="${i}" maxlength="400">${esc(p.included)}</textarea>
    <label>Price</label><div class="seg2">${[['fixed', 'Fixed'], ['range', 'Range'], ['from', 'From'], ['request', 'On request']].map(([k, l]) => `<button class="${p.price_type === k ? 'on' : ''}" data-act="pk-type" data-i="${i}" data-type="${k}">${l}</button>`).join('')}</div>
    ${p.price_type === 'request' ? '' : `<div class="pr"><span>$</span><input type="number" min="0" step="1" inputmode="decimal" data-pkf="price_min" data-i="${i}" value="${esc(p.price_min)}" aria-label="Price">${p.price_type === 'range' ? `<span>to $</span><input type="number" min="0" step="1" inputmode="decimal" data-pkf="price_max" data-i="${i}" value="${esc(p.price_max)}" aria-label="Highest price">` : ''}
      <select data-pkf="unit" data-i="${i}" aria-label="Price unit">${Object.entries(UNITS).map(([k, l]) => `<option value="${k}"${p.unit === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`}
    <label>Note under price (optional)</label><input data-pkf="note" data-i="${i}" maxlength="80" value="${esc(p.note)}" placeholder="e.g. GST included">
    <div class="pr" style="margin-top:12px"><button class="btn sm" data-act="pk-pop" data-i="${i}">${p.popular ? '★ Unmark most popular' : '☆ Mark as most popular'}</button><button class="btn sm" data-act="pk-del" data-i="${i}">Delete</button></div></div>`;

  function listingBody(prof) {
    const d = S.draft, last = prof._last;
    return `<div class="cols"><div><div class="head" style="margin-bottom:8px"><div><h1>Your listing</h1><div class="sub">What couples see on the Union Vault Vendors Directory</div></div></div>
      <div class="note">Changes are reviewed by Union Vault before they appear (usually within a day). The Google rating and our note about you are added by Union Vault.</div>
      ${last && last.status === 'pending' ? '<div class="note">You have a change waiting for review. Submitting again replaces it.</div>' : ''}
      ${last && last.status === 'rejected' ? `<div class="note err">Your last change wasn’t approved${last.review_note ? ': ' + esc(last.review_note) : ''}.</div>` : ''}
      <div class="card" id="strength"></div>
      <div class="lbl" style="margin-top:0">Photos</div>
      <div class="drop" id="drop" data-act="pick"><div style="font-size:26px">📷</div><b>${S.uploading ? 'Uploading…' : 'Drag photos here or tap to browse'}</b><div class="sub">JPG, PNG or WebP · up to 8 photos · the first is your cover</div></div>
      <input type="file" id="file" accept="image/jpeg,image/png,image/webp" multiple hidden>
      <div class="thumbs" id="thumbs">${d.photos.map((p, i) => `<div class="th" draggable="true" data-i="${i}" style="background-image:url('${esc(photoUrl(p))}')">${i === 0 ? '<span class="cov">Cover</span>' : ''}<span class="xs">${i ? `<button data-act="ph-cover" data-i="${i}" title="Make cover" aria-label="Make cover">★</button>` : ''}<button data-act="ph-del" data-i="${i}" title="Remove" aria-label="Remove photo">×</button></span></div>`).join('')}</div>
      <div class="lbl">Logo (optional, square)</div><div class="logoin"><span class="av">${d.logo_path ? `<img src="${esc(photoUrl(d.logo_path))}" alt="">` : esc(initials(d.name))}</span><button class="btn sm" data-act="pick-logo">${d.logo_path ? 'Change logo' : 'Upload a logo'}</button>${d.logo_path ? '<button class="btn sm" data-act="logo-del">Remove</button>' : ''}</div>
      <input type="file" id="logofile" accept="image/jpeg,image/png,image/webp" hidden>
      <form id="profileform">${TEXT_FIELDS.map(([k, l]) => `<div class="field"><label for="f-${k}">${l}</label>${k === 'area' || k === 'hours' ? `<textarea rows="2" id="f-${k}" data-k="${k}">${esc(d[k])}</textarea>` : `<input id="f-${k}" data-k="${k}" value="${esc(d[k])}" ${k.endsWith('_url') ? 'placeholder="https://… (leave blank to keep the current link)"' : ''}>`}</div>`).join('')}
      <div class="field"><label for="f-bio">About your business</label><textarea rows="5" id="f-bio" data-k="bio" maxlength="1500" placeholder="A few friendly sentences couples will read on your page.">${esc(d.bio)}</textarea></div>
      <div class="eyebrow">Packages &amp; pricing <span style="text-transform:none;letter-spacing:0">(optional)</span></div>
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div><b>Show packages &amp; pricing on my page</b><div class="sub">Turn off to hide the whole section</div></div><button type="button" class="tog${d.packages_visible ? ' on' : ''}" data-act="pk-all" role="switch" aria-checked="${d.packages_visible}" aria-label="Show packages"></button></div>
      <div id="pkgs">${d.packages.map((p, i) => pkgEditor(p, i, d.packages.length)).join('')}</div>
      ${d.packages.length < 12 ? '<button type="button" class="add" data-act="pk-add">＋ Add a package</button>' : ''}
      <div style="margin-top:18px"><button class="btn primary">Submit for review</button></div></form></div>
      <div><div class="lbl" style="margin-top:0">How couples see it</div><div id="preview">${cardPreview(d, prof)}${pkgPreview(d)}</div></div></div>`;
  }
  const refreshPreview = () => { const pv = document.getElementById('preview'), s = document.getElementById('strength'); if (pv) pv.innerHTML = cardPreview(S.draft, S.prof) + pkgPreview(S.draft); if (s) { const v = strength(S.draft); s.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>Listing strength</b><span class="sub">${v}%${v < 100 ? ' · add photos, a logo and an about section to reach 100%' : ' · looking great'}</span></div><div class="meter"><i style="width:${v}%"></i></div>`; } };
  function toDraft(p) {
    const d = { photos: Array.isArray(p.photos) ? p.photos.slice() : [], logo_path: p.logo_path || '', bio: p.bio || '', packages_visible: p.packages_visible !== false, packages: (Array.isArray(p.packages) ? p.packages : []).map(x => Object.assign(newPkg(), x)) };
    TEXT_FIELDS.forEach(([k]) => { d[k] = k.endsWith('_url') ? '' : (p[k] == null ? '' : p[k]); });
    return d;
  }
  async function vendorProfile() {
    const vid = await api.rpc('my_vendor_id');
    if (!vid) return '<div class="note">Your account isn’t linked to a listing yet.</div>';
    S.vendorId = vid;
    const [rows, ch] = await Promise.all([api.select('vendor_profiles', { eq: { vendor_id: vid } }), api.select('vendor_profile_changes', { eq: { vendor_id: vid }, order: 'submitted_at', limit: 1 })]);
    const p = rows[0] || {}; p._last = ch && ch[0]; S.prof = p;
    if (!S.draft) { S.orig = toDraft(p); S.draft = JSON.parse(JSON.stringify(S.orig)); }
    return listingBody(p);
  }
  function rerenderListing() { const wrap = document.querySelector('.wrap'); if (!wrap) return; const y = window.scrollY; wrap.innerHTML = (S.msg ? `<div class="note ${S.msg.kind || ''}">${esc(S.msg.text)}</div>` : '') + listingBody(S.prof); refreshPreview(); window.scrollTo(0, y); }

  async function shrink(file) {   // resize to max 1600px and re-encode as JPEG so uploads stay small and uniform
    const bmp = await createImageBitmap(file), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Could not read that image')), 'image/jpeg', .85));
  }
  async function addFiles(files, asLogo) {
    const list = Array.from(files).filter(f => /^image\/(jpeg|png|webp)$/.test(f.type)); if (!list.length) { S.msg = { kind: 'err', text: 'Please choose JPG, PNG or WebP images.' }; return rerenderListing(); }
    S.uploading = true; rerenderListing();
    try {
      for (const f of (asLogo ? list.slice(0, 1) : list)) {
        if (!asLogo && S.draft.photos.length >= 8) { S.msg = { kind: 'err', text: 'You can add up to 8 photos.' }; break; }
        const blob = await shrink(f); if (blob.size > 5 * 1024 * 1024) { S.msg = { kind: 'err', text: 'That image is still over 5 MB after resizing.' }; continue; }
        const path = api.demo ? URL.createObjectURL(blob) : await api.upload(`${S.vendorId}/${crypto.randomUUID()}.jpg`, blob);
        if (asLogo) S.draft.logo_path = path; else S.draft.photos.push(path);
      }
    } catch (err) { S.msg = { kind: 'err', text: 'Upload failed: ' + (err.message || err) }; }
    S.uploading = false; rerenderListing();
  }
  function listingDiff() {
    const d = S.draft, o = S.orig, diff = {};
    TEXT_FIELDS.forEach(([k]) => { const v = String(d[k] || '').trim(); if (k.endsWith('_url') ? v !== '' : v !== String(o[k] || '')) diff[k] = v; });
    if ((d.bio || '').trim() !== (o.bio || '')) diff.bio = (d.bio || '').trim();
    if (JSON.stringify(d.photos) !== JSON.stringify(o.photos)) diff.photos = d.photos;
    if ((d.logo_path || '') !== (o.logo_path || '')) diff.logo_path = d.logo_path || '';
    if (d.packages_visible !== o.packages_visible) diff.packages_visible = d.packages_visible;
    const cleanPk = d.packages.filter(p => p.name.trim()).map(p => { const x = { name: p.name.trim(), included: (p.included || '').trim(), price_type: p.price_type, unit: p.unit || 'package', note: (p.note || '').trim(), visible: !!p.visible, popular: !!p.popular }; if (p.price_type !== 'request') { x.price_min = Number(p.price_min || 0); if (p.price_type === 'range') x.price_max = Number(p.price_max || 0); } return x; });
    const origPk = o.packages.filter(p => p.name.trim()).map(p => { const x = { name: p.name.trim(), included: (p.included || '').trim(), price_type: p.price_type, unit: p.unit || 'package', note: (p.note || '').trim(), visible: !!p.visible, popular: !!p.popular }; if (p.price_type !== 'request') { x.price_min = Number(p.price_min || 0); if (p.price_type === 'range') x.price_max = Number(p.price_max || 0); } return x; });
    if (JSON.stringify(cleanPk) !== JSON.stringify(origPk)) diff.packages = cleanPk;
    return diff;
  }

  // "Are you sure?" popup (a promise that resolves true/false)
  function confirmBox(title, text, okLabel, noCancel) {
    return new Promise(resolve => {
      const o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:99;padding:16px';
      o.innerHTML = `<div role="dialog" aria-modal="true" style="background:var(--surface,#fff);color:var(--text,inherit);max-width:440px;width:100%;border-radius:14px;padding:22px;box-shadow:0 12px 40px rgba(0,0,0,.3)"><h3 style="margin:0 0 8px;font-family:var(--serif,Georgia,serif);font-weight:500">${esc(title)}</h3><div class="sub" style="font-size:14px;line-height:1.5">${text}</div><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:18px">${noCancel ? '' : '<button class="btn" data-x="0">Cancel</button>'}<button class="btn primary" data-x="1">${esc(okLabel)}</button></div></div>`;
      o.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b || e.target === o) { o.remove(); resolve(!!b && b.dataset.x === '1'); } });
      document.body.appendChild(o); const ok = o.querySelector('[data-x="0"]') || o.querySelector('[data-x="1"]'); if (ok) ok.focus();
    });
  }
  const alertBox = (title, text) => confirmBox(title, esc(text), 'OK', true);
  // "Notify affiliate" pop-up: editable greeting name and message, then emails the affiliate (admin only). Resolves a message object, or null if cancelled.
  function notifyAffiliateBox(a) {
    return new Promise(resolve => {
      const first = a.contact_first_name || '';
      const msg = 'Your affiliate agreement with Union Vault is ready for you to review and sign in the vendor portal.\n\nAny questions, just reply to this email.';
      const o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:99;padding:16px';
      o.innerHTML = `<div role="dialog" aria-modal="true" style="background:var(--surface,#fff);color:var(--text,inherit);max-width:480px;width:100%;max-height:92vh;overflow:auto;border-radius:14px;padding:20px;box-shadow:0 12px 40px rgba(0,0,0,.3)">
        <h3 style="margin:0 0 4px">Notify affiliate</h3>
        <div class="sub">${esc(a.partner_name)} · ${esc(a.terms.title)} · version ${esc(a.terms.version)}${a.notified_at ? `<br><b>Already sent ${esc(fmtFull(a.notified_at))}.</b>` : ''}</div>
        <div class="field nt-edit" style="margin-top:10px"><label for="nt-first">Contact first name</label><input id="nt-first" maxlength="60" value="${esc(first)}" placeholder="Leave blank to say &quot;Hi there,&quot;"></div>
        <div class="field nt-edit"><label for="nt-msg">Message</label><textarea id="nt-msg" rows="6" maxlength="2000">${esc(msg)}</textarea></div>
        <div class="sub nt-edit" style="margin-bottom:8px">The email also has the Union Vault logo, a short "What to do" list and an "Open the vendor portal" button. It is sent to the affiliate's contact email (or their sign-in email), with your address as the reply-to.</div>
        <label class="chk nt-edit"><input type="checkbox" id="nt-cc" checked><span>Send me a copy</span></label>
        <div id="nt-err" class="sub" style="color:#B45A3C;margin-top:6px"></div>
        <div id="nt-prev" style="display:none"></div><div id="nt-btns" style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" data-x="0">Cancel</button><button class="btn primary" data-x="p">Preview email</button></div></div>`;
      const done = v => { o.remove(); resolve(v); };
      const body = extra => ({ partner_id: a.partner_id, first_name: o.querySelector('#nt-first').value.trim(), message: o.querySelector('#nt-msg').value, cc_me: o.querySelector('#nt-cc').checked, ...extra });
      const fail = err => { o.querySelector('#nt-err').textContent = ({ 'Already signed': 'The affiliate has already signed.', 'No email address for this partner': 'There is no email address on file for this affiliate.', 'Message is empty': 'Write a message first.' })[err.message] || ('Could not do that: ' + (err.message || err)); };
      const setBtns = (step) => { o.querySelector('#nt-btns').innerHTML = step === 'edit' ? '<button class="btn" data-x="0">Cancel</button><button class="btn primary" data-x="p">Preview email</button>' : '<button class="btn" data-x="b">Back to edit</button><button class="btn primary" data-x="1">Send email</button>'; };
      o.addEventListener('click', async e => {
        if (e.target === o) return done(null);
        const b = e.target.closest('[data-x]'); if (!b) return;
        const x = b.dataset.x, err = o.querySelector('#nt-err'); err.textContent = '';
        if (x === '0') return done(null);
        if (x === 'b') { o.querySelector('#nt-prev').style.display = 'none'; o.querySelectorAll('.nt-edit').forEach(n => n.style.display = ''); setBtns('edit'); return; }
        const label = b.textContent; b.disabled = true; b.textContent = x === 'p' ? 'Loading…' : 'Sending…';
        try {
          if (x === 'p') {
            const r = await api.sendReady(body({ preview: true }));
            if (!r || !r.ok) throw new Error('Could not build the preview');
            const pv = o.querySelector('#nt-prev');
            pv.innerHTML = '<div class="sub" style="margin:8px 0"><b>To</b> ' + esc(r.to) + (r.cc ? '<br><b>Copy to</b> ' + esc(r.cc) : '') + '<br><b>Subject</b> ' + esc(r.subject) + '</div><iframe sandbox="" style="width:100%;height:420px;border:1px solid var(--border,#ddd);border-radius:10px;background:#fff"></iframe><div class="sub" style="margin-top:6px">This is exactly what will be sent. Nothing has been sent yet.</div>';
            pv.querySelector('iframe').srcdoc = r.html;
            pv.style.display = ''; o.querySelectorAll('.nt-edit').forEach(n => n.style.display = 'none'); setBtns('send');
          } else {
            const r = await api.sendReady(body({}));
            done(r && r.ok ? { kind: 'ok', text: 'Email sent to ' + r.to + '. It is recorded below on this agreement.' } : { kind: 'err', text: 'Could not send the email.' });
          }
        } catch (er) { b.disabled = false; b.textContent = label; fail(er); }
      });
      document.body.appendChild(o); o.querySelector('#nt-first').focus();
    });
  }
  async function giveNotice(partnerId) {
    const r = await api.rpc('give_notice', partnerId ? { p_partner: partnerId } : {});
    if (!r || !r.ok) return { kind: 'err', text: ({ already_given: 'Notice has already been given.', not_active: 'The agreement is not active, so notice cannot be given.', admin_only: 'Admin only.' })[r && r.error] || 'Could not record the notice.' };
    let mailed = true; try { const m = await api.sendNotice(partnerId || r.partner_id); mailed = !m || m.ok !== false; } catch (_) { mailed = false; }
    return { kind: 'ok', text: 'Notice recorded. The agreement ends on ' + fmtFull(r.end_date) + '.' + (mailed ? ' A confirmation email has been sent.' : ' The email could not be sent. Please email the other party yourself.') };
  }

  // ── Download a copy of an agreement (vendor and admin). Adds a signature note once either party has signed. ──
  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const l = document.createElement('a'); l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function downloadAgreement(a, partnerName, kind) {
    const slug = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
    const base = ['agreement', slug(partnerName), slug(a.terms.version)].filter(Boolean).join('-');
    if (kind === 'md') {
      const md = (/^\s*#{1,4}\s/.test(a.terms.body_md || '') ? '' : '# ' + a.terms.title + '\n\n') + window.UVMarkdown.agreementMarkdown(a, partnerName);
      saveBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), base + '.md'); return;
    }
    try { const J = await window.UVPdf.load(); saveBlob(window.UVPdf.build(a, partnerName, J, window.UVMarkdown).output('blob'), base + '.pdf'); }
    catch (err) { await alertBox('Could not make the PDF', 'Please check your connection and try again. ' + (err && err.message ? '(' + err.message + ')' : '')); }
  }
  // small pop-up with one button per choice; resolves the chosen key, or null if closed
  function choiceBox(title, text, choices) {
    return new Promise(resolve => {
      const o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:99;padding:16px';
      o.innerHTML = `<div role="dialog" aria-modal="true" style="background:var(--surface,#fff);color:var(--ink,inherit);max-width:420px;width:100%;border-radius:14px;padding:22px;box-shadow:0 12px 40px rgba(0,0,0,.3)"><h3 style="margin:0 0 8px;font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;font-size:22px">${esc(title)}</h3><div class="sub" style="margin-bottom:14px">${esc(text)}</div><div style="display:flex;flex-direction:column;gap:8px">${choices.map(c => `<button class="btn${c.primary ? ' primary' : ''}" data-pick="${esc(c.key)}">${esc(c.label)}</button>`).join('')}<button class="btn" data-pick="">Cancel</button></div></div>`;
      o.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b || e.target === o) { o.remove(); resolve(b && b.dataset.pick ? b.dataset.pick : null); } });
      document.body.appendChild(o); const f = o.querySelector('[data-pick]'); if (f) f.focus();
    });
  }

  // " (23 days left)" for the notice period; days counted from today to the end date, both as calendar dates
  const daysLeftText = end => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(end || '')), t = /^(\d{4})-(\d{2})-(\d{2})/.exec(todayIso()); if (!m || !t) return ''; const n = Math.round((Date.UTC(+m[1], m[2] - 1, +m[3]) - Date.UTC(+t[1], t[2] - 1, +t[3])) / 864e5); return n > 1 ? ` (${n} days left)` : n === 1 ? ' (1 day left)' : n === 0 ? ' (today)' : ''; };
  async function vendorTerms() {
    const a = await api.rpc('my_agreement');
    const t = a && a.terms; if (!t) return '<div class="head"><h1>Agreement</h1></div><div class="note">No agreement has been published yet.</div>';
    const st = a.status; S._myAgr = a; if (a.partner_confirmed_at) S._det = null; try { const ps = await api.rpc('partner_summary'); S._myName = ps && ps.name; } catch (_) { S._myName = null; }
    const noticeBox = (st === 'active' || st === 'ended') && a.end_date
      ? `<div class="note" style="margin-top:14px">${a.notice_given_by === 'partner' ? 'You gave' : 'Union Vault gave'} notice on ${esc(fmtFull(a.notice_given_at))}. The agreement ${st === 'ended' ? 'ended' : 'ends'} on <b>${esc(fmtFull(a.end_date))}</b>${st === 'ended' ? '' : daysLeftText(a.end_date)}.${st === 'ended' ? ' Statements and your Click List stay available until the final settlement is paid.' : ' Until then everything carries on as normal.'}</div>`
      : '';
    const canEnd = st === 'active' && !a.end_date;
    const VSTATUS = { active: ['Active', 'ok'], ended: ['Ended', ''], partner_confirmed: ['Waiting for Union Vault', 'warn'], union_vault_confirmed: ['Waiting for you', 'warn'], not_accepted: ['Not yet accepted', 'warn'] };
    const [vLabel, vTone] = VSTATUS[st] || [STATUS_LABEL[st] || st, ''];
    const vsig = (who, name, at) => `<div class="sg-row"><span class="sg-ic${at ? ' y' : ''}">${at ? '✓' : ''}</span><b>${who}</b><span class="sg-s">${at ? 'Signed ' + esc(fmtFull(at)) + (name ? ' as <i>' + esc(name) + '</i>' : '') : 'Not signed yet'}</span></div>`;
    const vnote = st === 'ended' ? 'This agreement has ended.' : st === 'partner_confirmed' ? 'Waiting for Union Vault to confirm. Payouts start once both of us have confirmed.' : st === 'union_vault_confirmed' ? 'Union Vault has confirmed this version. Please sign below to activate it.' : st === 'not_accepted' ? 'Payouts and your Click List start once you and Union Vault have both signed.' : '';
    const summary = `<div class="card agr-sum"><div class="agr-t">${esc(t.title)}</div>
      <div class="agr-kv"><span class="k">Version</span><span>${esc(t.version)}</span><span class="k">Status</span><span><span class="stag${vTone ? ' ' + vTone : ''}">${esc(vLabel)}</span></span>${a.started_at ? '<span class="k">Active since</span><span>' + esc(fmtFull(a.started_at)) + '</span>' : ''}${a.end_date ? '<span class="k">Ends</span><span>' + esc(fmtFull(a.end_date)) + '</span>' : ''}</div>
      <div style="margin-top:6px">${vsig('You', a.partner_signed_name, a.partner_confirmed_at)}${vsig('Union Vault', a.union_vault_signed_name, a.union_vault_confirmed_at)}</div>
      ${vnote ? `<div class="sub" style="margin-top:8px">${vnote}</div>` : ''}${a.partner_confirmed_at ? '' : '<button class="agr-jump" data-act="agr-jump" data-target="vsign">Go to signing ↓</button>'}</div>`;
    const needsDet = !a.partner_confirmed_at && window.UVMarkdown.hasTags(t.body_md), D = S._det || {};
    const detForm = needsDet ? `<div class="card" style="margin-top:14px"><div class="eyebrow">Your details for this agreement</div><div class="sub" style="margin-bottom:10px">These are added to the agreement above and kept with your signature. They cannot be changed after you sign.</div>
      <div class="row"><div class="field"><label for="ag-ln">Legal name (individual or company)</label><input id="ag-ln" maxlength="200" autocomplete="organization" value="${esc(D.legal_name || '')}"></div><div class="field"><label for="ag-abn">ABN</label><input id="ag-abn" inputmode="numeric" maxlength="14" placeholder="11 digits" value="${esc(D.abn || '')}"></div></div>
      <div class="row"><div class="field"><label for="ag-addr">Address</label><input id="ag-addr" maxlength="300" autocomplete="street-address" value="${esc(D.address || '')}"></div><div class="field"><label for="ag-em">Email for notices and statements</label><input id="ag-em" type="email" maxlength="200" autocomplete="email" value="${esc(D.notice_email || '')}"></div></div>
      <div class="sub" id="ag-err" style="color:var(--red)"></div></div>` : '';
    const form = a.partner_confirmed_at ? '' : detForm + `<div class="card" id="vsign" style="margin-top:14px"><label class="chk"><input type="checkbox" id="agree-chk"><span><b>By checking this box, I agree to the terms of this agreement</b><small>Version ${esc(t.version)}. Your agreement is recorded with your typed name, the date, time and device.</small></span></label>
      <label class="sub" style="display:block;margin-top:12px">Sign by typing your full name<br><input id="agree-name" type="text" autocomplete="name" placeholder="Your full name" maxlength="120" style="width:min(340px,100%);font-style:italic"></label>
      <div style="margin-top:10px;display:flex;gap:8px"><button class="btn primary" id="agree-btn" data-act="accept" data-id="${esc(t.id)}" disabled style="flex:1">Agree</button><button class="btn" data-act="agr-dl" style="flex:1">Download a copy</button></div></div>`;
    const dlCard = a.partner_confirmed_at ? `<div class="card" style="margin-top:14px"><button class="btn full" data-act="agr-dl">Download a copy</button>${canEnd ? `<button class="btn full" style="margin-top:8px" data-act="give-notice">Give notice to end the agreement</button><div class="agr-fine">Either party can end this agreement with 30 days' written notice.</div>` : ''}</div>` : '';
    return `<div class="eyebrow">Your agreement</div>${summary}<div class="terms md" id="agr-body">${window.UVMarkdown.render(window.UVMarkdown.fill(t.body_md, needsDet ? D : a.partner_details))}</div>${form}${dlCard}${noticeBox}`;
  }
  const AUDIT_LABEL = { 'agreement.published': 'Agreement version published', 'agreement.partner_confirmed': 'Partner confirmed the agreement', 'agreement.union_vault_confirmed': 'Union Vault confirmed the agreement', 'agreement.notice_given': 'Notice to end the agreement given', 'statement.issued': 'Statement issued', 'statement.paid': 'Statement payment recorded',
    'partner.created': 'Partner added', 'partner.terms_changed': 'Rate or terms changed', 'payout.created': 'Payout created', 'payout.paid': 'Payout marked paid', 'payout.cancelled': 'Payout cancelled',
    'export.click_list_csv': 'Click List downloaded', 'export.statement_csv': 'Statement downloaded', 'export.admin_referral_export': 'Admin referral export viewed' };
  const auditDetail = d => { d = d || {}; const bits = [];
    ['rate', 'basis', 'attribution_days', 'commission_months', 'active', 'click_list_enabled', 'referral_enabled', 'vendor_id'].forEach(k => { if (d[k]) bits.push(k.replace(/_/g, ' ') + ': ' + (d[k][0] == null ? '—' : d[k][0]) + ' → ' + (d[k][1] == null ? '—' : d[k][1])); });
    if (d.version) bits.push('version ' + d.version); if (d.total_cents != null) bits.push(money(d.total_cents)); if (d.rows != null) bits.push(d.rows + ' rows'); if (d.vendor) bits.push(d.vendor); if (d.has_receipt) bits.push('receipt attached'); if (d.code) bits.push(d.code);
    return bits.join(' · '); };
  async function adminAudit() {
    const rows = ((await api.rpc('admin_audit_log', { p_limit: 300 })) || []).slice().sort((a, b) => new Date(b.at) - new Date(a.at));
    return `<div class="head"><div><h1>Audit</h1><div class="sub">Agreement confirmations, rate changes, payouts and exports. Permanent: entries cannot be edited or deleted.</div></div></div>
      <div class="tablewrap"><table><tr><th>When</th><th>What</th><th>Partner</th><th>Details</th></tr>${rows.map(r => `<tr><td>${esc(fmtWhen(r.at))}</td><td>${esc(AUDIT_LABEL[r.action] || r.action)}</td><td>${esc(r.partner_name || '—')}</td><td class="sub">${esc(auditDetail(r.detail))}</td></tr>`).join('') || '<tr><td colspan="4" class="sub">Nothing recorded yet.</td></tr>'}</table></div>`;
  }
  // Admin: read one partner's agreement with who signed and when, and download it
  async function adminAgreementView() {
    if (!S.agrView) return '';
    const a = await api.rpc('admin_agreement_copy', { p_partner: S.agrView });
    if (!a || a.error) return `<div class="note">${a && a.error === 'no_agreement' ? 'No agreement has been published for this partner yet.' : 'Could not load that agreement.'}</div>`;
    S._admAgr = a; const t = a.terms;
    const sig = (who, name, at) => `<div class="sg-row"><span class="sg-ic${at ? ' y' : ''}">${at ? '✓' : ''}</span><b>${esc(who)}</b><span class="sg-s">${at ? 'Signed ' + esc(fmtFull(at)) + (name ? ' as <i>' + esc(name) + '</i>' : '') : 'Not signed yet'}</span></div>`;
    const tone = a.status === 'not_accepted' ? ' warn' : a.status === 'ended' ? '' : ' ok';
    return `<div class="eyebrow">Agreement with ${esc(a.partner_name)}</div>
      <div class="card agr-sum"><div class="agr-t">${esc(t.title)}</div>
        <div class="agr-kv"><span class="k">Version</span><span>${esc(t.version)}</span><span class="k">Status</span><span><span class="stag${tone}">${esc(STATUS_LABEL[a.status] || a.status)}</span></span>${a.started_at ? '<span class="k">Active since</span><span>' + esc(fmtFull(a.started_at)) + '</span>' : ''}${a.end_date ? '<span class="k">Ends</span><span>' + esc(fmtFull(a.end_date)) + '</span>' : ''}</div>
        <div style="margin-top:6px">${(a.notifications || []).length ? `<div class="sub" style="margin-bottom:6px"><b>Notified</b> (only you can see this)${a.notifications.map(n => `<div>${esc(fmtFull(n.sent_at))} · to ${esc(n.sent_to)}${n.first_name ? ' (' + esc(n.first_name) + ')' : ''}${n.sent_by ? ' · by ' + esc(n.sent_by) : ''}</div>`).join('')}</div>` : ''}${sig(a.partner_name, a.partner_signed_name, a.partner_confirmed_at)}${sig('Union Vault', a.union_vault_signed_name, a.union_vault_confirmed_at)}${a.partner_details ? `<div class="sub" style="margin:2px 0 6px">${esc(a.partner_details.legal_name)} · ABN ${esc(window.UVMarkdown.spaceAbn(a.partner_details.abn))} · ${esc(a.partner_details.address)} · notices to ${esc(a.partner_details.notice_email)}</div>` : ''}</div>
        <button class="agr-jump" data-act="agr-jump">Go to actions ↓</button></div>
      <div class="terms md">${window.UVMarkdown.render(window.UVMarkdown.fill(t.body_md, a.partner_details))}</div>
      <div class="card" id="agr-actions"><div class="eyebrow" style="margin-top:0">Actions</div>
        <div class="agr-grid">${a.partner_confirmed_at ? '<button class="btn full" data-act="agr-dl-admin">Download a copy</button>' : `<button class="btn primary full" data-act="agr-notify" data-partner="${esc(a.partner_id)}">${a.notified_at ? 'Notify again' : 'Notify affiliate'}</button><button class="btn" data-act="agr-dl-admin">Download a copy</button><button class="btn" data-act="agr-withdraw" data-terms="${esc(a.terms.id)}" data-name="${esc(a.partner_name)}">Withdraw</button>`}</div>
        ${a.union_vault_confirmed_at ? '' : `<div class="agr-uv"><div class="sub" style="margin-bottom:8px"><b>Union Vault signature</b></div><label class="chk"><input type="checkbox" id="uvchk-${esc(a.partner_id)}"><span>Union Vault confirms it has signed</span></label><div class="agr-uv-row"><input id="uvname-${esc(a.partner_id)}" type="text" placeholder="Full name" maxlength="120"><button class="btn primary" data-act="uv-confirm" data-partner="${esc(a.partner_id)}" data-terms="${esc(a.terms.id)}">Confirm</button></div></div>`}
      </div>`;
  }
  // Admin: publish versions and confirm for Union Vault
  const STATUS_LABEL = { active: 'Active', partner_confirmed: 'Partner confirmed', union_vault_confirmed: 'Union Vault confirmed', not_accepted: 'Not yet accepted', ended: 'Ended' };
  // Pre-typed values for the New agreement form: version label = partner initials + "xUV" + year-month (a number is added if it is taken).
  let AGR_USED = [];
  const agrSuggest = name => {
    const ini = String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const base = (ini ? ini + 'xUV' : 'UV') + '-' + todayIso().slice(0, 7), used = AGR_USED.map(x => String(x).toLowerCase());
    let v = base, n = 2; while (used.includes(v.toLowerCase())) v = base + '-' + n++;
    return { v, base };
  };
  const agrWhy = name => { const g = agrSuggest(name); return g.v !== g.base ? '“' + g.base + '” is already used, so this adds a number.' : 'Partner initials + month.'; };
  async function adminAgreements() {
    const rows = (await api.rpc('admin_agreements')) || [];
    const sentMap = {}; ((await api.rpc('admin_notified_terms').catch(() => [])) || []).forEach(n => { sentMap[n.terms_id] = n.last_sent_at; });
    const opts = rows.map(r => `<option value="${esc(r.partner_id)}">${esc(r.name)}</option>`).join('');
    AGR_USED = rows.map(r => r.version).filter(Boolean);
    const dr = S.agrDraft || {};
    const pName = (rows.find(r => r.partner_id === dr.partner) || {}).name || '';
    const verVal = dr.ver != null && dr.ver !== '' ? dr.ver : agrSuggest(pName).v;
    if (S.agrNew) return `<div class="head"><div><a href="#" data-act="agr-new-close">← Back to agreements</a><h1 style="margin-top:6px">New agreement</h1><div class="sub">Upload or paste the agreement, then publish it for a partner (or as the standard for everyone).</div></div></div>
      <div class="card"><div class="row"><div class="field"><label for="pv-for">For</label><select id="pv-for"><option value="">Standard (every partner)</option>${opts.replace('value="' + esc(dr.partner || '') + '"', 'value="' + esc(dr.partner || '') + '" selected')}</select></div><div class="field"><label for="pv-ver">Version label</label><input id="pv-ver" maxlength="40" placeholder="e.g. 2026-12-storyline" value="${esc(verVal)}"${dr.ver ? ' data-touched="1"' : ''}><div class="auto"><span class="tag">auto</span><span id="pv-verwhy">${dr.ver ? 'Your own label.' : esc(agrWhy(pName))}</span><button type="button" class="lk" data-act="pv-ver-reset" id="pv-vreset" style="${dr.ver ? '' : 'display:none'}">Use the suggestion again</button></div></div></div>
      <div class="row"><div class="field"><label for="pv-title">Title</label><input id="pv-title" maxlength="120" value="${esc(dr.title || 'Affiliate Agreement')}"><div class="auto"><span class="tag">auto</span><span id="pv-titlewhy">Or from your file’s heading.</span></div></div><div class="field"><label for="pv-date">Effective from</label><input id="pv-date" type="date" value="${esc(dr.date || todayIso())}"><div class="auto"><span class="tag">auto</span><span>Today.</span><button type="button" class="chip" data-act="pv-date" data-d="0">Today</button><button type="button" class="chip" data-act="pv-date" data-d="1">1st of next month</button></div></div></div>
      <div class="field"><label for="pv-file">Upload the agreement (.md file)</label><input type="file" id="pv-file" accept=".md,.markdown,.txt,text/markdown,text/plain"><div class="sub" id="pv-fileinfo" style="margin-top:4px">Choose the file and its text fills the box below. You can still edit it before publishing.</div></div>
      <div class="field"><label for="pv-body">Agreement text</label><textarea id="pv-body" rows="10" placeholder="Or paste the agreement text (Markdown or plain text)">${esc(dr.body || '')}</textarea></div>
      <div class="eyebrow" style="margin-top:6px">Preview (how the partner will see it)</div><div id="pv-preview" class="terms md">${dr.body ? window.UVMarkdown.render(dr.body) : '<span class="sub">The agreement appears here as you type or upload.</span>'}</div>
      <div class="sub" style="margin:6px 0 10px">Publishing a new version means partners must confirm it again, and payouts stay blocked until both sides have.</div>
      <button class="btn primary" data-act="publish-agreement">Publish version</button></div>`;
    return `<div class="head"><div><h1>Agreements</h1><div class="sub">An agreement is active only when the partner and Union Vault have both confirmed the current version.</div></div><button class="btn primary" data-act="agr-new">New agreement</button></div>
      <div class="tablewrap"><table><tr><th>Partner</th><th>Version</th><th>Status</th><th>Partner</th><th>Union Vault</th><th>Active since</th><th>Ends</th><th></th></tr>${rows.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.version || '—')}</td><td>${esc(STATUS_LABEL[r.status] || r.status)}${sentMap[r.terms_id] ? `<div class="sub">Notified ${esc(fmtDay(sentMap[r.terms_id]))}</div>` : ''}</td><td>${r.partner_confirmed_at ? esc(fmtDay(r.partner_confirmed_at)) : '—'}</td><td>${r.union_vault_confirmed_at ? esc(fmtDay(r.union_vault_confirmed_at)) : '—'}</td><td>${r.started_at ? esc(fmtDay(r.started_at)) : '—'}</td><td>${r.end_date ? esc(fmtDay(r.end_date)) + '<div class="sub">notice by ' + (r.notice_given_by === 'partner' ? 'partner' : 'Union Vault') + '</div>' : '—'}</td>
        <td style="text-align:right">${r.terms_id ? `<button class="btn sm" data-act="agr-view" data-partner="${esc(r.partner_id)}" style="margin-right:6px">${S.agrView === r.partner_id ? 'Hide' : 'View'}</button>` : ''}${r.status === 'active' && !r.end_date ? `<button class="btn sm" data-act="admin-notice" data-partner="${esc(r.partner_id)}" data-name="${esc(r.name)}" style="margin-right:6px">Give notice</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="sub">No partners yet.</td></tr>'}</table></div>
      ${await adminAgreementView()}
      ${''}`;
  }

  // ── admin ──
  function fmtChange(k, v) {
    if (k === 'photos') return `${v.length} photo${v.length === 1 ? '' : 's'}: ` + v.map(p => `<a href="${esc(photoUrl(p))}" target="_blank" rel="noopener">view</a>`).join(' · ');
    if (k === 'logo_path') return v ? `<a href="${esc(photoUrl(v))}" target="_blank" rel="noopener">new logo</a>` : 'remove logo';
    if (k === 'packages') return v.length ? v.map(p => esc(p.name) + ' — ' + (p.price_type === 'request' ? 'price on request' : p.price_type === 'range' ? `${dollars(p.price_min)}–${dollars(p.price_max)}` : (p.price_type === 'from' ? 'from ' : '') + dollars(p.price_min)) + (p.price_type !== 'request' && UNIT_SUFFIX[p.unit] ? ' ' + UNIT_SUFFIX[p.unit] : '') + (p.visible ? '' : ' (hidden)')).join('<br>') : 'no packages';
    return esc(v);
  }
  async function adminOverview() {
    const [ov, ch, rc] = await Promise.all([api.rpc('admin_partner_overview', { p_days: C.clickDays }), api.select('vendor_profile_changes', { eq: { status: 'pending' } }), api.rpc('admin_recent_clicks', { p_limit: 40 })]);
    const sum = k => (ov || []).reduce((a, r) => a + Number(r[k] || 0), 0);
    const nCh = (ch || []).length, tab = S.dashTab || 'vendors';
    const dt = (k, l, c) => `<button class="utab${tab === k ? ' on' : ''}" data-act="dash-tab" data-v="${k}">${l}${c ? ` <i class="bdg">${c}</i>` : ''}</button>`;
    const vend = (ov || []).map(r => `<div class="vr"><div class="vr1"><b>${esc(r.name)}</b><span class="mon">${money(r.commission_cents)}</span></div><div class="vr2"><span>${r.clicks} clicks</span><span>${r.contact_form} contact form</span><span>${r.calls_emails} calls/emails</span><span>${r.signups} sign-ups</span><span>${r.paying} paying</span></div></div>`).join('') || '<div class="note">No vendors yet.</div>';
    const changes = newest(ch, 'submitted_at').map(c => `<div class="card"><b>${esc(c.vendor_id)}</b> <span class="sub">· ${fmtWhen(c.submitted_at)}</span><div style="font-size:12.5px;margin:8px 0">${Object.entries(c.proposed || {}).map(([k, v]) => `<div><span class="sub">${esc(k)}:</span> ${fmtChange(k, v)}</div>`).join('')}</div>
        <button class="btn primary" data-act="review" data-id="${esc(c.id)}" data-ok="1">Approve</button> <button class="btn" data-act="review" data-id="${esc(c.id)}" data-ok="0">Reject</button></div>`).join('') || '<div class="note">Nothing waiting to review.</div>';
    const clicks = newest(rc, 'clicked_at').filter(r => !r.is_bot).map(r => `<div class="ar"><span><b>${esc(LINKS[r.link] || r.link)}</b></span><span class="sub">${esc(r.vendor_id)}</span><span class="sub">${esc(r.user_email || 'guest')}</span><span class="sub">${fmtWhen(r.clicked_at)}</span></div>`).join('') || '<div class="note">No clicks yet.</div>';
    return `<div class="dh"><h1>Dashboard</h1><span class="chipsel">Last ${C.clickDays} days</span></div>
      <div class="card kstrip"><div><b>${sum('clicks')}</b><span>Clicks</span></div><div><b>${sum('signups')}</b><span>Sign-ups</span></div><div><b>${sum('paying')}</b><span>Paying</span></div><div><b>${money(sum('commission_cents'))}</b><span>Commission</span></div></div>
      <div class="sub" style="text-align:center;margin:-2px 0 6px;font-size:11.5px">Clicks, sign-ups and paying: last ${C.clickDays} days · Commission: all time</div>
      <div class="utabs" role="tablist">${dt('vendors', 'Vendors', 0)}${dt('changes', 'Changes', nCh)}${dt('activity', 'Activity', 0)}</div>
      ${tab === 'changes' ? changes : tab === 'activity' ? `<div class="card" style="padding:6px 14px">${clicks}</div>` : vend}`;
  }

  async function adminPayouts() {
    const [ov, po] = await Promise.all([api.rpc('admin_payout_overview'), api.rpc('admin_payouts')]);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const lq = new Date(qStart(today).getFullYear(), qStart(today).getMonth() - 3, 1), lqKey = iso(lq);
    const sum = k => (ov || []).reduce((a, r) => a + Number(r[k] || 0), 0);
    return `<div class="head"><div><h1>Payouts</h1><div class="sub">Quarterly, in arrears. Last finished quarter: ${esc(qName(lq))}</div></div></div>
      <div class="grid">${stat('🕒', 'Owed, not yet in a payout', money(sum('unpaid_cents')), '')}${stat('📝', 'In draft payouts', money(sum('in_draft_cents')), '', 'var(--c-email)')}${stat('✅', 'Paid so far', money(sum('paid_cents')), '', 'var(--c-call)')}</div>
      <div class="eyebrow">Partners</div>
      <div class="tablewrap"><table><tr><th>Partner</th><th>Rate</th><th>Owed</th><th>In draft</th><th>Paid</th><th></th></tr>${(ov || []).map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${r.rate == null ? '<span class="sub">to be agreed</span>' : pctText(r.rate)}</td><td>${money(r.unpaid_cents)}</td><td>${money(r.in_draft_cents)}</td><td>${money(r.paid_cents)}</td>
        <td style="text-align:right"><button class="btn sm" data-act="payout-create" data-partner="${esc(r.partner_id)}" data-q="${lqKey}" ${Number(r.unpaid_cents) > 0 ? '' : 'disabled'}>Create ${esc(qName(lq))} payout</button></td></tr>`).join('') || '<tr><td colspan="6" class="sub">No partners yet.</td></tr>'}</table></div>
      <div class="eyebrow">Payouts</div>
      <div class="tablewrap"><table><tr><th>Quarter</th><th>Partner</th><th>Amount</th><th>Status</th><th></th></tr>${(po || []).map(p => `<tr><td>${esc(qName(parse(String(p.period_start).slice(0, 10))))}</td><td>${esc(p.name)}</td><td>${money(p.total_cents)}</td>
        <td>${p.status === 'paid' ? `Paid ${fmtDay(p.paid_at)}${p.reference ? ' · ' + esc(p.reference) : ''}` : 'Draft'}</td>
        <td style="text-align:right">${p.status === 'draft' ? `<input id="ref-${esc(p.id)}" placeholder="Bank reference" style="width:140px;padding:5px 8px;margin-right:6px"><input id="rcpt-${esc(p.id)}" type="file" accept="image/*,application/pdf" title="Bank receipt (required)" style="width:190px;font-size:12px;margin-right:6px"><button class="btn primary sm" data-act="payout-paid" data-id="${esc(p.id)}">Mark paid</button> <button class="btn sm" data-act="payout-void" data-id="${esc(p.id)}">Cancel</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="sub">No payouts yet.</td></tr>'}</table></div>
      <div class="sub" style="margin-top:8px">A draft locks in everything owed up to the end of that quarter. Pay the partner by bank transfer, then enter the reference, attach the bank receipt (PDF or screenshot) and mark it paid. Nothing can be paid until the partner has accepted the current agreement. A payout that would be zero or negative is not created: it carries forward.</div>`;
  }

  // Admin: requests from businesses that want to be listed
  async function adminRequests() {
    const rows = await api.rpc('admin_vendor_requests') || [];
    const pend = rows.filter(r => r.status === 'pending'), done = rows.filter(r => r.status !== 'pending');
    const card = r => `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><h3 style="font-size:22px">${esc(r.business)}</h3><div class="sub">${esc(r.name)} · submitted ${fmtWhen(r.created_at)}</div></div></div>
      <div style="margin:10px 0;font-size:13.5px">${esc(r.about)}</div>
      <div style="margin:0 0 8px">${r.want_listing ? '<span class="chip">Appear as a vendor</span>' : ''}${r.want_affiliate ? '<span class="chip">Affiliate link</span>' : ''}</div>
      <div class="sub" style="display:flex;gap:16px;flex-wrap:wrap"><span>✉️ <a href="mailto:${esc(r.email)}">${esc(r.email)}</a></span><span>📞 ${esc(r.phone)}</span>${r.website ? `<span>🌐 <a href="${/^https?:/.test(r.website) ? esc(r.website) : '#'}" target="_blank" rel="noopener">${esc(r.website)}</a></span>` : ''}</div>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center"><input id="rn-${esc(r.id)}" placeholder="Note to the applicant (optional — included in the email)" style="flex:1;min-width:200px"><button class="btn primary" data-act="req-approve" data-id="${esc(r.id)}">Approve &amp; invite</button><button class="btn" data-act="req-deny" data-id="${esc(r.id)}" title="Marks it denied and emails the applicant with your note">Deny &amp; email</button></div></div>`;
    return `<div class="head"><div><h1>Vendor requests</h1><div class="sub">Approving creates their login (plus an unpublished listing and/or a referral link, as requested) and emails them a sign-in link. Denying emails them a short, polite note including yours.</div></div></div>
      ${pend.map(card).join('') || '<div class="card sub">No requests waiting.</div>'}
      ${done.length ? `<div class="eyebrow">Decided</div><div class="tablewrap"><table><tr><th>Business</th><th>Contact</th><th>Decision</th><th>When</th></tr>${done.map(r => `<tr><td><b>${esc(r.business)}</b></td><td>${esc(r.name)} · ${esc(r.email)}</td><td>${r.status === 'approved' ? 'Approved' : 'Denied'}${r.review_note ? ' · <span class="sub">' + esc(r.review_note) + '</span>' : ''}</td><td>${fmtDay(r.reviewed_at)}</td></tr>`).join('')}</table></div>` : ''}`;
  }

  // Admin: every couple account, current status only. Click an email for that account's full running log.
  const PHASE = { trial: ['Free trial', 'p-trial'], paying: ['Paying', 'p-paying'], cancelling: ['Cancelling', 'p-cancel'], cancelled: ['Cancelled', 'p-ended'], past_due: ['Payment failed', 'p-cancel'], granted: ['Granted access', 'p-trial'], free: ['Free (trial over)', 'p-ended'] };
  const phaseChip = p => { const [l, c] = PHASE[p] || [p, 'p-ended']; return `<span class="phase ${c}">${esc(l)}</span>`; };
  const planName = m => (!m ? '<span class="sub">—</span>' : m === 1 ? 'Month-to-month' : m === 12 ? 'Yearly' : m + '-month');
  const fmtFull = iso => (iso ? new Date(iso).toLocaleString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
  const fmtYmd = iso => (iso ? new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const EVT = { signup: 'Created account', trial_started: 'Started free trial', subscribed: 'Subscribed', plan_changed: 'Changed plan', payment: 'Payment received', payment_failed: 'Payment failed', cancel_requested: 'Asked to cancel', resumed: 'Resumed subscription', cancelled: 'Subscription ended', coupon: 'Used a coupon' };
  const planLabel = m => (m === 1 ? 'Month-to-month' : m === 12 ? 'Yearly' : m + '-month');
  async function adminUsers() {
    if (S.userDetail) return adminUserDetail(S.userDetail);
    const rows = await api.rpc('admin_accounts') || [];
    const q = (S.userQuery || '').trim().toLowerCase();
    const statusF = S.userStatusFilter || '', planF = S.userPlanFilter || '', couponF = S.userCouponFilter || '';
    let list = q ? rows.filter(r => (r.email || '').includes(q)) : rows;
    if (statusF) list = list.filter(r => r.phase === statusF);
    if (planF) list = list.filter(r => String(r.plan_months || '') === planF);
    if (couponF) list = list.filter(r => (r.coupons || []).includes(couponF));
    // Status tabs: one per status that has accounts (so no empty tabs), in a fixed order, after "All".
    const phaseOpts = Object.keys(PHASE).filter(p => rows.some(r => r.phase === p));
    const planOpts = [...new Set(rows.map(r => r.plan_months).filter(Boolean))].sort((a, b) => a - b);
    const couponOpts = [...new Set(rows.flatMap(r => r.coupons || [])).values()].sort();
    const nf = (planF ? 1 : 0) + (couponF ? 1 : 0), anyFilter = q || statusF || planF || couponF;
    const ico = p => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
    const tab = (v, l, c) => `<button class="utab${statusF === v ? ' on' : ''}" data-act="user-status" data-v="${v}">${esc(l)} <i>${c}</i></button>`;
    const sel = (key, label, cur, opts, text) => `<label>${label}<select data-exp="${key}"><option value="">${text}</option>${opts.map(([v, t]) => `<option value="${esc(String(v))}"${cur === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    return `<div class="head"><div><h1>Users</h1><div class="sub">Every couple account and where it is right now. Tap an email for their full running log. You get an email each time someone new signs up.</div></div></div>
      <div class="utabs" role="tablist">${tab('', 'All', rows.length)}${phaseOpts.map(p => tab(p, PHASE[p][0], rows.filter(r => r.phase === p).length)).join('')}</div>
      <div class="usearch"><div class="sin"><span class="sico">${ico('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>')}</span><input id="uq" placeholder="Search by email" value="${esc(S.userQuery || '')}" aria-label="Search by email"></div>
        <button class="fbtn${S.userFilterOpen || nf ? ' on' : ''}" data-act="user-filters" aria-label="Plan and coupon filters">${ico('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>')}${nf ? `<i class="bdg">${nf}</i>` : ''}</button></div>
      ${S.userFilterOpen || nf ? `<div class="fpanel">${sel('userPlanFilter', 'Plan', planF, planOpts.map(m => [m, planLabel(m)]), 'All plans')}${sel('userCouponFilter', 'Coupon', couponF, couponOpts.map(c => [c, c]), 'All coupons')}</div>` : ''}
      ${anyFilter ? `<div class="sub" style="margin:2px 0 8px">${list.length} of ${rows.length} accounts · <a href="#" data-act="user-clear">Clear filters</a></div>` : ''}
      <div class="ulist">${list.map(r => `<div class="urow"><a href="#" data-act="user-open" data-id="${esc(r.user_id)}">${esc(r.email || '(no email)')}</a><div class="u2"><span class="um">${esc(r.plan_months ? planLabel(r.plan_months) : 'No plan')} · signed up ${fmtYmd(r.signed_up_at)}${r.subscribed_at ? ' · subscribed ' + fmtYmd(r.subscribed_at) : ''}${(r.coupons || []).length ? r.coupons.map(c => ` <span class="chip">${esc(c)}</span>`).join('') : ''}</span>${phaseChip(r.phase)}</div></div>`).join('') || `<div class="note">No accounts match${anyFilter ? ' these filters' : ''}.</div>`}</div>`;
  }
  async function adminUserDetail(id) {
    const d = await api.rpc('admin_account_detail', { p_user: id });
    if (!d) { S.userDetail = null; return adminUsers(); }
    const row = (l, v) => `<div><div class="sub" style="font-size:11px;text-transform:uppercase;letter-spacing:.08em">${l}</div><div style="font-size:14px;margin-top:2px">${v}</div></div>`;
    const phaseNote = d.phase === 'trial' ? 'Trial ends ' + fmtYmd(d.trial_ends) : d.phase === 'cancelling' ? 'Ends ' + fmtYmd(d.renews_or_ends) : d.phase === 'paying' ? 'Renews ' + fmtYmd(d.renews_or_ends) : '';
    const ev = (d.events || []).map(e => `<tr><td style="white-space:nowrap">${fmtFull(e.occurred_at)}</td><td><b>${esc(EVT[e.kind] || e.kind)}</b>${e.detail && e.detail.note ? '<div class="sub">' + esc(e.detail.note) + '</div>' : ''}${e.detail && e.detail.backfill ? '<div class="sub">Recorded from existing data</div>' : ''}</td><td>${e.plan_months ? planName(e.plan_months) : '<span class="sub">—</span>'}</td><td style="text-align:right">${e.amount_cents != null ? money(e.amount_cents) : '<span class="sub">—</span>'}</td><td>${e.coupon ? `<span class="chip">${esc(e.coupon)}</span>` : '<span class="sub">—</span>'}</td></tr>`).join('');
    return `<div class="head"><div><a href="#" data-act="user-back">← All users</a><h1 style="margin-top:6px">${esc(d.email || '(deleted account)')}</h1></div></div>
      <div class="card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px">
        ${row('Status', phaseChip(d.phase) + (phaseNote ? '<div class="sub" style="margin-top:4px">' + esc(phaseNote) + '</div>' : ''))}
        ${row('Plan', planName(d.plan_months))}
        ${row('Signed up', fmtYmd(d.signed_up_at))}
        ${row('Subscription started', d.subscribed_at ? fmtYmd(d.subscribed_at) : '—')}
        ${row('Coupon codes', (d.coupons || []).length ? d.coupons.map(c => `<span class="chip">${esc(c)}</span>`).join('') : 'None')}
      </div>
      <div class="eyebrow">Running log</div>
      <div class="tablewrap"><table><tr><th>When</th><th>What happened</th><th>Plan</th><th style="text-align:right">Amount</th><th>Coupon</th></tr>${ev || '<tr><td colspan="5" class="sub">Nothing logged yet.</td></tr>'}</table></div>`;
  }

  // Admin: one partner's referred clients (real emails) and every ledger line
  async function adminLedger() {
    const ov = await api.rpc('admin_payout_overview') || [];
    if (!S.ledgerPartner && ov.length) S.ledgerPartner = ov[0].partner_id;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const q0 = qStart(today), q1 = new Date(q0.getFullYear(), q0.getMonth() - 3, 1);
    const periods = [['all', 'All time'], [iso(q0), qName(q0)], [iso(q1), qName(q1)]];
    if (!S.ledgerPeriod) S.ledgerPeriod = 'all';
    const [clients, lines] = S.ledgerPartner ? await Promise.all([api.rpc('admin_partner_clients', { p_partner: S.ledgerPartner }), api.rpc('admin_partner_ledger', { p_partner: S.ledgerPartner, p_period: S.ledgerPeriod === 'all' ? null : S.ledgerPeriod })]) : [[], []];
    const status = { active: 'Paying', trialing: 'Free trial', none: 'Signed up', past_due: 'Payment issue', canceled: 'Cancelled' };
    const kind = { first: 'First payment', renewal: 'Renewal', reversal: 'Refund / reversal', cancel_requested: 'Cancellation requested', cancelled: 'Subscription cancelled', resumed: 'Subscription resumed' };
    const st = { pending: 'Pending', approved: 'In payout', paid: 'Paid', '': '' };
    const money2 = (l, v) => (['first', 'renewal', 'reversal'].includes(l.kind) ? money(v) : '<span class="sub">—</span>');
    const sumC = (lines || []).reduce((a, l) => a + Number(l.commission_cents || 0), 0);
    return `<div class="head"><div><h1>Referral ledger</h1><div class="sub">Who each partner referred, their plan, and every payment and cancellation. Partners only ever see the anonymous ID.</div></div></div>
      <div class="eyebrow" style="margin-top:0">Partner</div><select id="lg-partner" class="lgsel">${ov.map(p => `<option value="${esc(p.partner_id)}"${S.ledgerPartner === p.partner_id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      <div class="eyebrow">Referred clients</div>
      <div class="tablewrap"><table><tr><th>Client</th><th>Anonymous ID</th><th>Signed up</th><th>Plan</th><th>Status</th></tr>${(clients || []).map(c => `<tr><td>${c.email ? esc(c.email) : '<span class="sub">account deleted</span>'}</td><td class="mono">${esc(c.anon_id)}</td><td>${fmtDay(c.signed_up_at)}</td><td>${planText(c.plan_months, c.plan_amount_cents)}</td><td>${esc(c.cancel_state === 'ended' ? 'Cancelled' : c.cancel_state === 'requested' ? 'Cancelling' : (status[c.subscription_status] || c.subscription_status))}</td></tr>`).join('') || '<tr><td colspan="5" class="sub">No referred clients yet.</td></tr>'}</table></div>
      <div class="eyebrow">Ledger</div>
      <div class="seg2" style="margin-bottom:10px">${periods.map(([k, l]) => `<button class="${S.ledgerPeriod === k ? 'on' : ''}" data-act="ledger-period" data-p="${k}">${esc(l)}</button>`).join('')}</div>
      <div class="tablewrap"><table><tr><th>Date</th><th>Client</th><th>Event</th><th>Plan</th><th style="text-align:right">They paid</th><th style="text-align:right">Commission</th><th>Status</th></tr>${newest(lines, 'occurred_at').map(l => `<tr><td>${fmtDay(l.occurred_at)}</td><td>${l.email ? esc(l.email) : '<span class="mono">' + esc(l.anon_id) + '</span>'}</td><td>${kind[l.kind] || esc(l.kind)}</td><td>${['first', 'renewal'].includes(l.kind) ? planText(l.plan_months, l.paid_cents) : '<span class="sub">—</span>'}</td><td style="text-align:right">${money2(l, l.paid_cents)}</td><td style="text-align:right">${money2(l, l.commission_cents)}</td><td>${esc(st[l.status] ?? l.status)}</td></tr>`).join('') || '<tr><td colspan="7" class="sub">No ledger lines in this period.</td></tr>'}</table></div>
      <div class="sub" style="margin-top:8px">Commission in this view: <b>${money(sumC)}</b></div>`;
  }

  // Admin: every partner's bookings and the commission due per settlement quarter (read-only; vendors edit their own).
  async function adminBookings() {
    const all = (await api.rpc('admin_vendor_bookings')) || [], f = S.bkF || 'active';
    const rows = all.filter(b => f === 'all' || b.status === f);
    S._bkRows = rows;
    const q = d => d ? qName(parse(String(d).slice(0, 10))) : 'Not yet (deposit unpaid)', day = d => d ? esc(fmtDay(d)) : '—';
    const tot = rows.filter(b => b.status === 'active').reduce((t, b) => t + Number(b.commission_cents || 0), 0);
    const chip = (k, l) => `<button class="fchip${f === k ? ' on' : ''}" data-act="bk-filter" data-f="${k}">${l}</button>`;
    return `<div class="head"><div><h1>Bookings</h1><div class="sub">Bookings reported by partners, and the Booking Commission due each quarter</div></div></div>
      <div class="seg" style="margin-top:0">${chip('active', 'Active')}${chip('withdrawn', 'Withdrawn')}${chip('all', 'All')}</div>
      <div class="sub" style="margin:10px 0">${rows.length} booking${rows.length === 1 ? '' : 's'} · active Booking Commission ${money(tot)}</div>
      <div class="tablewrap"><table><tr><th>Partner</th><th>Couple</th><th>Service</th><th>Booking Fee (ex GST)</th><th>Commission</th><th>Deposit due</th><th>Booked</th><th>6-month window</th><th>Deposit paid</th><th>Counts in</th><th>Status</th><th></th></tr>${rows.map(b => `<tr><td>${esc(b.partner_name)}</td><td>${esc(b.couple_ref)}</td><td>${esc(SERVICES[b.service] || b.service)}</td><td>${money(b.vendor_fee_cents)}</td><td>${money(b.commission_cents)}</td><td>${day(b.deposit_due_date)}</td><td>${day(b.booked_date)}</td><td>${b.outside_window ? `<span class="chip">Outside</span> excluded<br><span class="sub">Last click ${day(b.window_click_at)}</span>` : 'Inside'}</td><td>${day(b.deposit_paid_date)}</td><td>${q(b.settles_quarter)}</td><td>${b.status === 'active' ? 'Active' : 'Withdrawn'}</td><td><a href="#" data-act="bk-admin-hist" data-id="${b.booking_id}">${Number(b.edits) ? 'History (' + b.edits + ')' : 'History'}</a></td></tr>${S.bkAdminHist === b.booking_id ? '<tr><td colspan="12"><div id="bkadminhist" class="sub">Loading…</div></td></tr>' : ''}`).join('') || '<tr><td colspan="12" class="sub">No bookings here yet.</td></tr>'}</table></div>
      <div style="margin-top:12px"><button class="btn primary" data-act="bk-admin-csv" ${rows.length ? '' : 'disabled'}>Download CSV</button></div>`;
  }

  // Admin: the order vendors are listed in the app's Vendors Directory. Vendors sit in their category; arrange the
  // vendors inside a category and the categories themselves. Saved as one flat list (the directory sorts by it).
  const ordGroups = rows => { const g = []; rows.forEach(v => { let x = g.find(y => y.cat === v.category); if (!x) g.push(x = { cat: v.category, v: [] }); x.v.push(v); }); return g; };
  async function adminOrder() {
    const groups = ordGroups((await api.rpc('admin_vendor_order')) || []);
    let f = S.ordCat || ''; if (f && !groups.some(g => g.cat === f)) f = S.ordCat = '';
    const mv = (act, id, dir, label, off) => `<button class="btn" data-act="${act}" data-id="${esc(id)}" data-dir="${dir}" aria-label="${label}" ${off ? 'disabled' : ''}>${dir < 0 ? '▲' : '▼'}</button>`;
    return `<div class="head"><div><h1>Directory order</h1><div class="sub">How vendors are arranged in the app's Vendors Directory</div></div></div>
      <div class="note" style="margin-bottom:10px">Arrange the vendors within each category, and the categories themselves. The top is shown first, and the first vendor in a category is the first couples see for it. Changes save straight away.</div>
      <div class="seg" style="margin:0 0 4px;flex-wrap:wrap"><button class="${f ? '' : 'on'}" data-act="ord-filter" data-cat="">All categories</button>${groups.map(g => `<button class="${f === g.cat ? 'on' : ''}" data-act="ord-filter" data-cat="${esc(g.cat)}">${esc(g.cat)}</button>`).join('')}</div>
      ${groups.map((g, gi) => ({ g, gi })).filter(x => !f || x.g.cat === f).map(({ g, gi }) => `<div class="eyebrow" style="display:flex;align-items:center;justify-content:space-between;margin:16px 0 6px"><span>${esc(g.cat)}</span>${f ? '' : `<span style="display:flex;gap:6px;align-items:center"><span class="sub">Category</span>${mv('ord-cat', g.cat, -1, 'Move ' + esc(g.cat) + ' up', gi === 0)}${mv('ord-cat', g.cat, 1, 'Move ' + esc(g.cat) + ' down', gi === groups.length - 1)}</span>`}</div>
        <div class="rowsb">${g.v.map((v, i) => `<div class="rowb"><div class="hd" style="cursor:default"><div class="g"><div class="nm">${i + 1}. ${esc(v.name)}</div><div class="s">${v.published ? 'Published' : 'Not published'}</div></div>
          <span style="display:flex;gap:6px">${mv('ord-move', v.vendor_id, -1, 'Move ' + esc(v.name) + ' up', i === 0)}${mv('ord-move', v.vendor_id, 1, 'Move ' + esc(v.name) + ' down', i === g.v.length - 1)}</span></div></div>`).join('')}</div>`).join('') || '<div class="rw sub">No vendors yet.</div>'}`;
  }

  // Admin: a vendor's clicks matched to the clicking couple's name/email, for a signed
  // commission-partner vendor only (see REFERRAL_PARTNERS) — used to reconcile bookings.
  async function adminExport() {
    if (!S.exportVendor) S.exportVendor = REFERRAL_PARTNERS.find(v => v.agreed).id;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (!S.exportTo) S.exportTo = iso(today);
    if (!S.exportFrom) S.exportFrom = iso(addDays(today, -29));
    const fromTs = parse(S.exportFrom).toISOString();
    const toTs = addDays(parse(S.exportTo), 1).toISOString();
    const rows = await api.rpc('admin_vendor_referral_export', { vendor: S.exportVendor, from_ts: fromTs, to_ts: toTs }) || [];
    const couples = new Set(rows.map(r => (r.partner1 || '') + '&' + (r.partner2 || '') + r.email));
    S._exportRows = rows; // read by the export-csv click handler
    return `<div class="head"><div><h1>Referral export</h1><div class="sub">Clicks matched to the couple who made them — only for vendors with a signed commission agreement.</div></div></div>
      <div class="note">Only generate this for a vendor with a signed, written agreement. Everywhere else, click data stays de-identified.</div>
      <div class="seg" style="margin-top:0">${REFERRAL_PARTNERS.map(v => `<button class="${S.exportVendor === v.id ? 'on' : ''}" ${v.agreed ? `data-act="export-vendor" data-id="${v.id}"` : 'disabled title="No signed agreement yet"'}>${esc(v.name)}${v.agreed ? '' : ' (no agreement)'}</button>`).join('')}</div>
      <div class="row" style="margin:12px 0"><div class="field"><label>From</label><input type="date" value="${esc(S.exportFrom)}" data-exp="exportFrom"></div><div class="field"><label>To</label><input type="date" value="${esc(S.exportTo)}" data-exp="exportTo"></div></div>
      <div class="sub" style="margin-bottom:8px">${rows.length} click${rows.length === 1 ? '' : 's'} · ${couples.size} couple${couples.size === 1 ? '' : 's'}</div>
      <div class="tablewrap"><table><tr><th>Date &amp; time</th><th>Couple</th><th>Link clicked</th></tr>${rows.map(r => `<tr><td>${fmtWhen(r.clicked_at)}</td><td>${esc([r.partner1, r.partner2].filter(Boolean).join(' & ') || '(no name on file)')}<div class="sub">${esc(r.email || '')}</div></td><td><span class="chip">${esc(LINKS[r.link] || r.link)}</span></td></tr>`).join('') || '<tr><td colspan="3" class="sub">No clicks in this range.</td></tr>'}</table></div>
      <div style="margin-top:12px"><button class="btn primary" data-act="export-csv" ${rows.length ? '' : 'disabled'}>Export CSV</button></div>`;
  }

  // ── routing ──
  // Tag every table cell with its column name so the phone layout can show each row as a labelled card.
  function labelTables(root) {
    (root || document).querySelectorAll('.tablewrap table, #stmtlines table, #bkhist table').forEach(t => {
      const head = t.querySelector('tr > th'); if (!head) return;
      const names = [...head.parentElement.children].map(h => h.textContent.trim());
      t.querySelectorAll('tr').forEach(tr => { if (tr.querySelector(':scope > th')) return;
        let i = 0; [...tr.children].forEach(td => { if (td.tagName === 'TD' && !td.hasAttribute('colspan') && !td.dataset.label && names[i]) { td.dataset.label = names[i]; const cv = document.createElement('div'); cv.className = 'cv'; while (td.firstChild) cv.appendChild(td.firstChild); td.appendChild(cv); } i += Number(td.getAttribute('colspan') || 1); }); });
    });
  }
  new MutationObserver(() => requestAnimationFrame(() => labelTables(app))).observe(app, { childList: true, subtree: true });
  { const v = document.getElementById('ver'); if (v) v.textContent = (window.PORTAL_CONFIG || {}).version || ''; }
  async function render() {
    try {
      let tabs, body;
      if (S.role === 'admin') { const nReq = ((await api.rpc('admin_vendor_requests')) || []).filter(r => r.status === 'pending').length; S.nReq = nReq;
        tabs = [['overview', 'Overview'], ['users', 'Users'], ['requests', 'Requests' + (nReq ? ' (' + nReq + ')' : '')], ['ledger', 'Ledger'], ['payouts', 'Payouts'], ['statements', 'Statements'], ['bookings', 'Bookings'], ['order', 'Directory order'], ['agreements', 'Agreements'], ['audit', 'Audit'], ['export', 'Export']]; if (!['payouts', 'statements', 'bookings', 'order', 'requests', 'ledger', 'users', 'export', 'agreements', 'audit'].includes(S.tab)) S.tab = 'overview';
        body = S.tab === 'payouts' ? await adminPayouts() : S.tab === 'statements' ? await adminStatements() : S.tab === 'bookings' ? await adminBookings() : S.tab === 'order' ? await adminOrder() : S.tab === 'agreements' ? await adminAgreements() : S.tab === 'audit' ? await adminAudit() : S.tab === 'users' ? await adminUsers() : S.tab === 'requests' ? await adminRequests() : S.tab === 'ledger' ? await adminLedger() : S.tab === 'export' ? await adminExport() : await adminOverview(); }
      else if (S.role === 'vendor') {
        const flags = await api.rpc('partner_summary') || {};
        if (flags.ended) {   // the agreement has ended: access to the whole portal ends on the end date (clause 11.5); UV keeps all the data
          app.innerHTML = shell([], `<div class="card"><h1 style="margin-top:0">Your agreement has ended</h1><p>The partnership agreement ended${flags.end_date ? ' on ' + esc(dayLong(flags.end_date)) : ''}, and access to the Vendor Portal has ended with it.</p><p class="sub">Union Vault emails the final statement and invoice to you directly. If you have a question about them, reply to that email or write to <a href="mailto:admin@unionvault.app">admin@unionvault.app</a>.</p></div>`); return;
        }
        tabs = [['overview', 'Overview']]; if (flags.has_listing !== false) tabs.push(['listing', 'Your listing']); let clOk = false; try { clOk = !!(await api.rpc('vendor_click_list_access')); } catch (_) { /* older database */ }
        if (flags.referral_enabled !== false) tabs.push(['signups', 'Sign-ups']); if (clOk) tabs.push(['clicks', 'Click list']); if (flags.referral_enabled !== false) tabs.push(['statements', 'Statements']); tabs.push(['agreement', 'Agreement']);
        if (!S.tab || !tabs.some(t => t[0] === S.tab)) S.tab = 'overview';
        body = S.tab === 'listing' ? await vendorProfile() : S.tab === 'signups' ? await vendorSignups() : S.tab === 'clicks' ? await vendorClicks() : S.tab === 'statements' ? await vendorStatements() : S.tab === 'agreement' ? await vendorTerms() : await vendorOverview();
      } else { tabs = []; body = '<div class="note">Your account isn’t linked to a vendor listing yet. Please contact <a href="mailto:support@unionvault.app">support@unionvault.app</a>.</div>'; }
      { // keep the page row and sidebar where they were, and bring the chosen page into view
        const q = sel => document.querySelector(sel), sb = q('.subnav'), sd = q('.side'), kx = sb ? sb.scrollLeft : 0, ky = sd ? sd.scrollTop : 0;
        app.innerHTML = shell(tabs, body);
        const nb = q('.subnav'), ns = q('.side'); if (ns) ns.scrollTop = ky;
        if (nb) { nb.scrollLeft = kx; const on = nb.querySelector('.ptab.on'); if (on && (on.offsetLeft < nb.scrollLeft || on.offsetLeft + on.offsetWidth > nb.scrollLeft + nb.clientWidth)) nb.scrollLeft = on.offsetLeft - (nb.clientWidth - on.offsetWidth) / 2; }
      }
      { const v = document.getElementById('ver'); if (v) v.style.display = S.tab === 'overview' ? '' : 'none'; } // version label: Overview page only
      if (S.tab === 'listing' && S.role === 'vendor') refreshPreview();
      if (S.tab === 'statements' && S.role === 'vendor') loadStatementLines();
    } catch (e) { console.error(e); app.innerHTML = shell([], `<div class="note err">Something went wrong loading this page. ${esc(e.message || e)}</div>`); }
    S.msg = null;
  }

  app.addEventListener('submit', async e => {
    e.preventDefault();
    if (e.target.id === 'loginform') {
      if (S.loginBusy) return;                                                   // already sending: ignore a second tap
      const email = document.getElementById('email').value.trim();
      S.loginEmail = email; S.loginBusy = true; S.msg = null; loginView(false);
      try { await api.signIn(email); S.loginBusy = false; loginView(true); }
      catch (err) { S.loginBusy = false; S.msg = { kind: 'err', text: 'Could not send the link. Check the address, or ask us to invite you.' }; loginView(false); }
    }
    if (e.target.id === 'reqform') {
      const raw = Object.fromEntries(new FormData(e.target).entries());
      const f = { name: (raw.name || '').trim(), business: (raw.business || '').trim(), email: (raw.email || '').trim(), phone: (raw.phone || '').trim(), website: (raw.website || '').trim(), about: (raw.about || '').trim(), want_listing: !!raw.want_listing, want_affiliate: !!raw.want_affiliate };
      S.reqForm = f;
      if (raw.company_site) { S.reqDone = f.name || 'there'; loginView(false); return; }          // honeypot: pretend success, send nothing
      if (!f.name || !f.business || !f.email || !f.phone || !f.about) { S.reqErr = 'Please fill in your name, business name, email, phone and what your business is.'; loginView(false); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { S.reqErr = 'That email address doesn’t look right.'; loginView(false); return; }
      if (!f.want_listing && !f.want_affiliate) { S.reqErr = 'Please choose at least one: appear as a vendor, or get an affiliate link.'; loginView(false); return; }
      S.reqBusy = true; S.reqErr = null; loginView(false);
      try { await api.requestAccess(f); S.reqDone = f.name.split(' ')[0] || 'there'; S.reqForm = null; }
      catch (err) { S.reqErr = 'Sorry, that didn’t send. Please try again, or email support@unionvault.app.'; }
      S.reqBusy = false; loginView(false);
    }
    if (e.target.id === 'profileform') {
      const diff = listingDiff();
      if (S.draft.packages.some(p => p.name.trim() && p.price_type !== 'request' && (p.price_min === '' || (p.price_type === 'range' && (p.price_max === '' || Number(p.price_max) < Number(p.price_min)))))) { S.msg = { kind: 'err', text: 'Please fill in each package’s price (a range needs a highest price at least as high as the lowest).' }; return rerenderListing(); }
      try { const r = await api.rpc('submit_profile_change', { p: diff }); S.msg = r && r.ok ? { kind: 'ok', text: 'Submitted. We’ll review it shortly.' } : { kind: 'err', text: r && r.error === 'nothing_to_change' ? 'You haven’t changed anything.' : 'That change couldn’t be submitted (' + (r && r.error) + ').' }; }
      catch (err) { S.msg = { kind: 'err', text: 'Could not submit: ' + (err.message || err) }; }
      if (S.msg.kind === 'ok') { S.draft = null; }
      window.scrollTo(0, 0); render();
    }
  });
  app.addEventListener('click', async e => {
    const el = e.target.closest('[data-act]'); if (!el) return; const act = el.dataset.act, i = Number(el.dataset.i), d = S.draft;
    if (act === 'signout') { e.preventDefault(); api.signOut(); }
    if (act === 'tab') { e.preventDefault(); S.tab = el.dataset.tab; S.agrNew = false; render(); }
    if (act === 'range') { S.range = el.dataset.range; render(); }
    if (act === 'pay-edit') { S.editPay = el.dataset.who; render(); return; }
    if (act === 'pay-cancel') { S.editPay = null; render(); return; }
    if (act === 'pay-save') {
      const who = el.dataset.who, g = id => ((document.getElementById(id) || {}).value || '').trim();
      const say = { bad_name: 'Enter the account name.', bad_bsb: 'The BSB must be 6 digits, like 062-000.', bad_account: 'The account number must be 5 to 9 digits.', bad_payid: 'That PayID does not look right.', admin_only: 'Only admins can change Union Vault details.' };
      try { const r = who === 'uv' ? await api.rpc('admin_save_uv_details', { p_name: g('pd-n'), p_bsb: g('pd-b'), p_acct: g('pd-a'), p_payid: g('pd-p') }) : await api.rpc('save_my_payment_details', { p_name: g('pd-n'), p_bsb: g('pd-b'), p_acct: g('pd-a') });
        if (r && r.ok) { S.editPay = null; S.msg = { kind: 'ok', text: r.unchanged ? 'Nothing changed.' : 'Payment details saved.' }; if (!r.first && !r.unchanged) api.notifyBank(); } else { await alertBox('Could not save', say[r && r.error] || 'Check the details and try again.'); return; }
      } catch (err) { S.msg = { kind: 'err', text: 'Could not save: ' + (err.message || err) }; } render(); return;
    }
    if (act === 'stmt-preview') { try { S.stPrev = await api.rpc('admin_statement_preview', { p_partner: el.dataset.partner, p_q: el.dataset.q, p_final: !!el.dataset.final }); } catch (err) { S.stPrev = { error: 'failed' }; } render(); return; }
    if (act === 'stmt-prev-close') { S.stPrev = null; render(); return; }
    if (act === 'stmt-issue') {
      const P = S.stPrev; if (!P || P.error) return;
      if (!(await confirmBox('Issue this statement?', 'The figures for ' + esc(P.partner_name) + ' (' + esc(stLabel(P)) + ') are frozen once issued. ' + esc(stOutcome(P, 'admin').replace(/<[^>]+>/g, '')) + (P.kind === 'final' ? ' Because the partner can no longer log in, the final statement and invoice are emailed to them straight away.' : ' Nothing is emailed until you choose to.'), 'Issue'))) return;
      try { const r = await api.rpc('admin_issue_statement', { p_partner: el.dataset.partner, p_q: el.dataset.q, p_final: !!el.dataset.final });
        if (r && r.ok && P.kind === 'final') { const m = await autoSendFinal(r.statement_id); S.msg = { kind: m.ok ? 'ok' : 'err', text: m.ok ? 'Final statement issued and emailed to the partner with the invoice.' : 'Final statement issued, but the email could not be sent (' + m.why + '). Use "Preview and send email" on it.' }; S.stPrev = null; render(); return; }
        S.msg = r && r.ok ? { kind: 'ok', text: 'Statement issued. Next, preview and send the email.' } : { kind: 'err', text: ({ exists: 'That statement was already issued.', quarter_not_finished: 'That quarter has not finished yet.', terms_not_accepted: 'This partner has not signed the current agreement.', admin_only: 'Admin only.' })[r && r.error] || 'Could not issue the statement.' };
        S.stPrev = null; } catch (err) { S.msg = { kind: 'err', text: 'Could not issue the statement: ' + (err.message || err) }; } render(); return;
    }
    if (act === 'stmt-void') {
      window._vdReason = '';
      if (!(await confirmBox('Void and reissue this statement?', `<div class="sub">${esc(el.dataset.label || '')}<br><br>The statement and its invoice are marked <b>void</b> and kept on record. The figures are worked out again and a new statement and invoice (new invoice number) are issued. You then preview and send the new email. This cannot be done once a statement is paid.</div><label class="sub" style="display:block;margin-top:10px">Reason (kept on record, shown to the partner)<textarea id="vd-reason" maxlength="500" rows="3" style="width:100%;margin-top:4px"></textarea></label>`, 'Void and reissue'))) return;
      const why = (window._vdReason || '').trim(); if (why.length < 5) { await alertBox('Reason needed', 'Please give a short reason (at least 5 characters). Nothing was changed.'); return; }
      try { const r = await api.rpc('admin_void_reissue_statement', { p_statement: el.dataset.id, p_reason: why });
        const wasFinal = ((S._stRows || []).find(x => x.id === el.dataset.id) || {}).kind === 'final';
        if (r && r.ok && wasFinal && r.statement_id) { const m = await autoSendFinal(r.statement_id); S.msg = { kind: m.ok ? 'ok' : 'err', text: m.ok ? 'The old final statement is void and the corrected one has been issued and emailed to the partner.' : 'The corrected final statement was issued, but the email could not be sent (' + m.why + '). Use "Preview and send email" on it.' }; render(); return; }
        S.msg = r && r.ok ? { kind: 'ok', text: 'The old statement is void and a corrected one has been issued. Next, preview and send the new email.' } : { kind: 'err', text: ({ already_paid: 'This statement has been paid, so it cannot be voided. Correct it in the next statement instead.', already_void: 'This statement is already void.', reason_required: 'Please give a reason.', admin_only: 'Admin only.' })[r && r.error] || 'Could not void and reissue the statement.' };
      } catch (err) { S.msg = { kind: 'err', text: 'Could not void and reissue: ' + (err.message || err) }; } render(); return;
    }
    if (act === 'stmt-email') {
      const again = !!el.dataset.resend; let m; try { m = await api.sendStatement(el.dataset.id, true, again); } catch (err) { await alertBox('Could not prepare the email', err.message || String(err)); return; }
      if (!m || m.ok === false) { await alertBox('Could not prepare the email', (m && m.error) || 'Unknown problem'); return; }
      if (!(await confirmBox(again ? 'Resend this email?' : 'Send this email?', `<div class="sub">To: <b>${esc(m.to || '(no address)')}</b> (the admins are copied)<br>From: Union Vault &lt;statements@unionvault.app&gt;<br>Subject: <b>${esc(m.subject)}</b></div><pre style="white-space:pre-wrap;font:inherit;font-size:13px;background:var(--card);border:1px solid var(--border);border-radius:8px;padding:10px;margin:10px 0 0;max-height:46vh;overflow:auto">${esc(m.text)}</pre>`, 'Send email'))) return;
      try { const r = await api.sendStatement(el.dataset.id, false, again); S.msg = r && r.ok ? { kind: 'ok', text: again ? 'Email resent.' : 'Email sent.' } : { kind: 'err', text: 'The email could not be sent: ' + ((r && r.error) || 'unknown problem') }; } catch (err) { S.msg = { kind: 'err', text: 'The email could not be sent: ' + (err.message || err) }; }
      render(); return;
    }
    if (act === 'stmt-pay') {
      const id = el.dataset.id, v = k => ((document.getElementById('sp-' + k + '-' + id) || {}).value || '').trim(), f = (document.getElementById('sp-f-' + id) || {}).files, file = f && f[0];
      const say = { bad_date: 'That payment date does not look right. It cannot be in the future.', reference_required: 'Enter the bank reference.', receipt_required: 'Attach the bank receipt.', not_allowed: 'You cannot record this payment.', not_payable: 'This statement has already been paid.' };
      if (!v('d')) { await alertBox('Date needed', 'Enter the date the payment was made.'); return; }
      if (v('r').length < 3) { await alertBox('Reference needed', say.reference_required); return; }
      if (!file) { await alertBox('Receipt needed', say.receipt_required); return; }
      if (file.size > 10 * 1024 * 1024) { await alertBox('File too big', 'That receipt is over 10 MB.'); return; }
      if (!(await confirmBox('Record this payment?', 'Paid on ' + esc(dayLong(v('d'))) + ', reference ' + esc(v('r')) + '. This cannot be undone.', 'Confirm'))) return;
      try { const path = api.demo ? el.dataset.partner + '/' + id + '/demo' : await api.uploadStmtReceipt(`${el.dataset.partner}/${id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`, file);
        const r = await api.rpc('record_statement_payment', { p_statement: id, p_paid: v('d'), p_reference: v('r'), p_receipt_path: path });
        S.msg = r && r.ok ? { kind: 'ok', text: 'Payment recorded.' } : { kind: 'err', text: say[r && r.error] || 'Could not record the payment.' };
      } catch (err) { S.msg = { kind: 'err', text: 'Could not record the payment: ' + (err.message || err) }; } render(); return;
    }
    if (act === 'stmt-inv-up') {
      const id = el.dataset.id, f = (document.getElementById('si-f-' + id) || {}).files, file = f && f[0];
      if (!file) { await alertBox('Invoice needed', 'Choose your invoice file first.'); return; }
      if (file.size > 10 * 1024 * 1024) { await alertBox('File too big', 'That file is over 10 MB.'); return; }
      try { const path = api.demo ? el.dataset.partner + '/' + id + '/demo' : await api.uploadStmtReceipt(`${el.dataset.partner}/${id}/inv-${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`, file);
        const r = await api.rpc('record_sc_invoice', { p_statement: id, p_path: path });
        S.msg = r && r.ok ? { kind: 'ok', text: 'Thank you. Union Vault has your invoice and the 14 days for payment now run from today.' } : { kind: 'err', text: 'Could not save the invoice.' };
      } catch (err) { S.msg = { kind: 'err', text: 'Could not upload the invoice: ' + (err.message || err) }; } render(); return;
    }
    if (act === 'stmt-inv-recv') {
      const id = el.dataset.id, d = ((document.getElementById('si-d-' + id) || {}).value || '').trim();
      if (!d) { await alertBox('Date needed', 'Enter the date Union Vault received the invoice.'); return; }
      const r = await api.rpc('admin_mark_sc_invoice_received', { p_statement: id, p_date: d });
      S.msg = r && r.ok ? { kind: 'ok', text: 'Invoice receipt recorded.' } : { kind: 'err', text: r && r.error === 'bad_date' ? 'That date does not look right.' : 'Could not record it.' }; render(); return;
    }
    if (act === 'stmt-invoice') { const s = (S._stRows || []).find(x => x.id === el.dataset.id); if (!s) return; const w = window.open('', '_blank'); if (!w) { await alertBox('Invoice', 'Please allow pop-ups to view the invoice.'); return; } w.document.write(invoiceDoc(s, s.partner_name || S.vName, (S._pay && S._pay.uv) || S._uvPay)); w.document.close(); return; }
    if (act === 'stmt-receipt') { e.preventDefault(); try { const u = api.demo ? '#' : await api.receiptUrl(el.dataset.path); if (u !== '#') window.open(u, '_blank', 'noopener'); else await alertBox('Demo', 'No receipt in sample data.'); } catch (err) { await alertBox('Could not open the receipt', err.message || String(err)); } return; }
    if (act === 'agr-dl') { e.preventDefault(); if (S._myAgr && S._myAgr.terms) downloadAgreement(S._myAgr, S._myName, 'pdf'); return; }
    if (act === 'agr-dl-admin') { e.preventDefault(); if (S._admAgr && S._admAgr.terms) { const k = await choiceBox('Download a copy', 'Choose a format.', [{ key: 'pdf', label: 'PDF', primary: true }, { key: 'md', label: 'Markdown (.md) file' }]); if (k) await downloadAgreement(S._admAgr, S._admAgr.partner_name, k); } return; }
    if (act === 'agr-notify') {
      e.preventDefault();
      const a = S._admAgr; if (!a || !a.terms) return;
      const res = await notifyAffiliateBox(a);
      if (res) { S.msg = res; render(); }
      return;
    }
    if (act === 'agr-withdraw') {
      e.preventDefault();
      if (!(await confirmBox('Withdraw this agreement?', 'This removes the agreement for ' + el.dataset.name + ' so you can publish a corrected version. It can only be withdrawn while the partner has not signed. A copy is kept on record.', 'Withdraw'))) return;
      try { const r = await api.rpc('admin_withdraw_agreement', { p_terms: el.dataset.terms });
        S.msg = r && r.ok ? { kind: 'ok', text: 'Agreement withdrawn. Use New agreement to publish a corrected version.' } : { kind: 'err', text: ({ partner_signed: 'The partner has already signed it, so it cannot be withdrawn.', admin_only: 'Admin only.', not_found: 'That agreement no longer exists.' })[r && r.error] || 'Could not withdraw.' };
        S.agrView = null;
      } catch (err) { S.msg = { kind: 'err', text: err.message || String(err) }; } render(); return;
    }
    if (act === 'pv-date') { e.preventDefault(); const di = document.getElementById('pv-date'); if (di) { const n = new Date(); di.value = el.dataset.d === '1' ? (n.getMonth() === 11 ? (n.getFullYear() + 1) + '-01' : n.getFullYear() + '-' + String(n.getMonth() + 2).padStart(2, '0')) + '-01' : todayIso(); } return; }
    if (act === 'pv-ver-reset') { e.preventDefault(); const vi = document.getElementById('pv-ver'), pf = document.getElementById('pv-for'); if (vi) { const nm = pf && pf.value ? (pf.options[pf.selectedIndex].text) : ''; vi.value = agrSuggest(nm).v; delete vi.dataset.touched; const w = document.getElementById('pv-verwhy'); if (w) w.textContent = agrWhy(nm); el.style.display = 'none'; } return; }
    if (act === 'agr-new') { e.preventDefault(); S.agrNew = true; S.agrView = null; S.msg = null; render(); window.scrollTo(0, 0); return; }
    if (act === 'agr-new-close') { e.preventDefault(); S.agrNew = false; S.agrDraft = null; S.msg = null; render(); return; }
    if (act === 'agr-view') { S.agrView = S.agrView === el.dataset.partner ? null : el.dataset.partner; render(); return; }
    if (act === 'copy') { e.preventDefault(); try { await navigator.clipboard.writeText(el.dataset.text); el.textContent = 'Copied'; } catch (_) {} }
    if (act === 'accept') {
      const chk = document.getElementById('agree-chk');
      try { const r = await api.rpc('confirm_agreement', { p_terms: el.dataset.id, p_checked: !!(chk && chk.checked), p_name: ((document.getElementById('agree-name') || {}).value || '').trim(), p_details: readDet() });
        S.msg = r && r.ok ? { kind: 'ok', text: r.status === 'active' ? 'Thank you. Your agreement is now active.' : 'Thank you. Your confirmation is recorded. We are waiting for Union Vault to confirm.' }
          : { kind: 'err', text: ({ confirmation_required: 'Please tick the confirmation box first.', full_name_required: 'Please type your full name (first and last) to sign.', not_current_version: 'A newer version has been published. Please reload and read it.', details_required: 'Please fill in your details above.', bad_legal_name: 'Enter your legal name.', bad_abn: 'Enter a valid 11-digit ABN.', bad_address: 'Enter your address.', bad_email: 'Enter a valid email address.' })[r && r.error] || 'Could not record your confirmation.' };
      } catch (err) { S.msg = { kind: 'err', text: 'Could not record your confirmation: ' + (err.message || err) }; } render();
    }
    if (act === 'uv-confirm') {
      const chk = document.getElementById('uvchk-' + el.dataset.partner);
      try { const r = await api.rpc('admin_confirm_agreement', { p_partner: el.dataset.partner, p_terms: el.dataset.terms, p_checked: !!(chk && chk.checked), p_name: ((document.getElementById('uvname-' + el.dataset.partner) || {}).value || '').trim() });
        S.msg = r && r.ok ? { kind: 'ok', text: r.status === 'active' ? 'Confirmed. The agreement is now active.' : 'Confirmed for Union Vault.' } : { kind: 'err', text: ({ confirmation_required: 'Tick the confirmation box first.', full_name_required: 'Type your full name to sign.', admin_only: 'Admin only.', not_current_version: 'That is no longer the current version.' })[r && r.error] || 'Could not confirm.' };
      } catch (err) { S.msg = { kind: 'err', text: err.message || String(err) }; } render();
    }
    if (act === 'publish-agreement') {
      const v = id => (document.getElementById(id) || {}).value || '';
      S.agrDraft = { partner: v('pv-for'), ver: v('pv-ver'), title: v('pv-title'), body: v('pv-body'), date: v('pv-date') };
      try { const r = await api.rpc('admin_publish_agreement', { p_partner: v('pv-for') || null, p_version: v('pv-ver'), p_title: v('pv-title'), p_body_md: v('pv-body'), p_effective_from: v('pv-date') || null });
        if (r && r.ok) { S.agrNew = false; S.agrDraft = null; }
        S.msg = r && r.ok ? { kind: 'ok', text: 'Version published. Partners must confirm it again.' } : { kind: 'err', text: ({ version_and_text_required: 'Enter a version label and the agreement text.', version_exists: 'That version label is already used.', admin_only: 'Admin only.' })[r && r.error] || 'Could not publish.' };
      } catch (err) { S.msg = { kind: 'err', text: err.message || String(err) }; } render();
    }
    if (act === 'login-again') { e.preventDefault(); S.loginEmail = ''; loginView(false); return; }
    if (act === 'req-open') { e.preventDefault(); S.reqOpen = true; S.reqDone = null; S.reqErr = null; S.reqForm = null; loginView(false); }
    if (act === 'req-close' || (act === 'req-bg' && e.target === el)) { S.reqOpen = false; S.reqDone = null; loginView(false); }
    if (act === 'user-open') { e.preventDefault(); S.userDetail = el.dataset.id; render(); window.scrollTo(0, 0); }
    if (act === 'user-back') { e.preventDefault(); S.userDetail = null; render(); }
    if (act === 'user-search') { S.userQuery = (document.getElementById('uq') || {}).value || ''; render(); }
    if (act === 'dash-tab') { S.dashTab = el.dataset.v || 'vendors'; render(); }
    if (act === 'user-status') { S.userStatusFilter = el.dataset.v || ''; render(); }
    if (act === 'user-filters') { S.userFilterOpen = !S.userFilterOpen; render(); }
    if (act === 'user-clear') { e.preventDefault(); S.userFilterOpen = false; S.userQuery = ''; S.userStatusFilter = ''; S.userPlanFilter = ''; S.userCouponFilter = ''; render(); }
    if (act === 'agr-jump') { e.preventDefault(); const x = document.getElementById(el.dataset.target || 'agr-actions'); if (x) x.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (act === 'ledger-period') { S.ledgerPeriod = el.dataset.p; render(); }
    if (act === 'cl-q') { S.clQ = el.dataset.q; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner(); }
    if (act === 'give-notice') {
      if (!(await confirmBox('End the agreement?', 'This gives Union Vault 30 days\' written notice that you are ending the agreement. It ends 30 days from today, and will email you both. This cannot be undone.', 'Yes, give notice'))) return;
      S.msg = await giveNotice(null); render();
    }
    if (act === 'admin-notice') {
      if (!(await confirmBox('Give notice for Union Vault?', 'This gives ' + esc(el.dataset.name) + ' 30 days\' written notice on behalf of Union Vault. The agreement ends 30 days from today, and ' + esc(el.dataset.name) + ' is emailed. This cannot be undone.', 'Yes, give notice'))) return;
      S.msg = await giveNotice(el.dataset.partner); render();
    }
    if (act === 'cl-open') { S.clOpen = S.clOpen === el.dataset.ref ? null : el.dataset.ref; S.bkOpen = null; S.bkHist = null; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner(); }
    if (act === 'cl-f') { S.clF = el.dataset.f; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner(); }
    if (act === 'su-f') { S.suF = el.dataset.f; const box = document.getElementById('su'); if (box) box.innerHTML = signupsInner(); }
    if (act === 'bk-open') { if (el.tagName !== 'INPUT') e.preventDefault(); S.bkOpen = el.dataset.ref; S.clOpen = el.dataset.ref; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner(); }
    if (act === 'bk-cancel') { S.bkOpen = null; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner(); }
    if (act === 'bk-save') {
      const fee = Math.round(Number((document.getElementById('bk-fee') || {}).value) * 100), svc = (document.getElementById('bk-svc') || {}).value;
      const dep = ((document.getElementById('bk-dep') || {}).value || '');
      if (!(fee >= 100)) { await alertBox('Booking Fee needed', 'Enter the Booking Fee, ex GST (not including add-ons such as a rehearsal, out-there concept or travel fee).'); return; }
      if (!dep) { await alertBox('Date needed', 'Enter the date the deposit is due.'); return; }
      const bkd = ((document.getElementById('bk-bkd') || {}).value || '');
      if (!bkd) { await alertBox('Date needed', 'Enter the date the couple booked with you.'); return; }
      const r = await api.rpc('vendor_set_booking', { p_couple_ref: el.dataset.ref, p_service: svc, p_fee_cents: fee, p_deposit_due: dep, p_booked: bkd });
      if (r && r.error) { await alertBox('Could not save', ({ after_end_date: 'This agreement has ended, so only bookings with a deposit due on or before the end date can be reported.', bad_deposit_date: 'That deposit date does not look right.', bad_booked_date: 'The booking date cannot be in the future.', booked_date_required: 'Enter the date the couple booked with you.' })[r.error] || 'Could not save that booking (' + r.error + ').'); return; }
      S.bkOpen = null; render();
    }
    if (act === 'dep-open') { e.preventDefault(); S.depOpen = el.dataset.ref; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner(); }
    if (act === 'dep-cancel') { S.depOpen = null; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner(); }
    if (act === 'dep-save' || act === 'dep-clear') {
      e.preventDefault(); const d = act === 'dep-clear' ? null : ((document.getElementById('dep-date') || {}).value || '');
      if (act === 'dep-save' && !d) { await alertBox('Date needed', 'Enter the date the deposit was paid.'); return; }
      if (act === 'dep-clear' && !(await confirmBox('Mark deposit as not paid?', 'The change stays in the history.', 'Confirm'))) return;
      const r = await api.rpc('vendor_confirm_deposit', { p_couple_ref: el.dataset.ref, p_paid: d });
      if (r && r.error) { await alertBox('Could not save', ({ bad_paid_date: 'That date does not look right. It cannot be in the future or before the couple clicked.', after_end_date: 'This agreement has ended. Only deposits paid on or before the end date can be confirmed.' })[r.error] || 'Could not save that (' + r.error + ').'); return; }
      S.depOpen = null; render();
    }
    if (act === 'bk-withdraw') { e.preventDefault(); if (!(await confirmBox('Booking cancelled?', 'This marks the booking as cancelled. The history stays on record.', 'Confirm'))) return; await api.rpc('vendor_withdraw_booking', { p_couple_ref: el.dataset.ref }); S.bkOpen = null; render(); }
    if (act === 'bk-hist') {
      e.preventDefault(); S.bkHist = S.bkHist === el.dataset.ref ? null : el.dataset.ref; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner();
      const h = document.getElementById('bkhist'); if (h) { const rows = (await api.rpc('vendor_booking_history_for', { p_couple_ref: el.dataset.ref })) || [];
        const L = { reported: 'Reported', edited: 'Edited', withdrawn: 'Withdrawn', reinstated: 'Reinstated', deposit_paid: 'Deposit paid', deposit_cleared: 'Deposit marked not paid' };
        h.className = ''; h.style.padding = '0'; h.innerHTML = `<table style="background:var(--surface)"><tr><th>When</th><th>Change</th><th>Service</th><th>Booking Fee (ex GST)</th><th>Deposit due</th><th>Deposit paid</th><th>Booking Commission</th></tr>${rows.map(x => `<tr><td>${fmtWhen(x.at)}</td><td>${L[x.action] || esc(x.action)}</td><td>${esc(SERVICES[x.service] || x.service)}</td><td>${money(x.vendor_fee_cents)}</td><td>${x.deposit_due_date ? esc(fmtDay(x.deposit_due_date)) : '—'}</td><td>${x.deposit_paid_date ? esc(fmtDay(x.deposit_paid_date)) : '—'}</td><td>${money(x.commission_cents)}</td></tr>`).join('')}</table>`; }
    }
    if (act === 'ord-filter') { S.ordCat = el.dataset.cat || ''; render(); }
    if (act === 'ord-move' || act === 'ord-cat') {
      const groups = ordGroups((await api.rpc('admin_vendor_order')) || []), dir = Number(el.dataset.dir);
      if (act === 'ord-cat') { const i = groups.findIndex(g => g.cat === el.dataset.id), j = i + dir; if (i < 0 || j < 0 || j >= groups.length) return; [groups[i], groups[j]] = [groups[j], groups[i]]; }
      else { const g = groups.find(x => x.v.some(v => v.vendor_id === el.dataset.id)); if (!g) return; const i = g.v.findIndex(v => v.vendor_id === el.dataset.id), j = i + dir; if (j < 0 || j >= g.v.length) return; [g.v[i], g.v[j]] = [g.v[j], g.v[i]]; }
      const r = await api.rpc('admin_set_vendor_order', { p_ids: groups.flatMap(g => g.v.map(v => v.vendor_id)) });
      if (r && r.error) { await alertBox('Could not save the order', 'Please reload and try again (' + r.error + ').'); return; }
      render();
    }
    if (act === 'bk-filter') { S.bkF = el.dataset.f; render(); }
    if (act === 'bk-admin-hist') {
      e.preventDefault(); S.bkAdminHist = S.bkAdminHist === el.dataset.id ? null : el.dataset.id; await render();
      const h = document.getElementById('bkadminhist'); if (h) { const rows = (await api.rpc('admin_booking_history', { p_booking: el.dataset.id })) || [];
        const L = { reported: 'Reported', edited: 'Edited', withdrawn: 'Withdrawn', reinstated: 'Reinstated', deposit_paid: 'Deposit paid', deposit_cleared: 'Deposit marked not paid' };
        h.className = ''; h.innerHTML = `<table style="background:var(--surface)"><tr><th>When</th><th>Change</th><th>Service</th><th>Booking Fee (ex GST)</th><th>Commission</th></tr>${rows.map(x => `<tr><td>${fmtWhen(x.at)}</td><td>${L[x.action] || esc(x.action)}</td><td>${esc(SERVICES[x.service] || x.service)}</td><td>${money(x.vendor_fee_cents)}</td><td>${money(x.commission_cents)}</td></tr>`).join('') || '<tr><td colspan="5">No history.</td></tr>'}</table>`; }
    }
    if (act === 'bk-admin-csv') {
      const rows = S._bkRows || [], cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const lines = [['Partner', 'Couple', 'Service', 'Booking Fee ex GST', 'Booking Commission', 'Deposit due', 'Booked', '6-month window', 'Last click before the booking (ISO)', 'Deposit paid', 'Counts in quarter starting', 'Status', 'Reported (ISO)', 'Last changed (ISO)'].map(cell).join(',')]
        .concat(rows.map(b => [b.partner_name, b.couple_ref, SERVICES[b.service] || b.service, (b.vendor_fee_cents / 100).toFixed(2), (b.commission_cents / 100).toFixed(2), b.deposit_due_date || '', b.booked_date || '', b.outside_window ? 'Outside, excluded' : 'Inside', b.window_click_at || '', b.deposit_paid_date || '', b.settles_quarter || '', b.status, b.reported_at, b.updated_at].map(cell).join(',')));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'union-vault-bookings-' + S.bkF + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      try { await api.rpc('log_export', { p_kind: 'booking_report_csv', p_partner: null, p_rows: rows.length }); } catch (_) { /* logging must never block a download */ }
    }
    if (act === 'cl-csv') {
      const groups = clGroups(), rows = groups, cell = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const lines = [['First names', 'Wedding date', 'Partial email', 'Number of clicks', 'First click (ISO)', 'Latest click (ISO)', 'All clicks (newest first)', 'Booked', 'Service', 'Booking Fee ex GST', 'Booking Commission', 'Deposit due', 'Deposit paid'].map(cell).join(',')].concat(groups.map(g => { const c = g.clicks; const b = clStatus(g); return [g.first_names, g.wedding_date, g.email_start, c.length, c[c.length - 1].clicked_at, c[0].clicked_at, c.map(x => x.clicked_at + ' ' + (LINKS[x.link] || x.link)).join('; '), b ? 'Yes' : 'No', b ? (SERVICES[b.service] || b.service) : '', b ? (b.vendor_fee_cents / 100).toFixed(2) : '', b ? (b.commission_cents / 100).toFixed(2) : '', b && b.deposit_due_date ? String(b.deposit_due_date).slice(0, 10) : '', b && b.deposit_paid_date ? String(b.deposit_paid_date).slice(0, 10) : ''].map(cell).join(','); }));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'union-vault-click-list-' + clRange().name + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      try { await api.rpc('log_export', { p_kind: 'click_list_csv', p_partner: null, p_rows: rows.length }); } catch (_) { /* logging must never block a download */ }
    }
    if (act === 'export-vendor') { S.exportVendor = el.dataset.id; render(); }
    if (act === 'export-csv') {
      const rows = S._exportRows || [];
      const header = ['Date & time (ISO)', 'Partner 1', 'Partner 2', 'Email', 'Link clicked'];
      const lines = [header.join(',')].concat(rows.map(r => [r.clicked_at, r.partner1 || '', r.partner2 || '', r.email || '', LINKS[r.link] || r.link].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')));
      const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'vendor-referrals-' + S.exportVendor + '-' + S.exportFrom + '_to_' + S.exportTo + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
    }
    if (act === 'req-approve' || act === 'req-deny') {
      const note = (document.getElementById('rn-' + el.dataset.id) || {}).value || '';
      el.disabled = true;
      try { await api.reviewRequest(el.dataset.id, act === 'req-approve', note); S.msg = { kind: 'ok', text: act === 'req-approve' ? 'Approved. Their login and listing are created and the invite email is on its way.' : 'Request denied.' }; }
      catch (err) { S.msg = { kind: 'err', text: 'Could not complete that: ' + (err.message || err) }; }
      render();
    }
    if (act === 'stmt') { e.preventDefault(); S.stmt = S.stmt === el.dataset.p ? null : el.dataset.p; render(); }
    if (act === 'payout-create' || act === 'payout-paid' || act === 'payout-void') {
      const say = { created: 'Draft payout created.', nothing_due: 'Nothing is due for that partner (any negative balance carries forward).', exists: 'A payout for that quarter already exists.',
        quarter_not_finished: 'That quarter has not finished yet.', paid: 'Marked as paid.', already_paid: 'Already marked as paid.', voided: 'Draft cancelled.', not_a_draft: 'Only drafts can be cancelled.', admin_only: 'Admin only.',
        terms_not_accepted: 'This partner has not accepted the current agreement yet, so nothing can be paid or drafted.', receipt_required: 'Attach the bank receipt first.', receipt_too_big: 'That receipt is over 10 MB.' };
      try {
        const r = act === 'payout-create' ? await api.rpc('affiliate_create_payout', { p_partner: el.dataset.partner, p_quarter_start: el.dataset.q })
          : act === 'payout-paid' ? await (async () => {
              const f = (document.getElementById('rcpt-' + el.dataset.id) || {}).files; const file = f && f[0];
              if (!file) return { status: 'receipt_required' };
              if (file.size > 10 * 1024 * 1024) return { status: 'receipt_too_big' };
              const path = api.demo ? 'demo' : await api.uploadReceipt(`${el.dataset.id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`, file);
              return api.rpc('affiliate_mark_payout_paid', { p_payout: el.dataset.id, p_reference: (document.getElementById('ref-' + el.dataset.id) || {}).value || '', p_receipt_path: path });
            })()
          : await api.rpc('affiliate_void_payout', { p_payout: el.dataset.id });
        S.msg = { kind: ['created', 'paid', 'voided'].includes(r && r.status) ? 'ok' : '', text: say[r && r.status] || ('Result: ' + (r && r.status)) };
      } catch (err) { S.msg = { kind: 'err', text: err.message || String(err) }; }
      render();
    }
    if (act === 'review') { try { await api.rpc('review_profile_change', { p_id: el.dataset.id, p_approve: el.dataset.ok === '1' }); S.msg = { kind: 'ok', text: el.dataset.ok === '1' ? 'Approved.' : 'Rejected.' }; } catch (err) { S.msg = { kind: 'err', text: err.message || String(err) }; } render(); }
    if (!d) return;
    if (act === 'pick') document.getElementById('file').click();
    if (act === 'pick-logo') document.getElementById('logofile').click();
    if (act === 'logo-del') { d.logo_path = ''; rerenderListing(); }
    if (act === 'ph-del') { d.photos.splice(i, 1); rerenderListing(); }
    if (act === 'ph-cover') { d.photos.unshift(d.photos.splice(i, 1)[0]); rerenderListing(); }
    if (act === 'pk-add') { d.packages.push(newPkg()); rerenderListing(); }
    if (act === 'pk-del') { d.packages.splice(i, 1); rerenderListing(); }
    if (act === 'pk-up' && i > 0) { d.packages.splice(i - 1, 0, d.packages.splice(i, 1)[0]); rerenderListing(); }
    if (act === 'pk-down' && i < d.packages.length - 1) { d.packages.splice(i + 1, 0, d.packages.splice(i, 1)[0]); rerenderListing(); }
    if (act === 'pk-vis') { d.packages[i].visible = !d.packages[i].visible; rerenderListing(); }
    if (act === 'pk-all') { d.packages_visible = !d.packages_visible; rerenderListing(); }
    if (act === 'pk-type') { e.preventDefault(); d.packages[i].price_type = el.dataset.type; rerenderListing(); }
    if (act === 'pk-pop') { const was = d.packages[i].popular; d.packages.forEach(p => { p.popular = false; }); d.packages[i].popular = !was; rerenderListing(); }
  });
  const agreeReady = () => { const b = document.getElementById('agree-btn'), c = document.getElementById('agree-chk'), n = document.getElementById('agree-name'); if (b && c && n) b.disabled = !(c.checked && /\S+\s+\S+/.test(n.value.trim()) && detailsOk()); };
  // details typed at signing: read, check and echo into the agreement text
  const readDet = () => { const v = id => ((document.getElementById(id) || {}).value || '').trim(); return document.getElementById('ag-ln') ? { legal_name: v('ag-ln'), abn: v('ag-abn'), address: v('ag-addr'), notice_email: v('ag-em') } : null; };
  const detProblem = d => !d ? '' : d.legal_name.length < 2 ? 'Enter your legal name.' : !window.UVMarkdown.abnValid(d.abn) ? 'Enter a valid 11-digit ABN.' : d.address.length < 6 ? 'Enter your address.' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.notice_email) ? 'Enter a valid email address.' : '';
  const detailsOk = () => !document.getElementById('ag-ln') || !detProblem(readDet());
  app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'uq') { S.userQuery = e.target.value || ''; render(); } });
  app.addEventListener('change', e => { if (e.target && e.target.id === 'lg-partner') { S.ledgerPartner = e.target.value; render(); return; } });
  app.addEventListener('change', e => { if (e.target && e.target.id === 'pv-for') { const vi = document.getElementById('pv-ver'); if (vi && !vi.dataset.touched) { const nm = e.target.value ? e.target.options[e.target.selectedIndex].text : ''; vi.value = agrSuggest(nm).v; const w = document.getElementById('pv-verwhy'); if (w) w.textContent = agrWhy(nm); } } });
  app.addEventListener('input', e => { if (e.target && e.target.id === 'pv-ver') { e.target.dataset.touched = '1'; const w = document.getElementById('pv-verwhy'), r = document.getElementById('pv-vreset'); if (w) w.textContent = 'Your own label.'; if (r) r.style.display = ''; } if (e.target && e.target.id === 'pv-title') e.target.dataset.touched = '1'; });
  app.addEventListener('change', async e => {
    const f = e.target && e.target.id === 'pv-file' && e.target.files && e.target.files[0]; if (!f) return;
    const info = document.getElementById('pv-fileinfo'), body = document.getElementById('pv-body'), title = document.getElementById('pv-title');
    if (f.size > 500000) { if (info) info.textContent = 'That file is too large (over 500 KB). Check it is the agreement text.'; e.target.value = ''; return; }
    const okExt = /\.(md|markdown|txt)$/i.test(f.name), okType = !f.type || /^(text\/(markdown|x-markdown|plain)|application\/octet-stream)$/i.test(f.type);
    if (!okExt || !okType) { if (info) info.textContent = 'Please choose a Markdown file (.md, .markdown or .txt). A Word or PDF file will not work.'; e.target.value = ''; return; }
    let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer()).replace(/^\uFEFF/, ''); } catch (_) { if (info) info.textContent = 'That file is not UTF-8 text. In your editor choose Save as, encoding UTF-8, then try again.'; e.target.value = ''; return; }
    if (!text.trim()) { if (info) info.textContent = 'That file is empty.'; return; }
    if (body) { body.value = text; const pr = document.getElementById('pv-preview'); if (pr) pr.innerHTML = window.UVMarkdown.render(text); }
    const h = text.match(/^#\s+(.+)$/m); if (title && h && (!title.value || !title.dataset.touched)) { title.value = h[1].split(':')[0].trim().slice(0, 120); const tw = document.getElementById('pv-titlewhy'); if (tw) tw.textContent = 'Taken from the file’s heading.'; }
    const unk = window.UVMarkdown.unknownTags(text), nTags = (text.match(/\{\{\s*vendor_[a-z_]+\s*\}\}/gi) || []).length;
    if (info) info.textContent = 'Loaded ' + f.name + ' (' + text.length.toLocaleString('en-AU') + ' characters).' + (nTags ? ' ' + nTags + ' placeholder' + (nTags === 1 ? '' : 's') + ' will be filled in by the vendor when they sign.' : '') + (unk.length ? ' WARNING: these tags are not recognised and will show as written: ' + unk.join(', ') + '.' : '') + ' Check it below, then publish.';
  });
  app.addEventListener('change', e => { const t = e.target; if (t && t.id === 'su-f') { S.suF = t.value; const sb = document.getElementById('su'); if (sb) sb.innerHTML = signupsInner(); return; } if (t && (t.id === 'cl-f' || t.id === 'cl-q')) { S[t.id === 'cl-f' ? 'clF' : 'clQ'] = t.value; const box = document.getElementById('cl'); if (box) box.innerHTML = clickListInner(); return; } if (e.target && (e.target.id === 'agree-chk' || e.target.id === 'agree-name')) agreeReady(); });
  app.addEventListener('input', e => { if (e.target && e.target.id === 'vd-reason') window._vdReason = e.target.value; });
  document.addEventListener('input', e => { if (e.target && e.target.id === 'vd-reason') window._vdReason = e.target.value; });
  app.addEventListener('input', e => { if (e.target && e.target.id === 'pv-body') { const pr = document.getElementById('pv-preview'); if (pr) pr.innerHTML = window.UVMarkdown.render(e.target.value) || '<span class="sub">The agreement appears here as you type or upload.</span>'; return; } if (e.target && /^ag-(ln|abn|addr|em)$/.test(e.target.id)) { S._det = readDet(); const bd = document.getElementById('agr-body'); if (bd) bd.innerHTML = window.UVMarkdown.render(window.UVMarkdown.fill((S._myAgr.terms || {}).body_md, S._det)); const er = document.getElementById('ag-err'); if (er) er.textContent = ''; agreeReady(); return; }
    if (e.target && e.target.id === 'agree-name') { agreeReady(); return; } if (e.target && e.target.id === 'bk-fee') { const c = document.getElementById('bk-comm'), v = Number(e.target.value); if (c) c.textContent = v > 0 ? money(Math.round(v * 5)) : '—'; return; }
    // keep the draft in step and refresh the live preview
    const t = e.target, d = S.draft; if (!d || !t.dataset) return;
    if (t.dataset.k) d[t.dataset.k] = t.value;
    else if (t.dataset.pkf) d.packages[Number(t.dataset.i)][t.dataset.pkf] = t.value;
    else return;
    refreshPreview();
  });
  app.addEventListener('change', e => {
    if (e.target.id === 'file') addFiles(e.target.files, false);
    if (e.target.id === 'logofile') addFiles(e.target.files, true);
    if (e.target.dataset.exp) { S[e.target.dataset.exp] = e.target.value; render(); }
  });
  app.addEventListener('pointermove', e => { const b = e.target.closest && e.target.closest('[data-chart]'); if (b) chartHover(e, b); });
  app.addEventListener('pointerleave', e => { const t = document.getElementById('ch-tip'); if (t) t.style.opacity = 0; }, true);
  // drag & drop: files onto the drop zone, and reordering thumbnails
  let dragIdx = null;
  app.addEventListener('dragstart', e => { const th = e.target.closest && e.target.closest('.th'); if (th) { dragIdx = Number(th.dataset.i); th.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'photo'); } catch (_) {} } });
  app.addEventListener('dragend', () => { dragIdx = null; document.querySelectorAll('.th.dragging').forEach(x => x.classList.remove('dragging')); });
  app.addEventListener('dragover', e => { if (e.target.closest && (e.target.closest('#drop') || e.target.closest('.th'))) { e.preventDefault(); const z = e.target.closest('#drop'); if (z) z.classList.add('over'); } });
  app.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('#drop'); if (z) z.classList.remove('over'); });
  app.addEventListener('drop', e => {
    const z = e.target.closest && e.target.closest('#drop'), th = e.target.closest && e.target.closest('.th');
    if (z) { e.preventDefault(); z.classList.remove('over'); if (e.dataTransfer.files && e.dataTransfer.files.length) addFiles(e.dataTransfer.files, false); }
    else if (th && dragIdx !== null && S.draft) { e.preventDefault(); const to = Number(th.dataset.i); if (to !== dragIdx) { S.draft.photos.splice(to, 0, S.draft.photos.splice(dragIdx, 1)[0]); rerenderListing(); } dragIdx = null; }
  });

  (async function boot() {
    try {
      const ses = await api.session();
      if (!ses) { loginView(false); return; }
      if (demoKind) {   // admins only: anyone else just gets the normal portal, and the sample-data script is never even loaded
        let isAdmin = false; try { isAdmin = !!(await api.rpc('is_admin')); } catch (_) { /* not an admin */ }
        if (isAdmin) {
          await new Promise(res => { const sc = document.createElement('script'); sc.src = 'js/demo.js?v=' + encodeURIComponent(((window.PORTAL_CONFIG || {}).version || '').replace(/^v/, '')); sc.onload = res; sc.onerror = res; document.head.appendChild(sc); });
          if (window.PORTAL_DEMO) { api = window.PORTAL_DEMO(demoKind); const d = await api.session(); S.user = d.user; }
        } else history.replaceState(null, '', location.pathname);
      }
      if (!S.user) S.user = ses.user;
      const sum = await api.rpc('partner_summary');
      if (api.demo) S.role = demoKind === 'admin' ? 'admin' : 'vendor';
      else if (sum) S.role = 'vendor'; else S.role = (await api.rpc('is_admin')) ? 'admin' : 'none';
      render();
    } catch (e) { console.error(e); loginView(false); }
  })();
})();

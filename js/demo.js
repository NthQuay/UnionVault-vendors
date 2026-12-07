// Sample data for design review only: open the site with ?demo=vendor or ?demo=admin. No network, no real data.
window.PORTAL_DEMO = function (kind) {
  const days = []; const base = new Date(); base.setHours(0, 0, 0, 0);
  const N = 110, sample = Array.from({ length: N }, (_, i) => Math.max(0, Math.round(2 + i * 0.12 + 3 * Math.sin(i / 2.3) + ((i * 7) % 5))));
  sample.forEach((n, i) => {
    const d = new Date(base); d.setDate(d.getDate() - (N - 1 - i)); const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    days.push({ day: iso, link: 'website', clicks: Math.round(n * 0.55) }, { day: iso, link: 'contact', clicks: Math.round(n * 0.2) }, { day: iso, link: 'call', clicks: Math.round(n * 0.15) }, { day: iso, link: 'email', clicks: Math.round(n * 0.1) });
  });
  const now = Date.now();
  const recent = ['website','contact','call','website','email','website','instagram','website'].map((l, i) => ({ clicked_at: new Date(now - i * 5400000).toISOString(), link: l, visitor_id: i % 3 === 0 ? 'guest' : ['a4f19c02','7be3d81a','c09e5512','12dd9a47'][i % 4] }));
  const profile = { vendor_id: 'storyline', name: 'Storyline Ceremonies', category: 'Celebrants', category_label: 'Marriage Celebrant & MC', area: 'Ceremony at a location of your choice. $2 per km outside a 40km radius of Brisbane’s CBD.', hours: 'Open daily 9:30am–4:30pm', phone: '0475 296 057', email: 'ben@storylineceremonies.com.au', published: true, tag: 'Preferred vendor', rating_score: 5, rating_count: 9,
    bio: 'Warm, organised and always on time. Ben marries couples anywhere in South East Queensland, with ceremonies that feel like you.',
    photos: ["data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 3'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23d9b98c'/%3E%3Cstop offset='1' stop-color='%238b6e3a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='4' height='3' fill='url(%23g)'/%3E%3C/svg%3E", "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 3'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23a9b8a0'/%3E%3Cstop offset='1' stop-color='%234a6b52'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='4' height='3' fill='url(%23g)'/%3E%3C/svg%3E", "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 3'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23e3c6c0'/%3E%3Cstop offset='1' stop-color='%23a6666a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='4' height='3' fill='url(%23g)'/%3E%3C/svg%3E", "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 3'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23b6bfd3'/%3E%3Cstop offset='1' stop-color='%2356628a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='4' height='3' fill='url(%23g)'/%3E%3C/svg%3E"], logo_path: '',
    packages_visible: true, packages: [
      { name: 'Classic ceremony', included: 'Meeting + planning call · Personalised ceremony script · Legal paperwork · Up to 45 mins', price_type: 'range', price_min: 950, price_max: 1250, unit: 'package', note: 'GST included', visible: true, popular: false },
      { name: 'Ceremony + MC', included: 'Everything in Classic · MC for your reception · Run sheet & timings', price_type: 'fixed', price_min: 1800, unit: 'package', note: '', visible: true, popular: true },
      { name: 'Extra MC time', included: 'Add-on for longer receptions', price_type: 'fixed', price_min: 120, unit: 'hour', note: '', visible: true, popular: false },
      { name: 'Elopement', included: '', price_type: 'request', unit: 'package', note: '', visible: false, popular: false }] };
  const BK = [{ couple_ref: 'priya.d@****', service: 'celebrancy_package', vendor_fee_cents: 125000, commission_cents: 6250, deposit_due_date: '2026-12-03', deposit_paid_date: null, status: 'active', settles_quarter: null, booked_date: '2026-11-18', outside_window: false, window_approved: false, reported_at: '2026-11-20T03:00:00Z', updated_at: '2026-11-22T03:00:00Z', edits: 1 },
    { couple_ref: 'ellie.hartley@****', service: 'standalone_mc', vendor_fee_cents: 75000, commission_cents: 3750, deposit_due_date: '2026-11-25', deposit_paid_date: '2026-11-28', status: 'active', settles_quarter: '2026-10-01', booked_date: '2026-11-19', outside_window: true, window_approved: false, window_approved_at: null, window_click_at: '2026-04-02T03:00:00Z', reported_at: '2026-11-21T03:00:00Z', updated_at: '2026-11-28T03:00:00Z', edits: 0 }];
  const BKH = [{ ref: 'priya.d@****', at: '2026-11-20T03:00:00Z', action: 'reported', service: 'celebrancy_package', vendor_fee_cents: 120000, commission_cents: 6000, status: 'active' }, { ref: 'priya.d@****', at: '2026-11-22T03:00:00Z', action: 'edited', service: 'celebrancy_package', vendor_fee_cents: 125000, commission_cents: 6250, status: 'active' }];
  const PD = { uv: { account_name: 'NthQuay Pty Ltd', bsb: '000-000', account_number: '00000000', payid: 'admin@unionvault.app', updated_at: '2026-05-01T00:00:00Z', changed: false, changed_at: null }, partner: { account_name: 'Storyline Ceremonies', bsb: '000-000', account_number: '11112222', updated_at: '2026-12-03T00:00:00Z', changed: true, changed_at: '2026-12-03T00:00:00Z' } };
  const pdErr = a => (String(a.p_name || '').trim().length < 2 ? 'bad_name' : !/^\d{6}$/.test(String(a.p_bsb || '').replace(/[\s-]/g, '')) ? 'bad_bsb' : !/^\d{5,9}$/.test(String(a.p_acct || '').replace(/[\s-]/g, '')) ? 'bad_account' : '');
  const VO = [{ vendor_id: 'storyline', name: 'Storyline Ceremonies', category: 'Celebrants', published: true }, { vendor_id: 'oakmc', name: 'Oakley Weddings & MC', category: 'Celebrants', published: true }, { vendor_id: 'jordanleef', name: 'Jordan Leef Photography', category: 'Photographers', published: true }, { vendor_id: 'lensco', name: 'Lens & Light Co', category: 'Photographers', published: true }, { vendor_id: 'newco', name: 'Bloom & Co Florals', category: 'Florists', published: false }];
  const R = {
    is_admin: kind === 'admin',
    my_vendor_id: kind === 'affiliate' ? null : 'storyline',
    partner_summary: kind === 'admin' ? null : { name: kind === 'affiliate' ? 'Nair Films' : 'Storyline Ceremonies', code: kind === 'affiliate' ? 'nair-films' : 'storyline', has_listing: kind !== 'affiliate', referral_enabled: kind !== 'listing', rate: 0.2, signups: 19, active_subscribers: 7, earned_cents: 3840, unpaid_cents: 3840, paid_cents: 0 },
    partner_referrals: [
      { anon_id: 'a4f19c02', signed_up_at: '2026-11-02', subscription_status: 'active', plan_months: 12, plan_amount_cents: 7794, cancel_state: null },
      { anon_id: '7be3d81a', signed_up_at: '2026-10-30', subscription_status: 'trialing', plan_months: null, plan_amount_cents: null, cancel_state: null },
      { anon_id: 'c09e5512', signed_up_at: '2026-10-24', subscription_status: 'active', plan_months: 3, plan_amount_cents: 3118, cancel_state: 'requested' },
      { anon_id: '12dd9a47', signed_up_at: '2026-07-19', subscription_status: 'canceled', plan_months: 1, plan_amount_cents: 1299, cancel_state: 'ended' }],
    vendor_clicks_all: days, vendor_recent_clicks: recent,
    vendor_click_list_access: kind === 'vendor',
    vendor_bookings: () => BK.slice(),
    admin_vendor_bookings: () => BK.map((b, i) => ({ ...b, booking_id: 'b' + i, partner_id: 'p1', partner_name: 'Storyline Ceremonies', click_quarter: b.settles_quarter, edits: i ? 0 : 1 })),
    admin_booking_history: ({ p_booking }) => (p_booking === 'b0' ? BKH : []).slice().reverse().map(h => ({ ...h })),
    vendor_booking_history_for: ({ p_couple_ref }) => BKH.filter(h => h.ref === p_couple_ref).reverse(),
    vendor_set_booking: ({ p_couple_ref, p_service, p_fee_cents, p_deposit_due, p_booked }) => { const c = Math.round(p_fee_cents * 0.05), now = new Date().toISOString(); let b = BK.find(x => x.couple_ref === p_couple_ref);
      const act = !b ? 'reported' : b.status === 'withdrawn' ? 'reinstated' : 'edited';
      if (!b) { b = { couple_ref: p_couple_ref, reported_at: now, edits: 0, settles_quarter: null, deposit_paid_date: null, outside_window: false, window_approved: false }; BK.push(b); } else if (act === 'edited') b.edits += 1;
      Object.assign(b, { deposit_due_date: p_deposit_due, booked_date: p_booked, service: p_service, vendor_fee_cents: p_fee_cents, commission_cents: c, status: 'active', updated_at: now }); BKH.push({ ref: p_couple_ref, deposit_due_date: p_deposit_due, at: now, action: act, service: p_service, vendor_fee_cents: p_fee_cents, commission_cents: c, status: 'active' }); return { ok: true, commission_cents: c }; },
    vendor_confirm_deposit: ({ p_couple_ref, p_paid }) => { const b = BK.find(x => x.couple_ref === p_couple_ref); if (!b) return { error: 'no_booking' };
      b.deposit_paid_date = p_paid; b.settles_quarter = p_paid ? p_paid.slice(0, 7) + '-01' : null; if (p_paid) { const m = Number(p_paid.slice(5, 7)); b.settles_quarter = p_paid.slice(0, 4) + '-' + String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0') + '-01'; }
      BKH.push({ ref: p_couple_ref, at: new Date().toISOString(), action: p_paid ? 'deposit_paid' : 'deposit_cleared', service: b.service, vendor_fee_cents: b.vendor_fee_cents, commission_cents: b.commission_cents, status: 'active', deposit_due_date: b.deposit_due_date, deposit_paid_date: p_paid }); return { ok: true }; },
    vendor_withdraw_booking: ({ p_couple_ref }) => { const b = BK.find(x => x.couple_ref === p_couple_ref); if (b) { b.status = 'withdrawn'; BKH.push({ ref: p_couple_ref, at: new Date().toISOString(), action: 'withdrawn', service: b.service, vendor_fee_cents: b.vendor_fee_cents, commission_cents: b.commission_cents, status: 'withdrawn' }); } return { ok: true }; },
    my_agreement: () => { const o = { ...R._MYAG_PLACEHOLDER }; if (/[?&]agreement=active/.test(location.search)) Object.assign(o, { status: 'active', started_at: '2026-12-07T01:00:00Z', partner_confirmed_at: '2026-12-06T02:10:00Z', partner_signed_name: 'Ben Example', partner_details: { legal_name: 'Storyline Ceremonies Pty Ltd', abn: '51824753556', address: '1 Example St, Brisbane QLD 4000', notice_email: 'ben@storylineceremonies.com.au' }, union_vault_confirmed_at: '2026-12-07T01:00:00Z' }); if (/[?&]agreement=notice/.test(location.search)) Object.assign(o, { status: 'active', started_at: '2026-12-07T01:00:00Z', partner_confirmed_at: '2026-12-06T02:10:00Z', partner_signed_name: 'Ben Example', union_vault_confirmed_at: '2026-12-07T01:00:00Z', notice_given_at: '2026-12-20T01:00:00Z', notice_given_by: 'partner', end_date: '2027-01-19' }); return o; },
    admin_agreement_copy: () => ({ partner_id: 'p1', partner_name: 'Storyline Ceremonies', status: 'active', started_at: '2026-12-07T01:00:00Z', end_date: null, terms: { id: 't1', version: '2026-12', title: 'Partnership Agreement', effective_from: '2026-12-04', body_md: '## 1. Parties\n\n| Party | Details |\n| --- | --- |\n| {{vendor_legal_name}} ("SC") | ABN {{vendor_abn}}, of {{vendor_address}} |\n\n## 2. Definitions\n\n| Term | Meaning |\n| --- | --- |\n| Booking Commission | 5% of the Booking Fee |\n\n**6.1** Sample clause.' }, partner_confirmed_at: '2026-12-06T02:10:00Z', partner_signed_name: 'Ben Example', partner_details: { legal_name: 'Storyline Ceremonies Pty Ltd', abn: '51824753556', address: '1 Example St, Brisbane QLD 4000', notice_email: 'ben@storylineceremonies.com.au' }, union_vault_confirmed_at: '2026-12-07T01:00:00Z', union_vault_signed_name: 'Alex Owner' }),
    payment_details_view: () => ({ uv: PD.uv, partner: PD.partner }),
    admin_save_uv_details: a => { const e = pdErr(a); if (e) return { error: e }; PD.uv = { account_name: a.p_name, bsb: a.p_bsb, account_number: a.p_acct, payid: a.p_payid || null, updated_at: new Date().toISOString(), changed: true, changed_at: new Date().toISOString() }; return { ok: true }; },
    save_my_payment_details: a => { const e = pdErr(a); if (e) return { error: e }; PD.partner = { account_name: a.p_name, bsb: a.p_bsb, account_number: a.p_acct, updated_at: new Date().toISOString(), changed: true, changed_at: new Date().toISOString() }; return { ok: true }; },
    vendor_statements: [
      { id: 's9', status: 'void', void_reason: 'Booking Fee was entered wrongly for one booking', voided_at: '2026-10-09T01:00:00Z', invoice_no: 'UV-0003', invoice_cents: 9000, kind: 'quarter', period_start: '2026-07-01', period_end: '2026-09-30', referral_cents: 24500, booking_cents: 9000, adjustment_cents: 0, net_cents: 15500, payer: 'uv', issued_at: '2026-10-08T00:00:00Z', due_date: '2026-10-22', lines: [], partner_id: 'p1' },
      { id: 's2', invoice_no: 'UV-0002', invoice_cents: 7500, invoice_from: { legal_name: 'NthQuay Pty Ltd', abn: '31703678586', address: '14 Simpson Crt, Goodna QLD 4300', email: 'admin@unionvault.app' }, invoice_to: { legal_name: 'Storyline Ceremonies Pty Ltd', abn: '51824753556', address: '1 Example St, Brisbane QLD 4000' }, kind: 'quarter', period_start: '2026-07-01', period_end: '2026-09-30', referral_cents: 24500, booking_cents: 7500, adjustment_cents: 0, net_cents: 17000, payer: 'uv', status: 'issued', issued_at: '2026-10-08T01:00:00Z', due_date: '2026-10-22', paid_date: null, payment_reference: null, receipt_path: null, payment_recorded_by: null, partner_id: 'p1',
        lines: [{ type: 'referral', at: '2026-08-02T02:00:00Z', kind: 'payment', plan_months: 12, paid_cents: 122500, commission_cents: 24500 }, { type: 'booking', couple_ref: 'a1', service: 'celebrancy_package', vendor_fee_cents: 150000, commission_cents: 7500, deposit_paid_date: '2026-08-20'}] },
      { id: 's1', invoice_no: 'UV-0001', invoice_cents: 22500, invoice_from: { legal_name: 'NthQuay Pty Ltd', abn: '31703678586', address: '14 Simpson Crt, Goodna QLD 4300', email: 'admin@unionvault.app' }, invoice_to: { legal_name: 'Storyline Ceremonies Pty Ltd', abn: '51824753556', address: '1 Example St, Brisbane QLD 4000' }, kind: 'quarter', period_start: '2026-04-01', period_end: '2026-06-30', referral_cents: 4000, booking_cents: 22500, adjustment_cents: 0, net_cents: -18500, payer: 'sc', status: 'issued', issued_at: '2026-07-08T01:00:00Z', due_date: '2026-07-22', paid_date: null, payment_reference: null, receipt_path: null, payment_recorded_by: null, partner_id: 'p1',
        lines: [{ type: 'referral', at: '2026-05-02T02:00:00Z', kind: 'payment', commission_cents: 4000 }, { type: 'booking', couple_ref: 'b1', service: 'celebrancy_package', vendor_fee_cents: 450000, commission_cents: 22500, deposit_paid_date: '2026-05-14'}] },
      { id: 's0', kind: 'quarter', period_start: '2026-01-01', period_end: '2026-03-31', referral_cents: 9000, booking_cents: 0, adjustment_cents: 0, net_cents: 9000, payer: 'uv', status: 'paid', issued_at: '2026-04-09T01:00:00Z', due_date: '2026-04-23', paid_date: '2026-04-20', payment_reference: 'BANK-2231', receipt_path: 'p1/s0/r.pdf', payment_recorded_by: 'uv', partner_id: 'p1',
        lines: [{ type: 'referral', at: '2026-02-02T02:00:00Z', kind: 'payment', commission_cents: 9000 }] }],
    admin_statements: () => R.vendor_statements.map(s => ({ ...s, partner_name: 'Storyline Ceremonies', email_sent_at: s.id === 's2' ? null : '2026-04-10T01:00:00Z' })),
    admin_mark_sc_invoice_received: { ok: true }, record_sc_invoice: { ok: true }, admin_set_booking_window: { ok: true },
    admin_void_reissue_statement: () => ({ ok: true, statement_id: 'new', voided: 's2' }),
    admin_statements_due: [{ partner_id: 'p1', name: 'Storyline Ceremonies', period_start: '2026-10-01', period_end: '2026-12-31', kind: 'quarter' }],
    admin_statement_preview: a => ({ ok: true, partner_id: a.p_partner, partner_name: 'Storyline Ceremonies', kind: 'quarter', period_start: a.p_q, period_end: '2026-12-31', referral_cents: 31000, booking_cents: 12500, adjustment_cents: -2500, net_cents: 21000, payer: 'uv',
      lines: [{ type: 'referral', at: '2026-11-02T02:00:00Z', kind: 'payment', plan_months: 12, paid_cents: 155000, commission_cents: 31000 }, { type: 'booking', couple_ref: 'c1', service: 'standalone_mc', vendor_fee_cents: 250000, commission_cents: 12500, deposit_paid_date: '2026-11-20'}, { type: 'adjustment', couple_ref: 'b1', service: 'celebrancy_package', commission_cents: -2500, reason: 'Booking cancelled after an earlier statement' }] }),
    admin_issue_statement: { ok: true, statement_id: 's3', net_cents: 21000, payer: 'uv' },
    record_statement_payment: { ok: true },
    give_notice: { ok: true, by: 'partner', end_date: '2027-01-19', partner_id: 'p1' },
    _MYAG_PLACEHOLDER: { status: 'not_accepted', started_at: null, partner_confirmed_at: null, union_vault_confirmed_at: null,
      terms: { id: 't1', version: '2026-12', title: 'Partnership Agreement: Union Vault and Storyline Ceremonies (sample)', effective_from: '2026-12-04', body_md: '# Partnership Agreement\n\n## 1. Parties\n\n| Party | Details |\n| --- | --- |\n| Union Vault ("UV") | Union Vault, ABN 64 263 440 036 |\n| {{vendor_legal_name}} ("SC") | ABN {{vendor_abn}}, of {{vendor_address}} |\n\n**12.6** Notices to SC may be sent to {{vendor_notice_email}}.\n\n1. Commission is paid quarterly in arrears.\n2. The Click List is available at all times.' } },
    admin_agreements: [{ partner_id: 'p1', name: 'Storyline Ceremonies', terms_id: 't1', version: '2026-12', status: /[?&]agreement=active/.test(location.search) ? 'active' : 'partner_confirmed', started_at: null, partner_confirmed_at: '2026-12-06T02:10:00Z', union_vault_confirmed_at: /[?&]agreement=active/.test(location.search) ? '2026-12-07T01:00:00Z' : null },
      { partner_id: 'p2', name: 'Jordan Leef Photography', terms_id: 't0', version: 'standard-2026-11', status: 'active', started_at: '2026-11-20T01:00:00Z', partner_confirmed_at: '2026-11-19T22:00:00Z', union_vault_confirmed_at: '2026-11-20T01:00:00Z' }],
    admin_audit_log: [
      { at: '2026-12-06T02:40:00Z', action: 'agreement.partner_confirmed', partner_name: 'Storyline Ceremonies', detail: {} },
      { at: '2026-12-05T23:10:00Z', action: 'agreement.published', partner_name: 'Storyline Ceremonies', detail: { version: '2026-12' } },
      { at: '2026-12-05T04:00:00Z', action: 'partner.terms_changed', partner_name: 'Storyline Ceremonies', detail: { rate: [0.25, 0.2], attribution_days: [null, 90] } },
      { at: '2026-10-14T01:20:00Z', action: 'payout.paid', partner_name: 'Storyline Ceremonies', detail: { total_cents: 2395, has_receipt: true } },
      { at: '2026-10-12T03:05:00Z', action: 'export.click_list_csv', partner_name: 'Storyline Ceremonies', detail: { rows: 14 } }],
    log_export: null,
    confirm_agreement: ({ p_details }) => (p_details && !/^\d{11}$/.test(String(p_details.abn).replace(/\s/g, '')) ? { ok: false, error: 'bad_abn' } : { ok: true, status: 'partner_confirmed' }), admin_confirm_agreement: { ok: true, status: 'active' }, admin_publish_agreement: { ok: true },
    vendor_click_list: [['2026-12-03T22:10:00Z', 'contact', 'Mia & Tom', '2027-04-17', 'mia.tom1704@****'], ['2026-11-30T08:12:00Z', 'website', 'Mia & Tom', '2027-04-17', 'mia.tom1704@****'], ['2026-11-18T02:40:00Z', 'call', 'Mia & Tom', '2027-04-17', 'mia.tom1704@****'], ['2026-12-02T05:41:00Z', 'website', 'Ellie & Jack', '2027-09-25', 'ellie.hartley@****'], ['2026-11-28T09:02:00Z', 'call', 'Sam', null, 'samwilson88@****'], ['2026-11-15T01:30:00Z', 'email', 'Priya & Dan', '2027-02-06', 'priya.d@****'], ['2026-10-04T11:15:00Z', 'contact', null, null, 'ajtom0610@****'], ['2026-09-21T03:20:00Z', 'website', 'Hannah & Lee', '2027-11-13', 'hannahlee@****']].map(([clicked_at, link, first_names, wedding_date, email_start]) => ({ clicked_at, link, first_names, wedding_date, email_start, couple_ref: email_start })),
    admin_partner_overview: [{ partner_id: '1', name: 'Storyline Ceremonies', vendor_id: 'storyline', clicks: 214, contact_form: 41, calls_emails: 55, signups: 19, paying: 7, commission_cents: 3840 }, { partner_id: '2', name: 'Jordan Leef Photography', vendor_id: 'jordanleef', clicks: 171, contact_form: 0, calls_emails: 0, signups: 11, paying: 3, commission_cents: 1665 }],
    admin_recent_clicks: recent.map((r, i) => ({ clicked_at: r.clicked_at, vendor_id: i % 2 ? 'jordanleef' : 'storyline', link: r.link, user_email: r.visitor_id === 'guest' ? null : 'couple' + i + '@example.com', is_bot: false })),
    partner_statements: [
      { period_start: '2026-07-01', period_end: '2026-09-30', earned_cents: 2395, paid: true, paid_at: '2026-10-14', reference: 'BANK-2231' },
      { period_start: '2026-10-01', period_end: '2026-12-31', earned_cents: 1380, paid: false, paid_at: null, reference: null }],
    partner_statement_lines: a => (a && a.p_period === '2026-07-01'
      ? [{ occurred_at: '2026-07-19T02:00:00Z', anon_id: '12dd9a47', kind: 'first', plan_months: 1, paid_cents: 1299, commission_cents: 260 },
         { occurred_at: '2026-08-02T02:00:00Z', anon_id: 'c09e5512', kind: 'first', plan_months: 3, paid_cents: 3118, commission_cents: 624 },
         { occurred_at: '2026-08-19T02:00:00Z', anon_id: '12dd9a47', kind: 'renewal', plan_months: 1, paid_cents: 1299, commission_cents: 260 },
         { occurred_at: '2026-09-02T02:00:00Z', anon_id: 'a4f19c02', kind: 'first', plan_months: 6, paid_cents: 5456, commission_cents: 1091 },
         { occurred_at: '2026-09-19T02:00:00Z', anon_id: '12dd9a47', kind: 'renewal', plan_months: 1, paid_cents: 1299, commission_cents: 260 },
         { occurred_at: '2026-09-20T02:00:00Z', anon_id: 'c09e5512', kind: 'reversal', plan_months: null, paid_cents: -500, commission_cents: -100 }]
      : [{ occurred_at: '2026-10-05T02:00:00Z', anon_id: '12dd9a47', kind: 'cancelled', plan_months: null, paid_cents: 0, commission_cents: 0 },
         { occurred_at: '2026-10-19T02:00:00Z', anon_id: '7be3d81a', kind: 'first', plan_months: 1, paid_cents: 1299, commission_cents: 260 },
         { occurred_at: '2026-11-02T02:00:00Z', anon_id: 'a4f19c02', kind: 'first', plan_months: 12, paid_cents: 7794, commission_cents: 1559 },
         { occurred_at: '2026-11-03T02:00:00Z', anon_id: 'c09e5512', kind: 'cancel_requested', plan_months: null, paid_cents: 0, commission_cents: 0 },
         { occurred_at: '2026-11-05T02:00:00Z', anon_id: '7be3d81a', kind: 'reversal', plan_months: null, paid_cents: -2000, commission_cents: -439 }]),
    admin_payout_overview: [
      { partner_id: '1', name: 'Storyline Ceremonies', rate: 0.2, unpaid_cents: 1380, in_draft_cents: 0, paid_cents: 2395 },
      { partner_id: '2', name: 'Jordan Leef Photography', rate: null, unpaid_cents: 0, in_draft_cents: 0, paid_cents: 0 }],
    admin_payouts: [
      { id: 'p1', partner_id: '1', name: 'Storyline Ceremonies', period_start: '2026-07-01', period_end: '2026-09-30', total_cents: 2395, status: 'paid', paid_at: '2026-10-14', reference: 'BANK-2231' }],
    affiliate_create_payout: { status: 'created' }, affiliate_mark_payout_paid: { status: 'paid' }, affiliate_void_payout: { status: 'voided' },
    admin_vendor_order: () => VO.slice(),
    admin_set_vendor_order: ({ p_ids }) => { const m = Object.fromEntries(VO.map(v => [v.vendor_id, v])); VO.splice(0, VO.length, ...p_ids.map(id => m[id])); return { ok: true }; },
    admin_vendor_requests: [
      { id: 'q1', status: 'pending', created_at: new Date(Date.now() - 3 * 3600000).toISOString(), name: 'Sam Carter', business: 'Bloom & Wild Florals', email: 'sam@bloomandwild.example', phone: '0412 345 678', website: 'https://instagram.com/bloomandwild', about: 'Wedding florist in Brisbane and the Gold Coast. Bouquets, ceremony arches and table styling. We have worked with around 80 couples since 2021.', reviewed_at: null, review_note: null, want_listing: true, want_affiliate: true },
      { id: 'q2', status: 'pending', created_at: new Date(Date.now() - 26 * 3600000).toISOString(), name: 'Priya Nair', business: 'Nair Films', email: 'priya@nairfilms.example', phone: '0498 111 222', website: 'https://nairfilms.example', about: 'Wedding videography, highlight films and full-day coverage across South East Queensland.', reviewed_at: null, review_note: null, want_listing: false, want_affiliate: true },
      { id: 'q3', status: 'approved', created_at: new Date(Date.now() - 6 * 86400000).toISOString(), name: 'Jordan Leef', business: 'Jordan Leef Photography', email: 'jordanleef2@gmail.com', phone: '0400 000 000', website: 'https://instagram.com/jordan_leef_photography', about: 'Wedding photographer.', reviewed_at: new Date(Date.now() - 5 * 86400000).toISOString(), review_note: 'Welcome aboard', want_listing: true, want_affiliate: false }],
    admin_vendor_referral_export: a => (a && a.vendor === 'storyline' ? [
      { clicked_at: '2026-11-16T11:05:00Z', link: 'instagram', partner1: 'Mia', partner2: 'Jack Thornton', email: 'mia.thornton@example.com' },
      { clicked_at: '2026-11-14T15:44:00Z', link: 'contact', partner1: 'Priya', partner2: 'Sam Osei', email: 'priya.osei@example.com' },
      { clicked_at: '2026-11-14T15:42:00Z', link: 'book', partner1: 'Priya', partner2: 'Sam Osei', email: 'priya.osei@example.com' },
      { clicked_at: '2026-11-09T07:18:00Z', link: 'website', partner1: 'Claire', partner2: 'Daniel Petrov', email: 'claire.petrov@example.com' }
    ] : []),
    admin_partner_clients: [
      { email: 'liam.test@example.com', anon_id: 'a4f19c02', signed_up_at: '2026-11-02', plan_months: 12, plan_amount_cents: 7794, subscription_status: 'active', cancel_state: null },
      { email: 'mandy.s@example.com', anon_id: 'c09e5512', signed_up_at: '2026-10-24', plan_months: 3, plan_amount_cents: 3118, subscription_status: 'active', cancel_state: 'requested' },
      { email: null, anon_id: '12dd9a47', signed_up_at: '2026-07-19', plan_months: 1, plan_amount_cents: 1299, subscription_status: 'canceled', cancel_state: 'ended' },
      { email: 'new.couple@example.com', anon_id: '7be3d81a', signed_up_at: '2026-10-30', plan_months: null, plan_amount_cents: null, subscription_status: 'trialing', cancel_state: null }],
    admin_partner_ledger: () => [
      { occurred_at: '2026-10-05T02:00:00Z', email: null, anon_id: '12dd9a47', kind: 'cancelled', plan_months: null, paid_cents: 0, commission_cents: 0, status: '' },
      { occurred_at: '2026-10-19T02:00:00Z', email: 'new.couple@example.com', anon_id: '7be3d81a', kind: 'first', plan_months: 1, paid_cents: 1299, commission_cents: 260, status: 'pending' },
      { occurred_at: '2026-11-02T02:00:00Z', email: 'liam.test@example.com', anon_id: 'a4f19c02', kind: 'first', plan_months: 12, paid_cents: 7794, commission_cents: 1559, status: 'pending' },
      { occurred_at: '2026-11-03T02:00:00Z', email: 'mandy.s@example.com', anon_id: 'c09e5512', kind: 'cancel_requested', plan_months: null, paid_cents: 0, commission_cents: 0, status: '' },
      { occurred_at: '2026-11-05T02:00:00Z', email: 'new.couple@example.com', anon_id: '7be3d81a', kind: 'reversal', plan_months: null, paid_cents: -2000, commission_cents: -439, status: 'pending' }],
    admin_accounts: [
      { user_id: 'u1', email: 'liam.test@example.com', signed_up_at: '2026-10-30T02:10:00Z', phase: 'paying', plan_months: 12, subscribed_at: '2026-11-02T02:00:00Z', coupons: ['WELCOME10'], last_activity: '2026-11-02T02:00:00Z' },
      { user_id: 'u2', email: 'mandy.s@example.com', signed_up_at: '2026-10-24T05:00:00Z', phase: 'cancelling', plan_months: 3, subscribed_at: '2026-10-25T01:00:00Z', coupons: [], last_activity: '2026-11-03T02:00:00Z' },
      { user_id: 'u3', email: 'new.couple@example.com', signed_up_at: '2026-11-09T08:30:00Z', phase: 'trial', plan_months: null, subscribed_at: null, coupons: [], last_activity: '2026-11-09T08:30:00Z' },
      { user_id: 'u4', email: 'old.trial@example.com', signed_up_at: '2026-09-01T08:30:00Z', phase: 'free', plan_months: null, subscribed_at: null, coupons: [], last_activity: '2026-09-01T08:30:00Z' },
      { user_id: 'u5', email: 'sam.j@example.com', signed_up_at: '2026-08-12T08:30:00Z', phase: 'cancelled', plan_months: 1, subscribed_at: '2026-08-13T01:00:00Z', coupons: ['FRIENDS'], last_activity: '2026-10-13T02:00:00Z' }],
    admin_account_detail: () => ({ user_id: 'u2', email: 'mandy.s@example.com', signed_up_at: '2026-10-24T05:00:00Z', phase: 'cancelling', plan_months: 3, subscribed_at: '2026-10-25T01:00:00Z', coupons: ['WELCOME10'], trial_ends: '2026-11-07T01:00:00Z', renews_or_ends: '2027-01-25T01:00:00Z',
      events: [
        { id: 'e5', kind: 'cancel_requested', occurred_at: '2026-11-03T02:00:00Z', plan_months: 3, amount_cents: null, coupon: null, detail: {} },
        { id: 'e4', kind: 'payment', occurred_at: '2026-11-08T01:00:00Z', plan_months: 3, amount_cents: 3118, coupon: null, detail: {} },
        { id: 'e3', kind: 'subscribed', occurred_at: '2026-10-25T01:00:00Z', plan_months: 3, amount_cents: null, coupon: 'WELCOME10', detail: { note: 'Free trial ended, now paying' } },
        { id: 'e2', kind: 'trial_started', occurred_at: '2026-10-24T05:20:00Z', plan_months: 3, amount_cents: null, coupon: 'WELCOME10', detail: {} },
        { id: 'e1', kind: 'signup', occurred_at: '2026-10-24T05:00:00Z', plan_months: null, amount_cents: null, coupon: null, detail: { provider: 'email' } }] }),
    review_profile_change: { ok: true }, submit_profile_change: { ok: true }, accept_terms: { ok: true }
  };
  const T = {
    vendor_profiles: [profile],
    vendor_profile_changes: kind === 'admin' ? [{ id: 'c1', vendor_id: 'storyline', status: 'pending', submitted_at: new Date().toISOString(), proposed: { hours: 'Open daily 9am–5pm', packages: [{ name: 'Classic ceremony', price_type: 'range', price_min: 950, price_max: 1250, unit: 'package', visible: true }, { name: 'Extra MC time', price_type: 'fixed', price_min: 120, unit: 'hour', visible: true }], photos: ['x/1.jpg', 'x/2.jpg'] } }] : [],
    partner_terms: [{ id: 't1', version: '2026-11', title: 'Preferred Vendor & Referral Agreement (sample)', body_md: 'This is sample text for design review.\n\n1. Commission is paid quarterly in arrears.\n2. Links are disclosed as sponsored.\n3. …' }],
    partner_terms_acceptances: []
  };
  return {
    demo: true,
    session: async () => ({ user: { email: kind === 'admin' ? 'admin@unionvault.app' : 'ben@storylineceremonies.com.au' } }),
    notifyBank: async () => {},
    sendStatement: async (id, dry) => ({ ok: true, to: 'ben@storylineceremonies.com.au', subject: 'Statement for Q3 2026: Union Vault pays $170.00', text: 'Hi Storyline Ceremonies,\n\nSample email text for design review.' }), uploadStmtReceipt: async p => p, receiptUrl: async () => '#',
    upload: async () => 'x', requestAccess: async () => ({ ok: true }), reviewRequest: async () => ({ ok: true }), signIn: async () => {}, signOut: async () => { location.search = ''; },
    rpc: async (name, args) => (typeof R[name] === 'function' ? R[name](args) : R[name]),
    select: async (table, opts) => (T[table] || []).filter(r => !opts || !opts.eq || Object.entries(opts.eq).every(([k, v]) => r[k] === v))
  };
};

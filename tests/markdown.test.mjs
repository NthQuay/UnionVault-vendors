import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { render } = createRequire(import.meta.url)('../js/markdown.js');
const html = render(readFileSync(new URL('./fixtures/agreement-sample.md', import.meta.url), 'utf8'));

test('tables render with thead, th and td', () => {
  assert.equal((html.match(/<table>/g) || []).length, 3);
  assert.match(html, /<th>Term<\/th>/);
  assert.match(html, /<td>Booking Commission<\/td>/);
  assert.match(html, /<th style="text-align:right">Booking Commission \(5%\)<\/th>/);
});
test('5-column table is marked wide, short tables are not', () => {
  assert.equal((html.match(/mdtable wide/g) || []).length, 1);
});
test('values with $, / and & survive, curly quotes intact', () => {
  assert.match(html, /<td style="text-align:center">\$445\.45 \/ \$22\.27<\/td>/);
  assert.match(html, /“Short &amp; Sweet”/);
});
test('escaped pipe stays in one cell; short rows are padded', () => {
  assert.match(html, /<td>a \| b<\/td>/);
  const row = html.match(/<tr><td>Full Ceremony<\/td>.*?<\/tr>/)[0];
  assert.equal((row.match(/<td/g) || []).length, 5);
});
test('alignment from separator row', () => {
  assert.match(html, /<th style="text-align:center">Price \(ex GST\)<\/th>/);
  assert.match(html, /<td style="text-align:right">\$89\.09<\/td>/);
});
test('bold clause numbers, headings, lists and (a) paragraphs', () => {
  assert.match(html, /<b>6\.1<\/b> SC will pay/);
  assert.match(html, /<h2>Partnership Agreement<\/h2>/);
  assert.match(html, /<h3>1\. Definitions<\/h3>/);
  assert.match(html, /<ul><li>A bullet with <b>bold<\/b> text<\/li>/);
  for (const k of ['(a) a couple', '(b) that couple', '(c) SC reports', '(d) the couple']) assert.ok(html.includes('<p>' + k), k);
});
test('scripts, event handlers and javascript: links are removed', () => {
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /alert\('xss'\)/);
  assert.doesNotMatch(html, /onclick|onerror/i);
  assert.doesNotMatch(html, /<img|<p onclick/i);
  assert.doesNotMatch(html, /href="javascript/i);
  assert.match(html, /href="https:\/\/unionvault\.app\/terms"/);
});
test('no raw tags other than the allowed set', () => {
  const allowed = new Set(['div','table','thead','tbody','tr','th','td','h2','h3','h4','h5','p','b','i','code','ul','ol','li','br','hr','blockquote','a','pre']);
  for (const t of html.matchAll(/<\/?([a-z0-9]+)/g)) assert.ok(allowed.has(t[1]), t[1]);
});

// ── downloaded copy of an agreement ──
const { agreementMarkdown } = createRequire(import.meta.url)('../js/markdown.js');
const sample = readFileSync(new URL('./fixtures/agreement-sample.md', import.meta.url), 'utf8');
const base = { terms: { title: 'Partnership Agreement', version: '2026-12', effective_from: '2026-12-04', body_md: sample } };
const both = { ...base, partner_confirmed_at: '2026-12-06T02:10:00Z', partner_signed_name: 'Ben Example', union_vault_confirmed_at: '2026-12-07T01:00:00Z', union_vault_signed_name: 'Alex Owner' };

test('unsigned copy has no signature note', () => {
  assert.doesNotMatch(agreementMarkdown(base, 'Storyline Ceremonies'), /Electronic signatures/);
});
test('signed by one party: note lists that party and says the other has not signed', () => {
  const md = agreementMarkdown({ ...base, partner_confirmed_at: both.partner_confirmed_at, partner_signed_name: 'Ben Example' }, 'Storyline Ceremonies');
  assert.match(md, /## Electronic signatures/);
  assert.match(md, /\| Storyline Ceremonies \| Ben Example \|/);
  assert.match(md, /Union Vault has not signed yet\./);
});
test('signed by both: both names, dates and the version appear in the note', () => {
  const md = agreementMarkdown(both, 'Storyline Ceremonies');
  assert.match(md, /\| Storyline Ceremonies \| Ben Example \| 6 December 2026/);
  assert.match(md, /\| Union Vault \| Alex Owner \| 7 December 2026/);
  assert.doesNotMatch(md, /has not signed yet/);
  const html = render(md);
  assert.match(html, /<h3>Electronic signatures<\/h3>/);
  assert.match(html, /<td>Ben Example<\/td>/);
});
test('typed names cannot inject HTML or break the table', () => {
  const evil = { ...base, partner_confirmed_at: both.partner_confirmed_at, partner_signed_name: '<script>alert(1)</script> A | B' };
  const html = render(agreementMarkdown(evil, 'X'));
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /<td>[^<]*A \| B<\/td>/);
});

// ── PDF copy ──
const require_ = createRequire(import.meta.url);
const { jsPDF } = require_('../js/vendor/jspdf.umd.min.js');
require_('../js/vendor/jspdf.plugin.autotable.min.js').applyPlugin(jsPDF);
const MD = require_('../js/markdown.js'), PDF = require_('../js/pdf.js');
// words are drawn one at a time, so check a phrase word by word
const has = (t, phrase) => phrase.split(' ').every(w => t.includes(w));
const pdfText = a => Buffer.from(PDF.build(a, 'Storyline Ceremonies', jsPDF, MD).output('arraybuffer')).toString('latin1');

test('PDF is a real PDF with the agreement text, table cells and signature note', () => {
  const t = pdfText(both);
  assert.ok(t.startsWith('%PDF-'));
  for (const w of ['Partnership Agreement', 'Booking Commission', 'Short & Sweet', 'Electronic signatures', 'Ben Example', 'Alex Owner']) assert.ok(has(t, w), w);
});
test('unsigned PDF has no signature note; one-signature PDF says who has not signed', () => {
  assert.ok(!has(pdfText(base), 'Electronic signatures'));
  const one = pdfText({ ...base, partner_confirmed_at: both.partner_confirmed_at, partner_signed_name: 'Ben Example' });
  assert.ok(has(one, 'Ben Example') && has(one, 'Union Vault has not signed yet') && !has(one, 'Alex Owner'));
});
test('PDF never contains script or event-handler text from the upload', () => {
  const t = pdfText(both);
  assert.ok(!/alert\('xss'\)|onclick|onerror/.test(t));
});
test('long agreements paginate', () => {
  const long = { ...both, terms: { ...both.terms, body_md: Array.from({ length: 120 }, (_, i) => `**${i + 1}.1** Clause text number ${i + 1} that is long enough to take up a fair bit of space on the page when it wraps over lines.`).join('\n\n') } };
  assert.ok(PDF.build(long, 'S', jsPDF, MD).getNumberOfPages() >= 3);
});

// ── details typed in at signing ──
const { fill, hasTags, unknownTags, abnValid } = createRequire(import.meta.url)('../js/markdown.js');
const det = { legal_name: 'Storyline Ceremonies Pty Ltd', abn: '51824753556', address: '1 Example St, Brisbane QLD 4000', notice_email: 'ben@example.com' };
const tagged = 'Between {{vendor_legal_name}} (ABN {{vendor_abn}}) of {{vendor_address}}. Notices: {{ vendor_notice_email }}.';

test('tags are filled with the signed details (ABN spaced)', () => {
  assert.equal(fill(tagged, det), 'Between Storyline Ceremonies Pty Ltd (ABN 51 824 753 556) of 1 Example St, Brisbane QLD 4000. Notices: ben@example.com.');
});
test('unfilled tags show a to-be-completed marker', () => {
  assert.equal(fill('ABN {{vendor_abn}}', null), 'ABN [to be completed at signing]');
  assert.ok(hasTags(tagged) && !hasTags('no tags'));
});
test('unknown tags are reported and left as written', () => {
  assert.deepEqual(unknownTags(tagged + ' {{vendor_phone}} {{x}}'), ['{{vendor_phone}}', '{{x}}']);
  assert.equal(fill('{{vendor_phone}}', det), '{{vendor_phone}}');
});
test('typed details cannot inject markup, tables or HTML', () => {
  const evil = { ...det, legal_name: '<script>alert(1)</script> **x** | y [a](javascript:alert(1))', address: 'a\nb' };
  const html = render(fill('| Party |\n| --- |\n| {{vendor_legal_name}} |\n\n{{vendor_address}}', evil));
  assert.doesNotMatch(html, /<script|<b>|href="javascript/i);
  assert.equal((html.match(/<td>/g) || []).length, 1);
});
test('ABN checksum', () => {
  assert.ok(abnValid('51 824 753 556') && !abnValid('51 824 753 557') && !abnValid('123'));
});
test('copy of a signed agreement carries the filled-in details', () => {
  const md = agreementMarkdown({ terms: { title: 'T', version: 'v', effective_from: '2026-12-04', body_md: tagged }, partner_details: det, partner_confirmed_at: both.partner_confirmed_at, partner_signed_name: 'Ben Example' }, 'S');
  assert.match(md, /Storyline Ceremonies Pty Ltd \(ABN 51 824 753 556\)/);
  assert.ok(!md.includes('{{'));
});

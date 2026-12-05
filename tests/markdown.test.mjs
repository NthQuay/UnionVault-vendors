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

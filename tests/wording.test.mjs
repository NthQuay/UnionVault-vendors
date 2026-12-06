// The partnership agreement calls the amount the 5% is calculated on the "Booking Fee".
// Guards against the old label creeping back into anything a person reads. (Code and database names such as vendor_fee_cents are internal and allowed.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const files = [...readdirSync(new URL('js/', root)).filter(f => f.endsWith('.js')).map(f => 'js/' + f), 'index.html', 'README.md', 'tests/fixtures/agreement-sample.md'];

test('no user-facing "Vendor Fee" wording', () => {
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(f, root), 'utf8'), /vendor fee/i, f + ' still says "Vendor Fee"');
});
test('the booking form, tables and CSV headers say "Booking Fee"', () => {
  const app = readFileSync(new URL('js/app.js', root), 'utf8');
  assert.match(app, /Booking Fee, ex GST/);
  assert.match(app, /<th>Booking Fee \(ex GST\)<\/th>/);
  assert.match(app, /'Booking Fee ex GST'/);
  assert.doesNotMatch(app, /Price paid, ex GST|<th>Price \(ex GST\)<\/th>|'Price ex GST'/);
});

test('index.html cache-busting ?v= matches the portal version (bump both on every deploy)', () => {
  const v = /version:\s*'v([\d.]+)'/.exec(readFileSync(new URL('js/config.js', root), 'utf8'))[1];
  const html = readFileSync(new URL('index.html', root), 'utf8');
  const links = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(links.length >= 5, 'expected the local css/js links');
  for (const l of links) assert.ok(l.endsWith('?v=' + v), l + ' should end with ?v=' + v);
});

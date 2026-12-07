// The portal follows the final agreement: no "late" anywhere, a booked date and 6-month window flag, referral lines with plan and amount ex GST,
// SC uploads its own invoice, and the payment due date depends on when UV receives it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const app = readFileSync(new URL('js/app.js', root), 'utf8');
const demo = readFileSync(new URL('js/demo.js', root), 'utf8');

test('nothing is ever shown as late', () => {
  assert.doesNotMatch(app, /\.late\b|\(late\)|confirmed late|chip">late/);
  assert.doesNotMatch(demo, /\blate:/);
});
test('a new booking asks for the date the couple booked and passes it on', () => {
  assert.match(app, /id="bk-bkd"/);
  assert.match(app, /p_booked: bkd/);
});
test('outside-window bookings are flagged to SC and UV and always excluded', () => {
  assert.match(app, /Booked more than 6 months after the couple’s last click/);
  assert.doesNotMatch(app, /admin_set_booking_window|bk-window|window_approved/);   // an outside-window booking is always excluded
});
test('deposits count in the Quarter SC confirms them', () => {
  assert.match(app, /Quarter in which you confirm the deposit/);
  assert.doesNotMatch(app, /Quarter the deposit is paid/);
});
test('referral lines show the plan and the amount excluding GST, never a processing fee', () => {
  assert.match(app, /plan_months/); assert.match(app, /paid_cents/);
  assert.doesNotMatch(app, /net_of_fees|processing fee|balance_transaction/i);
});
test('SC uploads its invoice and the due date follows receipt', () => {
  assert.match(app, /record_sc_invoice/); assert.match(app, /admin_mark_sc_invoice_received/);
  assert.match(app, /effective_due/); assert.match(app, /Waiting for invoice/);
});

test('on the end date the whole portal closes; the final statement is emailed because SC can no longer log in', () => {
  assert.match(app, /Your agreement has ended/);
  assert.match(app, /flags\.ended/);
  assert.match(app, /autoSendFinal/);
  assert.doesNotMatch(app, /Click List[^'`]{0,60}after the (end|agreement)/i);
});

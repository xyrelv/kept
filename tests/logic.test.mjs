import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/store.js';
import { parseQuick, suggestions } from '../js/parse.js';
import { searchSubs } from '../js/subs-db.js';

const NOW = '2026-12-14'; // Monday

function scenario() {
  const s = S.emptyState();
  Object.assign(s.settings, { onboarded: true, payAmount: 1240, payCycle: 'monthly', nextPayday: '2026-12-18', hourly: 14, trialStart: '2026-12-13' });
  const env = (name, budget, flex, kind = 'spend', target) => ({ id: name.toLowerCase().replace(/\W/g, ''), name, budget, flex, kind, target });
  s.envelopes = [env('Rent', 900, false), env('Groceries', 400, true), env('Eating out', 120, true), env('Transport', 90, true),
    env('Fun', 150, true), env('Subscriptions', 40, false), env('Laptop fund', 200, false, 'goal', 1200)];
  const tx = (envelopeId, amount, date, note = '') => S.addTransaction(s, { envelopeId, amount, date, note });
  tx('rent', 900, '2026-11-20', 'Rent'); tx('groceries', 188, '2026-12-01'); tx('eatingout', 102, '2026-12-05');
  tx('transport', 26, '2026-12-02'); tx('fun', 105, '2026-12-10');
  s.contributions.push({ id: 'c1', goalId: 'laptopfund', amount: 640, date: '2026-11-18' });
  return s;
}

test('period runs from last payday to next payday', () => {
  assert.deepEqual(S.period(scenario(), NOW), { start: '2026-11-18', end: '2026-12-18' });
});

test('envelope left / available', () => {
  const s = scenario();
  const fun = S.envelopeStatus(s, s.envelopes.find((e) => e.id === 'fun'), NOW);
  assert.equal(fun.left, 45); assert.equal(fun.available, 45);
  const goal = S.envelopeStatus(s, s.envelopes.find((e) => e.id === 'laptopfund'), NOW);
  assert.equal(goal.saved, 640); assert.ok(Math.abs(goal.pct - 0.5333) < 0.001);
});

test('afford $89 from Fun: wait until Friday, spare $61, can move $44 from Groceries', () => {
  const s = scenario();
  const r = S.afford(s, 89, 'fun', NOW);
  assert.equal(r.verdict, 'wait');
  assert.match(r.titleAccent, /Friday/);
  assert.match(r.detail, /\$44 short/); assert.match(r.detail, /\$61 to spare/);
  assert.equal(r.move.from.id, 'groceries'); assert.equal(r.move.amount, 44);
  assert.equal(r.hours, '6h 21m');
});

test('afford small item: yes', () => {
  assert.equal(S.afford(scenario(), 20, 'fun', NOW).verdict, 'yes');
});

test('afford huge item: no', () => {
  assert.equal(S.afford(scenario(), 2000, 'fun', NOW).verdict, 'no');
});

test('plans reserve money and reduce safe-to-spend', () => {
  const s = scenario();
  const before = S.safeToSpend(s, NOW);
  s.plans.push({ id: 'p1', name: 'Night out', date: '2026-12-16', budget: 30, envelopeId: 'fun', status: 'planned', askAfter: true });
  const after = S.safeToSpend(s, NOW);
  assert.equal(before.spendable - after.spendable, 30);
  assert.equal(after.days, 4);
});

test('subscriptions reduce availability and auto-log when due', () => {
  const s = scenario();
  s.subscriptions.push({ id: 'sp', name: 'Spotify', amount: 11.99, cycle: 'monthly', next: '2026-12-15', envelopeId: 'subscriptions' });
  const st = S.envelopeStatus(s, s.envelopes.find((e) => e.id === 'subscriptions'), NOW);
  assert.equal(st.bills, 11.99);
  const ev = S.processDue(s, '2026-12-15');
  assert.equal(ev.filter((e) => e.type === 'sub').length, 1);
  assert.equal(s.subscriptions[0].next, '2027-01-15');
  assert.ok(s.transactions.some((t) => t.note === 'Spotify' && t.date === '2026-12-15'));
});

test('payday rolls period, logs income, funds goals', () => {
  const s = scenario();
  S.processDue(s, '2026-12-18');
  assert.equal(s.settings.nextPayday, '2027-01-18');
  assert.equal(S.envelopeStatus(s, s.envelopes.find((e) => e.id === 'fun'), '2026-12-18').left, 150);
  assert.equal(S.envelopeStatus(s, s.envelopes.find((e) => e.id === 'laptopfund'), '2026-12-18').saved, 840);
});

test('complete plan with split', () => {
  const s = scenario();
  s.plans.push({ id: 'p1', name: 'Night out', date: '2026-12-12', budget: 60, envelopeId: 'fun', status: 'planned', askAfter: true });
  assert.equal(S.pendingFollowUps(s, NOW).length, 1);
  const r = S.completePlan(s, 'p1', { total: 184, people: ['Ola', 'Kuba', 'Maja'] });
  assert.equal(r.share, 46); assert.equal(r.back, 14);
  assert.equal(S.owedToYou(s), 138);
  assert.equal(S.pendingFollowUps(s, NOW).length, 0);
});

test('wait list skip moves money to goal', () => {
  const s = scenario();
  const it = S.addToWaitlist(s, { name: 'Headphones', price: 40, envelopeId: 'fun' });
  S.decideWait(s, it.id, 'skip', 'laptopfund', NOW);
  assert.equal(S.envelopeStatus(s, s.envelopes.find((e) => e.id === 'fun'), NOW).left, 5);
  assert.equal(S.envelopeStatus(s, s.envelopes.find((e) => e.id === 'laptopfund'), NOW).saved, 680);
});

test('free plan limits', () => {
  const s = scenario(); s.settings.trialStart = '2026-11-01';
  assert.equal(S.isPro(s, NOW), false);
  assert.equal(S.canCheck(s, NOW), true); S.recordCheck(s, NOW); assert.equal(S.canCheck(s, NOW), false);
  s.settings.trialStart = NOW; assert.equal(S.trialDaysLeft(s, NOW), 7); assert.equal(S.isPro(s, NOW), true);
});

test('forecast finds lowest point before payday', () => {
  const f = S.forecast(scenario(), NOW);
  assert.equal(f.points.length, 15);
  assert.ok(f.low.date < '2026-12-18');
});

test('recap', () => {
  const s = scenario();
  s.transactions.push({ id: 'i', type: 'income', amount: 1240, date: '2026-12-01', note: 'Pay' });
  const r = S.recap(s, '2026-12');
  assert.equal(r.income, 1240); assert.equal(r.top, 'Groceries'); assert.equal(r.nDays, 31);
});

test('parser', () => {
  const s = scenario();
  let p = parseQuick('uber 12 yesterday', s, NOW);
  assert.equal(p.amount, 12); assert.equal(p.date, '2026-12-13'); assert.equal(p.envelopeId, 'transport'); assert.equal(p.note, 'Uber');
  p = parseQuick('coffee 4,50', s, NOW); assert.equal(p.amount, 4.5); assert.equal(p.envelopeId, 'eatingout');
  p = parseQuick('+500 salary', s, NOW); assert.equal(p.type, 'income'); assert.equal(p.amount, 500);
  p = parseQuick('lunch 9 fri', s, NOW); assert.equal(p.date, '2026-12-11');
  p = parseQuick('fries 3', s, NOW); assert.equal(p.date, NOW); assert.equal(p.note, 'Fries');
  p = parseQuick('weekly shop 62.30 groceries', s, NOW); assert.equal(p.envelopeId, 'groceries'); assert.equal(p.amount, 62.3);
  p = parseQuick('wedding gift 50 2 days ago', s, NOW); assert.equal(p.date, '2026-12-12'); assert.equal(p.envelopeId, 'fun');
});

test('suggestions fall back to defaults and learn', () => {
  const s = scenario();
  assert.equal(suggestions(s, new Date(2026, 11, 14, 9)).length, 3);
  for (let i = 0; i < 3; i++) S.addTransaction(s, { amount: 3.2, envelopeId: 'eatingout', note: 'Flat white', date: '2026-12-1' + i, time: 9 });
  assert.equal(suggestions(s, new Date(2026, 11, 14, 9))[0].note, 'Flat white');
});

test('subs search', () => {
  assert.ok(searchSubs('netf').every((x) => x.name.startsWith('Netflix')));
  assert.ok(searchSubs('student').length >= 2);
});

test('money formatting', () => {
  const s = scenario();
  assert.equal(S.money(s, 1240), '$1,240'); assert.equal(S.money(s, 4.5), '$4.50'); assert.equal(S.money(s, -44), '−$44');
  s.settings.currency = 'zł'; s.settings.currencyAfter = true; assert.equal(S.money(s, 12), '12 zł');
});

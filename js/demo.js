// Example data so people can try Kept (and for screenshots). Dates are relative to today.
import { addDays, addMonths, today as todayISO } from './dates.js';
import { emptyState, uid } from './store.js';

export function demoState(now = todayISO()) {
  const s = emptyState();
  const payday = addDays(now, 4);
  Object.assign(s.settings, { onboarded: true, currency: '$', payAmount: 1240, payCycle: 'monthly', nextPayday: payday, hourly: 14, trialStart: addDays(now, -1), demo: true });
  const E = (name, budget, flex, kind = 'spend', target) => ({ id: uid(), name, budget, flex, kind, target });
  const rent = E('Rent', 900, false), groc = E('Groceries', 400, true), eat = E('Eating out', 120, true), trans = E('Transport', 90, true),
    fun = E('Fun', 150, true), subs = E('Subscriptions', 40, false), laptop = E('Laptop fund', 200, false, 'goal', 1200);
  s.envelopes = [rent, groc, eat, trans, fun, subs, laptop];
  const start = addMonths(payday, -1);
  const tx = (env, amount, d, note, time = 13) => s.transactions.push({ id: uid(), type: 'expense', amount, envelopeId: env.id, note, date: addDays(start, d), time });
  tx(rent, 900, 2, 'Rent');
  [[1, 46.2], [7, 51.8], [12, 44.6], [17, 45.4]].forEach(([d, a]) => tx(groc, a, d, 'Weekly shop', 17));
  [[3, 4.5], [5, 4.5], [8, 4.5], [10, 4.5], [14, 4.5], [18, 4.5], [21, 4.5], [24, 4.5]].forEach(([d, a]) => tx(eat, a, d, 'Coffee', 9));
  tx(eat, 34, 11, 'Pizza with Ola', 20); tx(eat, 32, 20, 'Sushi', 19);
  [[2, 9], [6, 4.5], [9, 12.5]].forEach(([d, a]) => tx(trans, a, d, d === 9 ? 'Uber' : 'Bus ticket', 8));
  tx(fun, 60, 6, 'Concert tickets', 18); tx(fun, 45, 15, 'Club night', 23);
  s.transactions.push({ id: uid(), type: 'income', amount: 1240, envelopeId: null, note: 'Payday', date: start, auto: true });
  // last month, for the recap
  const prev = addMonths(start, -1);
  s.transactions.push({ id: uid(), type: 'income', amount: 1240, envelopeId: null, note: 'Payday', date: prev, auto: true });
  [[1, 900, rent, 'Rent'], [3, 58, groc, 'Weekly shop'], [9, 61, groc, 'Weekly shop'], [16, 55, groc, 'Weekly shop'], [23, 49, groc, 'Weekly shop'],
    [5, 28, eat, 'Burger'], [12, 9, trans, 'Bus ticket'], [19, 40, fun, 'Cinema']].forEach(([d, a, e, n]) => s.transactions.push({ id: uid(), type: 'expense', amount: a, envelopeId: e.id, note: n, date: addDays(prev, d) }));
  s.contributions.push({ id: uid(), goalId: laptop.id, amount: 440, date: prev, note: 'Payday' }, { id: uid(), goalId: laptop.id, amount: 200, date: start, note: 'Payday' });
  s.subscriptions = [
    { id: uid(), name: 'Spotify Premium Student', amount: 5.99, cycle: 'monthly', next: addDays(now, 1), envelopeId: subs.id },
    { id: uid(), name: 'iCloud+ 200 GB', amount: 2.99, cycle: 'monthly', next: addDays(now, 7), envelopeId: subs.id },
    { id: uid(), name: 'Gym membership', amount: 29, cycle: 'monthly', next: addDays(now, 19), envelopeId: rent.id },
    { id: uid(), name: 'Duolingo Super', amount: 12.99, cycle: 'monthly', next: addDays(now, 2), trialEnd: addDays(now, 2), envelopeId: subs.id },
  ];
  s.plans = [
    { id: uid(), name: "Ola's birthday drinks", type: 'Birthday', date: addDays(now, -2), budget: 60, envelopeId: fun.id, askAfter: true, splitWith: ['Ola', 'Kuba', 'Maja'], status: 'planned' },
    { id: uid(), name: 'Night out with uni friends', type: 'Night out', date: addDays(payday, 1), budget: 60, envelopeId: fun.id, askAfter: true, splitWith: [], status: 'planned' },
  ];
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  s.waitlist = [
    { id: uid(), name: 'Wireless headphones', price: 149, envelopeId: fun.id, added: ago(80), until: ago(8), status: 'waiting' },
    { id: uid(), name: 'Running sneakers', price: 89, envelopeId: fun.id, added: ago(24), until: ago(-48), status: 'waiting' },
    { id: uid(), name: 'Denim jacket', price: 120, envelopeId: fun.id, added: ago(24 * 20), until: ago(24 * 17), status: 'skipped', decided: addDays(start, -5) },
  ];
  return s;
}

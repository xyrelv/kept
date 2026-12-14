// Kept — state, persistence and money logic. Pure functions where possible so they can be tested in Node.
import { today, addDays, diffDays, addCycle, fromISO, monthKey, monthStart, daysInMonth, toISO } from './dates.js';

export const STORAGE_KEY = 'kept.v1';
export const TRIAL_DAYS = 7;
export const FREE = { checksPerMonth: 1, plansPerMonth: 2, subscriptions: 5 };

export const uid = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
const r2 = (n) => Math.round(n * 100) / 100;

export function emptyState() {
  return {
    v: 1,
    settings: {
      onboarded: false,
      currency: '$', currencyAfter: false,
      payAmount: 0, payCycle: 'monthly', nextPayday: null,
      hourly: 0,
      trialStart: null, licenseKey: null,
      pinHash: null,
    },
    envelopes: [],     // {id, name, budget, kind:'spend'|'goal', flex:boolean, target?}
    transactions: [],  // {id, type:'expense'|'income', amount, envelopeId, note, date}
    moves: [],         // {id, from, to, amount, date, note}
    contributions: [], // {id, goalId, amount, date, note}
    subscriptions: [], // {id, name, amount, cycle, next, envelopeId, trialEnd?}
    plans: [],         // {id, name, type, date, budget, envelopeId, askAfter, splitWith:[names], status, actual, share, owed:[{name, amount, paid}]}
    waitlist: [],      // {id, name, price, envelopeId, added, until, status:'waiting'|'bought'|'skipped', decided?}
    checks: {},        // {'YYYY-MM': count}
  };
}

// ---------- persistence ----------
export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const s = JSON.parse(raw);
    const base = emptyState();
    return { ...base, ...s, settings: { ...base.settings, ...(s.settings || {}) } };
  } catch { return emptyState(); }
}
export function save(state, storage = globalThis.localStorage) {
  storage?.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ---------- formatting ----------
export function money(state, n, { sign = false, cents = 'auto' } = {}) {
  const neg = n < 0; const a = Math.abs(n);
  const showCents = cents === true || (cents === 'auto' && Math.round(a * 100) % 100 !== 0);
  const body = a.toLocaleString('en-US', { minimumFractionDigits: showCents ? 2 : 0, maximumFractionDigits: showCents ? 2 : 0 });
  const { currency, currencyAfter } = state.settings;
  const withCur = currencyAfter ? `${body} ${currency}` : `${currency}${body}`;
  return (neg ? '−' : sign ? '+' : '') + withCur;
}
export function workTime(state, amount) {
  const h = state.settings.hourly;
  if (!h || h <= 0) return null;
  const mins = Math.round((amount / h) * 60);
  const hh = Math.floor(mins / 60), mm = mins % 60;
  return hh ? `${hh}h ${mm}m` : `${mm}m`;
}

// ---------- pro / trial ----------
export function trialDaysLeft(state, now = today()) {
  if (!state.settings.trialStart) return 0;
  return Math.max(0, TRIAL_DAYS - diffDays(state.settings.trialStart, now));
}
export function isPro(state, now = today()) {
  return !!state.settings.licenseKey || trialDaysLeft(state, now) > 0;
}

// ---------- pay periods ----------
export function period(state, now = today()) {
  const next = state.settings.nextPayday;
  if (!next) return { start: monthStart(now), end: addDays(addCycle(monthStart(now), 'monthly'), 0) };
  return { start: addCycle(next, state.settings.payCycle, -1), end: next }; // [start, end)
}
const inRange = (d, a, b) => d >= a && d < b;

// Roll paydays forward, add goal contributions, auto-log due subscriptions. Mutates state; returns list of events.
export function processDue(state, now = today()) {
  const events = [];
  const s = state.settings;
  if (s.nextPayday) {
    let guard = 0;
    while (s.nextPayday <= now && guard++ < 60) {
      const pd = s.nextPayday;
      for (const g of state.envelopes.filter((e) => e.kind === 'goal' && e.budget > 0)) {
        state.contributions.push({ id: uid(), goalId: g.id, amount: g.budget, date: pd, note: 'Payday' });
      }
      if (s.payAmount > 0) state.transactions.push({ id: uid(), type: 'income', amount: s.payAmount, envelopeId: null, note: 'Payday', date: pd, auto: true });
      events.push({ type: 'payday', date: pd });
      s.nextPayday = addCycle(pd, s.payCycle);
    }
  }
  for (const sub of state.subscriptions) {
    let guard = 0;
    while (sub.next && sub.next <= now && guard++ < 60) {
      state.transactions.push({ id: uid(), type: 'expense', amount: sub.amount, envelopeId: sub.envelopeId, note: sub.name, date: sub.next, auto: true, subId: sub.id });
      events.push({ type: 'sub', name: sub.name, date: sub.next });
      sub.next = addCycle(sub.next, sub.cycle);
    }
  }
  return events;
}

// ---------- envelope math ----------
export function spentIn(state, envId, a, b) {
  return r2(state.transactions.filter((t) => t.type === 'expense' && t.envelopeId === envId && inRange(t.date, a, b)).reduce((x, t) => x + t.amount, 0));
}
function movesNet(state, envId, a, b) {
  let n = 0;
  for (const m of state.moves) {
    if (!inRange(m.date, a, b)) continue;
    if (m.to === envId) n += m.amount;
    if (m.from === envId) n -= m.amount;
  }
  return n;
}
export function reservedIn(state, envId, a, b) {
  return r2(state.plans.filter((p) => p.status === 'planned' && p.envelopeId === envId && inRange(p.date, a, b)).reduce((x, p) => x + p.budget, 0));
}
export function billsDueIn(state, envId, a, b) {
  let total = 0;
  for (const sub of state.subscriptions) {
    if (envId && sub.envelopeId !== envId) continue;
    let d = sub.next, guard = 0;
    while (d && d < b && guard++ < 60) { if (d >= a) total += sub.amount; d = addCycle(d, sub.cycle); }
  }
  return r2(total);
}

export function envelopeStatus(state, env, now = today()) {
  if (env.kind === 'goal') {
    const saved = r2(state.contributions.filter((c) => c.goalId === env.id).reduce((x, c) => x + c.amount, 0)
      + state.moves.filter((m) => m.to === env.id && m.date <= now).reduce((x, m) => x + m.amount, 0)
      - state.moves.filter((m) => m.from === env.id && m.date <= now).reduce((x, m) => x + m.amount, 0));
    return { saved, target: env.target || 0, pct: env.target ? Math.min(1, saved / env.target) : 0 };
  }
  const { start, end } = period(state, now);
  const spent = spentIn(state, env.id, start, end);
  const left = r2(env.budget - spent + movesNet(state, env.id, start, end));
  const reserved = reservedIn(state, env.id, now, end);
  const bills = billsDueIn(state, env.id, now, end);
  const available = r2(left - reserved - bills);
  return { budget: env.budget, spent, left, reserved, bills: r2(bills), available, usedPct: env.budget ? Math.min(1, Math.max(0, 1 - left / env.budget)) : 0 };
}

export function spendEnvelopes(state) { return state.envelopes.filter((e) => e.kind === 'spend'); }
export function flexEnvelopes(state) { return state.envelopes.filter((e) => e.kind === 'spend' && e.flex); }

export function safeToSpend(state, now = today()) {
  const { end } = period(state, now);
  const days = Math.max(1, diffDays(now, end));
  const spendable = r2(flexEnvelopes(state).reduce((x, e) => x + Math.max(0, envelopeStatus(state, e, now).available), 0));
  return { perDay: Math.floor(spendable / days), spendable, days, payday: end };
}

// Average daily flexible spending over the last 28 days (or null if no history)
export function avgDailyFlex(state, now = today()) {
  const ids = new Set(flexEnvelopes(state).map((e) => e.id));
  const from = addDays(now, -28);
  const tx = state.transactions.filter((t) => t.type === 'expense' && ids.has(t.envelopeId) && t.date >= from && t.date < now && !t.planId);
  if (!tx.length) return null;
  const first = tx.reduce((m, t) => (t.date < m ? t.date : m), now);
  const span = Math.max(7, diffDays(first, now));
  return tx.reduce((x, t) => x + t.amount, 0) / span;
}

// 14-day projection of flexible money (what's free to spend), at your usual daily pace.
export function forecast(state, now = today(), days = 14) {
  const flex = flexEnvelopes(state);
  let level = safeToSpend(state, now).spendable; // plans + bills this period already set aside
  const daily = avgDailyFlex(state, now) ?? safeToSpend(state, now).perDay;
  let payday = state.settings.nextPayday;
  const pts = [];
  let low = { value: Infinity, date: now };
  for (let i = 0; i <= days; i++) {
    const d = addDays(now, i);
    if (payday && d === payday) {
      const next = addCycle(payday, state.settings.payCycle);
      level = flex.reduce((x, e) => x + e.budget - reservedIn(state, e.id, payday, next) - billsDueIn(state, e.id, payday, next), 0);
      payday = next;
    }
    if (i > 0) level -= daily;
    pts.push({ date: d, value: r2(level) });
    if (level < low.value) low = { value: r2(level), date: d };
  }
  return { points: pts, low, payday: state.settings.nextPayday };
}

// ---------- actions ----------
export function addTransaction(state, t) {
  const tx = { id: uid(), type: 'expense', date: today(), note: '', envelopeId: null, ...t, amount: r2(t.amount) };
  state.transactions.push(tx); return tx;
}
export function addMove(state, from, to, amount, date = today(), note = '') {
  const m = { id: uid(), from, to, amount: r2(amount), date, note }; state.moves.push(m); return m;
}

// ---------- Can I afford it? ----------
export function chooseEnvelope(state, hintId, now = today()) {
  const flex = flexEnvelopes(state);
  if (hintId && state.envelopes.some((e) => e.id === hintId)) return state.envelopes.find((e) => e.id === hintId);
  const fun = flex.find((e) => /fun|treat|shopping|personal/i.test(e.name));
  if (fun) return fun;
  return flex.sort((a, b) => envelopeStatus(state, b, now).available - envelopeStatus(state, a, now).available)[0];
}

export function afford(state, price, envId, now = today()) {
  const env = chooseEnvelope(state, envId, now);
  const res = { price, env, hours: workTime(state, price) };
  if (!env) return { ...res, verdict: 'no', title: 'Set up an envelope first.', detail: '' };
  const st = envelopeStatus(state, env, now);
  const safe = safeToSpend(state, now);
  const { end } = period(state, now);
  const payday = state.settings.nextPayday ? end : null;
  if (st.available >= price) {
    return { ...res, verdict: 'yes', title: 'Yes, it fits.', detail: `${env.name} keeps ${money(state, st.available - price)} until payday.` };
  }
  const short = r2(price - Math.max(0, st.available));
  const donors = flexEnvelopes(state).filter((e) => e.id !== env.id)
    .map((e) => ({ e, a: envelopeStatus(state, e, now).available })).filter((x) => x.a >= short)
    .sort((x, y) => y.a - x.a);
  const nextBudget = payday ? r2(env.budget - reservedIn(state, env.id, payday, addCycle(payday, state.settings.payCycle))) : 0;
  if (payday && nextBudget >= price) {
    const out = {
      ...res, verdict: 'wait', payday,
      title: 'Not today.', titleAccent: `Yes on ${new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(fromISO(payday))}.`,
      detail: `Today you'd be ${money(state, short)} short in ${env.name}. On payday it refills to ${money(state, env.budget)}, so it fits with ${money(state, nextBudget - price)} to spare.`,
    };
    if (donors.length) out.move = { from: donors[0].e, amount: short, after: r2(donors[0].a - short) };
    return out;
  }
  if (donors.length) {
    return { ...res, verdict: 'move', move: { from: donors[0].e, amount: short, after: r2(donors[0].a - short) },
      title: `Yes, if you move ${money(state, short)}.`, detail: `${env.name} has ${money(state, Math.max(0, st.available))}. ${donors[0].e.name} can cover the rest and still keep ${money(state, donors[0].a - short)}.` };
  }
  return { ...res, verdict: 'no', title: 'Not this month.', detail: `It's more than ${env.name} can cover${safe.spendable < price ? ' and more than you have spare until payday' : ''}. Make it a goal and save up for it.` };
}

export function canCheck(state, now = today()) {
  return isPro(state, now) || (state.checks[monthKey(now)] || 0) < FREE.checksPerMonth;
}
export function recordCheck(state, now = today()) {
  const k = monthKey(now); state.checks[k] = (state.checks[k] || 0) + 1;
}
export function plansThisMonth(state, now = today()) {
  return state.plans.filter((p) => monthKey(p.date) === monthKey(now)).length;
}

// ---------- wait list ----------
export function addToWaitlist(state, { name, price, envelopeId, until }, now = new Date()) {
  const item = { id: uid(), name, price: r2(price), envelopeId, added: now.toISOString(), until: until || new Date(now.getTime() + 72 * 3600e3).toISOString(), status: 'waiting' };
  state.waitlist.push(item); return item;
}
export function decideWait(state, id, choice, goalId, now = today()) {
  const it = state.waitlist.find((w) => w.id === id); if (!it) return;
  it.status = choice === 'buy' ? 'bought' : 'skipped'; it.decided = now;
  if (choice === 'buy') addTransaction(state, { amount: it.price, envelopeId: it.envelopeId, note: it.name, date: now });
  if (choice === 'skip' && goalId) {
    const st = envelopeStatus(state, state.envelopes.find((e) => e.id === it.envelopeId) || { kind: 'spend', budget: 0, id: null }, now);
    const date = st.available >= it.price ? now : (state.settings.nextPayday || now);
    addMove(state, it.envelopeId, goalId, it.price, date, `Skipped: ${it.name}`);
  }
}

// ---------- plans & splits ----------
export function completePlan(state, planId, { total, people = [], youPaid = true, actualShare }) {
  const p = state.plans.find((x) => x.id === planId); if (!p) return;
  const n = people.length + 1;
  const share = actualShare != null ? r2(actualShare) : r2(total / n);
  p.status = 'done'; p.actual = r2(total); p.share = share;
  p.owed = youPaid ? people.map((name) => ({ name, amount: share, paid: false })) : [];
  addTransaction(state, { amount: share, envelopeId: p.envelopeId, note: p.name, date: p.date, planId: p.id });
  return { share, back: r2(p.budget - share) };
}
export function owedToYou(state) {
  return r2(state.plans.flatMap((p) => p.owed || []).filter((o) => !o.paid).reduce((x, o) => x + o.amount, 0));
}
export function pendingFollowUps(state, now = today()) {
  return state.plans.filter((p) => p.status === 'planned' && p.askAfter !== false && p.date < now);
}

// ---------- subscriptions ----------
export function subYearly(sub) {
  return sub.cycle === 'yearly' ? sub.amount : sub.cycle === 'weekly' ? sub.amount * 52 : sub.amount * 12;
}
export function subsTotals(state) {
  const y = state.subscriptions.reduce((x, s) => x + subYearly(s), 0);
  return { monthly: r2(y / 12), yearly: Math.round(y) };
}

// ---------- monthly recap ----------
export function recap(state, month) { // month: 'YYYY-MM'
  const start = month + '-01';
  const nDays = daysInMonth(start);
  const end = toISO(new Date(fromISO(start).getFullYear(), fromISO(start).getMonth() + 1, 1));
  const tx = state.transactions.filter((t) => t.date >= start && t.date < end);
  const income = tx.filter((t) => t.type === 'income').reduce((x, t) => x + t.amount, 0);
  const expenses = tx.filter((t) => t.type === 'expense').reduce((x, t) => x + t.amount, 0);
  const flexIds = new Set(flexEnvelopes(state).map((e) => e.id));
  const flexBudget = flexEnvelopes(state).reduce((x, e) => x + e.budget, 0);
  const cycleDays = state.settings.payCycle === 'weekly' ? 7 : state.settings.payCycle === 'biweekly' ? 14 : 30;
  const dailyAllowance = flexBudget / cycleDays;
  let under = 0;
  for (let i = 0; i < nDays; i++) {
    const d = addDays(start, i);
    const s = tx.filter((t) => t.type === 'expense' && t.date === d && flexIds.has(t.envelopeId)).reduce((x, t) => x + t.amount, 0);
    if (s <= dailyAllowance) under++;
  }
  const byEnv = {};
  for (const t of tx.filter((t) => t.type === 'expense' && flexIds.has(t.envelopeId))) byEnv[t.envelopeId] = (byEnv[t.envelopeId] || 0) + t.amount;
  const topId = Object.entries(byEnv).sort((a, b) => b[1] - a[1])[0]?.[0];
  const skipped = state.waitlist.filter((w) => w.status === 'skipped' && w.decided && monthKey(w.decided) === month);
  // saved = what went into goals this month (payday contributions + money moved into a goal)
  const goalIds = new Set(state.envelopes.filter((e) => e.kind === 'goal').map((e) => e.id));
  const saved = state.contributions.filter((c) => c.date >= start && c.date < end).reduce((x, c) => x + c.amount, 0)
    + state.moves.filter((m) => m.date >= start && m.date < end && goalIds.has(m.to) && !goalIds.has(m.from)).reduce((x, m) => x + m.amount, 0);
  const savedPct = income > 0 ? Math.round((saved / income) * 100) : null;
  return {
    month, nDays, under, income: r2(income), expenses: r2(expenses), saved: r2(saved), savedPct,
    skipped: skipped.length, skippedAmount: r2(skipped.reduce((x, w) => x + w.price, 0)),
    top: state.envelopes.find((e) => e.id === topId)?.name || null, txCount: tx.length,
  };
}

// ---------- onboarding defaults ----------
export function defaultEnvelopes(pay) {
  const p = pay || 2000;
  const pct = (x) => Math.round((p * x) / 5) * 5;
  return [
    { id: uid(), name: 'Rent & bills', budget: pct(0.40), kind: 'spend', flex: false },
    { id: uid(), name: 'Groceries', budget: pct(0.15), kind: 'spend', flex: true },
    { id: uid(), name: 'Eating out', budget: pct(0.06), kind: 'spend', flex: true },
    { id: uid(), name: 'Transport', budget: pct(0.05), kind: 'spend', flex: true },
    { id: uid(), name: 'Fun', budget: pct(0.08), kind: 'spend', flex: true },
    { id: uid(), name: 'Subscriptions', budget: pct(0.03), kind: 'spend', flex: false },
    { id: uid(), name: 'Savings goal', budget: pct(0.10), kind: 'goal', flex: false, target: pct(1) },
  ];
}

// ---------- export ----------
export function toCSV(state) {
  const env = Object.fromEntries(state.envelopes.map((e) => [e.id, e.name]));
  const rows = [['date', 'type', 'amount', 'envelope', 'note']];
  for (const t of [...state.transactions].sort((a, b) => a.date.localeCompare(b.date))) {
    rows.push([t.date, t.type, t.amount.toFixed(2), env[t.envelopeId] || '', t.note || '']);
  }
  return rows.map((r) => r.map((c) => /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n');
}

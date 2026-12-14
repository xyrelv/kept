// Kept — UI. Vanilla JS, no build step. Data stays in localStorage on this device.
import * as S from './store.js';
import * as D from './dates.js';
import { parseQuick, suggestions } from './parse.js';
import { searchSubs } from './subs-db.js';
import { demoState } from './demo.js';

const CHECKOUT_URL = ''; // Lemon Squeezy checkout link — set at launch
const VERSION = '0.1.0';

let state = S.load();
const ui = {
  tab: 'home', sheet: null, onb: 0, onbData: null, unlocked: false, pin: '',
  cal: { month: D.monthStart(D.today()), sel: D.today() },
  afford: { text: '', envId: '', result: null }, subq: '', toast: null,
};

// ---------- helpers ----------
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (n, o) => S.money(state, n, o);
const T = () => D.today();
const envById = (id) => state.envelopes.find((e) => e.id === id);
const pro = () => S.isPro(state);
function commit() { S.save(state); render(); }

const I = {
  back: '<path d="m15 18-6-6 6-6"/>', next: '<path d="m9 18 6-6-6-6"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', home: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  cal: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  q: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.5v.01"/>',
  repeat: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', hour: '<path d="M6 2h12M6 22h12M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10"/>',
  swap: '<path d="M7 7h10l-3-3M17 17H7l3 3"/>', check: '<path d="m5 12 5 5 9-10"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 1.8 6 5.5"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-1.1.9-2 2-2h2.3A5.6 5.6 0 0 0 22 10c0-4.4-4.5-8-10-8z"/>',
  del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
};
const ic = (name, { size = 20, color = 'currentColor', sw = 2 } = {}) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${I[name]}</svg>`;
const toggle = (on, act, extra = '') => `<button class="toggle" role="switch" aria-checked="${!!on}" data-act="${act}" ${extra}></button>`;

// ---------- render ----------
function render() {
  const app = document.getElementById('app');
  if (state.settings.pinHash && !ui.unlocked) { app.innerHTML = lockScreen(); return; }
  if (!state.settings.onboarded) { app.innerHTML = onboarding(); focusAuto(); return; }
  const screen = { home, calendar, afford, subs }[ui.tab]();
  app.innerHTML = screen + dock() + (ui.sheet ? sheetWrap() : '') + toastHtml();
  focusAuto();
}
function focusAuto() { const el = document.querySelector('[data-autofocus]'); if (el && document.activeElement !== el) { el.focus(); if (el.value && el.type === 'text') el.setSelectionRange(el.value.length, el.value.length); } }

function dock() {
  const tabs = [['home', 'Home', 'home'], ['calendar', 'Calendar', 'cal'], ['afford', 'Afford it?', 'q'], ['subs', 'Subscriptions', 'repeat']];
  return `<nav class="dock" aria-label="Main">
    ${ui.tab === 'home' ? `<button class="quickbar" data-act="openQuick"><span>coffee 4.50…</span><span class="iconbtn" style="background:var(--paper)">${ic('plus', { sw: 2.4 })}</span></button>` : ''}
    <div class="tabbar">${tabs.map(([k, l, i]) => `<button class="tab" data-act="tab" data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ic(i)}${l}</button>`).join('')}</div>
  </nav>`;
}

function toastHtml() {
  if (!ui.toast) return '';
  return `<div class="toast" role="status"><span>${h(ui.toast.text)}</span>${ui.toast.undo ? '<button data-act="undo">Undo</button>' : ''}</div>`;
}
let toastTimer;
function toast(text, undo) {
  ui.toast = { text, undo }; clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = null; document.querySelector('.toast')?.remove(); }, undo ? 5000 : 2600);
}

// ---------- home ----------
function sparkline(points) {
  if (!points.length) return '';
  const vals = points.map((p) => p.value); const max = Math.max(...vals, 1); const min = Math.min(...vals, 0);
  const W = 300, H = 48, pad = 5;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * W, pad + (1 - (p.value - min) / (max - min || 1)) * (H - 2 * pad)]);
  const lowI = vals.indexOf(Math.min(...vals)); const payI = points.findIndex((p) => p.date === state.settings.nextPayday);
  return `<svg role="img" aria-label="Money left over the next two weeks" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" style="overflow:visible">
    <polyline fill="none" stroke="#C6F432" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" points="${xy.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}"/>
    <circle cx="${xy[lowI][0]}" cy="${xy[lowI][1]}" r="4" fill="#E8622F"/>${payI >= 0 ? `<circle cx="${xy[payI][0]}" cy="${xy[payI][1]}" r="4" fill="#C6F432"/>` : ''}</svg>`;
}

function envRow(e) {
  if (e.kind === 'goal') {
    const g = S.envelopeStatus(state, e);
    return `<button class="item" data-act="openEnv" data-id="${e.id}"><div class="grow col" style="gap:6px">
      <div class="between"><b>${h(e.name)}</b><span><b>${$(g.saved)}</b> <span class="muted">of ${$(g.target)}</span></span></div>
      <div class="bar ink"><i style="width:${Math.round(g.pct * 100)}%"></i></div></div></button>`;
  }
  const st = S.envelopeStatus(state, e);
  const paid = !e.flex && st.left <= 0.5 && st.left >= -0.5 && st.spent > 0;
  const low = !paid && (st.left < 0 || (e.budget > 0 && st.left / e.budget < 0.2));
  const right = paid ? '<span class="muted">Paid</span>'
    : `<span class="${low ? 'bad' : ''}"><b>${$(st.left)}</b> ${low ? 'left' : '<span class="muted">left</span>'}</span>`;
  const extra = st.reserved > 0 ? `<span class="tiny muted">${$(st.reserved)} set aside for plans</span>` : '';
  return `<button class="item" data-act="openEnv" data-id="${e.id}"><div class="grow col" style="gap:6px">
    <div class="between"><b>${h(e.name)}</b>${right}</div>
    <div class="bar ${low ? 'warn' : !e.flex ? 'full' : ''}"><i style="width:${Math.round(st.usedPct * 100)}%"></i></div>${extra}</div></button>`;
}

function home() {
  const safe = S.safeToSpend(state); const f = S.forecast(state);
  const trial = S.trialDaysLeft(state); const isLicensed = !!state.settings.licenseKey;
  const badge = isLicensed ? '<span class="pill ink">Pro</span>'
    : trial > 0 ? `<button class="pill ink" style="border:0" data-act="openPro">Pro trial · ${trial} day${trial === 1 ? '' : 's'} left</button>`
    : '<button class="pill lime" style="border:0" data-act="openPro">Get Pro</button>';
  const follow = S.pendingFollowUps(state);
  const now = new Date();
  const ready = state.waitlist.filter((w) => w.status === 'waiting' && new Date(w.until) <= now);
  const owed = S.owedToYou(state);
  const soon = state.subscriptions.filter((s) => s.next && D.diffDays(T(), s.next) <= 2 && D.diffDays(T(), s.next) >= 0).sort((a, b) => a.next.localeCompare(b.next))[0];
  const spend = S.spendEnvelopes(state).sort((a, b) => (b.flex - a.flex));
  const goals = state.envelopes.filter((e) => e.kind === 'goal');
  const prevMonth = D.monthKey(D.addMonths(D.monthStart(T()), -1));
  const hasPrev = state.transactions.some((t) => D.monthKey(t.date) === prevMonth);
  const payDay = state.settings.nextPayday;
  return `<main class="screen">
    <div class="between"><div class="wordmark">kept<i>.</i></div><div class="row">${badge}<button class="iconbtn" aria-label="Settings" data-act="openSettings">${ic('gear')}</button></div></div>
    ${state.settings.demo ? '<div class="card warnc mt12 between"><span>You\'re looking at example data.</span><button class="chip" data-act="startFresh">Start fresh</button></div>' : ''}
    <section class="card inkc mt16 col" style="gap:10px">
      <div class="muted small">Safe to spend today</div>
      <div class="big" style="font-size:52px">${$(safe.perDay, { cents: false })}</div>
      ${sparkline(f.points)}
      <div class="between small muted"><span>Lowest <b style="color:#fff">${$(Math.round(f.low.value))}</b> ${h(D.dayLabel(f.low.date, T()).toLowerCase() === 'today' ? 'today' : 'on ' + D.weekday(f.low.date))}</span>
      ${payDay ? `<span>Payday <b style="color:#fff">${h(D.dayLabel(payDay, T()))}</b>${state.settings.payAmount ? ' ' + $(state.settings.payAmount, { sign: true }) : ''}</span>` : ''}</div>
    </section>
    ${follow.map((p) => `<button class="choice lime mt12" data-act="openFollow" data-id="${p.id}">${ic('people', { size: 22 })}<span class="grow col"><b>How did ${h(D.weekday(p.date) === D.weekday(T()) ? 'it' : D.weekdayLong(p.date))} go?</b><span>${h(p.name)} · log it in one tap</span></span>${ic('next')}</button>`).join('')}
    ${ready.length ? `<button class="choice mt12" data-act="tab" data-tab="afford">${ic('hour', { size: 22 })}<span class="grow col"><b>${ready.length} wait-list item${ready.length > 1 ? 's' : ''} ready to decide</b><span class="muted">${h(ready.map((r) => r.name).join(', '))}</span></span>${ic('next')}</button>` : ''}
    ${owed > 0 ? `<button class="choice mt12" data-act="openOwed">${ic('people', { size: 22 })}<span class="grow col"><b>Friends owe you ${$(owed)}</b><span class="muted">Send a reminder</span></span>${ic('next')}</button>` : ''}
    <div class="between mt20" style="padding-bottom:8px"><h2>Envelopes</h2><button class="btn text" style="width:auto;min-height:32px;padding:0" data-act="openSettings" data-section="env">Edit</button></div>
    <section class="card">${spend.map(envRow).join('') || '<p class="muted small">No envelopes yet.</p>'}</section>
    ${goals.length ? `<section class="card mt12">${goals.map(envRow).join('')}</section>` : ''}
    ${soon ? `<div class="card pad mt12 row small muted">${ic('repeat', { size: 16 })}<span class="grow">${h(soon.name)} <b style="color:var(--ink)">${$(soon.amount)}</b> logs itself ${h(D.dayLabel(soon.next, T()).toLowerCase())}</span></div>` : ''}
    ${hasPrev ? `<button class="choice mt12" data-act="openRecap">${ic('spark', { size: 22 })}<span class="grow col"><b>Your ${D.monthName(prevMonth + '-01')} recap</b><span class="muted">See it, share it</span></span>${ic('next')}</button>` : ''}
  </main>`;
}

// ---------- calendar ----------
function paydaysInMonth(mStart) {
  const out = new Set(); const nd = state.settings.nextPayday; if (!nd) return out;
  const mEnd = D.addMonths(mStart, 1);
  let d = nd, g = 0; while (d >= mStart && g++ < 80) { if (d < mEnd) out.add(d); d = D.addCycle(d, state.settings.payCycle, -1); }
  d = nd; g = 0; while (d < mEnd && g++ < 80) { if (d >= mStart) out.add(d); d = D.addCycle(d, state.settings.payCycle); }
  return out;
}
function billsOn(dateISO) {
  const out = [];
  for (const s of state.subscriptions) { let d = s.next, g = 0; while (d && d <= dateISO && g++ < 400) { if (d === dateISO) out.push(s); d = D.addCycle(d, s.cycle); } }
  return out;
}
function calendar() {
  const m = ui.cal.month; const first = D.fromISO(m); const offset = (first.getDay() + 6) % 7; const n = D.daysInMonth(m);
  const pays = paydaysInMonth(m); const t = T();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<div></div>');
  for (let d = 1; d <= n; d++) {
    const iso = m.slice(0, 8) + D.pad(d);
    const plans = state.plans.some((p) => p.date === iso && p.status !== 'cancelled');
    const bills = iso >= t && billsOn(iso).length;
    const cls = ['day', iso < t ? 'past' : '', iso === t ? 'today' : '', iso === ui.cal.sel ? 'sel' : ''].join(' ');
    cells.push(`<button class="${cls}" data-act="calSel" data-d="${iso}" aria-label="${D.shortDate(iso)}${plans ? ', plan' : ''}${pays.has(iso) ? ', payday' : ''}">${d}<span class="m">${plans ? '<i class="plan"></i>' : ''}${pays.has(iso) ? '<i class="pay"></i>' : ''}${bills ? '<i class="bill"></i>' : ''}</span></button>`);
  }
  const sel = ui.cal.sel;
  const dayPlans = state.plans.filter((p) => p.date === sel && p.status !== 'cancelled');
  const dayBills = sel >= t ? billsOn(sel) : [];
  const dayTx = state.transactions.filter((x) => x.date === sel && !x.auto);
  const used = S.plansThisMonth(state, sel >= t ? sel : t);
  return `<main class="screen">
    <div class="between"><h1>${D.monthName(m)}${m.slice(0, 4) !== t.slice(0, 4) ? ' ' + m.slice(0, 4) : ''}</h1>
      <div class="row" style="gap:6px"><button class="iconbtn" aria-label="Previous month" data-act="calMonth" data-n="-1">${ic('back')}</button><button class="iconbtn" aria-label="Next month" data-act="calMonth" data-n="1">${ic('next')}</button></div></div>
    <div class="cal-head mt16"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>
    <div class="cal">${cells.join('')}</div>
    <div class="row tiny muted mt12" style="gap:14px"><span class="row" style="gap:6px"><i class="m"><i class="plan" style="display:block;width:14px;height:5px;border-radius:9px;background:var(--warn)"></i></i>Plans</span><span class="row" style="gap:6px"><i style="width:14px;height:5px;border-radius:9px;background:var(--olive)"></i>Payday</span><span class="row" style="gap:6px"><i style="width:5px;height:5px;border-radius:9px;background:var(--muted2)"></i>Bills</span></div>
    <div class="label mt20">${h(D.weekdayLong(sel))}, ${h(D.shortDate(sel))}</div>
    <div class="col mt8" style="gap:8px">
      ${dayPlans.map((p) => planCard(p)).join('')}
      ${pays.has(sel) ? `<div class="card pad between"><b>Payday</b><b class="ok">${state.settings.payAmount ? $(state.settings.payAmount, { sign: true }) : 'Envelopes refill'}</b></div>` : ''}
      ${dayBills.map((b) => `<div class="card pad between"><span>${h(b.name)}</span><span>−${$(b.amount)}</span></div>`).join('')}
      ${dayTx.length ? `<div class="card">${dayTx.map((x) => `<div class="item"><span class="grow">${h(x.note || envById(x.envelopeId)?.name || 'Expense')}</span><span>${x.type === 'income' ? '+' : '−'}${$(x.amount)}</span></div>`).join('')}</div>` : ''}
    </div>
    <button class="btn dashed mt12" data-act="openPlan" data-d="${sel < t ? t : sel}">${ic('plus', { sw: 2.4 })}Plan something</button>
    <p class="tiny muted" style="text-align:center">${pro() ? (S.trialDaysLeft(state) > 0 && !state.settings.licenseKey ? 'Pro trial: unlimited plans · Free: 2 a month' : 'Unlimited plans with Pro') : `Free plan: ${Math.max(0, S.FREE.plansPerMonth - used)} of ${S.FREE.plansPerMonth} plans left this month`}</p>
  </main>`;
}
function planCard(p) {
  const env = envById(p.envelopeId);
  if (p.status === 'done') return `<div class="card pad between"><span class="col"><b>${h(p.name)}</b><span class="small muted">Spent ${$(p.share)} of ${$(p.budget)} planned</span></span>${ic('check', { color: 'var(--olive)' })}</div>`;
  const past = p.date < T();
  return `<div class="card inkc col" style="gap:10px;padding:16px">
    <div class="between"><span class="col"><b style="font-size:16px">${h(p.name)}</b><span class="small muted">From ${h(env?.name || '—')} · set aside</span></span><span class="num lime" style="font-size:26px;font-weight:800">${$(p.budget)}</span></div>
    ${past ? `<button class="btn lime" style="min-height:44px;font-size:14px" data-act="openFollow" data-id="${p.id}">How did it go?</button>`
      : `<div class="between small muted"><span>${p.askAfter ? `Kept will ask how it went on ${D.weekdayLong(D.addDays(p.date, 1))}.` : ''}</span><button class="chip" style="background:var(--ink2);color:#fff;border:0" data-act="openPlan" data-id="${p.id}">Edit</button></div>`}
  </div>`;
}

// ---------- afford ----------
function afford() {
  const a = ui.afford; const r = a.result; const free = !pro();
  const left = Math.max(0, S.FREE.checksPerMonth - (state.checks[D.monthKey(T())] || 0));
  const goal = state.envelopes.find((e) => e.kind === 'goal');
  const now = new Date();
  const waiting = state.waitlist.filter((w) => w.status === 'waiting');
  const ready = waiting.filter((w) => new Date(w.until) <= now); const cooling = waiting.filter((w) => new Date(w.until) > now);
  const skippedYear = state.waitlist.filter((w) => w.status === 'skipped' && (w.decided || '').slice(0, 4) === T().slice(0, 4));
  const skippedSum = skippedYear.reduce((x, w) => x + w.price, 0);
  let options = '';
  if (r) {
    const wl = `<button class="choice${r.verdict === 'yes' ? '' : ''}" data-act="waitAdd" data-mode="72">${ic('hour', { size: 22 })}<span class="grow col"><b>Put it on my Wait list</b><span class="muted">Decide in 72 hours, guilt-free</span></span></button>`;
    const skip = goal ? `<button class="btn ghost" data-act="affordSkip">Skip it, add ${$(r.price)} to ${h(goal.name)}${r.verdict === 'wait' || r.verdict === 'no' ? ' on payday' : ''}</button>` : '';
    const buy = (label, sub, lime) => `<button class="choice${lime ? ' lime' : ''}" data-act="affordBuy">${ic('check', { size: 22 })}<span class="grow col"><b>${label}</b><span${lime ? '' : ' class="muted"'}>${sub}</span></span></button>`;
    const move = r.move ? `<button class="choice${r.verdict === 'move' ? ' lime' : ''}" data-act="affordMove">${ic('swap', { size: 22 })}<span class="grow col"><b>Buy now, move ${$(r.move.amount)} from ${h(r.move.from.name)}</b><span${r.verdict === 'move' ? '' : ' class="muted"'}>${h(r.move.from.name)} keeps ${$(r.move.after)}</span></span></button>` : '';
    if (r.verdict === 'yes') options = buy('Buy it', `Log ${$(r.price)} from ${h(r.env.name)}`, true) + wl + skip;
    if (r.verdict === 'wait') options = `<button class="choice lime" data-act="waitAdd" data-mode="payday">${ic('hour', { size: 22 })}<span class="grow col"><b>Remind me on ${D.weekdayLong(r.payday)}</b><span>It goes on your Wait list until payday</span></span></button>` + move + skip;
    if (r.verdict === 'move') options = move + wl + skip;
    if (r.verdict === 'no') options = `<button class="choice lime" data-act="affordGoal">${ic('spark', { size: 22 })}<span class="grow col"><b>Make it a savings goal</b><span>Kept adds a little every payday</span></span></button>` + wl;
  }
  return `<main class="screen">
    <h1>Can I afford it?</h1>
    <p class="small muted" style="margin:4px 0 0">${free ? (left ? 'Free plan: 1 check a month. This one is on us.' : 'You\'ve used this month\'s free check.') : 'A straight answer before you pay.'}</p>
    <div class="inputwrap mt16"><label class="sr" for="af">What do you want to buy?</label>
      <input id="af" placeholder="sneakers 89" value="${h(a.text)}" data-bind="afford.text" data-live="afford" enterkeyhint="go" autocomplete="off"></div>
    <div id="afford-preview">${affordPreview()}</div>
    <button class="btn ink mt12" data-act="check">Check</button>
    ${r ? `<section class="card inkc mt16 col" style="gap:12px">
      <div class="h1" style="font-size:28px;line-height:1.1">${h(r.title)}${r.titleAccent ? ` <span class="lime">${h(r.titleAccent)}</span>` : ''}</div>
      <div class="small" style="line-height:1.5;color:var(--soft2)">${h(r.detail)}</div>
      ${r.hours ? `<div class="row" style="background:var(--ink2);border-radius:16px;padding:12px 14px">${ic('clock', { color: '#C6F432', size: 22 })}<span class="small">That's <b class="lime">${r.hours}</b> of your work</span></div>` : ''}
    </section>
    <div class="label mt16">What do you want to do?</div><div class="col mt8" style="gap:8px">${options}</div>` : ''}
    ${skippedSum > 0 ? `<section class="card limec mt24 col" style="gap:4px"><b class="small">Not bought this year</b><span class="big" style="font-size:40px;letter-spacing:-1.5px">${$(skippedSum)}</span><span class="small">${skippedYear.length} thing${skippedYear.length > 1 ? 's' : ''} you decided you didn't need</span></section>` : ''}
    ${ready.length ? `<div class="label mt20">Ready to decide</div>${ready.map((w) => `<section class="card pad mt8 col" style="gap:12px">
      <div class="between"><span class="col"><b style="font-size:16px">${h(w.name)}</b><span class="small muted">Added ${h(D.shortDate(w.added.slice(0, 10)))}${S.workTime(state, w.price) ? ' · ' + S.workTime(state, w.price) + ' of work' : ''}</span></span><span class="num" style="font-size:20px">${$(w.price)}</span></div>
      <b class="small">Do you still want it?</b>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn ghost" style="min-height:46px" data-act="waitDecide" data-id="${w.id}" data-c="buy">Yes, buy it</button><button class="btn ink" style="min-height:46px;font-size:14px" data-act="waitDecide" data-id="${w.id}" data-c="skip">Skip, save ${$(w.price)}</button></div></section>`).join('')}` : ''}
    ${cooling.length ? `<div class="label mt20">Cooling off</div><section class="card mt8">${cooling.map((w) => {
      const total = new Date(w.until) - new Date(w.added); const done = Math.min(1, (now - new Date(w.added)) / total); const hrs = Math.ceil((new Date(w.until) - now) / 3600e3);
      return `<div class="item"><svg role="img" aria-label="${hrs} hours left" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="none" stroke="#ECEDE8" stroke-width="4"/><circle cx="20" cy="20" r="16" fill="none" stroke="#16181D" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(done * 100.5).toFixed(1)} 100.5" transform="rotate(-90 20 20)"/></svg>
      <span class="grow col"><b>${h(w.name)}</b><span class="small muted">${hrs > 24 ? Math.ceil(hrs / 24) + ' days' : hrs + 'h'} left${S.workTime(state, w.price) ? ' · ' + S.workTime(state, w.price) + ' of work' : ''}</span></span><b>${$(w.price)}</b></div>`;
    }).join('')}</section>` : ''}
  </main>`;
}
function affordPreview() {
  const p = parseQuick(ui.afford.text, state);
  const flex = S.flexEnvelopes(state);
  const sel = ui.afford.envId || '';
  return `<div class="row mt8" style="flex-wrap:wrap">
    <label class="sr" for="afenv">Pay from</label>
    <select id="afenv" class="chip" data-bind="afford.envId"><option value="">From: best envelope</option>${flex.map((e) => `<option value="${e.id}" ${sel === e.id ? 'selected' : ''}>From: ${h(e.name)}</option>`).join('')}</select>
    ${p.amount ? `<span class="small muted">${$(p.amount)}${S.workTime(state, p.amount) ? ' = ' + S.workTime(state, p.amount) + ' of work' : ''}</span>` : ''}</div>`;
}

// ---------- subscriptions ----------
function subs() {
  const tot = S.subsTotals(state); const t = T();
  const trials = state.subscriptions.filter((s) => s.trialEnd && s.trialEnd >= t && D.diffDays(t, s.trialEnd) <= 7);
  const list = [...state.subscriptions].sort((a, b) => (a.next || '').localeCompare(b.next || ''));
  return `<main class="screen">
    <h1>Subscriptions</h1>
    <p class="small muted" style="margin:4px 0 0">${list.length ? `<b style="color:var(--ink)">${$(tot.monthly)}</b> a month · ${$(tot.yearly)} a year${S.workTime(state, tot.yearly) ? ' · ' + S.workTime(state, tot.yearly).replace(/ \d+m$/, '') + ' of work' : ''}` : 'Add the ones you pay for. Kept logs them automatically.'}</p>
    <div class="inputwrap mt16" style="height:56px">${ic('q', { color: 'var(--muted)', size: 18 })}<label class="sr" for="sq">Add a subscription</label>
      <input id="sq" placeholder="Search: Netflix, Spotify, gym…" value="${h(ui.subq)}" data-bind="subq" data-live="subs" autocomplete="off"></div>
    <div id="subs-results">${subsResults()}</div>
    ${trials.map((s) => `<section class="card alert mt12 row"><span style="color:var(--warn-dk)">${ic('clock', { size: 22 })}</span><span class="grow col"><b class="small bad">Free trial ends ${h(D.dayLabel(s.trialEnd, t).toLowerCase() === 'today' ? 'today' : D.diffDays(t, s.trialEnd) === 1 ? 'tomorrow' : 'in ' + D.diffDays(t, s.trialEnd) + ' days')}</b><span class="small">${h(s.name)}, then ${$(s.amount)}/${s.cycle === 'yearly' ? 'yr' : 'mo'}</span></span>
      <button class="chip" data-act="subCancel" data-id="${s.id}">Cancelled it</button></section>`).join('')}
    ${list.length ? `<div class="between mt20 label"><span>Next charges</span><span>${pro() ? '' : `${list.length} of ${S.FREE.subscriptions} on free plan`}</span></div>
    <section class="card mt8">${list.map((s) => `<button class="item" data-act="openSub" data-id="${s.id}"><span class="small muted" style="width:52px">${h(D.shortDate(s.next))}</span><span class="grow col"><b>${h(s.name)}</b><span class="tiny muted">${s.cycle}${s.trialEnd && s.trialEnd >= t ? ' · trial' : ''}</span></span><span>${$(s.amount)}</span></button>`).join('')}</section>` : ''}
  </main>`;
}
function subsResults() {
  const q = ui.subq.trim(); if (!q) return '';
  const res = searchSubs(q);
  return `<section class="card mt8">${res.map((r) => `<button class="item" data-act="subPick" data-name="${h(r.name)}"><span class="col grow"><b>${h(r.name)}</b><span class="tiny muted">${r.cycle} · typical US price</span></span><b>${$(r.price)}</b></button>`).join('')}
    <button class="item" data-act="subPick" data-custom="1"><span class="grow">Add “${h(q)}” as custom</span>${ic('plus')}</button></section>`;
}

// ---------- sheets ----------
function sheetWrap() {
  const s = ui.sheet; const fn = SHEETS[s.type];
  return `<div class="scrim" data-act="closeSheet"><div class="sheet${s.dark ? ' dark' : ''}" role="dialog" aria-modal="true" data-act="noop"><div class="grab"></div>${fn(s)}</div></div>`;
}
function envOptions(sel, filter = (e) => e.kind === 'spend') {
  return state.envelopes.filter(filter).map((e) => `<option value="${e.id}" ${sel === e.id ? 'selected' : ''}>${h(e.name)}</option>`).join('');
}

const SHEETS = {
  quick(s) {
    const sug = suggestions(state, new Date());
    return `<div class="between"><h1 style="font-size:26px">Quick add</h1><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close')}</button></div>
      <div class="inputwrap mt12"><label class="sr" for="qa">What did you spend?</label>
        <input id="qa" placeholder="coffee 4.50" value="${h(s.text)}" data-bind="sheet.text" data-live="quick" data-autofocus enterkeyhint="done" autocomplete="off" inputmode="text">
        <button class="iconbtn" style="background:var(--paper);border-radius:14px" aria-label="Scan receipt (Pro, coming soon)" data-act="soon" data-what="Receipt scanning">${ic('scan')}</button></div>
      <div id="quick-preview">${quickPreview()}</div>
      <div class="label mt20">Your usual around now</div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px" class="mt8">${sug.map((x, i) => `<button class="card" style="border:0;min-height:64px;text-align:left;padding:10px 12px" data-act="sugg" data-i="${i}"><b class="small" style="display:block">${h(x.note)}</b><span class="small muted">${$(x.amount)}</span></button>`).join('')}</div>
      <section class="card inkc mt16 col" style="gap:8px;padding:16px"><div class="row"><span class="pill lime" style="font-size:11px;font-weight:700">AI · PRO</span><b class="small">Just say it how it happened</b><span class="pill ai">Soon</span></div>
      <span class="small" style="color:var(--soft2);line-height:1.45">“split dinner with Ola, my half was 23” → <b style="color:#fff">$23 · Eating out</b>. Snap a receipt and items get sorted for you.</span></section>`;
  },
  env(s) {
    const e = envById(s.id); if (!e) return '';
    if (e.kind === 'goal') {
      const g = S.envelopeStatus(state, e);
      const moves = state.moves.filter((m) => m.to === e.id || m.from === e.id).map((m) => ({ date: m.date, note: m.note || 'Moved', amount: m.to === e.id ? m.amount : -m.amount }));
      const items = [...state.contributions.filter((c) => c.goalId === e.id).map((c) => ({ date: c.date, note: c.note || 'Added', amount: c.amount })), ...moves].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
      return `<div class="between"><h1 style="font-size:26px">${h(e.name)}</h1><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close')}</button></div>
        <div class="big mt12" style="font-size:44px">${$(g.saved)}</div><div class="muted small">of ${$(g.target)} · ${Math.round(g.pct * 100)}% · ${$(e.budget)} added every payday</div>
        <div class="bar ink mt12"><i style="width:${Math.round(g.pct * 100)}%"></i></div>
        <div class="label mt20">Add money now</div>
        <div class="card mt8"><div class="field"><label for="gm">Amount</label><input id="gm" type="number" inputmode="decimal" placeholder="0" data-bind="sheet.amount"></div>
        <div class="field"><label for="gf">From</label><select id="gf" data-bind="sheet.from">${envOptions(s.from, (x) => x.kind === 'spend' && x.flex)}</select></div></div>
        <button class="btn ink mt12" data-act="goalAdd">Add to goal</button>
        ${items.length ? `<div class="label mt20">History</div><div class="card mt8">${items.map((x) => `<div class="item"><span class="small muted" style="width:52px">${h(D.shortDate(x.date))}</span><span class="grow">${h(x.note)}</span><span class="${x.amount >= 0 ? 'ok' : ''}">${$(x.amount, { sign: true })}</span></div>`).join('')}</div>` : ''}`;
    }
    const st = S.envelopeStatus(state, e); const { start, end } = S.period(state);
    const tx = state.transactions.filter((t) => t.envelopeId === e.id && t.date >= start && t.date < end && t.type === 'expense').sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="between"><h1 style="font-size:26px">${h(e.name)}</h1><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close')}</button></div>
      <div class="big mt12 ${st.left < 0 ? 'bad' : ''}" style="font-size:44px">${$(st.left)}</div><div class="muted small">left of ${$(e.budget)} until ${h(D.dayLabel(end, T()))}${st.reserved ? ` · ${$(st.reserved)} set aside for plans` : ''}${st.bills ? ` · ${$(st.bills)} in bills coming` : ''}</div>
      <div class="label mt20">Move money</div>
      <div class="card mt8"><div class="field"><label for="mv">Amount</label><input id="mv" type="number" inputmode="decimal" placeholder="0" data-bind="sheet.amount"></div>
      <div class="field"><label for="mvt">To</label><select id="mvt" data-bind="sheet.to">${state.envelopes.filter((x) => x.id !== e.id).map((x) => `<option value="${x.id}" ${s.to === x.id ? 'selected' : ''}>${h(x.name)}</option>`).join('')}</select></div></div>
      <button class="btn ghost mt12" data-act="moveMoney">Move</button>
      <div class="label mt20">This pay period</div>
      <div class="card mt8">${tx.length ? tx.map((t) => `<div class="item"><span class="small muted" style="width:52px">${h(D.shortDate(t.date))}</span><span class="grow">${h(t.note || 'Expense')}</span><span>−${$(t.amount)}</span>${t.auto ? '' : `<button class="iconbtn" style="width:36px;height:36px;background:var(--paper)" aria-label="Delete ${h(t.note)}" data-act="delTx" data-id="${t.id}">${ic('del', { size: 16 })}</button>`}</div>`).join('') : '<p class="small muted">Nothing spent yet.</p>'}</div>`;
  },
  plan(s) {
    const types = ['Night out', 'Birthday', 'Concert', 'Trip', 'Other'];
    const prev = state.plans.filter((p) => p.status === 'done' && p.type === s.kind).slice(-3);
    const avg = prev.length ? prev.reduce((x, p) => x + p.share, 0) / prev.length : null;
    const env = envById(s.envId); const est = env ? S.envelopeStatus(state, env) : null;
    return `<div class="between"><h1 style="font-size:26px">${s.id ? 'Edit plan' : 'New plan'}</h1><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close')}</button></div>
      <div class="chips mt12">${types.map((x) => `<button class="chip ${s.kind === x ? 'on' : ''}" data-act="planKind" data-k="${x}">${x}</button>`).join('')}</div>
      <div class="card mt12">
        <div class="field"><label for="pn">Name</label><input id="pn" value="${h(s.name)}" placeholder="${h(s.kind)} with friends" data-bind="sheet.name"></div>
        <div class="field"><label for="pd">When</label><input id="pd" type="date" value="${s.date}" min="${T()}" data-bind="sheet.date"></div>
        <div class="field"><label for="pe">From</label><select id="pe" data-bind="sheet.envId" data-rerender="1">${envOptions(s.envId, (e) => e.kind === 'spend' && e.flex)}</select><span class="small muted">${est ? $(est.available) + ' free' : ''}</span></div>
      </div>
      <div class="label mt16">Budget</div>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px" class="mt8">${[30, 60, 100].map((b) => `<button class="chip ${Number(s.budget) === b ? 'on' : ''}" style="justify-content:center;font-family:var(--display);font-weight:700;font-size:16px;min-height:48px;border-radius:14px" data-act="planBudget" data-b="${b}">${$(b)}</button>`).join('')}
        <label class="sr" for="pb">Other amount</label><input id="pb" class="chip" style="min-height:48px;border-radius:14px;width:100%;text-align:center" type="number" inputmode="decimal" placeholder="Other" value="${[30, 60, 100].includes(Number(s.budget)) ? '' : h(s.budget)}" data-bind="sheet.budget"></div>
      ${avg != null ? `<p class="small muted">Your last ${prev.length} ${h(s.kind.toLowerCase())}${prev.length > 1 ? 's' : ''} averaged <b style="color:var(--ink)">${$(Math.round(avg))}</b>.</p>` : ''}
      <div class="card mt12">
        <div class="item"><span class="grow col"><b>Ask me how it went</b><span class="tiny muted">The next morning, one tap to log</span></span>${toggle(s.askAfter, 'planAsk')}</div>
        <div class="item"><span class="grow col"><b>Splitting with friends?</b><span class="tiny muted">${s.split ? 'Names, separated by commas' : 'Track who owes you after'}</span></span>${pro() ? '' : '<span class="pill ink" style="font-size:11px">PRO</span>'}${toggle(s.split, 'planSplit')}</div>
        ${s.split ? `<div class="field"><label for="pp">With</label><input id="pp" value="${h(s.people)}" placeholder="Ola, Kuba, Maja" data-bind="sheet.people"></div>` : ''}
      </div>
      <button class="btn lime mt16" data-act="planSave">Set aside ${Number(s.budget) > 0 ? $(Number(s.budget)) : ''}</button>
      ${s.id ? `<button class="btn text" data-act="planDelete">Delete plan</button>` : ''}`;
  },
  follow(s) {
    const p = state.plans.find((x) => x.id === s.id); if (!p) return '';
    return `<div class="small muted">${h(D.weekdayLong(p.date))} · ${h(p.name)}</div>
      <h1 class="mt8">How did ${h(D.weekdayLong(p.date))} go?</h1>
      <div class="card pad mt16 col" style="gap:12px">
        <label class="small muted" for="ft">${s.forOthers ? 'Total you paid (whole tab)' : 'What did you spend?'}</label>
        <input id="ft" class="input" type="number" inputmode="decimal" placeholder="${p.budget}" value="${h(s.total)}" data-bind="sheet.total" data-live="follow" data-autofocus>
        <div class="item" style="padding:4px 0"><span class="grow col"><b>I paid for friends too</b><span class="tiny muted">Split it and track who owes you</span></span>${pro() ? '' : '<span class="pill ink" style="font-size:11px">PRO</span>'}${toggle(s.forOthers, 'followOthers')}</div>
        ${s.forOthers ? `<div class="field" style="border:0"><label for="fp">Split with</label><input id="fp" value="${h(s.people)}" placeholder="Ola, Kuba, Maja" data-bind="sheet.people" data-live="follow"></div>` : ''}
        <div id="follow-preview">${followPreview()}</div>
      </div>
      <button class="btn lime mt16" data-act="followSave">Log it</button>
      <button class="btn text" data-act="followSkip">It didn't happen</button>`;
  },
  owed() {
    const rows = state.plans.flatMap((p) => (p.owed || []).map((o, i) => ({ p, o, i }))).filter((x) => !x.o.paid);
    const first = rows[0];
    return `<div class="between"><h1 style="font-size:26px">Who owes you</h1><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close')}</button></div>
      <p class="small muted">${$(S.owedToYou(state))} to come back</p>
      <div class="card mt12">${rows.map(({ p, o, i }) => `<div class="item"><span style="width:36px;height:36px;border-radius:99px;background:var(--tint);display:flex;align-items:center;justify-content:center;font-weight:700">${h(o.name[0]?.toUpperCase())}</span>
        <span class="grow col"><b>${h(o.name)}</b><span class="tiny muted">${$(o.amount)} · ${h(p.name)}</span></span>
        <button class="chip" data-act="remind" data-p="${p.id}" data-i="${i}">Remind</button><button class="chip" data-act="paidBack" data-p="${p.id}" data-i="${i}">Paid</button></div>`).join('') || '<p class="small muted">All settled.</p>'}</div>
      ${first ? `<section class="card inkc mt12 col" style="gap:8px;padding:14px 16px"><span class="tiny muted">Reminder, ready to paste in any chat</span><span class="small" style="line-height:1.45">${h(reminderText(first.p, first.o))}</span></section>` : ''}`;
  },
  sub(s) {
    return `<div class="between"><h1 style="font-size:26px">${s.id ? 'Edit' : 'Add'} subscription</h1><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close')}</button></div>
      <div class="card mt12">
        <div class="field"><label for="sn">Name</label><input id="sn" value="${h(s.name)}" data-bind="sheet.name"></div>
        <div class="field"><label for="sa">Price</label><input id="sa" type="number" inputmode="decimal" value="${h(s.amount)}" data-bind="sheet.amount"></div>
        <div class="field"><label for="sc">Billed</label><select id="sc" data-bind="sheet.cycle">${['weekly', 'monthly', 'yearly'].map((c) => `<option ${s.cycle === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label for="sx">Next charge</label><input id="sx" type="date" value="${s.next}" data-bind="sheet.next"></div>
        <div class="field"><label for="se">Envelope</label><select id="se" data-bind="sheet.envId">${envOptions(s.envId)}</select></div>
        <div class="item"><span class="grow col"><b>It's a free trial</b><span class="tiny muted">Kept warns you before it charges</span></span>${toggle(s.trial, 'subTrial')}</div>
        ${s.trial ? `<div class="field"><label for="st">Trial ends</label><input id="st" type="date" value="${s.trialEnd || ''}" data-bind="sheet.trialEnd"></div>` : ''}
      </div>
      ${s.fromDb ? '<p class="tiny muted">Typical US price. Change it to what you actually pay.</p>' : ''}
      <button class="btn lime mt16" data-act="subSave">${s.id ? 'Save' : 'Add subscription'}</button>
      ${s.id ? '<button class="btn text" data-act="subDelete">Delete</button>' : ''}`;
  },
  recap(s) {
    const r = S.recap(state, s.month); const amounts = s.amounts;
    const stats = [
      r.skipped ? [r.skipped, `impulse buy${r.skipped === 1 ? '' : 's'} skipped${amounts && r.skippedAmount ? ` (${$(r.skippedAmount)})` : ''}`] : null,
      [`${r.under}/${r.nDays}`, 'days under budget'],
      r.saved > 0 && r.savedPct != null ? [amounts ? $(r.saved, { cents: false }) : `${r.savedPct}%`, amounts ? 'put into savings' : 'of income saved'] : [r.txCount, 'expenses logged'],
      r.top ? ['#1', `spend: ${r.top.toLowerCase()}`] : null,
    ].filter(Boolean);
    s.stats = stats;
    return `<div class="between"><h1 style="font-size:26px">Your ${D.monthName(s.month + '-01')} recap</h1><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close')}</button></div>
      <div class="recap mt16"><div class="ring"></div><div class="small" style="font-weight:600">${D.monthName(s.month + '-01')} ${s.month.slice(0, 4)}</div>
        <div class="big mt8" style="font-size:40px;line-height:.98;letter-spacing:-1.6px">${r.under / r.nDays >= 0.7 ? 'I kept it<br>together.' : 'Getting<br>there.'}</div>
        <div class="col mt24" style="gap:14px">${stats.map(([n, l]) => `<div class="stat"><b>${h(n)}</b><span>${h(l)}</span></div>`).join('')}</div>
        <div class="between" style="margin-top:auto"><span class="wordmark" style="font-size:18px">kept.</span><span class="tiny" style="font-weight:500">budget app you buy once</span></div></div>
      <div class="card dark-sub mt16 item" style="padding:8px 16px"><span class="grow col"><b class="small">Show amounts</b><span class="tiny muted">${amounts ? 'On: amounts are on the image' : 'Off: only counts and percentages'}</span></span>${toggle(amounts, 'recapAmounts')}</div>
      <div style="display:grid;grid-template-columns:2fr 1fr;gap:8px" class="mt12"><button class="btn lime" data-act="recapShare">${ic('share')}Share</button><button class="btn ghost" data-act="recapSave">Save</button></div>`;
  },
  pro() {
    const groups = [
      ['cal', 'Plan', 'Unlimited plans, Can I afford it? and Wait list. Trip mode with foreign currency (soon).'],
      ['people', 'Split', 'Split any bill, track who owes you, send a friendly reminder in one tap.'],
      ['spark', 'Smart', 'Unlimited subscriptions and trial alerts. Monthly recap to share. AI quick add and receipt scan (soon).'],
      ['palette', 'Yours', 'Export to spreadsheet. Themes and app icons (soon).'],
    ];
    const trial = S.trialDaysLeft(state);
    return `<div class="between"><span class="pill lime">KEPT PRO</span><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close', { color: '#fff' })}</button></div>
      <h1 class="mt12" style="font-size:34px;line-height:1.02;letter-spacing:-1.4px">Plan it. Split it.<br><span class="lime">Keep it.</span></h1>
      ${trial > 0 && !state.settings.licenseKey ? `<p class="small" style="color:var(--soft2)">Your free trial has ${trial} day${trial > 1 ? 's' : ''} left. After that, the free plan keeps working.</p>` : ''}
      <div class="col mt16" style="gap:8px">${groups.map(([i, t, d]) => `<div class="row" style="background:var(--ink2);border-radius:18px;padding:12px 14px;align-items:flex-start;gap:12px">${ic(i, { color: '#C6F432', size: 24 })}<span class="col" style="gap:3px"><b>${t}</b><span class="small" style="color:var(--soft2);line-height:1.4">${d}</span></span></div>`).join('')}</div>
      <div class="row mt20" style="justify-content:center;align-items:baseline;gap:10px"><span class="big lime" style="font-size:34px;letter-spacing:-1px">$12</span><span class="small" style="color:var(--soft2)">first 500 buyers, then $19</span></div>
      ${state.settings.licenseKey ? '<button class="btn lime mt12" disabled>Pro is unlocked. Thank you!</button>' : '<button class="btn lime mt12" data-act="buyPro">Unlock Pro · one time</button>'}
      <p class="tiny" style="text-align:center;color:var(--soft);line-height:1.4">Free forever: envelopes, quick add, calendar, app lock, backup.<br>Everything stays on your phone.</p>`;
  },
  settings(s) {
    const st = state.settings;
    const envs = state.envelopes;
    return `<div class="between"><h1 style="font-size:26px">Settings</h1><button class="iconbtn" aria-label="Close" data-act="closeSheet">${ic('close')}</button></div>
      <div class="label mt16">Your pay</div>
      <div class="card mt8">
        <div class="field"><label for="s1">Take-home</label><input id="s1" type="number" inputmode="decimal" value="${st.payAmount || ''}" data-bind="state.settings.payAmount" data-num="1"></div>
        <div class="field"><label for="s2">Paid</label><select id="s2" data-bind="state.settings.payCycle">${['weekly', 'biweekly', 'monthly'].map((c) => `<option value="${c}" ${st.payCycle === c ? 'selected' : ''}>${c === 'biweekly' ? 'every 2 weeks' : c}</option>`).join('')}</select></div>
        <div class="field"><label for="s3">Next payday</label><input id="s3" type="date" value="${st.nextPayday || ''}" data-bind="state.settings.nextPayday"></div>
        <div class="field"><label for="s4">Hourly pay</label><input id="s4" type="number" inputmode="decimal" value="${st.hourly || ''}" placeholder="for 'hours of work'" data-bind="state.settings.hourly" data-num="1"></div>
        <div class="field"><label for="s5">Currency</label><select id="s5" data-act-change="currency">${[['$', 0], ['€', 0], ['£', 0], ['zł', 1], ['kr', 1]].map(([c, a]) => `<option value="${c}|${a}" ${st.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <div class="label mt20" id="env-settings">Envelopes <span class="tiny muted" style="font-weight:400">· budget per pay period</span></div>
      <div class="card mt8">${envs.map((e) => `<div class="field"><label class="sr" for="en-${e.id}">Name</label><input id="en-${e.id}" value="${h(e.name)}" data-bind="env.${e.id}.name">
        <label class="sr" for="eb-${e.id}">Budget</label><input id="eb-${e.id}" type="number" inputmode="decimal" value="${e.budget}" class="mini" data-bind="env.${e.id}.budget" data-num="1">
        ${e.kind === 'goal' ? `<label class="sr" for="et-${e.id}">Target</label><input id="et-${e.id}" type="number" inputmode="decimal" value="${e.target || ''}" placeholder="target" class="mini" data-bind="env.${e.id}.target" data-num="1">` : `<button class="chip" style="min-height:32px;padding:0 10px;font-size:12px" data-act="envFlex" data-id="${e.id}" title="Flexible envelopes count toward Safe to spend">${e.flex ? 'Flexible' : 'Fixed'}</button>`}
        <button class="iconbtn" style="width:36px;height:36px;background:var(--paper)" aria-label="Delete ${h(e.name)}" data-act="envDelete" data-id="${e.id}">${ic('del', { size: 16 })}</button></div>`).join('')}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px" class="mt8"><button class="btn ghost" data-act="envAdd" data-kind="spend">+ Envelope</button><button class="btn ghost" data-act="envAdd" data-kind="goal">+ Goal</button></div>
      <div class="label mt20">Privacy</div>
      <div class="card mt8"><div class="item"><span class="grow col"><b>App lock</b><span class="tiny muted">4-digit PIN when Kept opens</span></span>${toggle(!!st.pinHash, 'pinToggle')}</div></div>
      <div class="label mt20">Your data</div>
      <div class="card mt8">
        <button class="item" data-act="backup"><span class="grow col"><b>Back up</b><span class="tiny muted">Save a file you can restore on any phone</span></span></button>
        <label class="item" style="cursor:pointer"><span class="grow col"><b>Restore from backup</b><span class="tiny muted">Replaces what's on this phone</span></span><input type="file" accept="application/json,.json" class="sr" data-act-change="restore"></label>
        <button class="item" data-act="exportCsv"><span class="grow col"><b>Export to spreadsheet</b><span class="tiny muted">CSV of every transaction${pro() ? '' : ' · Pro'}</span></span></button>
        <button class="item" data-act="resetAll"><span class="grow col"><b class="bad">Erase everything</b><span class="tiny muted">Can't be undone</span></span></button>
      </div>
      <p class="tiny muted" style="text-align:center;margin-top:16px">Kept ${VERSION} · Your data never leaves this device.</p>`;
  },
  pinset(s) {
    return `<h1 style="font-size:26px;text-align:center">${s.step === 2 ? 'Repeat your PIN' : 'Choose a 4-digit PIN'}</h1>
      <div class="dots mt20">${[0, 1, 2, 3].map((i) => `<i class="${ui.pin.length > i ? 'on' : ''}" style="border-color:var(--muted)"></i>`).join('')}</div>
      <div class="pinpad mt24">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => k === '' ? '<span></span>' : `<button data-act="pinKey" data-k="${k}" style="background:var(--card);color:var(--ink)" aria-label="${k === '⌫' ? 'Delete' : k}">${k}</button>`).join('')}</div>`;
  },
};

function quickPreview() {
  const s = ui.sheet; const p = parseQuick(s.text || '', state);
  s.parsed = p;
  const envId = s.envOverride || p.envelopeId; const date = s.dateOverride || p.date;
  const env = envById(envId);
  const days = Array.from({ length: 7 }, (_, i) => D.addDays(T(), -i));
  if (!days.includes(date)) days.push(date);
  let impact = '';
  if (p.amount && env && p.type === 'expense') {
    const st = S.envelopeStatus(state, env); const after = st.left - p.amount;
    impact = `<div class="small ${after < 0 ? 'bad' : 'muted'} mt8">${h(env.name)} will have <b style="color:${after < 0 ? 'inherit' : 'var(--ink)'}">${$(after)}</b> left.</div>`;
  }
  return `<div class="chips mt12">
      <span class="chip on" style="font-family:var(--display);font-weight:700;font-size:15px">${p.amount ? (p.type === 'income' ? '+' : '') + $(p.amount, { cents: true }) : '$0.00'}</span>
      ${p.type === 'income' ? '<span class="chip">Income</span>' : `<label class="sr" for="qe">Envelope</label><select id="qe" class="chip" data-bind="sheet.envOverride">${envOptions(envId)}</select>`}
      <label class="sr" for="qd">Date</label><select id="qd" class="chip" data-bind="sheet.dateOverride">${days.map((d) => `<option value="${d}" ${d === date ? 'selected' : ''}>${h(D.dayLabel(d, T()))}</option>`).join('')}</select>
    </div>${impact}
    <button class="btn lime mt12" data-act="quickAdd" ${p.amount ? '' : 'disabled'}>${p.amount ? `Add ${$(p.amount, { cents: true })}` : 'Type what you spent'}</button>`;
}
function followPreview() {
  const s = ui.sheet; const p = state.plans.find((x) => x.id === s.id); if (!p) return '';
  const total = Number(s.total); if (!total) return `<span class="small muted">You planned ${$(p.budget)}.</span>`;
  const people = s.forOthers ? parsePeople(s.people) : [];
  const share = Math.round((total / (people.length + 1)) * 100) / 100; const diff = p.budget - share;
  const env = envById(p.envelopeId);
  return `<div class="between" style="background:var(--lime-bg);border-radius:14px;padding:10px 12px;font-size:14px"><span>Your share <b>${$(share)}</b> of ${$(p.budget)} planned</span>
    <b class="${diff >= 0 ? 'ok' : 'bad'}">${diff >= 0 ? `+${$(diff)} back to ${h(env?.name || 'envelope')}` : `${$(-diff)} over`}</b></div>
    ${people.length ? `<div class="small muted mt8">${h(people.join(', '))} will owe you ${$(share)} each.</div>` : ''}`;
}
const parsePeople = (s) => String(s || '').split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
const reminderText = (p, o) => `Hey ${o.name}! Your share of ${p.name.toLowerCase().startsWith('night') ? D.weekdayLong(p.date) + ' night' : p.name} is ${$(o.amount)}. Send it whenever you can, thanks!`;

const LIVE = {
  quick() { const el = document.getElementById('quick-preview'); if (el) el.innerHTML = quickPreview(); },
  afford() { ui.afford.result = null; const el = document.getElementById('afford-preview'); if (el) el.innerHTML = affordPreview(); },
  subs() { const el = document.getElementById('subs-results'); if (el) el.innerHTML = subsResults(); },
  follow() { const el = document.getElementById('follow-preview'); if (el) el.innerHTML = followPreview(); },
};

// ---------- onboarding ----------
function onboarding() {
  const o = ui.onbData || (ui.onbData = { currency: '$|0', pay: '', cycle: 'monthly', next: D.addDays(T(), 7), hourly: '', envs: null });
  if (ui.onb === 0) {
    return `<main class="screen dark col" style="padding-bottom:calc(32px + var(--safe-b));min-height:100dvh">
      <div class="wordmark">kept<i>.</i></div>
      <div class="stack mt24" aria-hidden="true">
        <div style="left:8px;top:30px;width:200px;height:130px;background:var(--ink2);transform:rotate(-8deg)"><span class="tiny muted">Groceries</span><span class="num" style="font-size:30px">$212</span></div>
        <div style="right:6px;top:0;width:190px;height:130px;background:#fff;color:var(--ink);transform:rotate(6deg)"><span class="tiny muted">Laptop fund</span><span class="col" style="gap:8px"><span class="num" style="font-size:30px">53%</span><span class="bar ink"><i style="width:53%"></i></span></span></div>
        <div style="left:30%;top:110px;width:210px;height:112px;background:var(--lime);color:var(--ink);transform:rotate(-2deg)"><b class="tiny">Safe to spend today</b><span class="big" style="font-size:34px;letter-spacing:-1px">$14</span></div>
      </div>
      <h1 class="mt24" style="font-size:44px;line-height:1.02;letter-spacing:-1.5px">Buy it once.<br>Budget forever.</h1>
      <p style="color:var(--soft);line-height:1.5;margin:14px 0 0">Know what's safe to spend, plan your nights out, and ask “can I afford it?” before you pay.</p>
      <div class="col mt20" style="gap:12px">${['No subscription, ever', 'No bank login needed', 'Your data never leaves this phone'].map((t) => `<div class="row">${ic('check', { color: '#C6F432', size: 20, sw: 2.4 })}${t}</div>`).join('')}</div>
      <div class="col" style="margin-top:auto;padding-top:28px;gap:6px"><button class="btn lime" data-act="onbNext">Start budgeting, free</button><button class="btn text" data-act="tryDemo">Try it with example data</button></div>
    </main>`;
  }
  if (ui.onb === 1) {
    return `<main class="screen" style="padding-bottom:40px">
      <button class="iconbtn" aria-label="Back" data-act="onbBack">${ic('back')}</button>
      <h1 class="mt16">Your pay</h1><p class="muted small" style="margin:6px 0 0">Kept refills your envelopes every payday. Rough numbers are fine.</p>
      <div class="chips mt16">${[['$', 0], ['€', 0], ['£', 0], ['zł', 1]].map(([c, a]) => `<button class="chip ${o.currency === `${c}|${a}` ? 'on' : ''}" data-act="onbCur" data-c="${c}|${a}">${c}</button>`).join('')}</div>
      <div class="card mt12">
        <div class="field"><label for="o1">Take-home pay</label><input id="o1" type="number" inputmode="decimal" placeholder="1240" value="${h(o.pay)}" data-bind="onbData.pay" data-autofocus></div>
        <div class="field"><label for="o2">Paid</label><select id="o2" data-bind="onbData.cycle">${['weekly', 'biweekly', 'monthly'].map((c) => `<option value="${c}" ${o.cycle === c ? 'selected' : ''}>${c === 'biweekly' ? 'every 2 weeks' : c}</option>`).join('')}</select></div>
        <div class="field"><label for="o3">Next payday</label><input id="o3" type="date" value="${o.next}" min="${T()}" data-bind="onbData.next"></div>
        <div class="field"><label for="o4">Hourly pay</label><input id="o4" type="number" inputmode="decimal" placeholder="optional" value="${h(o.hourly)}" data-bind="onbData.hourly"></div>
      </div>
      <p class="tiny muted">Hourly pay lets Kept show prices in hours of your work. Leave it empty to skip.</p>
      <button class="btn ink mt16" data-act="onbNext">Next</button>
    </main>`;
  }
  const envs = o.envs;
  const total = envs.reduce((x, e) => x + Number(e.budget || 0), 0); const pay = Number(o.pay) || 0;
  return `<main class="screen" style="padding-bottom:40px">
    <button class="iconbtn" aria-label="Back" data-act="onbBack">${ic('back')}</button>
    <h1 class="mt16">Your envelopes</h1><p class="muted small" style="margin:6px 0 0">Every payday, your pay is split into these. We suggested amounts, change anything.</p>
    <div class="card mt16">${envs.map((e, i) => `<div class="field"><label class="sr" for="oe${i}">Name</label><input id="oe${i}" value="${h(e.name)}" data-bind="onbData.envs.${i}.name">
      <span class="tiny muted">${e.kind === 'goal' ? 'goal' : e.flex ? '' : 'fixed'}</span>
      <label class="sr" for="ob${i}">Amount</label><input id="ob${i}" type="number" inputmode="decimal" value="${e.budget}" style="max-width:90px;text-align:right" data-bind="onbData.envs.${i}.budget" data-live="onbTotal"></div>`).join('')}</div>
    <p class="small" id="onb-total">${onbTotal(total, pay)}</p>
    <button class="btn lime mt12" data-act="onbFinish">Start my 7-day Pro trial</button>
    <p class="tiny muted" style="text-align:center">No card needed. After 7 days you keep the free plan.</p>
  </main>`;
}
function onbTotal(total, pay) {
  if (!pay) return `<span class="muted">${$(total)} a pay period.</span>`;
  const d = pay - total;
  return d >= 0 ? `<span class="muted">${$(d)} of your ${$(pay)} is not in an envelope yet.</span>` : `<span class="bad">That's ${$(-d)} more than your pay.</span>`;
}
LIVE.onbTotal = () => { const o = ui.onbData; const el = document.getElementById('onb-total'); if (el) el.innerHTML = onbTotal(o.envs.reduce((x, e) => x + Number(e.budget || 0), 0), Number(o.pay) || 0); };

// ---------- lock ----------
function lockScreen() {
  return `<main class="screen dark col" style="justify-content:center;gap:28px;padding-bottom:40px">
    <div class="wordmark" style="text-align:center;font-size:30px">kept<i>.</i></div>
    <div class="dots">${[0, 1, 2, 3].map((i) => `<i class="${ui.pin.length > i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => k === '' ? '<span></span>' : `<button data-act="unlockKey" data-k="${k}" aria-label="${k === '⌫' ? 'Delete' : k}">${k}</button>`).join('')}</div>
  </main>`;
}
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kept:' + s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// ---------- recap image ----------
async function recapBlob() {
  const s = ui.sheet; const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d');
  await document.fonts?.ready;
  const disp = "'Bricolage Grotesque', 'Segoe UI', sans-serif", body = "Inter, 'Segoe UI', sans-serif";
  g.fillStyle = '#C6F432'; g.fillRect(0, 0, 1080, 1920);
  g.strokeStyle = 'rgba(22,24,29,.08)'; g.lineWidth = 90; g.beginPath(); g.arc(980, 120, 300, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#16181D'; g.font = `600 44px ${body}`; g.fillText(`${D.monthName(s.month + '-01')} ${s.month.slice(0, 4)}`, 96, 220);
  const r = S.recap(state, s.month); const head = r.under / r.nDays >= 0.7 ? ['I kept it', 'together.'] : ['Getting', 'there.'];
  g.font = `800 150px ${disp}`; g.fillText(head[0], 90, 400); g.fillText(head[1], 90, 545);
  let y = 780;
  for (const [n, l] of s.stats) {
    g.font = `800 120px ${disp}`; g.fillText(String(n), 96, y);
    g.font = `500 46px ${body}`; wrap(g, l, 470, y - 40, 520, 56); y += 210;
  }
  g.font = `800 64px ${disp}`; g.fillText('kept.', 96, 1800);
  g.font = `500 36px ${body}`; g.textAlign = 'right'; g.fillText('budget app you buy once', 984, 1792);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}
function wrap(g, text, x, y, w, lh) {
  const words = text.split(' '); let line = ''; let yy = y;
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w && line) { g.fillText(line, x, yy); line = wd; yy += lh; } else line = t; }
  g.fillText(line, x, yy);
}
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

// ---------- actions ----------
let undoFn = null;
function needPro(what) { if (pro()) return false; ui.sheet = { type: 'pro', dark: true, reason: what }; render(); return true; }
function openSheet(sheet) { ui.sheet = sheet; render(); }

const A = {
  noop() {},
  tab(d) { ui.tab = d.tab; ui.sheet = null; window.scrollTo(0, 0); render(); },
  closeSheet(d, el, e) { if (e.target === el || el.tagName === 'BUTTON') { ui.sheet = null; render(); } },
  undo() { if (undoFn) { undoFn(); undoFn = null; ui.toast = null; commit(); } },
  soon(d) { toast(`${d.what} is coming soon`); render(); },
  openQuick() { openSheet({ type: 'quick', text: '' }); },
  openSettings(d) { openSheet({ type: 'settings' }); if (d.section === 'env') setTimeout(() => document.getElementById('env-settings')?.scrollIntoView({ block: 'start' }), 50); },
  openPro() { openSheet({ type: 'pro', dark: true }); },
  openEnv(d) { const e = envById(d.id); openSheet({ type: 'env', id: d.id, amount: '', to: state.envelopes.find((x) => x.id !== d.id && x.flex)?.id, from: S.flexEnvelopes(state)[0]?.id, isGoal: e?.kind === 'goal' }); },
  openOwed() { openSheet({ type: 'owed' }); },
  openRecap() {
    if (needPro('recap')) return;
    const prev = D.monthKey(D.addMonths(D.monthStart(T()), -1));
    openSheet({ type: 'recap', month: prev, amounts: false });
  },
  startFresh() { if (confirm('Remove the example data and set up your own budget?')) { localStorage.removeItem(S.STORAGE_KEY); state = S.load(); ui.onb = 1; ui.onbData = null; ui.sheet = null; ui.tab = 'home'; render(); } },
  // quick add
  quickAdd() {
    const s = ui.sheet; const p = s.parsed || parseQuick(s.text, state); if (!p.amount) return;
    const tx = S.addTransaction(state, { type: p.type, amount: p.amount, envelopeId: p.type === 'income' ? null : (s.envOverride || p.envelopeId), note: p.note || (p.type === 'income' ? 'Income' : envById(s.envOverride || p.envelopeId)?.name), date: s.dateOverride || p.date, time: new Date().getHours() });
    ui.sheet = null; undoFn = () => { state.transactions = state.transactions.filter((t) => t.id !== tx.id); };
    toast(p.type === 'income' ? `Added ${$(p.amount)} income` : `Added ${$(p.amount)} to ${envById(tx.envelopeId)?.name}`, true); commit();
  },
  sugg(d) {
    const x = suggestions(state, new Date())[Number(d.i)]; if (!x) return;
    const tx = S.addTransaction(state, { amount: x.amount, envelopeId: x.envelopeId, note: x.note, time: new Date().getHours() });
    ui.sheet = null; undoFn = () => { state.transactions = state.transactions.filter((t) => t.id !== tx.id); };
    toast(`Added ${x.note} ${$(x.amount)}`, true); commit();
  },
  delTx(d) { const t = state.transactions.find((x) => x.id === d.id); state.transactions = state.transactions.filter((x) => x.id !== d.id); undoFn = () => state.transactions.push(t); toast('Deleted', true); commit(); },
  moveMoney() {
    const s = ui.sheet; const amt = Number(s.amount); if (!(amt > 0) || !s.to) return toast('Enter an amount'), render();
    S.addMove(state, s.id, s.to, amt, T(), 'Moved'); toast(`Moved ${$(amt)} to ${envById(s.to)?.name}`); s.amount = ''; commit();
  },
  goalAdd() {
    const s = ui.sheet; const amt = Number(s.amount); if (!(amt > 0) || !s.from) return toast('Enter an amount'), render();
    S.addMove(state, s.from, s.id, amt, T(), `From ${envById(s.from)?.name}`); toast(`Added ${$(amt)} to ${envById(s.id)?.name}`); s.amount = ''; commit();
  },
  // calendar & plans
  calSel(d) { ui.cal.sel = d.d; render(); },
  calMonth(d) { ui.cal.month = D.addMonths(ui.cal.month, Number(d.n)); render(); },
  openPlan(d) {
    if (d.id) { const p = state.plans.find((x) => x.id === d.id); return openSheet({ type: 'plan', id: p.id, kind: p.type || 'Other', name: p.name, date: p.date, envId: p.envelopeId, budget: p.budget, askAfter: p.askAfter, split: !!(p.splitWith || []).length, people: (p.splitWith || []).join(', ') }); }
    if (!pro() && S.plansThisMonth(state, d.d) >= S.FREE.plansPerMonth) return needPro('plans');
    const fun = S.flexEnvelopes(state).find((e) => /fun/i.test(e.name)) || S.flexEnvelopes(state)[0];
    openSheet({ type: 'plan', kind: 'Night out', name: '', date: d.d || T(), envId: fun?.id, budget: 60, askAfter: true, split: false, people: '' });
  },
  planKind(d) { ui.sheet.kind = d.k; render(); },
  planBudget(d) { ui.sheet.budget = Number(d.b); render(); },
  planAsk() { ui.sheet.askAfter = !ui.sheet.askAfter; render(); },
  planSplit() { if (!ui.sheet.split && !pro()) return needPro('split'); ui.sheet.split = !ui.sheet.split; render(); },
  planSave() {
    const s = ui.sheet; const budget = Number(s.budget);
    if (!(budget > 0)) return toast('Pick a budget'), render();
    const data = { name: s.name.trim() || `${s.kind}`, type: s.kind, date: s.date, budget, envelopeId: s.envId, askAfter: s.askAfter, splitWith: s.split ? parsePeople(s.people) : [] };
    if (s.id) Object.assign(state.plans.find((p) => p.id === s.id), data);
    else state.plans.push({ id: S.uid(), status: 'planned', ...data });
    ui.sheet = null; ui.cal.sel = s.date; ui.cal.month = D.monthStart(s.date);
    toast(`${$(budget)} set aside for ${data.name}`); commit();
  },
  planDelete() { state.plans = state.plans.filter((p) => p.id !== ui.sheet.id); ui.sheet = null; toast('Plan deleted'); commit(); },
  openFollow(d) { const p = state.plans.find((x) => x.id === d.id); openSheet({ type: 'follow', id: d.id, total: '', forOthers: !!(p.splitWith || []).length && pro(), people: (p.splitWith || []).join(', ') }); },
  followOthers() { if (!ui.sheet.forOthers && !pro()) return needPro('split'); ui.sheet.forOthers = !ui.sheet.forOthers; render(); },
  followSave() {
    const s = ui.sheet; const total = Number(s.total); if (!(total >= 0) || s.total === '') return toast('Enter what you spent'), render();
    const people = s.forOthers ? parsePeople(s.people) : [];
    const r = S.completePlan(state, s.id, { total, people });
    if (people.length) { ui.sheet = { type: 'owed' }; toast(`Logged your ${$(r.share)} share`); }
    else { ui.sheet = null; toast(r.back >= 0 ? `Logged. ${$(r.back)} stays in your envelope` : `Logged. ${$(-r.back)} over plan`); }
    commit();
  },
  followSkip() { const p = state.plans.find((x) => x.id === ui.sheet.id); p.status = 'cancelled'; ui.sheet = null; toast('Money released back to your envelope'); commit(); },
  async remind(d) {
    const p = state.plans.find((x) => x.id === d.p); const o = p.owed[Number(d.i)]; const text = reminderText(p, o);
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Reminder copied'); render(); } }
    catch { try { await navigator.clipboard.writeText(text); toast('Reminder copied'); render(); } catch { /* user cancelled */ } }
  },
  paidBack(d) { const p = state.plans.find((x) => x.id === d.p); p.owed[Number(d.i)].paid = true; toast(`${p.owed[Number(d.i)].name} paid you back`); commit(); },
  // afford
  check() {
    const p = parseQuick(ui.afford.text, state);
    if (!p.amount) { toast('Type the thing and its price, like “sneakers 89”'); return render(); }
    if (!S.canCheck(state)) return needPro('checks');
    if (!pro()) S.recordCheck(state);
    const r = S.afford(state, p.amount, ui.afford.envId || null);
    ui.afford.result = { ...r, name: p.note || 'it' }; commit();
  },
  waitAdd(d) {
    if (needPro('waitlist')) return;
    const r = ui.afford.result; if (!r) return;
    const until = d.mode === 'payday' && r.payday ? D.fromISO(r.payday).toISOString() : undefined;
    S.addToWaitlist(state, { name: r.name, price: r.price, envelopeId: r.env.id, until });
    ui.afford.result = null; ui.afford.text = ''; toast(`${r.name} is on your Wait list`); commit();
  },
  affordBuy() { const r = ui.afford.result; S.addTransaction(state, { amount: r.price, envelopeId: r.env.id, note: r.name }); ui.afford = { text: '', envId: '', result: null }; toast(`Logged ${$(r.price)} from ${r.env.name}`); commit(); },
  affordMove() { const r = ui.afford.result; S.addMove(state, r.move.from.id, r.env.id, r.move.amount, T(), `For ${r.name}`); S.addTransaction(state, { amount: r.price, envelopeId: r.env.id, note: r.name }); ui.afford = { text: '', envId: '', result: null }; toast(`Moved ${$(r.move.amount)} and logged ${$(r.price)}`); commit(); },
  affordSkip() {
    const r = ui.afford.result; const goal = state.envelopes.find((e) => e.kind === 'goal'); if (!goal) return;
    const st = S.envelopeStatus(state, r.env);
    S.addMove(state, r.env.id, goal.id, r.price, st.available >= r.price ? T() : (state.settings.nextPayday || T()), `Skipped: ${r.name}`);
    state.waitlist.push({ id: S.uid(), name: r.name, price: r.price, envelopeId: r.env.id, added: new Date().toISOString(), until: new Date().toISOString(), status: 'skipped', decided: T() });
    ui.afford = { text: '', envId: '', result: null }; toast(`Nice. ${$(r.price)} goes to ${goal.name}`); commit();
  },
  affordGoal() { const r = ui.afford.result; state.envelopes.push({ id: S.uid(), name: r.name.charAt(0).toUpperCase() + r.name.slice(1), budget: Math.max(10, Math.round(r.price / 6 / 5) * 5), kind: 'goal', flex: false, target: r.price }); ui.afford = { text: '', envId: '', result: null }; toast('Goal created. Adjust it in Settings'); commit(); },
  waitDecide(d) { const goal = state.envelopes.find((e) => e.kind === 'goal'); const it = state.waitlist.find((w) => w.id === d.id); S.decideWait(state, d.id, d.c, goal?.id); toast(d.c === 'buy' ? `Logged ${it.name}` : `Skipped. ${$(it.price)} ${goal ? 'goes to ' + goal.name : 'stays with you'}`); commit(); },
  // subscriptions
  subPick(d) {
    if (!pro() && state.subscriptions.length >= S.FREE.subscriptions) return needPro('subs');
    const db = searchSubs(ui.subq, 20).find((x) => x.name === d.name);
    const envId = (state.envelopes.find((e) => /subscri/i.test(e.name)) || state.envelopes.find((e) => e.kind === 'spend' && !e.flex) || state.envelopes[0])?.id;
    openSheet({ type: 'sub', name: d.custom ? ui.subq.trim() : db.name, amount: d.custom ? '' : db.price, cycle: d.custom ? 'monthly' : db.cycle, next: D.addMonths(T(), 1), envId, trial: false, trialEnd: '', fromDb: !d.custom });
  },
  openSub(d) { const s = state.subscriptions.find((x) => x.id === d.id); openSheet({ type: 'sub', id: s.id, name: s.name, amount: s.amount, cycle: s.cycle, next: s.next, envId: s.envelopeId, trial: !!s.trialEnd, trialEnd: s.trialEnd || '' }); },
  subTrial() { ui.sheet.trial = !ui.sheet.trial; if (ui.sheet.trial && !ui.sheet.trialEnd) ui.sheet.trialEnd = D.addDays(T(), 7); render(); },
  subSave() {
    const s = ui.sheet; const amount = Number(s.amount); if (!s.name.trim() || !(amount > 0)) return toast('Add a name and price'), render();
    const data = { name: s.name.trim(), amount, cycle: s.cycle, envelopeId: s.envId, trialEnd: s.trial ? s.trialEnd : null, next: s.trial && s.trialEnd ? s.trialEnd : s.next };
    if (s.id) Object.assign(state.subscriptions.find((x) => x.id === s.id), data); else state.subscriptions.push({ id: S.uid(), ...data });
    ui.sheet = null; ui.subq = ''; toast(`${data.name} added`); commit();
  },
  subDelete() { state.subscriptions = state.subscriptions.filter((x) => x.id !== ui.sheet.id); ui.sheet = null; toast('Deleted'); commit(); },
  subCancel(d) { const s = state.subscriptions.find((x) => x.id === d.id); state.subscriptions = state.subscriptions.filter((x) => x.id !== d.id); toast(`Nice. ${s.name} won't charge you`); commit(); },
  // recap
  recapAmounts() { ui.sheet.amounts = !ui.sheet.amounts; render(); },
  async recapShare() {
    const blob = await recapBlob(); const file = new File([blob], 'kept-recap.png', { type: 'image/png' });
    try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: 'My month with Kept' }); else download('kept-recap.png', blob); } catch { /* cancelled */ }
  },
  async recapSave() { download('kept-recap.png', await recapBlob()); },
  // pro
  buyPro() { if (CHECKOUT_URL) location.href = CHECKOUT_URL; else { toast('Checkout opens at launch'); render(); } },
  // settings
  envFlex(d) { const e = envById(d.id); e.flex = !e.flex; commit(); },
  envDelete(d) { const e = envById(d.id); if (!confirm(`Delete ${e.name}? Its transactions stay in your history.`)) return; state.envelopes = state.envelopes.filter((x) => x.id !== d.id); commit(); },
  envAdd(d) { state.envelopes.push({ id: S.uid(), name: d.kind === 'goal' ? 'New goal' : 'New envelope', budget: 0, kind: d.kind, flex: d.kind === 'spend', target: d.kind === 'goal' ? 500 : undefined }); commit(); },
  pinToggle() { if (state.settings.pinHash) { state.settings.pinHash = null; toast('App lock off'); commit(); } else { ui.pin = ''; openSheet({ type: 'pinset', step: 1 }); } },
  async pinKey(d) {
    if (d.k === '⌫') ui.pin = ui.pin.slice(0, -1); else if (ui.pin.length < 4) ui.pin += d.k;
    if (ui.pin.length === 4) {
      const s = ui.sheet;
      if (s.step === 1) { s.first = ui.pin; s.step = 2; ui.pin = ''; }
      else if (s.first === ui.pin) { state.settings.pinHash = await sha(ui.pin); ui.pin = ''; ui.unlocked = true; ui.sheet = { type: 'settings' }; toast('App lock on'); return commit(); }
      else { s.step = 1; ui.pin = ''; toast("PINs didn't match. Try again"); }
    }
    render();
  },
  async unlockKey(d) {
    if (d.k === '⌫') ui.pin = ui.pin.slice(0, -1); else if (ui.pin.length < 4) ui.pin += d.k;
    if (ui.pin.length === 4) { if ((await sha(ui.pin)) === state.settings.pinHash) { ui.unlocked = true; } ui.pin = ''; }
    render();
  },
  backup() { download(`kept-backup-${T()}.json`, new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' })); toast('Backup saved'); render(); },
  exportCsv() { if (needPro('export')) return; download(`kept-${T()}.csv`, new Blob([S.toCSV(state)], { type: 'text/csv' })); },
  resetAll() { if (confirm('Erase all Kept data on this phone? This cannot be undone.')) { localStorage.removeItem(S.STORAGE_KEY); location.reload(); } },
  // onboarding
  onbNext() {
    const o = ui.onbData;
    if (ui.onb === 1) { if (!(Number(o.pay) > 0)) { toast('Add your take-home pay'); return render(); } o.envs = S.defaultEnvelopes(Number(o.pay)); }
    ui.onb++; window.scrollTo(0, 0); render();
  },
  onbBack() { ui.onb--; render(); },
  onbCur(d) { ui.onbData.currency = d.c; render(); },
  tryDemo() { state = demoState(); S.save(state); ui.tab = 'home'; render(); },
  onbFinish() {
    const o = ui.onbData; const [cur, after] = o.currency.split('|');
    Object.assign(state.settings, { onboarded: true, currency: cur, currencyAfter: after === '1', payAmount: Number(o.pay), payCycle: o.cycle, nextPayday: o.next, hourly: Number(o.hourly) || 0, trialStart: T() });
    state.envelopes = o.envs.map((e) => ({ ...e, budget: Number(e.budget) || 0 }));
    ui.tab = 'home'; toast('Your 7-day Pro trial has started'); commit();
  },
};

const CHANGE = {
  currency(el) { const [c, a] = el.value.split('|'); state.settings.currency = c; state.settings.currencyAfter = a === '1'; commit(); },
  async restore(el) {
    const f = el.files?.[0]; if (!f) return;
    try { const data = JSON.parse(await f.text()); if (!data.settings || !Array.isArray(data.envelopes)) throw new Error(); if (!confirm('Replace everything on this phone with this backup?')) return; localStorage.setItem(S.STORAGE_KEY, JSON.stringify(data)); state = S.load(); ui.sheet = null; toast('Backup restored'); commit(); }
    catch { toast("That file isn't a Kept backup"); render(); }
  },
};

// ---------- binding ----------
function setBound(path, raw, el) {
  const val = el.dataset.num ? (raw === '' ? 0 : Number(raw)) : raw;
  const [root, ...rest] = path.split('.');
  if (root === 'state') { let o = state; rest.slice(0, -1).forEach((k) => (o = o[k])); o[rest.at(-1)] = val; S.save(state); return; }
  if (root === 'env') { const e = envById(rest[0]); if (e) { e[rest[1]] = val; S.save(state); } return; }
  let o = root === 'sheet' ? ui.sheet : ui[root]; if (root === 'subq') { ui.subq = val; return; }
  for (const k of rest.slice(0, -1)) o = o[k];
  o[rest.at(-1)] = val;
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = A[el.dataset.act]; if (!fn) return;
  if (el.dataset.act === 'noop') return;
  if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
  fn(el.dataset, el, e);
});
document.addEventListener('input', (e) => {
  const el = e.target; const path = el.dataset.bind; if (!path) return;
  setBound(path, el.value, el);
  if (el.dataset.live) LIVE[el.dataset.live]?.();
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.actChange) return CHANGE[el.dataset.actChange]?.(el);
  if (!el.dataset.bind) return;
  setBound(el.dataset.bind, el.value, el);
  if (el.tagName === 'SELECT' && el.dataset.bind.startsWith('state.')) { S.processDue(state); commit(); return; }
  if (el.dataset.rerender) render();
  else if (el.dataset.live) LIVE[el.dataset.live]?.();
  else if (el.dataset.bind.startsWith('sheet.') && ui.sheet?.type === 'quick') LIVE.quick();
  else if (el.dataset.bind === 'afford.envId') { ui.afford.result = null; }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); return; }
  if (e.key !== 'Enter') return;
  const id = e.target.id;
  if (id === 'qa') { e.preventDefault(); A.quickAdd(); }
  if (id === 'af') { e.preventDefault(); A.check(); }
});
document.addEventListener('focusout', (e) => { // settings fields: re-render home numbers after editing
  if (e.target.dataset?.bind?.startsWith('env.') || e.target.dataset?.bind?.startsWith('state.')) { S.processDue(state); S.save(state); }
});

// ---------- boot ----------
function boot() {
  const params = new URLSearchParams(location.search);
  if (params.has('demo') && !state.settings.onboarded) state = demoState();
  if (params.get('dev') === 'pro' && ['localhost', '127.0.0.1'].includes(location.hostname)) state.settings.licenseKey = 'DEV';
  if (params.has('tab')) ui.tab = params.get('tab');
  if (params.has('onb')) { ui.onb = Number(params.get('onb')); ui.onbData = { currency: '$|0', pay: '1240', cycle: 'monthly', next: D.addDays(T(), 4), hourly: '14', envs: S.defaultEnvelopes(1240) }; }
  S.processDue(state); S.save(state);
  if (params.has('sheet')) {
    const t = params.get('sheet');
    if (t === 'quick') ui.sheet = { type: 'quick', text: params.get('q') || '' };
    if (t === 'pro') ui.sheet = { type: 'pro', dark: true };
    if (t === 'settings') ui.sheet = { type: 'settings' };
    if (t === 'recap') ui.sheet = { type: 'recap', month: D.monthKey(D.addMonths(D.monthStart(T()), -1)), amounts: false };
    if (t === 'follow') { const p = S.pendingFollowUps(state)[0]; if (p) ui.sheet = { type: 'follow', id: p.id, total: params.get('total') || '', forOthers: true, people: (p.splitWith || []).join(', ') }; }
    if (t === 'plan') { const fun = S.flexEnvelopes(state).find((e) => /fun/i.test(e.name)); ui.sheet = { type: 'plan', kind: 'Night out', name: 'Night out with uni friends', date: D.addDays(T(), 5), envId: fun?.id, budget: 60, askAfter: true, split: true, people: 'Ola, Kuba, Maja' }; }
    if (t === 'owed') ui.sheet = { type: 'owed' };
  }
  if (params.has('q') && ui.tab === 'afford') { ui.afford.text = params.get('q'); if (params.has('check')) { const p = parseQuick(ui.afford.text, state); ui.afford.result = { ...S.afford(state, p.amount, null), name: p.note }; } }
  if (params.has('subq')) ui.subq = params.get('subq');
  if (params.has('day')) ui.cal.sel = params.get('day');
  render();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { const ev = S.processDue(state); if (ev.length) commit(); } });
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !params.has('nosw')) navigator.serviceWorker.register('./sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
}
boot();

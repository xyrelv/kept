// Quick-add parser: "coffee 4.50", "uber 12 yesterday", "+500 salary", "lunch 9 fri"
import { today, addDays, fromISO } from './dates.js';

const KEYWORDS = [
  [/(grocer|supermarket|lidl|aldi|biedronka|tesco|walmart|costco|kroger|market|food shop|weekly shop)/i, /grocer|food/i],
  [/(coffee|latte|cafe|café|starbucks|pizza|burger|lunch|dinner|breakfast|kebab|sushi|restaurant|takeaway|takeout|mcdonald|kfc|bar|drinks?|beer|uber ?eats|deliveroo|doordash|wolt|glovo)/i, /eat|food|restaurant|dining|drink/i],
  [/(uber|bolt|taxi|lyft|bus|train|tram|metro|ticket|fuel|gas|petrol|parking|scooter)/i, /transport|travel|car/i],
  [/(cinema|movie|concert|club|party|game|steam|book|gift|clothes|shoes|sneakers|shopping|zara|h&m|amazon)/i, /fun|shopping|personal|treat/i],
  [/(rent|electric|water|internet|phone|bill)/i, /rent|bill|housing/i],
  [/(netflix|spotify|youtube|disney|hbo|max|icloud|subscription|prime)/i, /subscri/i],
];
const INCOME = /^\+|\b(salary|paycheck|pay ?day|wage|refund|got paid|income|tips?|bonus|allowance)\b/i;
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9ąćęłńóśźż ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function parseQuick(text, state, now = today()) {
  let s = ` ${text.trim()} `;
  const out = { amount: null, note: '', date: now, type: 'expense', envelopeId: null };
  if (INCOME.test(text.trim())) out.type = 'income';

  // date words
  const dm = [
    [/\b(today|now)\b/i, () => now],
    [/\byesterday\b/i, () => addDays(now, -1)],
    [/\b(\d{1,2}) days? ago\b/i, (m) => addDays(now, -Number(m[1]))],
    [/\b(last )?(mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday|s|r|rs)?\b/i, (m) => {
      const target = DAYS.indexOf(m[2].toLowerCase()); const cur = fromISO(now).getDay();
      let back = (cur - target + 7) % 7; if (back === 0 && m[1]) back = 7; return addDays(now, -back);
    }],
  ];
  for (const [re, fn] of dm) {
    const m = s.match(re);
    if (m) { out.date = fn(m); s = s.replace(m[0], ' '); break; }
  }

  // amount: first number, allow $ € £ zł, comma decimals
  const am = s.match(/(?:[$€£]\s*)?([+-]?\d+(?:[.,]\d{1,2})?)\s*(?:zł|pln|eur|usd|gbp|[$€£])?/i);
  if (am) {
    out.amount = Math.abs(parseFloat(am[1].replace(',', '.')));
    s = s.replace(am[0], ' ');
  }
  out.note = s.replace(/^\s*\+/, '').replace(/\s+/g, ' ').trim();
  out.note = out.note.charAt(0).toUpperCase() + out.note.slice(1);

  if (out.type === 'expense' && state) out.envelopeId = guessEnvelope(out.note, state);
  return out;
}

export function guessEnvelope(note, state) {
  const n = normalize(note);
  const spend = state.envelopes.filter((e) => e.kind === 'spend');
  if (!spend.length) return null;
  if (n) {
    // learned: most recent transaction with the same note
    const past = [...state.transactions].reverse().find((t) => t.type === 'expense' && t.envelopeId && normalize(t.note || '') === n);
    if (past && spend.some((e) => e.id === past.envelopeId)) return past.envelopeId;
    // an envelope named in the text
    const named = spend.find((e) => n.includes(normalize(e.name)));
    if (named) return named.id;
    for (const [re, envRe] of KEYWORDS) {
      if (re.test(n)) { const e = spend.find((x) => envRe.test(x.name)); if (e) return e.id; }
    }
  }
  const fallback = spend.find((e) => /other|misc|fun/i.test(e.name) && e.flex) || spend.find((e) => e.flex) || spend[0];
  return fallback.id;
}

const bucket = (h) => (h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 2 : 3);

// Suggestions: frequent notes from the last 60 days, weighted toward the current time of day.
export function suggestions(state, now = new Date(), limit = 3) {
  const from = addDays(today(now), -60);
  const b = bucket(now.getHours());
  const groups = new Map();
  for (const t of state.transactions) {
    if (t.type !== 'expense' || t.auto || t.planId || t.date < from || !t.note) continue;
    const k = normalize(t.note); if (!k) continue;
    const g = groups.get(k) || { note: t.note, envelopeId: t.envelopeId, amounts: {}, score: 0, last: t.date };
    const tb = t.time != null ? bucket(t.time) : null;
    g.score += 1 + (tb === b ? 2 : 0);
    g.amounts[t.amount] = (g.amounts[t.amount] || 0) + 1;
    if (t.date >= g.last) { g.last = t.date; g.envelopeId = t.envelopeId; g.note = t.note; }
    groups.set(k, g);
  }
  const list = [...groups.values()].sort((x, y) => y.score - x.score || y.last.localeCompare(x.last)).slice(0, limit)
    .map((g) => ({ note: g.note, envelopeId: g.envelopeId, amount: Number(Object.entries(g.amounts).sort((a, c) => c[1] - a[1])[0][0]) }));
  if (list.length >= limit) return list;
  const defaults = [
    [['Coffee', 4.5, 'coffee'], ['Bus ticket', 2, 'bus'], ['Breakfast', 6, 'breakfast']],
    [['Lunch', 9, 'lunch'], ['Coffee', 4.5, 'coffee'], ['Groceries', 25, 'groceries']],
    [['Groceries', 25, 'groceries'], ['Coffee', 4.5, 'coffee'], ['Bus ticket', 2, 'bus']],
    [['Dinner', 15, 'dinner'], ['Groceries', 25, 'groceries'], ['Drinks', 12, 'drinks']],
  ][b];
  for (const [note, amount, key] of defaults) {
    if (list.length >= limit) break;
    if (list.some((x) => normalize(x.note) === normalize(note))) continue;
    list.push({ note, amount, envelopeId: guessEnvelope(key, state), isDefault: true });
  }
  return list;
}

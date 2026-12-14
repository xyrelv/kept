// Local-date helpers. All dates are 'YYYY-MM-DD' strings in the user's local time.
export const pad = (n) => String(n).padStart(2, '0');

export function toISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function fromISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function today(now = new Date()) { return toISO(now); }

export function addDays(s, n) {
  const d = fromISO(s); d.setDate(d.getDate() + n); return toISO(d);
}
export function diffDays(a, b) { // b - a in whole days
  return Math.round((fromISO(b) - fromISO(a)) / 86400000);
}
export function addMonths(s, n) {
  const d = fromISO(s);
  const day = d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(day, last));
  return toISO(t);
}
export function addCycle(s, cycle, n = 1) {
  if (cycle === 'weekly') return addDays(s, 7 * n);
  if (cycle === 'biweekly') return addDays(s, 14 * n);
  if (cycle === 'yearly') return addMonths(s, 12 * n);
  return addMonths(s, n);
}
export const monthKey = (s) => s.slice(0, 7);
export function monthStart(s) { return s.slice(0, 8) + '01'; }
export function daysInMonth(s) { const d = fromISO(s); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const weekday = (s) => WD[fromISO(s).getDay()];
export const weekdayLong = (s) => WDL[fromISO(s).getDay()];
export const monthName = (s) => MONL[fromISO(s).getMonth()];
export const shortDate = (s) => `${MON[fromISO(s).getMonth()]} ${fromISO(s).getDate()}`;
export const dayLabel = (s, ref) => {
  const d = diffDays(ref, s);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d > 1 && d < 7) return weekday(s);
  return shortDate(s);
};
export { WD, WDL, MON, MONL };

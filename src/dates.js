export const pad = n => String(n).padStart(2, '0');
export const toKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d); };
/** whole days from a to b (b - a) */
export const diffDays = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 86400000);
export const todayKey = () => toKey(new Date());
/** 0 = Monday … 6 = Sunday */
export const weekdayMon0 = k => (fromKey(k).getDay() + 6) % 7;

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DOW_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** "SUNDAY, JUL 12" */
export const fmtEyebrow = k => { const d = fromKey(k); return `${DOW_LONG[d.getDay()]}, ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`.toUpperCase(); };
/** "Sunday, Jul 12" */
export const fmtLong = k => { const d = fromKey(k); return `${DOW_LONG[d.getDay()]}, ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
/** "Mon, Jul 13" */
export const fmtShort = k => { const d = fromKey(k); return `${DOW_LONG[d.getDay()].slice(0, 3)}, ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
/** "12 Jul" (day first, so it can't be read as a month) */
export const fmtMD = k => { const d = fromKey(k); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
/** Monday of the week containing k */
export const weekStart = k => addDays(k, -weekdayMon0(k));

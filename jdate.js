// Persian (Jalali) dates. Stored dates are always Gregorian "YYYY-MM-DD"; everything shown or picked is شمسی.
export const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
export const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = new Date(s + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };
// is a task on day d? one-day (date), weekly (days = weekday numbers 0 Sun … 6 Sat, with optional from/until), or every day
export const qOn = (q, d) => q.date ? q.date === d : (!q.days || !q.days.length || q.days.includes(new Date(d + "T12:00").getDay())) && (!q.from || d >= q.from) && (!q.until || d <= q.until);
export const daysBetween = (a, b) => Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5);

// Gregorian → [jy, jm, jd] (the browser's own Persian calendar)
export function g2j(s) {
  const p = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(s + "T12:00"));
  const g = t => +p.find(x => x.type === t).value;
  return [g("year"), g("month"), g("day")];
}
// Jalali → Gregorian "YYYY-MM-DD"
export function j2g(jy, jm, jd) {
  jy += 1595; let days = -355668 + 365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097); days %= 146097;
  if (days > 36524) { gy += 100 * Math.floor(--days / 36524); days %= 36524; if (days >= 365) days++; }
  gy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1, gm = 0; const ml = [31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  while (gm < 12 && gd > ml[gm]) gd -= ml[gm++];
  return gy + "-" + String(gm + 1).padStart(2, "0") + "-" + String(gd).padStart(2, "0");
}
const fa = n => Number(n).toLocaleString("fa-IR", { useGrouping: false });
export const faDay = s => { const [, m, d] = g2j(s); return fa(d) + " " + MONTHS[m - 1]; };
export const faFull = s => { const [y, m, d] = g2j(s); return fa(d) + " " + MONTHS[m - 1] + " " + fa(y); };
export const weekday = s => new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(new Date(s + "T12:00"));

// a شمسی date picker: three selects named <name>_d/_m/_y; read it back with readJ(form, name).
// Each day carries its weekday («۱۴ · شنبه», owner 2026-12-05); jRelabel() redoes them when the month or year changes.
const WD = s => new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(new Date(s + "T12:00"));
const mLen = (y, m) => m <= 6 ? 31 : m <= 11 ? 30 : g2j(j2g(y, 12, 30))[1] === 12 ? 30 : 29; // اسفند: 30 only in a leap year
const dayLabel = (y, m, d) => fa(d) + " · " + WD(j2g(y, m, d));
export function jPicker(name, s) {
  const [y, m, d] = g2j(s || today()), Y = g2j(today())[0], n = mLen(y, m);
  const opt = (v, t, on, off) => `<option value="${v}"${on ? " selected" : ""}${off ? " disabled" : ""}>${t}</option>`;
  return `<div class="jpick"><select name="${name}_d" aria-label="روز">${Array.from({ length: 31 }, (_, i) => opt(i + 1, i < n ? dayLabel(y, m, i + 1) : fa(i + 1), i + 1 === d, i >= n)).join("")}</select>
    <select name="${name}_m" aria-label="ماه">${MONTHS.map((t, i) => opt(i + 1, t, i + 1 === m)).join("")}</select>
    <select name="${name}_y" aria-label="سال">${[Y - 1, Y, Y + 1, Y + 2].map(v => opt(v, fa(v), v === y)).join("")}</select></div>`;
}
export function jRelabel(box) {
  const [ds, ms, ys] = box.querySelectorAll("select"), y = +ys.value, m = +ms.value, n = mLen(y, m);
  if (+ds.value > n) ds.value = String(n);
  [...ds.options].forEach((o, i) => { o.disabled = i >= n; o.textContent = i < n ? dayLabel(y, m, i + 1) : fa(i + 1); });
}
export function readJ(f, name) {
  const g = k => +(f.get ? f.get(name + "_" + k) : f.querySelector(`[name=${name}_${k}]`).value);
  let d = g("d"); const m = g("m"), y = g("y");
  if (m > 6 && d > 30) d = 30; // months 7–12 have 30 days (اسفند 29/30: the conversion rolls over safely)
  return j2g(y, m, d);
}

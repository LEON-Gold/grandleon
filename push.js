// Phone reminders (owner 2026-12-05: «پوش نوتیف هم براش بذار»). Real Web Push through the Leon server (api.leongold.net,
// gl.mjs): it keeps only the phones' push addresses and the coming reminders (time, title, one line), never the app's data.
// Each timed task (every day or one day) becomes a reminder at its time (or a few minutes before); the System's timed
// quests for today too; the morning coach and the night review are optional. The whole coming 14 days are sent at once
// whenever they change. The server access key is made by the first device and kept in the synced data (S.pushKey).
import { today, addDays } from "./jdate.js?v=38";

const API = "https://api.leongold.net/api/gl/push", LK = "grandleon.push";
const b64u = s => { const p = "=".repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, c => c.charCodeAt(0)); };
const faT = t => t.replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);

export function pushModule(ctx) {
  const S = () => ctx.S, P = () => (S().pushPrefs = S().pushPrefs || { lead: 0, am: false, pm: false });
  const local = () => { try { return JSON.parse(localStorage.getItem(LK)) || {}; } catch { return {}; } };
  const setLocal = v => localStorage.setItem(LK, JSON.stringify(v));
  const can = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const standalone = () => navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const isOn = () => !!local().on && can() && Notification.permission === "granted";
  const call = (p, method = "GET", body) => fetch(API + p, { method, headers: { "Content-Type": "application/json", ...(S().pushKey ? { "X-GL-Key": S().pushKey } : {}) }, body: body ? JSON.stringify(body) : undefined });

  async function on() {
    if (!can()) return ctx.toast(standalone() ? "این مرورگر یادآور را پشتیبانی نمی‌کند" : "اول اپ را به صفحه‌ی اصلی اضافه کن و از همان آیکون باز کن");
    if (await Notification.requestPermission() !== "granted") return ctx.toast("اجازه‌ی اعلان داده نشد؛ از تنظیمات آیفون روشنش کن");
    try {
      const reg = await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready;
      if (!S().pushKey) {
        const r = await call("/claim", "POST");
        if (r.status === 409) return ctx.toast("کلید یادآور روی دستگاه دیگری ساخته شده؛ اول همگام‌سازی را روشن کن");
        if (!r.ok) throw 0; S().pushKey = (await r.json()).key; ctx.save();
      }
      const { key } = await (await call("/key")).json();
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
      const r = await call("/sub", "POST", sub.toJSON()); if (!r.ok) throw 0;
      setLocal({ on: true, ep: sub.endpoint }); await plan(true); ctx.toast("یادآورها روشن شد"); ctx.render();
    } catch { ctx.toast("وصل شدن به سرور یادآور نشد؛ دوباره امتحان کن"); }
  }
  async function off() {
    const l = local(); setLocal({});
    try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription();
      if (sub) { await call("/unsub", "POST", { endpoint: sub.endpoint }); await sub.unsubscribe(); } else if (l.ep) await call("/unsub", "POST", { endpoint: l.ep }); } catch {}
    ctx.toast("یادآورها در این دستگاه خاموش شد"); ctx.render();
  }
  async function test() { const r = await call("/test", "POST").catch(() => null); ctx.toast(r && r.ok ? "یک یادآور آزمایشی فرستاده شد" : "فرستاده نشد؛ دوباره روشنش کن"); }

  // the coming 14 days of reminders
  function items() {
    const s = S(), pr = P(), lead = (+pr.lead || 0) * 60e3, now = Date.now(), t = today(), out = [];
    const at = (d, tm) => new Date(d + "T" + tm + ":00").getTime() - lead;
    const add = (d, tm, tag, title, body) => { const x = at(d, tm); if (x > now) out.push({ at: x, tag, title, body }); };
    for (let i = 0; i < 14; i++) {
      const d = addDays(t, i);
      // the day's agenda (planner.js): own tasks with their own or planned time, today's System quests, the routine's steps
      for (const q of ctx.agenda(d)) if (q.time && !q.ok)
        add(d, q.time, (q.src || "q") + ":" + q.id + ":" + d, faT(q.time) + " · " + q.t, (q.src === "r" ? "روتین" : q.sys ? "مأموریت سیستم" : (ctx.DIMS[q.k] || ["کار"])[0]) + (lead ? ` · ${faT(String(pr.lead))} دقیقه‌ی دیگر` : ""));
      if (pr.am) add(d, "08:00", "am:" + d, "صبح بخیر · وقت مربی", "برو پیش مربی و مأموریت‌های امروز را بگیر.");
      if (pr.pm) add(d, "21:30", "pm:" + d, "مرور امشب", "روزت را با مربی مرور کن؛ دو دقیقه.");
    }
    return out.sort((a, b) => a.at - b.at);
  }
  let timer = null;
  async function plan(force) {
    if (!isOn() || !S().pushKey) return;
    const it = items(), sig = JSON.stringify(it.map(x => [x.tag, x.at, x.title])), l = local();
    if (!force && l.sig === sig && Date.now() - (l.at || 0) < 6 * 3600e3) return;
    const r = await call("/plan", "PUT", { items: it }).catch(() => null);
    if (r && r.ok) setLocal({ ...local(), sig, at: Date.now() });
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => plan(), 3000); };

  function card() {
    const pr = P(), st = isOn();
    return `<div class="synccard"><div class="lv"><span><i id="pushdot" data-s="${st ? "ok" : ""}"></i> یادآور روی گوشی</span><b>${st ? "روشن" : "خاموش"}</b></div>
      ${st ? `<label>چه وقت خبرم کند؟</label><select data-pl>${[0, 5, 10, 15, 30].map(v => `<option value="${v}"${+pr.lead === v ? " selected" : ""}>${v ? faT(String(v)) + " دقیقه قبل" : "سر ساعت"}</option>`).join("")}</select>
        <label class="ckl"><input type="checkbox" data-pp="am"${pr.am ? " checked" : ""}> هر صبح ساعت ۸: وقت مربی</label>
        <label class="ckl"><input type="checkbox" data-pp="pm"${pr.pm ? " checked" : ""}> هر شب ساعت ۲۱:۳۰: مرور روز</label>
        <div class="two"><button class="add" data-push="test">آزمایش</button><button class="add" data-push="off">خاموش در این دستگاه</button></div>`
      : `<small class="hint">${standalone() || !/iPhone|iPad/.test(navigator.userAgent) ? "کارهایی که ساعت دارند، سر ساعت روی گوشی خبرت می‌کنند." : "روی آیفون فقط وقتی اپ از آیکون صفحه‌ی اصلی باز شده باشد کار می‌کند."}</small>
        <button class="add" data-push="on">روشن کردن یادآورها</button>`}</div>`;
  }
  function click(el) {
    const b = el.closest("[data-push]"); if (!b) return false;
    ({ on, off, test })[b.dataset.push](); return true;
  }
  function change(e) {
    if (e.target.matches("[data-pl]")) { P().lead = +e.target.value; ctx.save(); plan(true); return true; }
    if (e.target.matches("[data-pp]")) { P()[e.target.dataset.pp] = e.target.checked; ctx.save(); plan(true); return true; }
    return false;
  }
  return { card, click, change, soon, plan, isOn, items };
}

// «خودکار» (owner 2026-12-07: «اگه اونقدر وقت داشتم این همه داده هر روز وارد کنم دیگه وقت کار کردن نداشتم»):
// the data comes in by itself. iPhone Shortcuts automations (no tap) put small files into the private data repo,
// folder in/ (LEON-Gold/grandleon-data, the same key as sync); the app reads them on open and every 10 minutes,
// files them in the right parts and deletes them. Sources:
//   health  every night (Shortcut «سلامت»): steps, sleep (bed/wake), weight, workout and mindful minutes
//   sms     every bank SMS (Shortcut «پیامک بانک»): an amount and its direction → a transaction in «درآمد و خرج»
//   place   arriving at / leaving the gym or work (location automations): minutes at the gym, hours at work
// Plus one tap for the day's mood on the home page; nothing else is asked.
const REPO = "LEON-Gold/grandleon-data", API = `https://api.github.com/repos/${REPO}/contents/in`;
const unb64 = s => decodeURIComponent(escape(atob(String(s).replace(/\s/g, ""))));
const lat = s => String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const n = x => { const v = parseFloat(lat(x).replace(/[,،٬\s]/g, "").replace("٫", ".")); return isFinite(v) ? v : 0; };
const hm = x => { const m = lat(x).match(/(\d{1,2})[:٫.](\d{2})/); return m ? String(+m[1]).padStart(2, "0") + ":" + m[2] : ""; };
const mins = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); };

// a bank SMS → { dir, amt (تومان), note } or null. Iranian banks write the amount in rials with a sign or a word.
export function parseSms(text) {
  const t = lat(text).replace(/‌/g, " ");
  const outW = /(برداشت|خرید|انتقال\s*از|پرداخت|کسر|هزینه|-\s*[\d,]{4,})/, inW = /(واریز|انتقال\s*به|بستانکار|سود|\+\s*[\d,]{4,})/;
  // the amount: the number after مبلغ / برداشت / واریز, or a signed number; never the balance (مانده / موجودی)
  const lines = t.split(/\n|\r/).filter(l => !/(مانده|موجودی|ماندہ)/.test(l));
  let amt = 0;
  for (const l of lines) {
    const m = l.match(/(?:مبلغ|برداشت|واریز|خرید|انتقال[^:\d]*|[-+])\s*:?\s*([\d,]{3,})/) || (/(ریال|تومان)/.test(l) && l.match(/([\d,]{4,})/));
    if (m) { amt = n(m[1]); if (/تومان/.test(l) && !/ریال/.test(l)) amt *= 10; break; }
  }
  if (!amt) return null;
  const body = lines.join("\n"), dir = inW.test(body) && !outW.test(body) ? "in" : outW.test(body) ? "out" : /^\s*\+/m.test(body) ? "in" : "out";
  const bank = (t.match(/بانک\s*[؀-ۿ]+/) || [""])[0];
  return { dir, amt: Math.round(amt / 10), note: (bank ? bank + " · " : "") + "پیامک بانک" };
}

export function autoModule(ctx) {
  const token = () => localStorage.getItem("grandleon.gh") || "";
  const H = () => ({ Accept: "application/vnd.github+json", Authorization: "Bearer " + token() });
  const A = () => ctx.S.auto || (ctx.S.auto = { seen: [], log: {}, place: {}, lite: true });
  const P = id => { const S = ctx.S, X = S.parts || (S.parts = {}); return X[id] || (X[id] = id === "money.ledger" ? { tx: [], budget: {} } : id === "psyche.mood" ? { e: {} } : { days: {} }); };
  const day = ts => { const d = new Date(ts); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const note = (d, k, v) => { const L = A().log[d] || (A().log[d] = {}); L[k] = v; };
  let busy = false, last = 0;

  function file(ev, name) {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(ev.d || "") ? ev.d : day(ev.ts ? +ev.ts : Date.parse(name.slice(0, 19).replace(/_/g, ":")) || Date.now());
    if (ev.k === "health") {
      if (n(ev.steps)) { P("body.steps").days[d] = Math.round(n(ev.steps)); note(d, "steps", Math.round(n(ev.steps))); }
      if (n(ev.weight) > 20) { P("body.weight").days[d] = Math.round(n(ev.weight) * 10) / 10; note(d, "weight", P("body.weight").days[d]); }
      if (n(ev.mindful)) { P("psyche.calm").days[d] = Math.round(n(ev.mindful)); note(d, "calm", Math.round(n(ev.mindful))); }
      if (n(ev.workout)) { const g = P("body.gym").days; g[d] = Math.max(g[d] || 0, Math.round(n(ev.workout))); note(d, "gym", g[d]); }
      const bed = hm(ev.bed), wake = hm(ev.wake);
      if (bed && wake) { const N = ctx.S.body.sleep.nights, had = N[d]; N[d] = { bed, wake, q: had ? had.q || 0 : 0, auto: 1 }; note(d, "sleep", ((mins(wake) - mins(bed) + 1440) % 1440) / 60); }
      return true;
    }
    if (ev.k === "sms") {
      const x = parseSms(ev.text || ""); if (!x) return true; const id = "s" + hash(ev.text);
      const L = P("money.ledger").tx; if (L.some(t => t.id === id)) return true;
      L.push({ id, dir: x.dir, cat: "سایر", amt: x.amt, note: x.note, day: d, auto: 1 });
      const lg = A().log[d] || (A().log[d] = {}); lg.tx = (lg.tx || 0) + 1; return true;
    }
    if (ev.k === "place") {
      const ts = ev.ts ? +ev.ts : Date.now(), [where, io] = String(ev.p || "").split("-"), pl = A().place;
      if (io !== "out") { pl[where] = ts; return true; }
      const from = pl[where]; delete pl[where]; if (!from || ts - from > 14 * 36e5 || ts <= from) return true;
      const m = Math.round((ts - from) / 6e4);
      if (where === "gym") { const g = P("body.gym").days; g[d] = Math.max(g[d] || 0, m); note(d, "gym", g[d]); }
      if (where === "work") { const w = P("work.hours").days; w[d] = Math.round(((w[d] || 0) + m / 60) * 10) / 10; note(d, "work", w[d]); }
      return true;
    }
    return true; // unknown: drop it
  }

  // read the inbox, file every event, delete the files
  async function pull(force) {
    if (!token() || busy || !navigator.onLine || (!force && Date.now() - last < 60e3)) return 0;
    busy = true; last = Date.now(); let got = 0;
    try {
      const r = await fetch(API + "?t=" + Date.now(), { headers: H(), cache: "no-store" }); if (!r.ok) return 0;
      const L = (await r.json()).filter(f => f.type === "file").sort((a, b) => a.name < b.name ? -1 : 1);
      for (const f of L) {
        const seen = A().seen.includes(f.sha);
        if (!seen) { try { const j = await (await fetch(f.url, { headers: H(), cache: "no-store" })).json(); let ev = JSON.parse(unb64(j.content).trim()); if (typeof ev.text === "string" && ev.k === undefined) ev = { k: "sms", text: ev.text };
          if (file(ev, f.name)) { A().seen.push(f.sha); got++; } } catch { A().seen.push(f.sha); } }
        fetch(`${API}/${encodeURIComponent(f.name)}`, { method: "DELETE", headers: { ...H(), "Content-Type": "application/json" }, body: JSON.stringify({ message: "read", sha: f.sha }) }).catch(() => {});
      }
      A().seen = A().seen.slice(-300);
      if (got) { ctx.save(); ctx.render(); ctx.toast(got === 1 ? "یک داده‌ی تازه خودکار آمد" : `${got.toLocaleString("fa-IR")} داده‌ی تازه خودکار آمد`); }
    } catch {} finally { busy = false; }
    return got;
  }

  // home: what came in by itself today + the one tap for the mood
  function card() {
    const t = ctx.today(), L = A().log[t] || {}, y = A().log[ctx.addDays(t, -1)] || {}, fa = ctx.fa, M = P("psyche.mood").e[t];
    const bits = [], sl = ctx.S.body.sleep.nights[t];
    if (sl && sl.auto) bits.push(`خواب ${fa(Math.round(((mins(sl.wake) - mins(sl.bed) + 1440) % 1440) / 6) / 10)} ساعت`);
    const st = L.steps || y.steps; if (st) bits.push(`${fa(st)} قدم${L.steps ? "" : " (دیروز)"}`);
    if (L.gym) bits.push(`باشگاه ${fa(L.gym)} دقیقه`); if (L.work) bits.push(`کار ${fa(L.work)} ساعت`);
    if (L.weight) bits.push(`وزن ${fa(L.weight)}`); if (L.tx) bits.push(`${fa(L.tx)} تراکنش بانک`);
    const faces = ["😣", "🙁", "😐", "🙂", "😄"];
    return `<section class="card autoc"><div class="lv"><span>امروز، خودکار</span><b>${token() ? "" : `<button class="lnk" data-tab="me">روشن کن ›</button>`}</b></div>
      <p class="hint">${bits.length ? bits.map(b => `<span class="nw">${b}</span>`).join(" · ") : token() ? "هنوز چیزی نیامده؛ میان‌برهای آیفون خودشان می‌فرستند." : "اول همگام‌سازی را در تنظیمات وصل کن، بعد میان‌برها را."}</p>
      <div class="mood1"><small>حال امروز، یک لمس:</small>${faces.map((f, i) => `<button class="${M && M.mood === i + 1 ? "on" : ""}" data-moodtap="${i + 1}" aria-label="حال ${i + 1}">${f}</button>`).join("")}</div></section>`;
  }

  // settings: how to set up the Shortcuts, once
  function setup() {
    const on = !!token();
    const step = (t, L) => `<details class="rec"><summary>${t}</summary><ol>${L.map(x => `<li>${x}</li>`).join("")}</ol></details>`;
    const put = `«Get Contents of URL»: آدرس <code dir="ltr">https://api.github.com/repos/${REPO}/contents/in/</code> و بعد از آن «Current Date» (قالب <code dir="ltr">yyyyMMdd-HHmmss</code>) و <code dir="ltr">.json</code> — Method: <b>PUT</b> — Headers: <code dir="ltr">Authorization</code> = <code dir="ltr">Bearer</code> + فاصله + کلید (دکمه‌ی پایین) — Request Body: JSON با <code dir="ltr">message</code> = <code dir="ltr">x</code> و <code dir="ltr">content</code> = نتیجه‌ی «Base64 Encode»`;
    return `<section class="card"><div class="lv"><span>ورود خودکار داده</span><b>${on ? "آماده" : "اول همگام‌سازی"}</b></div>
      <p class="hint">یک بار میان‌برهای آیفون را می‌سازی؛ بعد خواب، قدم، وزن، باشگاه، ساعت کار و پیامک‌های بانک خودشان می‌آیند. در هر «Automation» گزینه‌ی <b>Run Immediately</b> را بزن تا چیزی نپرسد.</p>
      ${on ? `<button class="add" data-act="autokey">کپی کلید برای میان‌برها</button>` : ""}
      ${step("۱. سلامت، هر شب ساعت ۲۳:۳۰", [
        "Shortcuts › Automation › + › Time of Day › ۲۳:۳۰، هر روز › Run Immediately › New Blank Automation.",
        "«Find Health Samples»: Steps، Start Date is today → «Calculate Statistics» Sum → اسمش <b>steps</b>.",
        "«Find Health Samples»: Sleep Analysis، Start Date in the last 1 day، مرتب بر اساس Start Date → اولی: Start Date با قالب <code dir='ltr'>HH:mm</code> = <b>bed</b>؛ آخری: End Date با قالب <code dir='ltr'>HH:mm</code> = <b>wake</b>.",
        "(اگر ترازوی هوشمند داری) «Find Health Samples»: Weight، Limit 1، جدیدترین = <b>weight</b>. (اگر ساعت اپل داری) Workouts امروز، Duration جمع به دقیقه = <b>workout</b>؛ Mindful Minutes امروز = <b>mindful</b>.",
        "«Text»: <code dir='ltr'>{\"k\":\"health\",\"steps\":steps,\"bed\":\"bed\",\"wake\":\"wake\",\"weight\":weight,\"workout\":workout,\"mindful\":mindful}</code> (به جای هر اسم، متغیرش را بگذار؛ هر کدام را نداری پاک کن).",
        "«Base64 Encode» روی آن متن.", put]) }
      ${step("۲. پیامک بانک", [
        "Automation › + › Message › Message Contains: <b>ریال</b> (و اگر خواستی Sender: بانک) › Run Immediately.",
        "«Text»: <code dir='ltr'>{\"k\":\"sms\",\"text\":\"…\"}</code> — به جای … متغیر <b>Shortcut Input › Content</b> را بگذار. (اگر متن پیامک چند خط است، به جای این، «Dictionary» با k = sms و text = Content بساز و «Get Dictionary Value» نه، خود Dictionary را بده.)",
        "«Base64 Encode».", put,
        "مبلغ، برداشت یا واریز را خودش می‌فهمد؛ دسته «سایر» می‌شود و بعداً اگر خواستی عوضش کن."]) }
      ${step("۳. باشگاه و محل کار", [
        "Automation › + › Arrive › مکان باشگاه › Run Immediately.",
        "«Text»: <code dir='ltr'>{\"k\":\"place\",\"p\":\"gym\"}</code> → «Base64 Encode» → همان «Get Contents of URL».",
        "یک Automation دیگر با <b>Leave</b> همان مکان و متن <code dir='ltr'>{\"k\":\"place\",\"p\":\"gym-out\"}</code>.",
        "برای مغازه همین دو تا با <code dir='ltr'>work</code> و <code dir='ltr'>work-out</code>: ساعت کار خودش حساب می‌شود."]) }
      <label class="chk"><input type="checkbox" data-autolite${A().lite !== false ? " checked" : ""}> بدون جریمه برای کارهایی که ثبت نشده</label></section>`;
  }

  function click(t) {
    const m = t.closest("[data-moodtap]");
    if (m) { const E = P("psyche.mood").e, d = ctx.today(), had = E[d]; E[d] = { ...(had || {}), mood: +m.dataset.moodtap }; if (!had) ctx.gain(3, "psyche"); ctx.save(); ctx.render(); return true; }
    if (t.dataset.act === "autokey") { navigator.clipboard.writeText(token()).then(() => ctx.toast("کلید کپی شد؛ فقط در میان‌بر بچسبان")); return true; }
    return false;
  }
  function change(t) { if (t.matches("[data-autolite]")) { A().lite = t.checked; ctx.save(); return true; } return false; }
  return { pull, card, setup, click, change, lite: () => A().lite !== false };
}

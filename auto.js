// «خودکار» (owner 2026-12-07: «اگه اونقدر وقت داشتم این همه داده هر روز وارد کنم دیگه وقت کار کردن نداشتم»):
// the data comes in by itself. iPhone Shortcuts automations (no tap) put small files into the private data repo,
// folder in/ (LEON-Gold/grandleon-data, the same key as sync); the app reads them on open and every 10 minutes,
// files them in the right parts and deletes them. Sources:
//   health  every night (Shortcut «سلامت»): steps, sleep (bed/wake), weight, workout and mindful minutes
//   sms     every bank SMS (Shortcut «پیامک بانک»): an amount and its direction → a transaction in «درآمد و خرج»
//   place   arriving at / leaving the gym or work (location automations): minutes at the gym, hours at work
// The owner did not want Shortcuts (2026-12-07), so the home card «ثبت امروز، با یک لمس» is the real way in:
// every daily number is one or two taps. The inbox stays only in case a Shortcut is ever added.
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

  // home: «ثبت با یک لمس» (owner 2026-12-07: «شورت‌کات نیاز نیست، دکمه‌های راحت‌تر بذار تا هی تایپ نکنم»).
  // Every daily number is one or two taps; nothing is typed.
  const now = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const ago = ts => Math.max(1, Math.round((Date.now() - ts) / 6e4));
  const lastOf = days => { const k = Object.keys(days).sort().pop(); return k ? days[k] : 0; };
  const OUT = ["خوراک", "رفت‌وآمد", "رستوران و خوش‌گذرانی", "خرید", "خانه و قبض", "سایر"];
  const AMT = [50e3, 100e3, 200e3, 500e3, 1e6, 2e6, 5e6];
  const short = v => v >= 1e6 ? ctx.fa(v / 1e6) + " میلیون" : ctx.fa(v / 1e3) + " هزار";
  function card() {
    const t = ctx.today(), fa = ctx.fa, a = A(), pl = a.place || (a.place = {}), sl = ctx.S.body.sleep, night = sl.nights[t];
    const water = P("body.water").days[t] || 0, wg = ctx.S.body.waterGoal || 8, steps = P("body.steps").days[t] || 0, gym = P("body.gym").days[t] || 0, work = P("work.hours").days[t] || 0;
    const W = P("body.weight").days, w = W[t] || lastOf(W), M = P("psyche.mood").e[t];
    const spent = P("money.ledger").tx.filter(x => x.day === t && x.dir === "out").reduce((s, x) => s + x.amt, 0);
    const tile = (title, val, body) => `<div class="qt"><div class="qh"><b>${title}</b><small>${val}</small></div><div class="qb">${body}</div></div>`;
    const b = (q, txt, on, v = "") => `<button class="qbtn${on ? " on" : ""}" data-qk="${q}"${v !== "" ? ` data-v="${v}"` : ""}>${txt}</button>`;
    const hrs = n => ((mins(n.wake) - mins(n.bed) + 1440) % 1440) / 60;
    const faces = ["😣", "🙁", "😐", "🙂", "😄"];
    return `<section class="card autoc"><div class="lv"><span>ثبت امروز، با یک لمس</span></div>
      <div class="qgrid">
      ${tile("خواب", night ? `${fa(Math.round(hrs(night) * 10) / 10)} ساعت` : a.bedAt ? "خوابیدی " + fa0(new Date(a.bedAt)) : "—", b("bed", "خوابیدم", !!a.bedAt) + b("wake", "بیدار شدم", !!night))}
      ${tile("آب", `${fa(water)} از ${fa(wg)} لیوان`, b("water", "+ یک لیوان", water >= wg, 1) + (water ? b("water", "−", false, -1) : ""))}
      ${tile("باشگاه", gym ? `${fa(gym)} دقیقه` : pl.gym ? `${fa(ago(pl.gym))} دقیقه است که آنجایی` : "—", pl.gym ? b("gym", "تمرین تمام شد", true) : b("gym", "رسیدم باشگاه") + [30, 60, 90].map(m => b("gymm", fa(m) + "′", gym === m, m)).join(""))}
      ${tile("کار", work ? `${fa(work)} ساعت` : pl.work ? `از ${fa0(new Date(pl.work))}` : "—", pl.work ? b("work", "رفتم از مغازه", true) : b("work", "رسیدم مغازه"))}
      ${tile("قدم", steps ? fa(steps) : "—", [3e3, 5e3, 8e3, 1e4].map(v => b("steps", fa(v / 1e3) + " هزار", steps === v, v)).join(""))}
      ${tile("وزن", w ? fa(w) + " کیلو" + (W[t] ? "" : " (قبلی)") : "—", w ? b("wt", "−", false, -0.1) + b("wt", W[t] ? "ثبت شد" : "همین", !!W[t], 0) + b("wt", "+", false, 0.1) : b("wtset", "اولین وزن"))}
      </div>
      <div class="qt wide"><div class="qh"><b>خرج امروز</b><small>${spent ? fa(spent) + " تومان" : "—"}</small></div>
        <div class="qb">${a.cat ? `<span class="qsel">${esc0(a.cat)} ›</span>${AMT.map(v => b("amt", short(v), false, v)).join("")}${b("amt", "مبلغ دیگر", false, 0)}${b("cat", "×", false, "")}`
          : OUT.map(c => b("cat", c, false, c)).join("") + b("cat", "+ درآمد", false, "in")}</div></div>
      <div class="mood1"><small>حال امروز:</small>${faces.map((f, i) => `<button class="${M && M.mood === i + 1 ? "on" : ""}" data-moodtap="${i + 1}" aria-label="حال ${i + 1}">${f}</button>`).join("")}</div></section>`;
  }
  const hhmm = d => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  const fa0 = d => hhmm(d).replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]);
  const esc0 = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function setup() { return ""; }

  function click(t) {
    const m = t.closest("[data-moodtap]");
    if (m) { const E = P("psyche.mood").e, d = ctx.today(), had = E[d]; E[d] = { ...(had || {}), mood: +m.dataset.moodtap }; if (!had) ctx.gain(3, "psyche"); ctx.save(); ctx.render(); return true; }
    const q = t.closest("[data-qk]"); if (!q) return false;
    return act(q.dataset.qk, q.dataset.v);
  }
  // one action, from a tap or from a spoken sentence (voice.js); quiet = no toast and no repaint (the caller does both)
  function act(k, v, quiet) {
    const d = ctx.today(), a = A(), pl = a.place || (a.place = {}), done = msg => { if (quiet) return msg || true; if (msg) ctx.toast(msg); ctx.save(); ctx.render(); return true; };
    switch (k) {
      case "bed": a.bedAt = Date.now(); return done("شب بخیر؛ صبح «بیدار شدم» را بزن");
      case "wake": { const sl = ctx.S.body.sleep, bed = a.bedAt && Date.now() - a.bedAt < 16 * 36e5 ? hhmm(new Date(a.bedAt)) : sl.bed, had = sl.nights[d];
        sl.nights[d] = { bed, wake: now(), q: had ? had.q || 0 : 0 }; delete a.bedAt; if (!had) ctx.gain(5, "body"); return done("صبح بخیر"); }
      case "water": { const D = P("body.water").days, g = ctx.S.body.waterGoal || 8, x = Math.max(0, (D[d] || 0) + +v); D[d] = x; if (+v > 0) ctx.gain(x === g ? 15 : 1, "body"); return done(x === g && +v > 0 ? "آب امروز کامل شد" : ""); }
      case "gym": if (pl.gym) { file({ k: "place", p: "gym-out", ts: Date.now() }, ""); ctx.gain(10, "body"); return done("خسته نباشی"); } pl.gym = Date.now(); return done("تمرین خوبی داشته باش");
      case "gymm": { const g = P("body.gym").days; if (!g[d]) ctx.gain(10, "body"); g[d] = +v; return done(); }
      case "work": if (pl.work) { file({ k: "place", p: "work-out", ts: Date.now() }, ""); return done("خسته نباشی"); } pl.work = Date.now(); return done("روز خوبی باشد");
      case "steps": { const D = P("body.steps").days; if (!D[d]) ctx.gain(3, "body"); D[d] = +v; return done(); }
      case "wt": { const D = P("body.weight").days, base = D[d] || lastOf(D); D[d] = Math.round((base + +v) * 10) / 10; return done(); }
      case "wtset": { const x = parseFloat(lat(prompt("وزن (کیلو)") || "").replace("٫", ".")); if (x > 20) { P("body.weight").days[d] = Math.round(x * 10) / 10; return done(); } return true; }
      case "cat": a.cat = v === "in" ? "درآمد" : v || ""; if (!a.cat) delete a.cat; return done();
      case "spend": { const o = v || {}; if (!(o.amt > 0)) return false; const inc = o.dir === "in";
        P("money.ledger").tx.push({ id: Math.random().toString(36).slice(2, 10), dir: inc ? "in" : "out", cat: inc ? "کار و فروش" : o.cat || "سایر", amt: o.amt, note: o.note || "", day: d, voice: 1 }); ctx.gain(2, "money"); return done(); }
      case "sleepAt": { const sl = ctx.S.body.sleep, had = sl.nights[d]; sl.nights[d] = { bed: v.bed || (had && had.bed) || sl.bed, wake: v.wake || (had && had.wake) || sl.wake, q: had ? had.q || 0 : 0 }; delete a.bedAt; if (!had) ctx.gain(5, "body"); return done(); }
      case "wtabs": { if (!(+v > 20)) return false; P("body.weight").days[d] = Math.round(+v * 10) / 10; return done(); }
      case "gymin": if (!pl.gym) pl.gym = Date.now(); return done();
      case "gymout": if (pl.gym) { file({ k: "place", p: "gym-out", ts: Date.now() }, ""); ctx.gain(10, "body"); } return done();
      case "workin": if (!pl.work) pl.work = Date.now(); return done();
      case "workout": if (pl.work) file({ k: "place", p: "work-out", ts: Date.now() }, ""); return done();
      case "workh": { const w = P("work.hours").days; w[d] = Math.round(((w[d] || 0) + +v) * 10) / 10; return done(); }
      case "metric": { const D = P(v.id).days; D[d] = Math.round(((D[d] || 0) + v.n) * 10) / 10; ctx.gain(3, v.id.split(".")[0]); return done(); }
      case "mood": { const E = P("psyche.mood").e, had = E[d]; E[d] = { ...(had || {}), mood: +v }; if (!had) ctx.gain(3, "psyche"); return done(); }
      case "amt": { let x = +v; if (!x) { x = n(prompt("مبلغ (تومان)") || ""); if (!x) return true; }
        const inc = a.cat === "درآمد"; P("money.ledger").tx.push({ id: Math.random().toString(36).slice(2, 10), dir: inc ? "in" : "out", cat: inc ? "کار و فروش" : a.cat, amt: x, note: "", day: d });
        const c = a.cat; delete a.cat; ctx.gain(2, "money"); return done(`${inc ? "درآمد" : c}: ${ctx.fa(x)} تومان ثبت شد`); }
    }
    return false;
  }
  function change() { return false; }
  // the iPhone app (native.js) hands Apple Health days straight in, in the same shape as the Shortcut's files
  const ingest = ev => file(ev, "");
  return { pull, ingest, card, setup, click, change, act, P, lite: () => A().lite !== false };
}

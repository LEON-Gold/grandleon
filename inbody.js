// «آنالیز بدن» (owner 2026-12-05 sent their InBody report: «بی ام ای بدن»). Every body-composition test (InBody or any clinic
// scale) is kept by date: weight, skeletal muscle, fat, body-fat %, BMI, visceral fat, water, protein, minerals, BMR, waist-hip,
// the device's score and targets, with the normal range printed on that report, and the segmental lean/fat if given.
// The page shows the latest test against its ranges, the change since the one before, the targets and the history.
// Saving a test also writes its weight into «وزن» for that day. Data: S.body.scans = [scan] (synced like the rest).
// A test can also arrive as a link (#inbody=<base64url JSON>): the hash never reaches a server; it is read once and removed.
import { today, faDay, faFull, jPicker, readJ } from "./jdate.js?v=68";

const uid = () => Math.random().toString(36).slice(2, 10);
const fa = (n, d = 1) => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: d });
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = s => { const x = String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،٬\s]/g, "").replace("٫", "."); return x === "" || isNaN(+x) ? null : +x; };

// key, name, unit, decimals, fixed normal range (when the report does not print one), lower is better?
export const F = [
  ["weight", "وزن", "کیلو", 1],
  ["smm", "عضله‌ی اسکلتی", "کیلو", 1],
  ["fat", "چربی بدن", "کیلو", 1],
  ["pbf", "درصد چربی", "٪", 1, [10, 20]],
  ["bmi", "BMI", "", 1, [18.5, 25]],
  ["visceral", "چربی احشایی", "سطح", 0, [1, 9]],
  ["water", "آب بدن", "لیتر", 1],
  ["protein", "پروتئین", "کیلو", 1],
  ["minerals", "مواد معدنی", "کیلو", 2],
  ["ffm", "توده‌ی بدون چربی", "کیلو", 1],
  ["bmr", "متابولیسم پایه", "کالری", 0],
  ["whr", "نسبت دور کمر به باسن", "", 2, [0.8, 0.9]],
  ["score", "امتیاز InBody", "از ۱۰۰", 0],
];
const FM = Object.fromEntries(F.map(f => [f[0], f]));
// which way is good: +1 more is better, -1 less is better
const GOOD = { smm: 1, fat: -1, pbf: -1, bmi: -1, visceral: -1, whr: -1, score: 1, weight: -1 };
const SEG = [["ra", "دست راست"], ["la", "دست چپ"], ["tr", "تنه"], ["rl", "پای راست"], ["ll", "پای چپ"]];

export function inbodyModule(ctx) {
  const S = () => ctx.S;
  const L = () => { const b = S().body || (S().body = {}); return b.scans || (b.scans = []); };
  const sorted = () => L().slice().sort((a, b) => (a.day + (a.time || "")).localeCompare(b.day + (b.time || "")));
  const last = () => { const s = sorted(); return s[s.length - 1] || null; };
  const prev = () => { const s = sorted(); return s[s.length - 2] || null; };
  const range = (s, k) => (s.r && s.r[k]) || FM[k][4] || null;
  const band = (s, k) => { const r = range(s, k), v = s[k]; if (!r || v == null) return ""; return v < r[0] ? "lo" : v > r[1] ? "hi" : "ok"; };
  const BAND = { lo: "پایین‌تر از نرمال", ok: "نرمال", hi: "بالاتر از نرمال" };
  const val = (k, v) => v == null ? "–" : fa(v, FM[k][3]);

  // weight into «وزن» (parts.js body.weight) for that day, if nothing is there yet
  function toWeight(s) {
    if (s.weight == null) return; const P = S().parts || (S().parts = {}); const w = P["body.weight"] || (P["body.weight"] = { days: {} });
    w.days = w.days || {}; if (w.days[s.day] === undefined) w.days[s.day] = s.weight;
  }

  // ---- the card on «بدن» ----
  function card() {
    const s = last();
    return `<div class="subs"><button class="sub" data-sub="inbody" style="--c:var(--d-body)"><b>آنالیز بدن</b><small>${s ? `${faDay(s.day)} · وزن ${val("weight", s.weight)} · BMI ${val("bmi", s.bmi)} · چربی ${val("pbf", s.pbf)}٪` : "نتیجه‌ی InBody را ثبت کن"}</small><i>›</i></button></div>`;
  }

  // a small line for one measure across all tests
  function spark(k) {
    const P = sorted().filter(s => s[k] != null); if (P.length < 2) return "";
    const W = 300, H = 64, xs = P.map((_, i) => 14 + i * (W - 28) / (P.length - 1)), vs = P.map(s => s[k]);
    const lo = Math.min(...vs), hi = Math.max(...vs), sp = hi - lo || 1, Y = v => 14 + (H - 30) * (1 - (v - lo) / sp);
    const pts = P.map((s, i) => `${xs[i].toFixed(1)},${Y(s[k]).toFixed(1)}`).join(" ");
    return `<svg class="ib-sp" viewBox="0 0 ${W} ${H}" role="img" aria-label="${FM[k][1]} در ${fa(P.length)} آزمایش"><polyline points="${pts}"/>${P.map((s, i) => `<circle cx="${xs[i].toFixed(1)}" cy="${Y(s[k]).toFixed(1)}" r="3.5"/><text x="${xs[i].toFixed(1)}" y="${(Y(s[k]) - 7).toFixed(1)}">${val(k, s[k])}</text><text class="d" x="${xs[i].toFixed(1)}" y="${H - 2}">${faDay(s.day)}</text>`).join("")}</svg>`;
  }

  // the BMI / PBF bar: where the value sits between the bands
  function bar(s, k, min, max) {
    const r = range(s, k), v = s[k]; if (v == null || !r) return "";
    const p = x => Math.max(0, Math.min(100, (x - min) / (max - min) * 100));
    return `<div class="ib-bar"><i class="n" style="inset-inline-start:${p(r[0])}%;width:${p(r[1]) - p(r[0])}%"></i><b style="inset-inline-start:${p(v)}%"></b></div>
      <div class="ib-bl"><span>کم</span><span>نرمال ${fa(r[0])}–${fa(r[1])}</span><span>زیاد</span></div>`;
  }

  function page() {
    const s = last(), p = prev();
    const head = `<button class="back" data-act="back-dim">→ بدن</button><h1 class="ttl" style="color:var(--d-body)">آنالیز بدن</h1><p class="lead">نتیجه‌ی هر آزمایش ترکیب بدن (InBody)، با محدوده‌ی نرمال و روندش.</p>`;
    if (!s) return `<div style="--c:var(--d-body)">${head}<section class="card empty">هنوز آزمایشی ثبت نشده.</section><button class="btn wide" data-ib="new">+ ثبت آزمایش</button></div>`;
    const delta = k => { if (!p || p[k] == null || s[k] == null) return ""; const d = s[k] - p[k]; if (Math.abs(d) < 0.05) return `<em class="ib-d">بدون تغییر</em>`;
      const good = GOOD[k] ? Math.sign(d) === GOOD[k] : null; return `<em class="ib-d${good === true ? " up" : good === false ? " down" : ""}">${d > 0 ? "+" : "−"}${fa(Math.abs(d), FM[k][3])}</em>`; };
    const tile = k => { const b = band(s, k), r = range(s, k);
      const bad = b === "hi" ? ["weight", "fat", "pbf", "bmi", "visceral", "whr"].includes(k) : b === "lo" ? !["fat", "pbf", "visceral", "whr"].includes(k) : false;
      return `<div class="ib-t${bad ? " warn" : ""}"><small>${FM[k][1]}</small><b class="num">${val(k, s[k])}<span>${FM[k][2]}</span></b>${delta(k)}${r ? `<i>${b ? BAND[b] + " · " : ""}${fa(r[0], FM[k][3])}–${fa(r[1], FM[k][3])}</i>` : ""}</div>`; };
    const tg = s.tg || {};
    const seg = s.seg && (s.seg.lean || s.seg.fat) ? `<section class="card"><h2>بخش‌به‌بخش</h2><table class="ib-seg"><thead><tr><th></th><th>عضله</th><th>چربی</th></tr></thead><tbody>
      ${SEG.map(([k, n]) => { const l = (s.seg.lean || {})[k], f = (s.seg.fat || {})[k]; return `<tr><th>${n}</th><td class="num">${l ? fa(l[0], 2) + " کیلو<small>" + fa(l[1]) + "٪</small>" : "–"}</td><td class="num">${f ? fa(f[0], 1) + " کیلو<small>" + fa(f[1]) + "٪</small>" : "–"}</td></tr>`; }).join("")}
      </tbody></table><small class="hint">درصد عضله نسبت به حد استاندارد قد و وزن است؛ درصد چربی نسبت به حد نرمال.</small></section>` : "";
    return `<div style="--c:var(--d-body)">${head}
      <section class="card inv ib-hero"><div><small>آخرین آزمایش</small><b>${faFull(s.day)}${s.time ? " · " + fa(+s.time.slice(0, 2), 0) + ":" + s.time.slice(3).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]) : ""}</b>${s.place ? `<small>${esc(s.place)}</small>` : ""}</div>
        ${s.score != null ? `<div class="ib-sc"><b class="num">${fa(s.score, 0)}</b><small>از ۱۰۰</small></div>` : ""}</section>
      <section class="card"><h2>BMI <small class="num">${val("bmi", s.bmi)}</small></h2>${bar(s, "bmi", 10, 40)}
        <h2 style="margin-top:14px">درصد چربی <small class="num">${val("pbf", s.pbf)}٪</small></h2>${bar(s, "pbf", 0, 45)}</section>
      <div class="ib-g">${["weight", "smm", "fat", "pbf", "visceral", "whr", "bmr", "water", "protein", "minerals", "ffm"].filter(k => s[k] != null).map(tile).join("")}</div>
      ${tg.weight != null || tg.fat != null ? `<section class="card"><h2>هدف این آزمایش</h2><div class="ib-tg">
        ${tg.weight != null ? `<div><small>وزن هدف</small><b class="num">${fa(tg.weight)} کیلو</b></div>` : ""}
        ${tg.fat != null ? `<div><small>چربی</small><b class="num">${tg.fat > 0 ? "+" : tg.fat < 0 ? "−" : ""}${fa(Math.abs(tg.fat))} کیلو</b></div>` : ""}
        ${tg.muscle != null ? `<div><small>عضله</small><b class="num">${tg.muscle > 0 ? "+" : tg.muscle < 0 ? "−" : ""}${fa(Math.abs(tg.muscle))} کیلو</b></div>` : ""}
        </div>${s.weight != null && tg.weight != null ? `<small class="hint">تا وزن هدف ${fa(Math.abs(s.weight - tg.weight))} کیلو مانده.</small>` : ""}</section>` : ""}
      ${L().length > 1 ? `<section class="card"><h2>روند</h2>${["weight", "smm", "pbf"].map(k => sorted().filter(x => x[k] != null).length > 1 ? `<div class="ib-tr"><small>${FM[k][1]}</small>${spark(k)}</div>` : "").join("")}</section>` : ""}
      ${seg}
      <button class="btn wide" data-ib="new">+ ثبت آزمایش تازه</button>
      <h2>همه‌ی آزمایش‌ها <small>${fa(L().length)}</small></h2>
      <div class="txs">${sorted().reverse().map(x => `<div class="tx" data-ib="edit" data-id="${x.id}"><span class="d num">${faDay(x.day)}</span><span class="t"><b>وزن ${val("weight", x.weight)} · عضله ${val("smm", x.smm)} · چربی ${val("pbf", x.pbf)}٪</b>${x.place ? `<small>${esc(x.place)}</small>` : ""}</span></div>`).join("")}</div>
    </div>`;
  }

  // ---- add / edit ----
  function form(x) {
    const v = k => x && x[k] != null ? x[k] : "";
    const rg = k => x && x.r && x.r[k] ? x.r[k].join("–") : "";
    const RANGED = ["weight", "water", "protein", "minerals", "fat"];
    return `<h3>${x ? "آزمایش " + faDay(x.day) : "آزمایش تازه"}</h3>
      <label>تاریخ</label>${jPicker("day", x ? x.day : today())}
      <div class="two"><div><label>ساعت</label><input name="time" type="time" value="${x && x.time ? x.time : ""}"></div><div><label>کجا</label><input name="place" value="${esc(x ? x.place || "" : "")}" placeholder="باشگاه / کلینیک"></div></div>
      <div class="ib-f">${F.map(([k, n, u]) => `<div><label>${n}${u ? ` <small>(${u})</small>` : ""}</label><input name="${k}" inputmode="decimal" value="${v(k)}">${RANGED.includes(k) ? `<input class="rg" name="r_${k}" inputmode="decimal" placeholder="نرمال، مثل ۵۵٫۳–۷۴٫۸" value="${rg(k)}">` : ""}</div>`).join("")}</div>
      <label>هدف‌ها <small>(از برگه)</small></label>
      <div class="ib-f"><div><label>وزن هدف</label><input name="tg_weight" inputmode="decimal" value="${x && x.tg && x.tg.weight != null ? x.tg.weight : ""}"></div><div><label>چربی (−/+)</label><input name="tg_fat" inputmode="decimal" value="${x && x.tg && x.tg.fat != null ? x.tg.fat : ""}"></div><div><label>عضله (−/+)</label><input name="tg_muscle" inputmode="decimal" value="${x && x.tg && x.tg.muscle != null ? x.tg.muscle : ""}"></div></div>
      ${x ? `<button type="button" class="add danger" data-ib="del" data-id="${x.id}">پاک کردن</button>` : ""}`;
  }
  function read(f, x) {
    x.day = readJ(f, "day"); x.time = f.get("time") || ""; x.place = (f.get("place") || "").trim();
    for (const [k] of F) { const n = num(f.get(k)); if (n == null) delete x[k]; else x[k] = n; }
    x.r = x.r || {};
    for (const k of ["weight", "water", "protein", "minerals", "fat"]) { const t = String(f.get("r_" + k) || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace("٫", ".").split(/\s*[-–~]\s*/).map(num); if (t.length === 2 && t[0] != null && t[1] != null) x.r[k] = [Math.min(...t), Math.max(...t)]; else delete x.r[k]; }
    // a missing BMI is worked out from the weight and the height of an earlier test
    const h = x.h || (L().find(s => s.h) || {}).h || (S().body.profile || {}).height; if (x.bmi == null && x.weight && h) x.bmi = Math.round(x.weight / (h / 100) ** 2 * 10) / 10;
    x.tg = {}; for (const k of ["weight", "fat", "muscle"]) { const n = num(f.get("tg_" + k)); if (n != null) x.tg[k] = n; }
  }
  function open(x) {
    ctx.sheet(form(x), f => { const y = x || { id: uid() }; read(f, y); if (!x) L().push(y); toWeight(y); ctx.toast(x ? "آزمایش به‌روز شد" : "آزمایش ثبت شد"); });
  }
  function click(t) {
    const b = t.closest("[data-ib]"); if (!b) return false;
    const a = b.dataset.ib, x = L().find(s => s.id === b.dataset.id);
    if (a === "new") open(null);
    else if (a === "edit" && x) open(x);
    else if (a === "del" && x && confirm("این آزمایش پاک شود؟")) { S().body.scans = L().filter(s => s !== x); ctx.closeSheet(); ctx.save(); ctx.render(); }
    return true;
  }

  // a test sent as a link: #inbody=<base64url of JSON [scan…]>
  function importHash() {
    const m = location.hash.match(/^#inbody=([\w-]+)/); if (!m) return false;
    history.replaceState(null, "", location.pathname + location.search);
    try {
      const b = m[1].replace(/-/g, "+").replace(/_/g, "/"), j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))));
      let n = 0;
      for (const s of [].concat(j)) { if (!s || !/^\d{4}-\d\d-\d\d$/.test(s.day)) continue;
        if (L().some(o => o.day === s.day && (o.time || "") === (s.time || ""))) continue;
        const y = { ...s, id: uid() }; if (y.bmi == null && y.weight && y.h) y.bmi = Math.round(y.weight / (y.h / 100) ** 2 * 10) / 10; L().push(y); toWeight(y); n++; }
      ctx.save(); ctx.toast(n ? fa(n) + " آزمایش بدن ثبت شد" : "این آزمایش‌ها قبلاً ثبت شده بودند"); ctx.go(); return true;
    } catch { ctx.toast("لینک آزمایش خوانده نشد"); return false; }
  }

  // for the coach
  const forCoach = () => { const s = last(); if (!s) return "هنوز آزمایش بدن ثبت نشده";
    const o = { date: faFull(s.day) }; for (const [k, n, u] of F) if (s[k] != null) o[n] = s[k] + (u ? " " + u : "") + (range(s, k) ? ` (نرمال ${range(s, k).join("–")})` : "");
    if (s.tg) o["هدف"] = s.tg; const p = prev(); if (p) o["آزمایش قبلی"] = { date: faFull(p.day), وزن: p.weight, عضله: p.smm, درصد_چربی: p.pbf }; return o; };

  // a test read from a file by «هوش لئون» (files.js): same store and the same weight write as the form; one per day+time
  function add(scan) {
    if (L().some(o => o.day === scan.day && (o.time || "") === (scan.time || ""))) return null;
    const y = { ...scan, id: uid() }; const h = y.h || (L().find(s => s.h) || {}).h || (S().body.profile || {}).height;
    if (y.bmi == null && y.weight && h) y.bmi = Math.round(y.weight / (h / 100) ** 2 * 10) / 10;
    L().push(y); toWeight(y); return y;
  }
  return { card, page, click, importHash, forCoach, last, add };
}

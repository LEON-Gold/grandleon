// «روتین روزانه» (owner 2026-12-05: «لئون جیم … می‌خوام اون هم داخل این سیستم باشه ولی گسترده‌تر»): the day's timed steps
// (waking, meals with their menus, the gym session with every exercise, water, sleep) inside «بدن». It can be brought in once
// from «روتین من» (the owner's gym app on api.leongold.net: sign in, read the active plan, sign out; the password is never
// kept) or built here by hand; every step's time and text stays editable. The week is seven templates, one per weekday.
// Data: S.routine = { title, src, at, days: [7 × {label, steps:[step]}] (index = Date.getDay()), log: {date: {done, ex, menu, water}} }
// step: { id, h: "HH:MM" | "", t, detail, kind: step|meal|workout|water, ex: [{n, r, d, g}], menus: [[name, text]], water }
import { today, addDays, faDay, weekday } from "./jdate.js?v=35";

const GYM = "https://api.leongold.net/api/gym/";
const uid = () => Math.random().toString(36).slice(2, 10);
const fa = n => Number(n).toLocaleString("fa-IR");
const faT = t => String(t || "").replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
const en = s => String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const WDN = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
const ORD = ["", "اول", "دوم", "سوم", "چهارم", "پنجم", "ششم"];
const wdOf = d => new Date(d + "T12:00").getDay();
// "۱۷:۳۰", "17.30", "ساعت ۷" → "17:30" / "07:00"; anything else → ""
export function hhmm(x) {
  const s = en(x), m = s.match(/(\d{1,2})\s*[:٫.]\s*(\d{2})/) || s.match(/(?:^|\D)(\d{1,2})(?:\D|$)/);
  if (!m) return ""; const h = +m[1], mi = m[2] ? +m[2] : 0; return h < 24 && mi < 60 ? String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0") : "";
}
const blankDay = wd => ({ label: WDN[wd], steps: [] });

// «روتین من»'s plan → seven weekday templates (same rules as the gym page: byDay, or steps filtered by training/rest days)
export function fromGym(data) {
  const p = data && data.plans && (data.plans[data.active] || data.plans.custom || data.plans.generated);
  if (!p) return null;
  const isTrain = k => p.byDay ? (p.byDay[k] || []).some(s => s.workout) : k !== "rest";
  const stepsOf = (k, wd) => { if (p.byDay) return p.byDay[k] || []; const tr = isTrain(k), friRest = wd === 5 && !tr;
    return (p.steps || []).filter(s => (!s.on || (s.on === "train") === tr) && (!s.when || (s.when === "friRest") === friRest)); };
  const menus = cat => { const m = data.diet && data.diet.menus && data.diet.menus[cat]; return (m && m.length ? m : (p.menus && p.menus[cat])) || []; };
  const label = k => { const d = (p.dayKeys || []).find(x => String(x[0]) === String(k)); return d ? d[1] + (d[2] ? " · " + d[2] : "") : ""; };
  const days = [0, 1, 2, 3, 4, 5, 6].map(wd => {
    const k = String((p.week || [])[wd] ?? "rest");
    return { label: label(k) || WDN[wd], steps: stepsOf(k, wd).map(s => {
      const w = s.workout ? (p.workouts || {})[s.workout === true ? k : s.workout] : null;
      const t = w ? String(s.t || "").replace("{name}", w.name || "").replace("{ord}", ORD[+k] || k) : String(s.t || "");
      const ex = w ? [{ n: "گرم کردن", r: w.warm || "" }, ...(w.ex || []), { n: "سرد کردن", r: w.cool || "" }]
        .flatMap(e => e.g ? (e.items || []).map(x => ({ n: x.n, r: x.r || "", d: x.d || "", g: e.g })) : [{ n: e.n, r: e.r || "", d: e.d || "" }]).map(e => ({ id: uid(), ...e })) : null;
      return { id: String(s.id || uid()), h: hhmm(s.h), t: t.trim(), detail: String(s.detail || ""), kind: w ? "workout" : s.menu ? "meal" : s.water ? "water" : "step",
        ex, menus: s.menu ? menus(s.menu).map(m => [String(m[0]), String(m[1] || "")]) : null, water: s.water ? (typeof s.water === "number" ? s.water : p.water || 8) : 0 };
    }) };
  });
  return { title: String(p.title || "روتین من"), sub: String(p.subtitle || ""), days };
}

export function routineModule(ctx) {
  const R = () => ctx.S.routine;
  let view = null; // the date open on the routine page
  const dayOf = d => R() && R().days ? R().days[wdOf(d)] : null;
  const rec = d => (R().log[d] = R().log[d] || { done: {}, ex: {}, menu: {}, water: 0 });
  const isDone = (s, r) => !r ? false : s.kind === "water" ? r.water >= s.water : s.kind === "workout" && s.ex && s.ex.length ? s.ex.every(e => r.ex[e.id]) : !!r.done[s.id];
  // a date's steps, for the home timeline, the reminders and the planner
  function stepsOn(d) {
    const D = dayOf(d); if (!D) return [];
    const r = R().log[d];
    return D.steps.map(s => ({ id: "r:" + s.id, rid: s.id, t: s.t, time: s.h, k: "body", kind: s.kind, ok: isDone(s, r), dur: s.kind === "workout" ? Math.max(45, Math.min(120, (s.ex || []).length * 6)) : s.kind === "meal" ? 30 : 15 }));
  }

  // ---- the card on «بدن» ----
  function card() {
    const r = R(), t = today(), L = r ? stepsOn(t) : [];
    const n = L.filter(x => x.ok).length, nxt = L.filter(x => !x.ok && x.time).sort((a, b) => a.time.localeCompare(b.time))[0];
    return `<div class="subs"><button class="sub" data-sub="routine" style="--c:var(--d-body)"><b>روتین روزانه</b><small>${r ? `${esc(r.title)} · امروز ${fa(n)} از ${fa(L.length)}${nxt ? " · بعدی " + faT(nxt.time) + " " + esc(nxt.t) : ""}` : "باشگاه، وعده‌ها، آب و خواب با ساعت"}</small><i>›</i></button></div>`;
  }

  // ---- the page ----
  function page() {
    const r = R(), t = today();
    if (!r) return `<button class="back" data-act="back-body">→ بدن</button><h2>روتین روزانه</h2>
      <section class="card"><p>همه‌ی کارهای ثابت روزت با ساعت: بیدار شدن، وعده‌ها و منوی هر کدام، باشگاه با تک‌تک حرکت‌ها، آب و خواب. هر روز تیک می‌خورند، روی خانه سر ساعتشان می‌نشینند و یادآور گوشی برایشان می‌آید.</p>
        <button class="btn wide" data-rt="gym">آوردن از «روتین من»</button><button class="add" data-rt="blank">خودم از صفر می‌سازم</button></section>`;
    if (!view || view < addDays(t, -30)) view = t;
    const d = view, D = dayOf(d), g = rec(d), wd = wdOf(d), back = (wd + 1) % 7, wk = Array.from({ length: 7 }, (_, i) => addDays(d, i - back));
    const steps = D.steps.slice().sort((a, b) => (a.h || "99").localeCompare(b.h || "99")), done = steps.filter(s => isDone(s, g)).length;
    return `<button class="back" data-act="back-body">→ بدن</button>
      <h2>${esc(r.title)} <small>${r.src === "gym" ? "از «روتین من»" : "روتین خودم"}</small></h2>
      <div class="days">${wk.map(x => `<button class="day${x === d ? " on" : ""}${x === t ? " today" : ""}" data-rday="${x}"><small>${"یدسچپجش"[wdOf(x)]}</small><b class="num">${faDay(x).split(" ")[0]}</b></button>`).join("")}</div>
      <section class="card plan"><div class="ph"><div><b>${esc(D.label)}</b><small>${weekday(d)} ${faDay(d)}${d === t ? " · امروز" : ""}</small></div><span class="pct num">${fa(done)}<small> از ${fa(steps.length)}</small></span></div>
        <div class="bar"><i style="width:${steps.length ? done / steps.length * 100 : 0}%"></i></div></section>
      <div class="rsteps">${steps.map(s => stepHTML(s, g)).join("") || `<p class="hint">این روز قدمی ندارد.</p>`}</div>
      <button class="add" data-rt="add">+ قدم تازه برای ${esc(WDN[wd])}</button>
      <div class="two"><button class="add" data-rt="copy">کپی این روز به روزهای دیگر</button>${r.src === "gym" ? `<button class="add" data-rt="gym">دوباره آوردن از «روتین من»</button>` : `<button class="add" data-rt="gym">آوردن از «روتین من»</button>`}</div>
      <button class="add danger" data-rt="drop">پاک کردن روتین</button>`;
  }
  function stepHTML(s, g) {
    const ok = isDone(s, g);
    let h = `<div class="rstep${ok ? " ok" : ""}"><button class="tick" data-rtick="${s.id}" aria-label="انجام شد: ${esc(s.t)}" aria-pressed="${ok}">${ok ? "✓" : ""}</button><div class="rb">
      <div class="rt">${s.h ? `<span class="hour num">${faT(s.h)}</span>` : ""}<b>${esc(s.t)}</b><button class="qe" data-redit="${s.id}" aria-label="ویرایش">⋯</button></div>${s.detail ? `<small>${esc(s.detail)}</small>` : ""}`;
    if (s.kind === "meal" && s.menus && s.menus.length) { const sel = g.menu[s.id];
      h += `<div class="chips">${s.menus.map((m, i) => `<button class="chip${sel === i ? " on" : ""}" data-rmenu="${s.id}" data-i="${i}">${esc(m[0])}</button>`).join("")}</div>${sel != null && s.menus[sel] ? `<p class="menu">${esc(s.menus[sel][1])}</p>` : ""}`; }
    if (s.kind === "workout" && s.ex) { const n = s.ex.filter(e => g.ex[e.id]).length;
      h += `<small>${fa(n)} از ${fa(s.ex.length)} حرکت</small><ul class="ex">${s.ex.map(e => `<li class="${g.ex[e.id] ? "ok" : ""}"><button class="tick sm" data-rex="${s.id}" data-e="${e.id}" aria-label="انجام شد: ${esc(e.n)}">${g.ex[e.id] ? "✓" : ""}</button><span>${e.g ? `<em>${esc(e.g)}</em> ` : ""}${esc(e.n)}</span><span class="reps num">${esc(faT(e.r))}</span></li>`).join("")}</ul>`; }
    if (s.kind === "water") h += `<div class="water">${Array.from({ length: s.water }, (_, i) => `<button class="${i < g.water ? "full" : ""}" data-rwater="${i + 1}" aria-label="لیوان ${fa(i + 1)}"></button>`).join("")}</div>`;
    return h + `</div></div>`;
  }

  // ---- editing ----
  const stepForm = s => `<h3>${s ? "ویرایش قدم" : "قدم تازه"}</h3><label>چه کاری؟</label><input name="t" required autocomplete="off" value="${s ? esc(s.t) : ""}">
    <label>ساعت</label><input name="h" type="time" value="${s ? s.h : ""}"><label>توضیح (اختیاری)</label><input name="detail" autocomplete="off" value="${s ? esc(s.detail) : ""}">
    ${s ? "" : `<label>نوع</label><select name="kind"><option value="step">کار</option><option value="meal">وعده‌ی غذا</option><option value="workout">تمرین</option><option value="water">آب</option></select>`}
    ${s && s.kind === "workout" || !s ? `<label>حرکت‌ها (هر خط یکی: نام، بعد تعداد مثل ۴×۱۲)</label><textarea name="ex" rows="5">${s && s.ex ? esc(s.ex.map(e => e.n + (e.r ? " " + e.r : "")).join("\n")) : ""}</textarea>` : ""}
    ${s && s.kind === "meal" || !s ? `<label>منوها (هر خط یکی؛ «نام: مقدارها»)</label><textarea name="menus" rows="4">${s && s.menus ? esc(s.menus.map(m => m[0] + (m[1] ? ": " + m[1] : "")).join("\n")) : ""}</textarea>` : ""}
    <label class="ckl"><input type="checkbox" name="all"> برای همه‌ی روزهای هفته</label>
    ${s ? `<button type="button" class="add danger" data-rdel="${s.id}">حذف این قدم</button>` : ""}`;
  const readEx = (txt, old = []) => String(txt || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => { const m = en(l).match(/^(.*?)\s+(\d+\s*[×xX*]\s*[\d\-–]+.*|\d+\s*(?:دقیقه|ثانیه|ست).*)$/); const n = (m ? m[1] : l).trim(), r = m ? m[2].trim() : "";
    const o = old.find(e => e.n === n); return { id: o ? o.id : uid(), n, r, d: o ? o.d : "", g: o ? o.g : "" }; });
  const readMenus = txt => String(txt || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => { const i = l.search(/[:：]/); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, ""]; });
  function edit(id) {
    const wd = wdOf(view), s = R().days[wd].steps.find(x => x.id === id); if (!s) return;
    ctx.sheet(stepForm(s), f => {
      const ch = { h: f.get("h") || "", t: String(f.get("t")).trim(), detail: String(f.get("detail") || "").trim() };
      const targets = f.get("all") ? R().days.flatMap(D => D.steps.filter(x => x.id === id || (x.t === s.t && x.kind === s.kind))) : [s];
      for (const x of targets) { Object.assign(x, ch); if (x.kind === "workout" && f.has("ex")) x.ex = readEx(f.get("ex"), x.ex || []); if (x.kind === "meal" && f.has("menus")) x.menus = readMenus(f.get("menus")); }
      ctx.save(); ctx.render(); });
  }
  function add() {
    const wd = wdOf(view);
    ctx.sheet(stepForm(null), f => {
      const kind = f.get("kind") || "step", base = { h: f.get("h") || "", t: String(f.get("t")).trim(), detail: String(f.get("detail") || "").trim(), kind,
        ex: kind === "workout" ? readEx(f.get("ex")) : null, menus: kind === "meal" ? readMenus(f.get("menus")) : null, water: kind === "water" ? 8 : 0 };
      const id = uid(); for (const i of f.get("all") ? [0, 1, 2, 3, 4, 5, 6] : [wd]) R().days[i].steps.push({ ...base, id, ex: base.ex && base.ex.map(e => ({ ...e })) });
      ctx.save(); ctx.render(); });
  }
  function copy() {
    const wd = wdOf(view);
    ctx.sheet(`<h3>کپی «${esc(WDN[wd])}» به:</h3>${[6, 0, 1, 2, 3, 4, 5].filter(i => i !== wd).map(i => `<label class="ckl"><input type="checkbox" name="d${i}"> ${WDN[i]}</label>`).join("")}<p class="hint">قدم‌های آن روزها با این روز عوض می‌شود.</p>`, f => {
      const src = R().days[wd]; for (let i = 0; i < 7; i++) if (f.get("d" + i)) R().days[i] = { label: src.label, steps: JSON.parse(JSON.stringify(src.steps)) };
      ctx.save(); ctx.render(); ctx.toast("کپی شد"); });
  }
  function gym() {
    ctx.sheet(`<h3>آوردن از «روتین من»</h3><p class="hint">با همان نام کاربری و رمز «روتین من» وارد شو. فقط برنامه‌ی فعالت یک بار خوانده می‌شود؛ رمز جایی نگه داشته نمی‌شود.${R() ? " روتین فعلی این‌جا با آن عوض می‌شود (تیک‌های روزها می‌مانند)." : ""}</p>
      <label>نام کاربری</label><input name="u" dir="ltr" autocomplete="username" autocapitalize="off" required><label>رمز</label><input name="p" type="password" dir="ltr" autocomplete="current-password" required>`, f => { load(String(f.get("u")), String(f.get("p"))); });
  }
  async function load(u, p) {
    ctx.toast("در حال خواندن «روتین من»…");
    try {
      const r = await fetch(GYM + "login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ u, p }) });
      if (r.status === 401) return ctx.toast("نام کاربری یا رمز درست نیست"); if (r.status === 429) return ctx.toast("چند بار اشتباه شد؛ ربع ساعت دیگر"); if (!r.ok) throw 0;
      const { token } = await r.json(), H = { Authorization: "Bearer " + token };
      const d = await (await fetch(GYM + "data", { headers: H })).json();
      fetch(GYM + "logout", { method: "POST", headers: H }).catch(() => {});
      const x = fromGym(d.data); if (!x) return ctx.toast("در «روتین من» هنوز برنامه‌ای نیست");
      const log = R() ? R().log : {};
      ctx.S.routine = { ...x, src: "gym", at: Date.now(), log }; view = today();
      ctx.save(); ctx.render(); ctx.toast("روتین آمد: " + x.title);
    } catch { ctx.toast("به سرور «روتین من» وصل نشد؛ دوباره امتحان کن"); }
  }
  function blank() {
    const sl = ctx.S.body.sleep, b = (t, h, kind = "step", extra = {}) => ({ id: uid(), h, t, detail: "", kind, ex: null, menus: null, water: 0, ...extra });
    ctx.S.routine = { title: "روتین من", src: "own", at: Date.now(), log: {}, days: [0, 1, 2, 3, 4, 5, 6].map(wd => ({ label: WDN[wd], steps: [
      b("بیدار شدن", sl.wake || "07:00"), b("صبحانه", "08:00", "meal"), b("ناهار", "13:30", "meal"), b("آب", "", "water", { water: 8 }), b("شام", "20:00", "meal"), b("خواب", sl.bed || "23:30")] })) };
    view = today(); ctx.save(); ctx.render(); ctx.toast("یک روتین ساده ساخته شد؛ هر قدم را با ⋯ عوض کن");
  }

  function click(t) {
    const a = t.closest("[data-rt],[data-rday],[data-rtick],[data-rex],[data-rmenu],[data-rwater],[data-redit],[data-rdel]"); if (!a) return false;
    const D = a.dataset;
    if (D.rt === "gym") gym(); else if (D.rt === "blank") blank(); else if (D.rt === "add") add(); else if (D.rt === "copy") copy();
    else if (D.rt === "drop") { if (confirm("روتین پاک شود؟")) { ctx.S.routine = null; ctx.save(); ctx.render(); } }
    else if (D.rday) { view = D.rday; ctx.render(); }
    else if (D.redit) edit(D.redit);
    else if (D.rdel) { if (confirm("این قدم حذف شود؟")) { const D2 = R().days[wdOf(view)]; D2.steps = D2.steps.filter(x => x.id !== D.rdel); ctx.closeSheet(); ctx.save(); ctx.render(); } }
    else {
      const g = rec(view), steps = dayOf(view).steps, live = view === today(), before = steps.filter(s => isDone(s, g)).length;
      if (D.rtick) { const s = steps.find(x => x.id === D.rtick), was = isDone(s, g);
        if (s.kind === "water") g.water = was ? 0 : s.water; else if (s.kind === "workout" && s.ex && s.ex.length) s.ex.forEach(e => g.ex[e.id] = !was); else g.done[s.id] = !was;
        if (live) ctx.gain(was ? -(s.kind === "workout" ? 20 : 3) : s.kind === "workout" ? 20 : 3, "body"); }
      else if (D.rex) { g.ex[D.e] = !g.ex[D.e]; if (live) ctx.gain(g.ex[D.e] ? 1 : -1, "body"); }
      else if (D.rmenu) { const i = +D.i; if (g.menu[D.rmenu] === i) { delete g.menu[D.rmenu]; g.done[D.rmenu] = false; } else { g.menu[D.rmenu] = i; g.done[D.rmenu] = true; } }
      else if (D.rwater) { const n = +D.rwater; g.water = g.water === n ? n - 1 : n; }
      const after = steps.filter(s => isDone(s, g)).length;
      if (live && after === steps.length && before < steps.length) { ctx.gain(30, "body"); ctx.toast("روتین امروز کامل شد: ۳۰+ امتیاز"); }
      ctx.save(); ctx.render();
    }
    return true;
  }
  return { card, page, click, stepsOn, open: d => { view = d || today(); } };
}

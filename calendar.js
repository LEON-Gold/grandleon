// «تقویم» (owner 2026-12-05: «یه صفحه جدا برای کلندر بساز و همه بخش‌ها رو قابل ویرایش بکن؛ برای ورزش و باقی چیزا که دیفالت دارن
// مثلاً نیم ساعت ویرایش بذار» and «مطابق با روتین من باید برنامه‌ی خواب رو هم تو کلندر نشون بده»).
// One day on a 24-hour line: every item of planner.agenda() as a block as long as it takes, the night's sleep as a band
// (from the routine's «خواب» / «بیدار» times, else the sleep targets), and the untimed ones under it. Tapping any block
// opens its time and length: «همیشه» writes it to where it comes from (the routine step on every day, the task, the class,
// the sleep target) and the length to S.cal.dur; «فقط همین روز» keeps both for that date only (S.dayPlan / S.cal.day).
import { today, addDays, faDay, faFull, weekday } from "./jdate.js?v=71";
import { toM, toT, durOf } from "./planner.js?v=71";

const fa = n => Number(n).toLocaleString("fa-IR");
const faT = t => String(t || "").replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const PX = 56; // pixels per hour
const wdOf = d => new Date(d + "T12:00").getDay();
const ARR = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const isSleep = t => /^(?!.*بیدار).*خواب/.test(t), isWake = t => /بیدار/.test(t);
const lenTxt = m => m >= 60 ? fa(Math.floor(m / 60)) + " ساعت" + (m % 60 ? " و " + fa(m % 60) + " دقیقه" : "") : fa(m) + " دقیقه";

export function calendarModule(ctx) {
  const S = () => ctx.S;
  const C = () => (S().cal = S().cal || { dur: {}, day: {} });
  const DP = () => (S().dayPlan = S().dayPlan || {});
  let view = null, onSheet = null;

  // the night of date d: bed time (that evening) and wake time (that morning), from the routine, else the targets
  function night(d) {
    const sl = S().body.sleep, st = ctx.routine.stepsOn(d), sb = st.find(x => isSleep(x.t) && x.time), sw = st.find(x => isWake(x.t) && x.time);
    const ov = (DP()[d] || {});
    return { bed: ov.sleep || (sb && sb.time) || sl.bed || "23:30", wake: ov.wake || (sw && sw.time) || sl.wake || "07:00", bedId: sb ? sb.id : "", wakeId: sw ? sw.id : "" };
  }
  // every item of the day with its time and length (the user's lengths first)
  function items(d) {
    const c = C(), dd = c.day[d] || {};
    return ctx.agenda(d).filter(x => !isSleep(x.t)).map(x => {
      const base = x.dur || (x.kind === "workout" ? 60 : x.kind === "meal" ? 30 : durOf(x.t, x.k));
      return { ...x, dur: dd[x.id] || c.dur[x.id] || base, custom: !!(dd[x.id] || c.dur[x.id]) };
    });
  }

  function page() {
    const t = today(); if (!view) view = t;
    const d = view, wd = wdOf(d), sat = addDays(d, -((wd + 1) % 7)), wk = Array.from({ length: 7 }, (_, i) => addDays(sat, i));
    const L = items(d), T = L.filter(x => x.time).sort((a, b) => a.time.localeCompare(b.time)), U = L.filter(x => !x.time);
    const n0 = night(d), bedM = toM(n0.bed), wakeM = toM(n0.wake);
    // lay the timed blocks side by side where they overlap
    const lanes = []; const B = T.map(x => { const a = toM(x.time), b = a + Math.max(15, x.dur); let l = lanes.findIndex(e => e <= a); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = b; return { x, a, b, l }; });
    const moved = (S().reflow || {}).d === d ? S().reflow.ids || [] : [];
    const nL = Math.max(1, lanes.length), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    const hpx = (a, b) => Math.max(28, (Math.min(b, 1440) - a) / 60 * PX - 2);
    const blk = ({ x, a, b, l }) => `<button type="button" class="cb${x.ok ? " ok" : ""}${x.kind === "workout" ? " wo" : ""}${hpx(a, b) < 46 ? " sm" : ""}" data-cal="${esc(x.id)}" style="--c:${ctx.cv(x.k)};top:${(a / 60 * PX).toFixed(1)}px;height:${hpx(a, b).toFixed(1)}px;inset-inline-start:calc(${(l / nL * 100).toFixed(2)}% + 2px);width:calc(${(100 / nL).toFixed(2)}% - 4px)">
        <b>${esc(x.t)}</b><small>${faT(x.time)} · ${lenTxt(x.dur)}${x.ok ? " · ✓" : moved.includes(x.id) ? " · مربی جابه‌جا کرد" : ""}</small></button>`;
    const sleepBand = (a, b, lbl) => b > a ? `<button type="button" class="cb sleep${(b - a) / 60 * PX < 46 ? " sm" : ""}" data-cal="sleep" style="top:${(a / 60 * PX).toFixed(1)}px;height:${Math.max(28, (b - a) / 60 * PX).toFixed(1)}px;inset-inline-start:2px;width:calc(100% - 4px)"><b>${lbl}</b><small>${faT(n0.bed)} تا ${faT(n0.wake)} · ${lenTxt(((wakeM - bedM) + 1440) % 1440 || 1440)}</small></button>` : "";
    return `<div class="calv"><header><h1>تقویم</h1><p class="sub">${faFull(d)}، ${weekday(d)}${d === t ? "، امروز" : ` · <button class="reset" data-cday="${t}" type="button">برگشت به امروز</button>`}</p></header>
      <div class="wk"><button class="iconbtn" data-cday="${addDays(d, -7)}" type="button" aria-label="هفته قبل">${ARR("m9 6 6 6-6 6")}</button>
        <div class="wkdays" role="group" aria-label="روزهای هفته">${wk.map(x => { const n = ctx.agenda(x).length; return `<button type="button" data-cday="${x}" aria-pressed="${x === d}" class="${x === t ? "today" : ""}"><small>${"یدسچپجش"[wdOf(x)]}</small><b>${faDay(x).split(" ")[0]}</b><i class="dot${n ? "" : " none"}"></i></button>`; }).join("")}</div>
        <button class="iconbtn" data-cday="${addDays(d, 7)}" type="button" aria-label="هفته بعد">${ARR("m15 6-6 6 6 6")}</button></div>
      <div class="two"><button class="add" data-cev="${addDays(d, 1)}">+ برنامه‌ی ${d === t ? "فردا" : faDay(addDays(d, 1))}: کار و بیرون رفتن</button><button class="add" data-cev="${d}">+ برای ${d === t ? "امروز" : faDay(d)}</button></div>
      <p class="hint">روی هر کار بزن تا ساعت و مدتش را عوض کنی.</p>
      ${U.length ? `<h2>بدون ساعت <small>${fa(U.length)}</small></h2><div class="cu">${U.map(x => `<button type="button" class="cpill${x.ok ? " ok" : ""}" data-cal="${esc(x.id)}" style="--c:${ctx.cv(x.k)}">${x.ok ? "✓ " : ""}${esc(x.t)} <small>${lenTxt(x.dur)}</small></button>`).join("")}</div>` : ""}
      <div class="cgrid" style="height:${24 * PX}px">
        ${Array.from({ length: 24 }, (_, h) => `<div class="ch" style="top:${h * PX}px"><span>${fa(h)}:۰۰</span></div>`).join("")}
        <div class="cblocks">${bedM > wakeM ? sleepBand(0, wakeM, "خواب (از دیشب)") + sleepBand(bedM, 1440, "خواب امشب") : sleepBand(bedM, wakeM, "خواب")}${B.map(blk).join("")}
          ${d === t ? `<i class="cnow" style="top:${(nowM / 60 * PX).toFixed(1)}px"></i>` : ""}</div>
      </div></div>`;
  }
  // after drawing: bring the morning (or now) into view
  function scrollIn() {
    const g = document.querySelector(".calv .cgrid"); if (!g) return;
    const d = view, t = today(), m = d === t ? new Date().getHours() * 60 - 60 : toM(night(d).wake) - 30;
    const y = g.getBoundingClientRect().top + scrollY + Math.max(0, m) / 60 * PX - 120; scrollTo(0, Math.max(0, y));
  }

  // ---- the edit sheet ----
  function edit(id) {
    const d = view, sleep = id === "sleep";
    const x = sleep ? null : items(d).find(z => z.id === id); if (!sleep && !x) return;
    const n0 = night(d), every = sleep || ["r", "q", "c"].includes(x.src) && !(x.src === "q" && S().quests.find(q => q.id === id)?.date);
    const chips = [15, 30, 45, 60, 90, 120];
    const body = sleep
      ? `<h3>خواب</h3><div class="two"><div><label>خواب</label><input name="bed" type="time" value="${n0.bed}"></div><div><label>بیدار شدن</label><input name="wake" type="time" value="${n0.wake}"></div></div>`
      : `<h3>${esc(x.t)}</h3><p class="hint">${x.src === "r" ? "از روتین روزانه" : x.src === "c" ? "کلاس دوره" : x.src === "s" ? "مأموریت سیستم" : "کار خودم"}${x.custom ? " · مدت را خودت گذاشته‌ای" : " · مدت پیش‌فرض"}</p>
        <div class="two"><div><label>ساعت شروع</label><input name="time" type="time" value="${x.time || ""}"></div><div><label>مدت (دقیقه)</label><input name="dur" inputmode="numeric" value="${x.dur}"></div></div>
        <div class="durq">${chips.map(m => `<button type="button" data-cdur="${m}" class="${m === x.dur ? "on" : ""}">${m < 60 ? fa(m) + " دقیقه" : m === 60 ? "۱ ساعت" : m === 90 ? "۱٫۵ ساعت" : "۲ ساعت"}</button>`).join("")}</div>`;
    ctx.sheet(body + (every ? `<label>برای</label><div class="seg rep"><label><input type="radio" name="scope" value="all" checked><span>${sleep ? "همه‌ی شب‌ها" : "همیشه"}</span></label><label><input type="radio" name="scope" value="day"><span>فقط ${faDay(d)}</span></label></div>` : ""), f => {
      const all = every && f.get("scope") !== "day";
      if (sleep) {
        const bed = f.get("bed") || n0.bed, wake = f.get("wake") || n0.wake;
        if (all) { S().body.sleep.bed = bed; S().body.sleep.wake = wake; S().body.sleep.mine = true; setStep(n0.bedId, bed, true); setStep(n0.wakeId, wake, true); const o = DP()[d]; if (o) { delete o.sleep; delete o.wake; } }
        else { const o = DP()[d] = DP()[d] || {}; o.sleep = bed; o.wake = wake; }
        ctx.toast("خواب ثبت شد"); return;
      }
      const tm = /^\d{2}:\d{2}$/.test(f.get("time") || "") ? f.get("time") : "", dur = Math.max(5, Math.min(600, +String(f.get("dur")).replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c)) || x.dur));
      const c = C();
      if (all) {
        c.dur[id] = dur; if (c.day[d]) delete c.day[d][id];
        if (x.src === "r") { setStep(x.rid, tm, true); if (isWake(x.t) && tm) { S().body.sleep.wake = tm; S().body.sleep.mine = true; } if (isSleep(x.t) && tm) { S().body.sleep.bed = tm; S().body.sleep.mine = true; } }
        else if (x.src === "q") { const q = S().quests.find(z => z.id === id); if (q) q.time = tm; }
        else if (x.src === "c") { const it = (((S().parts || {})["mind.courses"] || {}).items || []).find(z => "c:" + z.id === id); if (it) { it.time = tm; it.dur = dur; } }
        if (DP()[d]) delete DP()[d][id];
      } else {
        (c.day[d] = c.day[d] || {})[id] = dur;
        if (x.src === "q" && S().quests.find(z => z.id === id)?.date) { S().quests.find(z => z.id === id).time = tm; }
        else (DP()[d] = DP()[d] || {})[id] = tm;
      }
      ctx.toast("ثبت شد");
    });
    const sh = document.getElementById("sheet");
    sh.querySelectorAll("[data-cdur]").forEach(b => b.onclick = () => { sh.querySelector("input[name=dur]").value = b.dataset.cdur; sh.querySelectorAll("[data-cdur]").forEach(z => z.classList.toggle("on", z === b)); });
  }
  // «شب قبل از این‌که بخوابم برنامه‌ی کاری فردا و بیرون رفتن‌هامو وارد می‌کنم»: the day's fixed things, one after another,
  // each with from–to. They become timed tasks of that date (fixed: the planner and the coach work around them).
  const KINDS = [["work", "کار", "work"], ["out", "بیرون رفتن", "life"], ["meet", "قرار", "people"], ["other", "دیگر", "life"]];
  function evening(d) {
    const Q = S().quests.filter(q => q.date === d && q.eve).sort((a, b) => (a.time || "").localeCompare(b.time || "")), c = C();
    const row = q => { const m = (c.day[d] || {})[q.id]; return `<div class="evr"><span class="num">${faT(q.time)}${m ? "–" + faT(toT(toM(q.time) + m)) : ""}</span><b>${esc(q.t)}</b><small>${(KINDS.find(k => k[0] === q.kind) || KINDS[0])[1]}</small><button type="button" data-evdel="${q.id}" aria-label="حذف">✕</button></div>`; };
    const read = f => { const tt = String(f.get("t") || "").trim(), fr = f.get("from") || "", to = f.get("to") || "", k = KINDS.find(x => x[0] === f.get("kind")) || KINDS[0];
      if (!tt || !fr) return false;
      const id = Math.random().toString(36).slice(2, 10); S().quests.push({ id, t: tt, s: k[2], xp: 10, date: d, time: fr, eve: true, kind: k[0] });
      const len = to ? (toM(to) - toM(fr) + 1440) % 1440 : 0; if (len > 0) (c.day[d] = c.day[d] || {})[id] = len; return true; };
    ctx.sheet(`<h3>برنامه‌ی ${weekday(d)} ${faDay(d)}</h3><p class="hint">کارها، قرارها و بیرون رفتن‌ها با ساعت. ثابت می‌مانند و مربی بقیه‌ی روز را دورشان می‌چیند.</p>
      ${Q.length ? `<div class="evl">${Q.map(row).join("")}</div>` : ""}
      <label>چه کاری؟</label><input name="t" autocomplete="off" placeholder="مثلاً جلسه با تأمین‌کننده">
      <div class="seg rep">${KINDS.map((k, i) => `<label><input type="radio" name="kind" value="${k[0]}"${i ? "" : " checked"}><span>${k[1]}</span></label>`).join("")}</div>
      <div class="two"><div><label>از ساعت</label><input name="from" type="time"></div><div><label>تا ساعت</label><input name="to" type="time"></div></div>
      <button type="button" class="add" data-evadd>+ ثبت و بعدی</button>`, f => {
      read(f); (S().eve = S().eve || {})[d] = true; ctx.toast("برنامه‌ی " + faDay(d) + " ثبت شد"); });
    const sh = document.getElementById("sheet");
    sh.querySelector("[data-evadd]").onclick = () => { const f = new FormData(sh.querySelector("form")); if (!read(f)) { ctx.toast("اسم و ساعت شروع را بنویس"); return; } (S().eve = S().eve || {})[d] = true; ctx.save(); ctx.render(); evening(d); };
    sh.querySelectorAll("[data-evdel]").forEach(b => b.onclick = () => { S().quests = S().quests.filter(q => q.id !== b.dataset.evdel); if (c.day[d]) delete c.day[d][b.dataset.evdel]; ctx.save(); ctx.render(); evening(d); });
    setTimeout(() => sh.querySelector("input[name=t]")?.focus(), 50);
  }
  // the routine step's time on every day it appears
  function setStep(rid, tm, every) {
    const R = S().routine; if (!R || !rid) return;
    for (const L of Object.values(R.extra || {})) for (const s of L) if (s.id === rid) { s.h = tm; return; }
    if (R.prog) { (R.over = R.over || {})[rid] = { ...(R.over[rid] || {}), h: tm }; return; }
    for (const D of R.days) for (const s of D.steps) if (s.id === rid) s.h = tm;
  }

  function click(t) {
    const ev = t.closest("[data-cev]"); if (ev) { evening(ev.dataset.cev || addDays(today(), 1)); return true; }
    const a = t.closest("[data-cday],[data-cal]"); if (!a || !t.closest(".calv")) return false;
    if (a.dataset.cday) { view = a.dataset.cday; ctx.render(); setTimeout(scrollIn, 30); return true; }
    if (a.dataset.cal === "m:coach") { ctx.coachGo(); return true; }
    if (a.dataset.cal === "e:plan") { evening(addDays(view, 1)); return true; }
    edit(a.dataset.cal); return true;
  }
  return { page, click, scrollIn, evening, open: d => { view = d || today(); }, day: () => view || today(), night };
}

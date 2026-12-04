// گرند لئون — the base (2026-12-04): the day as quests, XP and levels, four stats that grow with what you do, big goals
// broken into steps. Everything lives on this device (localStorage "grandleon.v1"). Each section is its own function
// below (hero, stats, quests, goals, me) so each can be redesigned or remodelled on its own.

const KEY = "grandleon.v1";
const STATS = { body: ["بدن", "--s-body"], mind: ["ذهن", "--s-mind"], work: ["کار", "--s-work"], money: ["پول", "--s-money"] };
const RANKS = [[1, "E"], [5, "D"], [10, "C"], [20, "B"], [35, "A"], [50, "S"]];
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const fa = n => Number(n).toLocaleString("fa-IR");
const faDate = d => new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long" }).format(d);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);

// XP to go from level n to n+1 grows slowly: 100, 120, 140 …
const need = lv => 100 + (lv - 1) * 20;
const rankOf = lv => RANKS.filter(r => lv >= r[0]).pop()[1];

function fresh() {
  return {
    name: "لئون", xp: 0, lv: 1, stats: { body: 0, mind: 0, work: 0, money: 0 }, streak: 0, best: 0, day: today(), missed: 0,
    // quests repeat every day; done[] is today's ticks
    quests: [
      { id: uid(), t: "ورزش ۳۰ دقیقه", s: "body", xp: 30 },
      { id: uid(), t: "۲۰ صفحه کتاب", s: "mind", xp: 20 },
      { id: uid(), t: "مهم‌ترین کار امروز", s: "work", xp: 40 },
      { id: uid(), t: "ثبت خرج‌های امروز", s: "money", xp: 15 },
    ],
    done: [], goals: [], log: [],
  };
}
let S = load();
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); } }
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

// a new day: yesterday's unfinished quests are counted; a day with every quest done keeps the streak
function rollDay() {
  if (S.day === today()) return;
  const left = S.quests.filter(q => !S.done.includes(q.id)).length;
  const gap = Math.round((new Date(today()) - new Date(S.day)) / 864e5);
  S.log.unshift({ day: S.day, done: S.done.length, of: S.quests.length });
  S.log = S.log.slice(0, 60);
  S.streak = left === 0 && gap === 1 ? S.streak + 1 : 0;
  S.missed = gap > 1 ? S.quests.length : left;
  S.done = []; S.day = today(); save();
}

function gain(xp, stat) {
  S.xp += xp; if (stat) S.stats[stat] += Math.max(1, Math.round(xp / 10));
  let up = false;
  while (S.xp >= need(S.lv)) { S.xp -= need(S.lv); S.lv++; up = true; }
  while (S.xp < 0 && S.lv > 1) { S.lv--; S.xp += need(S.lv); }
  if (S.xp < 0) S.xp = 0;
  if (up) toast("سطح " + fa(S.lv) + " · رتبه " + rankOf(S.lv));
}

let tab = "today";
const $ = q => document.querySelector(q);
function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2200); }

// ---------------- sections ----------------
function hero() {
  const p = Math.min(100, S.xp / need(S.lv) * 100);
  return `<section class="card hero">
    <div class="top"><div><div class="hi">${faDate(new Date())}</div><div class="name">${esc(S.name)}</div></div><div class="rank">${rankOf(S.lv)}</div></div>
    <div class="lv"><span>سطح <b class="num">${fa(S.lv)}</b></span><span class="num">${fa(S.xp)} از ${fa(need(S.lv))} امتیاز</span></div>
    <div class="bar"><i style="width:${p}%"></i></div>
    <div class="chips"><span class="chip">زنجیره <b>${fa(S.streak)}</b> روز</span><span class="chip">بهترین <b>${fa(Math.max(S.best, S.streak))}</b></span><span class="chip">امروز <b>${fa(S.done.length)}/${fa(S.quests.length)}</b></span></div>
  </section>`;
}
function stats() {
  const top = Math.max(10, ...Object.values(S.stats));
  return `<div class="stats">${Object.entries(STATS).map(([k, [n, c]]) => `<div class="stat" style="--c:var(${c})"><div class="k"><i></i>${n}</div><div class="v num">${fa(S.stats[k])}</div><div class="bar"><i style="width:${S.stats[k] / top * 100}%"></i></div></div>`).join("")}</div>`;
}
function quests() {
  const pen = S.missed ? `<div class="card penalty">دیروز ${fa(S.missed)} مأموریت ماند. جریمه: امروز همه را تمام کن تا زنجیره دوباره شروع شود.</div>` : "";
  return `${pen}<h2>مأموریت‌های امروز <small>هر روز تکرار می‌شوند</small></h2>
  <div class="quests">${S.quests.map(q => { const d = S.done.includes(q.id); return `<div class="q${d ? " done" : ""}" data-q="${q.id}" style="--c:var(${STATS[q.s][1]})">
    <span class="box">${d ? "✓" : ""}</span><span class="t"><b>${esc(q.t)}</b><small><span class="tag"></span>${STATS[q.s][0]}</small></span><span class="xp num">${fa(q.xp)}+</span></div>`; }).join("") || `<div class="empty">هنوز مأموریتی نداری.</div>`}</div>
  <button class="add" data-act="newq">+ مأموریت تازه</button>
  ${S.quests.length && S.done.length === S.quests.length ? `<div class="dayend">همه‌ی مأموریت‌های امروز انجام شد.</div>` : ""}`;
}
function goals(all) {
  const G = all ? S.goals : S.goals.filter(g => g.steps.some(s => !s.ok)).slice(0, 2);
  return `<h2>اهداف ${all ? "" : "<small>در جریان</small>"}</h2>
  ${G.map(g => { const ok = g.steps.filter(s => s.ok).length, p = g.steps.length ? Math.round(ok / g.steps.length * 100) : 0; return `<section class="card goal" style="--c:var(${STATS[g.s][1]})">
    <div class="gh"><div><b>${esc(g.t)}</b><div class="when">${STATS[g.s][0]}${g.when ? " · تا " + esc(g.when) : ""}</div></div><span class="pct num">${fa(p)}٪</span></div>
    <div class="bar"><i style="width:${p}%"></i></div>
    <ul class="steps">${g.steps.map(s => `<li class="${s.ok ? "ok" : ""}" data-g="${g.id}" data-s="${s.id}"><span class="box">${s.ok ? "✓" : ""}</span><span>${esc(s.t)}</span></li>`).join("")}</ul>
    ${all ? `<form class="addstep" data-g="${g.id}"><input name="t" placeholder="قدم تازه…" autocomplete="off"><button class="btn ghost">افزودن</button></form>` : ""}
  </section>`; }).join("") || `<div class="empty">${all ? "هدف بزرگت را بنویس و به قدم‌های کوچک بشکن." : "هدفی در جریان نیست."}</div>`}
  ${all ? `<button class="add" data-act="newg">+ هدف تازه</button>` : ""}`;
}
function me() {
  const L = S.log.slice(0, 14);
  return `${hero()}<h2>ویژگی‌ها</h2>${stats()}
  <h2>دو هفته‌ی اخیر</h2><section class="card">${L.length ? L.map(d => `<div class="lv" style="margin:4px 0"><span class="num">${new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "long" }).format(new Date(d.day))}</span><span class="num">${fa(d.done)}/${fa(d.of)}</span></div>`).join("") : `<div class="empty">از فردا اینجا روزهایت را می‌بینی.</div>`}</section>
  <h2>تنظیمات</h2><section class="card"><label>اسم</label><input id="nm" value="${esc(S.name)}"><button class="add" data-act="reset" style="color:var(--bad)">شروع از صفر</button></section>`;
}

function render() {
  rollDay();
  $("#app").innerHTML = tab === "today" ? hero() + `<h2>ویژگی‌ها</h2>` + stats() + quests() + goals(false) : tab === "goals" ? goals(true) : me();
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
}

// ---------------- sheets (add a quest / a goal) ----------------
function sheet(html, onOk) {
  const el = $("#sheet"); el.innerHTML = `<form class="in">${html}<div class="row"><button class="btn">ثبت</button><button type="button" class="btn ghost" data-x>انصراف</button></div></form>`; el.hidden = false;
  let st = "body";
  el.querySelectorAll(".seg button").forEach(b => b.onclick = () => { st = b.dataset.s; el.querySelectorAll(".seg button").forEach(x => x.classList.toggle("on", x === b)); });
  el.querySelector("[data-x]").onclick = () => el.hidden = true;
  el.onclick = e => { if (e.target === el) el.hidden = true; };
  el.querySelector("form").onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); if (onOk(f, st) !== false) { el.hidden = true; save(); render(); } };
  el.querySelector("input").focus();
}
const seg = `<label>ویژگی</label><div class="seg">${Object.entries(STATS).map(([k, [n, c]], i) => `<button type="button" data-s="${k}" class="${i ? "" : "on"}" style="--c:var(${c})">${n}</button>`).join("")}</div>`;

document.addEventListener("click", e => {
  const t = e.target.closest("[data-tab],[data-q],[data-g][data-s],[data-act]"); if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; render(); scrollTo(0, 0); return; }
  if (t.dataset.q) { const id = t.dataset.q, q = S.quests.find(x => x.id === id), i = S.done.indexOf(id);
    if (i < 0) { S.done.push(id); gain(q.xp, q.s); if (S.done.length === S.quests.length) { S.missed = 0; S.best = Math.max(S.best, S.streak + 1); } } else { S.done.splice(i, 1); gain(-q.xp, null); S.stats[q.s] = Math.max(0, S.stats[q.s] - Math.max(1, Math.round(q.xp / 10))); }
    save(); render(); return; }
  if (t.dataset.g && t.dataset.s) { const g = S.goals.find(x => x.id === t.dataset.g), s = g.steps.find(x => x.id === t.dataset.s); s.ok = !s.ok; gain(s.ok ? 25 : -25, s.ok ? g.s : null);
    if (s.ok && g.steps.every(x => x.ok)) { gain(100, g.s); toast("هدف کامل شد: ۱۰۰+ امتیاز"); } save(); render(); return; }
  const a = t.dataset.act;
  if (a === "newq") sheet(`<h3>مأموریت روزانه‌ی تازه</h3><label>چه کاری؟</label><input name="t" required autocomplete="off">${seg}<label>امتیاز</label><input name="xp" type="number" inputmode="numeric" value="20" min="5" max="200">`,
    (f, s) => { S.quests.push({ id: uid(), t: f.get("t").trim(), s, xp: Math.max(5, Math.min(200, +f.get("xp") || 20)) }); });
  if (a === "newg") sheet(`<h3>هدف تازه</h3><label>هدف</label><input name="t" required autocomplete="off">${seg}<label>تا کی؟ (اختیاری)</label><input name="when" placeholder="مثلاً پایان ۱۴۰۵">`,
    (f, s) => { S.goals.push({ id: uid(), t: f.get("t").trim(), s, when: f.get("when").trim(), steps: [] }); });
  if (a === "reset" && confirm("همه‌چیز پاک شود و از صفر شروع کنی؟")) { S = fresh(); save(); render(); }
});
document.addEventListener("submit", e => { const f = e.target.closest(".addstep"); if (!f) return; e.preventDefault(); const v = f.t.value.trim(); if (!v) return;
  S.goals.find(g => g.id === f.dataset.g).steps.push({ id: uid(), t: v, ok: false }); save(); render(); });
document.addEventListener("change", e => { if (e.target.id === "nm") { S.name = e.target.value.trim() || "لئون"; save(); } });
render();

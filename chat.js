// «هوش لئون» chat tab, generic: a thread (kept in the synced state, last 200), a box with mic and send, «امروز چه کردم» on
// top with an undo chip on every action. The app gives: S (state holder), run(text, history) → {say, ask, done, ops},
// mic {state(), toggle()}, save/render/toast. Undo diffs stay on this device only (localStorage), never in sync.
import { diff, revert } from "./undo.js?v=73";

const UK = "grandleon.undo", KEEP = 200, SEND = 20;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fa = s => String(s).replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]);
const hm = ts => { const d = new Date(ts); return fa(String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")); };
const dayOf = ts => { const d = new Date(ts); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const uid = () => Math.random().toString(36).slice(2, 10);
const loadU = () => { try { return JSON.parse(localStorage.getItem(UK) || "{}"); } catch { return {}; } };
const saveU = u => { try { const k = Object.keys(u); for (const x of k.slice(0, -40)) delete u[x]; localStorage.setItem(UK, JSON.stringify(u)); } catch {} };

export function chatModule(ctx) {
  const C = () => ctx.S.chat || (ctx.S.chat = { msgs: [] });
  let busy = false, draft = "", focus = null, picking = ""; // focus {k, id}: questions about one progress part (ctx.topics)

  // keep one AI action: a line in the thread, its diff on this device; used by the chat and by auto-runs (by: "auto")
  function keep(before, r, by = "chat") {
    const strip = o => { const { chat, ...x } = o; return x; }; /* the thread itself is never part of an undo */
    const id = uid(), d = r.done && r.done.length ? diff(strip(before), strip(JSON.parse(JSON.stringify(ctx.S)))) : [];
    C().msgs.push({ id, by: "ai", ts: Date.now(), t: (r.done && r.done.length ? r.say : r.ask || r.say || "").slice(0, 600), did: (r.done || []).slice(0, 12), ops: (r.ops || []).slice(0, 12), ask: r.ask && !(r.done || []).length ? 1 : 0, src: by });
    if (d.length) { const u = loadU(); u[id] = d; saveU(u); }
    C().msgs = C().msgs.slice(-KEEP); return id;
  }
  function history() {
    return C().msgs.filter(m => !m.fk).slice(-SEND).map(m => m.by === "me" ? { role: "user", content: m.t } : { role: "assistant", content: JSON.stringify({ ops: m.ops || [], say: m.ask ? "" : m.t, ask: m.ask ? m.t : "" }) });
  }
  // a question about the focused part: answer only (no ops), with that part's data; the thread keeps the label
  async function askTopic(text) {
    const { k, id } = focus, label = ctx.topics.label(k, id), hist = C().msgs.filter(m => m.fk === k && (m.fid || "") === (id || "")).slice(-20).map(m => ({ role: m.by === "me" ? "user" : "assistant", content: m.t }));
    C().msgs.push({ id: uid(), by: "me", ts: Date.now(), t: text.slice(0, 2000), fk: k, fid: id || "", f: label }); busy = true; draft = ""; ctx.save(); ctx.render(); down(true);
    // the answer: a string, or {t, done, ops, card, chip, note, risk} (therapist mode: help card, ops after «آره»)
    const before = JSON.parse(JSON.stringify(ctx.S)); let r;
    try { r = await ctx.topics.ask(k, id, text, hist); } catch (e) { r = e.say || "هوش لئون الان جواب نداد؛ دوباره بپرس"; }
    if (typeof r !== "object" || !r) r = { t: String(r || "") };
    busy = false;
    const extra = { fk: k, fid: id || "", f: label, ...(r.card ? { card: r.card } : {}), ...(r.chip ? { chip: 1 } : {}), ...(r.note ? { note: r.note } : {}), ...(r.risk && r.risk !== "none" ? { risk: r.risk } : {}) };
    if (r.done && r.done.length) { const mid = keep(before, { say: r.t, done: r.done, ops: r.ops }); Object.assign(C().msgs.find(m => m.id === mid), { t: String(r.t).slice(0, 2000) }, extra); }
    else C().msgs.push({ id: uid(), by: "ai", ts: Date.now(), t: String(r.t || "").slice(0, 2000), ...extra });
    C().msgs = C().msgs.slice(-KEEP); ctx.save(); ctx.render(); down(true);
  }
  // a line from the app itself (a check-in), not an answer to a message
  function post(o) { C().msgs.push({ id: uid(), by: "ai", ts: Date.now(), ...o }); C().msgs = C().msgs.slice(-KEEP); }
  function setFocus(k, id) { focus = k ? { k, id: id || "*" } : null; picking = ""; }
  async function send(text) {
    text = String(text || "").trim(); if (!text || busy) return;
    if (focus && ctx.topics) return askTopic(text);
    const hist = history();
    C().msgs.push({ id: uid(), by: "me", ts: Date.now(), t: text.slice(0, 2000) }); busy = true; draft = ""; ctx.save(); ctx.render(); down(true);
    const before = JSON.parse(JSON.stringify(ctx.S)); let r;
    try { r = await ctx.run(text, hist); }
    catch (e) { r = { say: e.say || "هوش لئون الان جواب نداد؛ دوباره بفرست", done: [], ops: [] }; }
    busy = false; keep(before, r); ctx.save(); ctx.render(); down(true);
  }
  // a file (PDF / photo): the app reads it (ctx.attach) and places it; same thread, same undo
  async function file(f, hint) {
    if (!f || busy || !ctx.attach) return;
    C().msgs.push({ id: uid(), by: "me", ts: Date.now(), t: "📎 " + String(f.name || "فایل").slice(0, 120) }); busy = true; ctx.save(); ctx.render(); down(true);
    const before = JSON.parse(JSON.stringify(ctx.S)); let r;
    try { r = await ctx.attach(f, hint); } catch (e) { r = { say: e.say || "فایل خوانده نشد؛ دوباره بفرست", done: [], ops: [] }; }
    busy = false; r.id = keep(before, r); ctx.save(); ctx.render(); down(true); if (ctx.told) ctx.told(r); return r;
  }
  function undo(id) {
    const u = loadU(), d = u[id], m = C().msgs.find(x => x.id === id); if (!d || !m) return;
    const r = revert(ctx.S, d); delete u[id]; saveU(u); m.undone = 1;
    ctx.save(); ctx.render(); ctx.toast(r.conflicts && !r.ok ? "بعدش عوض شده؛ دستی درستش کن" : r.conflicts ? "برگشت؛ جاهایی که بعداً عوض کردی ماند" : "برگشت");
  }
  const canUndo = id => !!loadU()[id];
  // v71 (owner: the chat opened at the OLDEST message): it opens at the newest and stays there while he is at the bottom.
  // «stick» = he is at the bottom; scrolling up lets go (a new reply then doesn't yank him) and shows the round «↓».
  // On open the end is held for a moment, because the tab switch scrolls to the top after rendering (app.js top()).
  let stick = true, holdTill = 0, pinT = 0, opened = false;
  const gapEnd = () => document.documentElement.scrollHeight - innerHeight - scrollY;
  const toEnd = () => window.scrollTo({ top: document.documentElement.scrollHeight });
  const fab = () => { let b = document.getElementById("chdown");
    if (!b) { b = document.createElement("button"); b.id = "chdown"; b.className = "chdown"; b.type = "button"; b.hidden = true; b.setAttribute("aria-label", "برو به آخرین پیام"); b.textContent = "↓";
      b.addEventListener("click", () => { stick = true; pin(500, true); }); document.body.appendChild(b); }
    return b; };
  const showFab = () => { const on = !!document.getElementById("chlog") && !stick && gapEnd() > 160; fab().hidden = !on; };
  function pin(ms = 900, smooth = false) {
    const t0 = Date.now(), id = ++pinT; holdTill = t0 + ms; stick = true; fab().hidden = true;
    if (smooth) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
    const step = () => { if (id !== pinT || !document.getElementById("chlog")) return; if (!smooth || Date.now() - t0 > ms - 150) toEnd(); if (Date.now() - t0 < ms) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const down = (force = false) => { if (force) stick = true; if (stick) pin(force || opened ? 900 : 300); else showFab(); opened = false; };
  document.addEventListener("click", () => requestAnimationFrame(() => { if (!document.getElementById("chlog")) fab().hidden = true; }), true); // left «مربی»: no «↓»
  addEventListener("scroll", () => { if (Date.now() < holdTill) return; stick = gapEnd() < 80; showFab(); }, { passive: true });
  for (const ev of ["touchstart", "wheel"]) addEventListener(ev, () => { pinT++; holdTill = 0; }, { passive: true }); // his finger wins over the pin

  // «امروز چه کردم»: today's actions by the AI (chat and auto-runs), each with undo
  function todayCard() {
    const t = dayOf(Date.now()), all = C().msgs.filter(m => m.by === "ai" && m.did && m.did.length && dayOf(m.ts) === t), L = all.slice(-3);
    if (!L.length) return "";
    return `<section class="card chday"><small>امروز چه کردم</small><ul>${L.map(m => m.did.map((x, i) => `<li${m.undone ? ' class="off"' : ""}><time>${hm(m.ts)}</time><span>${esc(x)}</span>${i === 0 && !m.undone && canUndo(m.id) ? `<button class="chip" data-ch="undo" data-id="${m.id}">برگردان</button>` : i === 0 && m.undone ? `<em>برگشت</em>` : ""}</li>`).join("")).join("")}</ul>${all.length > 3 ? `<p class="more">و ${fa(all.length - 3)} کار دیگر؛ در گفتگو پایین‌تر</p>` : ""}</section>`;
  }
  function focusRow() {
    const T = ctx.topics, lab = focus ? T.label(focus.k, focus.id) : "";
    let pick = "";
    if (picking === "sec") pick = `<div class="chpick"><small>درباره‌ی کدام بخش «پیشرفت»؟</small>${T.sections().map(x => `<button type="button" data-ch="sec" data-k="${x.k}">${esc(x.name)}</button>`).join("")}</div>`;
    else if (picking) pick = `<div class="chpick"><small>${esc(T.label(picking))} › کدام قسمت؟</small>${T.parts(picking).map(x => `<button type="button" data-ch="part" data-k="${picking}" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join("")}</div>`;
    return `<div class="chfocus"><button type="button" class="chip${focus ? " on" : ""}" data-ch="pick">${focus ? "درباره‌ی: " + esc(lab) : "بپرس درباره‌ی یک بخش پیشرفت ›"}</button>${focus ? `<button type="button" class="chx" data-ch="unfocus" aria-label="برگرد به کارها">×</button>` : ""}</div>${pick}`;
  }
  function page() {
    if (!document.getElementById("chlog")) { stick = true; opened = true; } // opening «مربی»: start at the newest
    const M = C().msgs, mic = ctx.mic.state();
    const log = M.length ? M.map(m => `<div class="cm ${m.by === "me" ? "me" : "ai"}${m.undone ? " off" : ""}">${m.card && ctx.topics && ctx.topics.card ? `<div class="chcard" role="alert">${ctx.topics.card(m.card)}</div>` : ""}${m.f ? `<small class="chf">${esc(m.f)}</small>` : ""}<p>${esc(m.t)}</p>${ctx.msgTail ? ctx.msgTail(m) : ""}${m.note ? `<small class="chnote">${esc(m.note)}</small>` : ""}${m.chip && !m.card && ctx.topics && ctx.topics.card ? `<details class="chhelp"><summary>شماره‌های کمک</summary>${ctx.topics.card("help")}</details>` : ""}${m.by === "ai" && m.did && m.did.length > 1 ? `<ul>${m.did.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<footer><time>${hm(m.ts)}</time>${m.by === "ai" && m.did && m.did.length && !m.undone && canUndo(m.id) ? `<button class="chip" data-ch="undo" data-id="${m.id}">برگردان</button>` : m.undone ? "<em>برگشت</em>" : ""}</footer></div>`).join("")
      : `<div class="chempty"><b>هر چه می‌خواهی بگو</b><p>«فردا ساعت ۵ دندان‌پزشکی»، «پنجاه تومن بنزین زدم»، «هدف وزنم را دو ماهه کن»؛ خودم در جای درستش می‌گذارم.${ctx.attach ? "<br>آزمایش InBody یا برنامه‌ی رژیم و ورزش را هم با 📎 بفرست." : ""}</p></div>`;
    const badge = focus && ctx.topics && ctx.topics.badge ? ctx.topics.badge(focus.k) : "";
    return `<h1 class="ptitle">مربی</h1>${badge ? `<div class="chbadge" role="status"><b>${esc(badge)}</b><small>${esc(ctx.topics.label(focus.k, focus.id))} · هوش مصنوعی، نه درمانگر</small></div>` : ""}${todayCard()}${ctx.top ? ctx.top() : ""}<section class="card chbox"><div class="chlog" id="chlog">${log}${busy ? `<div class="cm ai wait"><p><i></i><i></i><i></i></p></div>` : ""}</div>
      ${mic.on ? `<div class="chlive" id="vlive">${esc(mic.live) || mic.label}</div>` : ""}
      ${ctx.topics ? focusRow() : ""}
      <form class="chin" data-ch="form">${ctx.attach ? `<label class="chatt" aria-label="فایل یا عکس"><input type="file" accept="application/pdf,.pdf,image/*" data-ch="file" hidden${busy ? " disabled" : ""}><svg viewBox="0 0 24 24"><path d="M20 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg></label>` : ""}<button type="button" class="chmic${mic.on ? " on" : ""}" data-ch="mic" aria-label="${mic.on ? "تمام" : "حرف بزن"}"${mic.wait ? " disabled" : ""}><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
        <textarea name="t" rows="1" dir="auto" placeholder="${focus ? "سؤالت را بنویس…" : "بنویس یا بگو…"}" enterkeyhint="send">${esc(draft)}</textarea>
        <button class="chsend" aria-label="بفرست"${busy ? " disabled" : ""}><svg viewBox="0 0 24 24"><path d="M19 12H6M11 6l-6 6 6 6"/></svg></button></form></section>`;
  }
  // wiring: one listener on the document, after each render the log scrolls to the end
  function bind() {
    document.addEventListener("click", e => { const b = e.target.closest("[data-ch]"); if (!b || b.tagName === "FORM") return;
      const c = b.dataset.ch; keepDraft();
      if (c === "undo") undo(b.dataset.id); else if (c === "mic") ctx.mic.toggle();
      else if (c === "pick") { picking = picking ? "" : "sec"; ctx.render(); }
      else if (c === "sec") { const k = b.dataset.k; if (ctx.topics.parts(k).length) picking = k; else setFocus(k); ctx.render(); down(); }
      else if (c === "part") { setFocus(b.dataset.k, b.dataset.id); ctx.render(); down(); const a = document.querySelector("form[data-ch=form] textarea"); if (a) a.focus(); }
      else if (c === "unfocus") { setFocus(null); ctx.render(); } });
    document.addEventListener("change", e => { if (e.target.matches("input[data-ch=file]") && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ""; file(f); } });
    document.addEventListener("submit", e => { const f = e.target.closest("form[data-ch=form]"); if (!f) return; e.preventDefault(); send(f.t.value); });
    document.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && e.target.matches("form[data-ch=form] textarea") && !e.isComposing) { e.preventDefault(); send(e.target.value); } });
    document.addEventListener("input", e => { if (e.target.matches("form[data-ch=form] textarea")) { draft = e.target.value; e.target.style.height = "auto"; e.target.style.height = Math.min(140, e.target.scrollHeight) + "px"; } });
  }
  const keepDraft = () => { const a = document.querySelector("form[data-ch=form] textarea"); if (a) draft = a.value; };
  bind();
  return { page, send, file, keep, undo, canUndo, todayCard, down, post, focus: setFocus, get focused() { return focus; }, get busy() { return busy; } };
}

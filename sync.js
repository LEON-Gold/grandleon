// Sync between devices (owner 2026-12-05: «همگام‌سازی با دستگاه‌ها می‌خوام»), the same way as the party app: the whole
// state is one file (data.json) in the private repo LEON-Gold/grandleon-data, read and written through the GitHub API
// with a key that lives only on each device (a fine-grained token: that one repo, Contents read & write).
// Every change is pushed a few seconds later; the file is pulled on open, on return to the app, and every minute.
// When both sides changed since the last sync they are merged: lists by id, dated maps by key, single values newest.
const REPO = "LEON-Gold/grandleon-data", FILE = "data.json", API = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
const K = { token: "grandleon.gh", base: "grandleon.syncbase" };
const b64 = s => btoa(unescape(encodeURIComponent(s))), unb64 = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ""))));

export function syncModule(ctx) {
  let sha = null, timer = null, busy = false, again = false, state = "off", lastErr = "", lastAt = 0;
  const token = () => localStorage.getItem(K.token) || "";
  const H = () => ({ Accept: "application/vnd.github+json", Authorization: "Bearer " + token() });
  const strip = s => { const { mt, ...r } = s; return JSON.stringify(r); };
  const base = () => localStorage.getItem(K.base) || "";        // the state as it was at the last sync (to see who changed)
  const setBase = s => localStorage.setItem(K.base, strip(s));
  const set = (st, e = "") => { state = st; lastErr = e; const el = document.getElementById("syncdot"); if (el) el.dataset.s = st; };

  async function pull() {
    const r = await fetch(API + "?t=" + Date.now(), { headers: H(), cache: "no-store" });
    if (r.status === 404) return { doc: null, sha: null };
    if (r.status === 401 || r.status === 403) throw new Error("کلید این دستگاه کار نمی‌کند");
    if (!r.ok) throw new Error("گیت‌هاب جواب نداد (" + r.status + ")");
    const j = await r.json(); return { doc: JSON.parse(unb64(j.content)), sha: j.sha };
  }
  async function push(S) {
    const r = await fetch(API, { method: "PUT", headers: { ...H(), "Content-Type": "application/json" },
      body: JSON.stringify({ message: "sync " + new Date().toISOString(), content: b64(JSON.stringify(S)), ...(sha ? { sha } : {}) }) });
    if (r.status === 409 || r.status === 422) return false; // someone else wrote first
    if (!r.ok) throw new Error("ذخیره در گیت‌هاب نشد (" + r.status + ")");
    sha = (await r.json()).content.sha; return true;
  }

  // both changed: merge
  function merge(a, b, newer) {
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.every(x => x && typeof x === "object" && x.id) && b.every(x => x && typeof x === "object" && x.id)) {
        const same = (x, y) => x.id === y.id || (!!(x.t || x.name) && (x.t || x.name) === (y.t || y.name)); // the same item made on two devices
        const out = a.map(x => { const y = b.find(z => same(x, z)); return y ? { ...merge(x, y, newer), id: x.id } : x; });
        for (const y of b) if (!a.some(x => same(x, y))) out.push(y);
        return out;
      }
      return newer === "b" ? b : a;
    }
    if (a && b && typeof a === "object" && typeof b === "object") {
      const out = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = k in a && k in b ? merge(a[k], b[k], newer) : k in a ? a[k] : b[k];
      return out;
    }
    return newer === "b" ? b : a;
  }

  // one round: pull, decide, push if needed
  async function run() {
    if (!token() || busy || !navigator.onLine) return;
    busy = true; set("busy");
    try {
      for (let tries = 0; tries < 3; tries++) {
        const { doc, sha: s2 } = await pull(); sha = s2;
        const L = ctx.S, mine = strip(L) !== base(), theirs = doc && strip(doc) !== base();
        // the base is the copy that was SENT, not the live state: a change made while the PUT is in flight (the coach's
        // reply, 2026-12-13 bug) must still count as «mine» next round, or the shared copy would replace it
        if (!doc) { const sent = JSON.parse(JSON.stringify(L)); if (await push(sent)) { setBase(sent); break; } continue; }
        if (!base()) { ctx.replace(doc); setBase(doc); break; } // a device joining takes the shared copy (owner wiped everything 2026-12-05; old copies must not come back)
        if (theirs && !mine) { ctx.replace(doc); setBase(doc); break; }
        if (!theirs && !mine) break;
        const next = theirs ? merge(L, doc, (doc.mt || 0) > (L.mt || 0) ? "b" : "a") : L;
        next.mt = Date.now(); if (theirs) ctx.replace(next);
        const sent = JSON.parse(JSON.stringify(next));
        if (await push(sent)) { setBase(sent); break; }
      }
      lastAt = Date.now(); set("ok");
    } catch (e) { set("err", e.message); }
    busy = false;
    if (again) { again = false; soon(); } // something changed during this round: one more round
  }
  const soon = () => { if (!token()) return; if (busy) { again = true; return; } clearTimeout(timer); timer = setTimeout(run, 2500); };

  function start() {
    if (!token()) return set("off");
    run();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
    addEventListener("online", run);
    setInterval(() => { if (!document.hidden) run(); }, 60000);
  }

  async function connect(t) {
    t = String(t || "").trim(); if (!t) return "کلید خالی است";
    const r = await fetch(`https://api.github.com/repos/${REPO}`, { headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + t } }).catch(() => null);
    if (!r || !r.ok) return "این کلید به مخزن داده دسترسی ندارد";
    const j = await r.json(); if (!j.permissions || !j.permissions.push) return "این کلید اجازه‌ی نوشتن ندارد";
    localStorage.setItem(K.token, t); localStorage.removeItem(K.base); sha = null;
    await run(); start(); return "";
  }
  function disconnect() { localStorage.removeItem(K.token); localStorage.removeItem(K.base); set("off"); }

  const status = () => ({ on: !!token(), state, err: lastErr, at: lastAt });
  return { start, soon, run, connect, disconnect, status };
}

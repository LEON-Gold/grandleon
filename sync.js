// Sync between devices (owner 2026-12-05: «همگام‌سازی با دستگاه‌ها می‌خوام»): the whole state is one file in the private
// repo LEON-Gold/grandleon-data, read and written through the GitHub API with a key that lives only on each device
// (a fine-grained token: that one repo, Contents read & write). Every change is pushed a few seconds later; the file is
// pulled on open, on return to the app, when the network comes back, and every minute. Always pull first, then push
// with the sha just read: a device can never write over a copy newer than the one it merged.
//
// v69 (owner 2026-12-13: «دو تا دستگاه باید همگام باشن، نه یکی یه داده، یکی یه داده دیگه»; an old cached copy on one
// device had pushed its old plan over the new one):
// • the file is now data2.json. Copies older than v69 only know data.json, so they can no longer touch the shared copy.
// • version gate: the file carries appV, the newest app version that wrote it. A copy older than that never writes;
//   it shows «نسخه‌ی تازه آمد» and reloads itself with the cache skipped.
// • three-way merge per field: what each side changed since the last common copy (the base) is kept; deletes are kept
//   (a thing gone on one side and untouched on the other stays gone); when both changed the same field, the newer
//   stamp wins. Stamps live in S._ts (path → time), written by stamp() on every save.
const REPO = "LEON-Gold/grandleon-data", FILE = "data2.json", OLD = "data.json";
const api = f => `https://api.github.com/repos/${REPO}/contents/${f}`;
const K = { token: "grandleon.gh", base: "grandleon.syncbase2", oldBase: "grandleon.syncbase", reload: "grandleon.reloadAt" };
const b64 = s => btoa(unescape(encodeURIComponent(s))), unb64 = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ""))));
const SEP = "\u001f", KEEP = 45 * 864e5; // stamps older than 45 days are dropped (both sides have long agreed by then)

// ---- pure helpers (exported for app.js and the tests) ----
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const isIdList = x => Array.isArray(x) && x.length > 0 && x.every(y => isObj(y) && y.id != null);
const listy = (...xs) => xs.every(x => x === undefined || Array.isArray(x)) && xs.some(isIdList) && xs.every(x => x === undefined || x.length === 0 || isIdList(x));
const eq = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
export const body = s => { if (!isObj(s)) return s; const { mt, _ts, appV, ...r } = s; return r; }; // the data, without sync's own fields

// mark every spot that differs between two saved states (objects by key, lists of items by id, anything else whole)
export function stamp(prev, next, ts = {}, now = Date.now()) {
  const walk = (a, b, p) => {
    if (a === b) return;
    if (isObj(a) && isObj(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p ? p + SEP + k : k); return; }
    if (a !== undefined && b !== undefined && listy(a, b)) {
      const A = new Map(a.map(x => [String(x.id), x])), B = new Map(b.map(x => [String(x.id), x]));
      for (const id of new Set([...A.keys(), ...B.keys()])) walk(A.get(id), B.get(id), p + SEP + "#" + id);
      return;
    }
    if (!eq(a, b)) ts[p] = now;
  };
  walk(body(prev), body(next), "");
  return ts;
}
// the newest stamp on a spot, on anything inside it, or on anything holding it
function when(ts, p) {
  let t = 0;
  for (const k in ts) if (k === p || k.startsWith(p + SEP) || p.startsWith(k + SEP)) t = Math.max(t, ts[k]);
  return t;
}
// base = the last copy both sides agreed on; L = this device; R = the shared copy
export function merge3(base, L, R) {
  const tsL = (L && L._ts) || {}, tsR = (R && R._ts) || {};
  const walk = (b, l, r, p) => {
    if (eq(l, r)) return l;
    if (eq(b, l)) return r;   // only the other side changed it (or deleted it)
    if (eq(b, r)) return l;   // only this side changed it (or deleted it)
    if (isObj(l) && isObj(r) && (b === undefined || isObj(b))) {
      const out = {};
      for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const v = walk(b ? b[k] : undefined, l[k], r[k], p ? p + SEP + k : k);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (l !== undefined && r !== undefined && listy(b, l, r)) {
      const m = x => new Map((x || []).map(y => [String(y.id), y]));
      const B = m(b), Lm = m(l), Rm = m(r), out = [];
      const ids = [...Rm.keys()]; for (const id of Lm.keys()) if (!Rm.has(id)) ids.push(id); // shared order, then this side's new ones
      for (const id of ids) { const v = walk(B.get(id), Lm.get(id), Rm.get(id), p + SEP + "#" + id); if (v !== undefined) out.push(v); }
      return out;
    }
    // both sides changed the same spot: the newer stamp wins (a tie keeps the shared copy)
    return when(tsL, p) > when(tsR, p) ? l : r;
  };
  const out = walk(body(base), body(L), body(R), "") || {};
  const ts = { ...tsR }, cut = Date.now() - KEEP;
  for (const [k, t] of Object.entries(tsL)) if (!(ts[k] >= t)) ts[k] = t;
  for (const k in ts) if (ts[k] < cut) delete ts[k];
  out._ts = ts;
  return out;
}

export function syncModule(ctx) {
  // ctx: { S (getter), replace(doc), appV (number), stale() (optional: tells the owner «نسخه‌ی تازه آمد») }
  let sha = null, timer = null, busy = false, again = false, state = "off", lastErr = "", lastAt = 0, old = false;
  const V = ctx.appV || 0;
  const token = () => localStorage.getItem(K.token) || "";
  const H = () => ({ Accept: "application/vnd.github+json", Authorization: "Bearer " + token() });
  const baseDoc = () => { const j = localStorage.getItem(K.base) || localStorage.getItem(K.oldBase); try { return j ? JSON.parse(j) : null; } catch { return null; } };
  const setBase = s => { localStorage.setItem(K.base, JSON.stringify(body(s))); localStorage.removeItem(K.oldBase); };
  const set = (st, e = "") => { state = st; lastErr = e; const el = document.getElementById("syncdot"); if (el) el.dataset.s = st; };

  async function pull(f = FILE) {
    const r = await fetch(api(f) + "?t=" + Date.now(), { headers: H(), cache: "no-store" });
    if (r.status === 404) return { doc: null, sha: null };
    if (r.status === 401 || r.status === 403) throw new Error("کلید این دستگاه کار نمی‌کند");
    if (!r.ok) throw new Error("گیت‌هاب جواب نداد (" + r.status + ")");
    const j = await r.json(); return { doc: JSON.parse(unb64(j.content)), sha: j.sha };
  }
  async function push(S) {
    const r = await fetch(api(FILE), { method: "PUT", headers: { ...H(), "Content-Type": "application/json" },
      body: JSON.stringify({ message: "sync " + new Date().toISOString(), content: b64(JSON.stringify(S)), ...(sha ? { sha } : {}) }) });
    if (r.status === 409 || r.status === 422) return false; // someone else wrote first: pull and merge again
    if (!r.ok) throw new Error("ذخیره در گیت‌هاب نشد (" + r.status + ")");
    sha = (await r.json()).content.sha; return true;
  }

  // this copy of the app is older than the one that last wrote: never write; reload the newest (at most once in 2 minutes)
  function tooOld() {
    old = true; clearTimeout(timer); set("err", "نسخه‌ی تازه آمد");
    if (ctx.stale) ctx.stale();
    const last = +sessionStorage.getItem(K.reload) || 0;
    if (Date.now() - last > 120000) {
      sessionStorage.setItem(K.reload, Date.now());
      setTimeout(() => location.replace(location.pathname + "?r=" + Date.now() + location.hash), 1500);
    }
  }

  // one round: pull, merge, push
  async function run() {
    if (!token() || busy || old || !navigator.onLine) return;
    busy = true; set("busy");
    try {
      for (let tries = 0; tries < 4; tries++) {
        let { doc, sha: s2 } = await pull(); sha = s2;
        if (!doc) doc = (await pull(OLD)).doc;                    // the first v69 device starts from the old file
        if (doc && (doc.appV || 0) > V) { tooOld(); break; }
        const L = ctx.S, base = baseDoc(), fresh = !sha || !doc || (doc.appV || 0) < V; // data2 missing, or appV must be raised
        let next;
        if (!doc) next = L;                                       // nothing shared yet: this device's copy is the start
        else if (!base) { ctx.replace(doc); setBase(doc); if (!fresh) break; next = doc; } // a device joining takes the shared copy
        else {
          const mine = !eq(body(L), base), theirs = !eq(body(doc), base);
          if (!mine && !theirs && !fresh) break;
          next = !theirs ? L : !mine ? doc : merge3(base, L, doc);
          if (theirs) ctx.replace(next);
        }
        // the copy SENT becomes the base, not the live state: a change made while the PUT is in flight (the coach's
        // reply, 2026-12-13 bug) still counts as «mine» next round
        const sent = JSON.parse(JSON.stringify({ ...next, appV: Math.max(V, (doc && doc.appV) || 0), mt: Date.now() }));
        if (await push(sent)) { setBase(sent); break; }
      }
      lastAt = Date.now(); if (!old) set("ok");
    } catch (e) { set("err", e.message); }
    busy = false;
    if (again && !old) { again = false; soon(); } // something changed during this round: one more round
  }
  const soon = () => { if (!token() || old) return; if (busy) { again = true; return; } clearTimeout(timer); timer = setTimeout(run, 2500); };

  let started = false;
  function start() {
    if (!token()) return set("off");
    run();
    if (started) return; started = true;
    document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
    addEventListener("online", run);
    setInterval(() => { if (!document.hidden) run(); }, 60000);
  }

  async function connect(t) {
    t = String(t || "").trim(); if (!t) return "کلید خالی است";
    const r = await fetch(`https://api.github.com/repos/${REPO}`, { headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + t } }).catch(() => null);
    if (!r || !r.ok) return "این کلید به مخزن داده دسترسی ندارد";
    const j = await r.json(); if (!j.permissions || !j.permissions.push) return "این کلید اجازه‌ی نوشتن ندارد";
    localStorage.setItem(K.token, t); localStorage.removeItem(K.base); localStorage.removeItem(K.oldBase); sha = null;
    await run(); start(); return "";
  }
  function disconnect() { localStorage.removeItem(K.token); localStorage.removeItem(K.base); localStorage.removeItem(K.oldBase); set("off"); }

  const status = () => ({ on: !!token(), state, err: lastErr, at: lastAt, old });
  return { start, soon, run, connect, disconnect, status };
}

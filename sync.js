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
//
// v73 (owner 2026-12-13: no GitHub key on the devices; the data lives on our own server on Liara, in Iran —
// leon-gold-server's grandleon.mjs, at SERVER below):
// • «ورود به سرور»: username + password once per device → a long device token (localStorage grandleon.srv only;
//   never in the synced data, exports or backups). Same rules as v69: pull, merge3 here, write with the revision just
//   read (the server refuses an older one: 409) and the version gate (the server refuses a doc from an older app: 426).
// • GitHub is only read now, once: the first device that logs in while the server is still empty takes data2.json,
//   merges it with its own copy and sends that to the server; then it marks data2.json «moved», so a device still on
//   GitHub sync stops writing there and asks to log in (and copies older than v73 reload, by the appV gate).
const REPO = "LEON-Gold/grandleon-data", FILE = "data2.json", OLD = "data.json";
const api = f => `https://api.github.com/repos/${REPO}/contents/${f}`;
const K = { token: "grandleon.gh", srv: "grandleon.srv", url: "grandleon.server", base: "grandleon.syncbase2", oldBase: "grandleon.syncbase", reload: "grandleon.reloadAt" };
// THE server address: the one line to change when the domain moves (owner 2026-12-13); the iPhone app only loads the page
export const SERVER = "https://api.leongold.net/grandleon/api";
const b64 = s => btoa(unescape(encodeURIComponent(s))), unb64 = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ""))));
const SEP = "\u001f", KEEP = 45 * 864e5; // stamps older than 45 days are dropped (both sides have long agreed by then)

// ---- pure helpers (exported for app.js and the tests) ----
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const isIdList = x => Array.isArray(x) && x.length > 0 && x.every(y => isObj(y) && y.id != null);
const listy = (...xs) => xs.every(x => x === undefined || Array.isArray(x)) && xs.some(isIdList) && xs.every(x => x === undefined || x.length === 0 || isIdList(x));
const eq = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
export const body = s => { if (!isObj(s)) return s; const { mt, _ts, appV, moved, ...r } = s; return r; }; // the data, without sync's own fields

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
  const gtok = () => localStorage.getItem(K.token) || "";       // the old GitHub key (only read now, once)
  const stok = () => localStorage.getItem(K.srv) || "";         // this device's server token
  const srv = () => (localStorage.getItem(K.url) || SERVER).replace(/\/$/, "");
  const token = () => stok() || gtok();
  const H = () => ({ Accept: "application/vnd.github+json", Authorization: "Bearer " + gtok() });
  const SH = () => ({ Authorization: "Bearer " + stok(), "Content-Type": "application/json" });
  const baseDoc = () => { const j = localStorage.getItem(K.base) || localStorage.getItem(K.oldBase); try { return j ? JSON.parse(j) : null; } catch { return null; } };
  const setBase = s => { localStorage.setItem(K.base, JSON.stringify(body(s))); localStorage.removeItem(K.oldBase); };
  const set = (st, e = "") => { state = st; lastErr = e; const el = document.getElementById("syncdot"); if (el) el.dataset.s = st; };

  async function gpull(f = FILE) {
    const r = await fetch(api(f) + "?t=" + Date.now(), { headers: H(), cache: "no-store" });
    if (r.status === 404) return { doc: null, sha: null };
    if (r.status === 401 || r.status === 403) throw new Error("کلید این دستگاه کار نمی‌کند");
    if (!r.ok) throw new Error("گیت‌هاب جواب نداد (" + r.status + ")");
    const j = await r.json(); return { doc: JSON.parse(unb64(j.content)), sha: j.sha };
  }
  async function gpush(S, s = sha) {
    const r = await fetch(api(FILE), { method: "PUT", headers: { ...H(), "Content-Type": "application/json" },
      body: JSON.stringify({ message: "sync " + new Date().toISOString(), content: b64(JSON.stringify(S)), ...(s ? { sha: s } : {}) }) });
    if (r.status === 409 || r.status === 422) return false; // someone else wrote first: pull and merge again
    if (!r.ok) throw new Error("ذخیره در گیت‌هاب نشد (" + r.status + ")");
    const n = (await r.json()).content.sha; if (s === sha) sha = n; return true;
  }
  // our server: the revision number plays the part of GitHub's sha
  const loggedOut = () => { localStorage.removeItem(K.srv); set("off"); return new Error("دوباره وارد سرور شو"); };
  async function spull() {
    const r = await fetch(srv() + "/state", { headers: SH(), cache: "no-store" }).catch(() => null);
    if (!r) throw new Error("سرور در دسترس نیست");
    if (r.status === 401) throw loggedOut();
    if (!r.ok) throw new Error("سرور جواب نداد (" + r.status + ")");
    const j = await r.json(); return { doc: j.doc, sha: j.rev };
  }
  async function spush(S) {
    const r = await fetch(srv() + "/state", { method: "PUT", headers: SH(), body: JSON.stringify({ rev: sha || 0, doc: S }) }).catch(() => null);
    if (!r) throw new Error("سرور در دسترس نیست");
    if (r.status === 409) return false;
    if (r.status === 426) { tooOld(); return "old"; }
    if (r.status === 401) throw loggedOut();
    if (!r.ok) throw new Error("ذخیره روی سرور نشد (" + r.status + ")");
    sha = (await r.json()).rev; return true;
  }
  const onServer = () => !!stok();
  const pull = f => onServer() ? spull() : gpull(f);
  const push = S => onServer() ? spush(S) : gpush(S);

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
      let moveFrom = null;                                        // the GitHub copy this round took over (sha), to mark moved
      for (let tries = 0; tries < 4; tries++) {
        let { doc, sha: s2 } = await pull(); sha = s2;
        if (onServer()) {
          if (!doc && gtok()) {                                   // the server is still empty: start it from the GitHub copy
            const g = await gpull().catch(() => ({}));
            doc = g.doc || (await gpull(OLD).catch(() => ({}))).doc || null; moveFrom = g.sha || "";
            if (doc) { const { moved, ...d } = doc; doc = d; }
          }
        } else {
          if (!doc) doc = (await pull(OLD)).doc;                  // the first v69 device starts from the old file
          if (doc && doc.moved && (doc.appV || 0) <= V) { set("err", "همگام‌سازی به سرور رفت؛ در تنظیمات وارد شو"); busy = false; return; }
        }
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
        const ok = await push(sent);
        if (ok === "old") break;
        if (ok) {
          setBase(sent);
          if (moveFrom !== null) {                                // tell GitHub-only devices (and older copies) the data moved
            const m = await gpull().catch(() => ({}));
            await gpush({ ...sent, moved: srv() }, m.sha || moveFrom || undefined).catch(() => {});
          }
          break;
        }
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
  function disconnect() {
    if (stok()) fetch(srv() + "/logout", { method: "POST", headers: SH() }).catch(() => {});
    localStorage.removeItem(K.srv); localStorage.removeItem(K.token); localStorage.removeItem(K.base); localStorage.removeItem(K.oldBase); set("off");
  }

  const device = () => { const u = navigator.userAgent;
    return (window.glNativeApp ? "اپ " : "") + (/iPhone/.test(u) ? "آیفون" : /iPad/.test(u) ? "آیپد" : /Android/.test(u) ? "اندروید" : /Mac/.test(u) ? "مک" : /Windows/.test(u) ? "ویندوز" : "مرورگر"); };
  // «ورود به سرور»: once per device. A device that was on GitHub sync keeps its base, so its own unsent changes merge;
  // a new device takes the shared copy.
  // the very first time (no account on the server yet) the same form makes it: the password asked twice
  const hello = () => fetch(srv() + "/hello", { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
  async function login(user, pass, again) {
    user = String(user || "").trim(); if (!user || !pass) return "نام کاربری و رمز را بنویس";
    const h = await hello(); if (!h) return "سرور در دسترس نیست";
    let path = "/login";
    if (!h.account) {
      if (again === undefined) return "first";                    // the page shows «تکرار رمز» and asks again
      if (again !== pass) return "دو رمز یکی نیست";
      if (String(pass).length < 8 || !/^[a-zA-Z0-9._-]{3,40}$/.test(user)) return "نام کاربری ۳ تا ۴۰ حرف انگلیسی، رمز دست‌کم ۸ حرف";
      path = "/setup";
    }
    const r = await fetch(srv() + path, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user, pass, device: device() }) }).catch(() => null);
    if (!r) return "سرور در دسترس نیست";
    if (r.status === 429) { const j = await r.json().catch(() => ({})); return "ورود فعلاً بسته است؛ " + (j.minutes || 15) + " دقیقه‌ی دیگر دوباره امتحان کن"; }
    if (r.status === 401) return "نام کاربری یا رمز درست نیست";
    if (!r.ok) return "سرور جواب نداد (" + r.status + ")";
    const j = await r.json();
    localStorage.setItem(K.srv, j.token); sha = null; old = false;
    if (!gtok()) { localStorage.removeItem(K.base); localStorage.removeItem(K.oldBase); }
    await run(); start(); return lastErr;
  }

  const status = () => ({ on: !!token(), server: onServer(), state, err: lastErr, at: lastAt, old });
  return { start, soon, run, connect, login, disconnect, status };
}

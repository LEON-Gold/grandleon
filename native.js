// «گرند لئون» as a real iPhone app (../ios, xtool; LEON CODER 2026-12-13). The Swift shell loads this same page and adds
// what a web page can't do. This side only talks to it when it is there (window.glNativeApp + the «gl» message handler);
// in Safari or on the desktop nothing here runs.
//   page → app  {k:"health", days:7}   read Apple Health (read only) for the last days
//               {k:"cal", days:14}     read the phone's calendar (read only)
//               {k:"notify", items}    replace the app's local reminders (more reliable than web push)
//   app → page  window.glFromNative({k:"health", days:[{d, steps, bed, wake, weight, workout, mindful}]})
//               window.glFromNative({k:"cal", events:[{id, t, d, time, dur}]})
// Health days go through the same filing as the old Shortcut inbox (auto.js), so nothing is typed.
export function nativeModule(ctx) {
  // ctx: { S (getter), health(ev) (auto.ingest), save, render, toast, items() (push.items: the coming reminders) }
  const H = () => window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.gl;
  const on = () => !!(window.glNativeApp && H());
  const post = m => { try { H().postMessage(m); } catch {} };
  const day = /^\d{4}-\d{2}-\d{2}$/;

  window.glFromNative = m => {
    if (!m || typeof m !== "object") return;
    if (m.k === "health") {
      let n = 0;
      for (const d of Array.isArray(m.days) ? m.days.slice(0, 31) : []) if (d && day.test(d.d || "")) { ctx.health({ ...d, k: "health" }); n++; }
      if (n) { ctx.save(); ctx.render(); }
    }
    if (m.k === "cal") {
      const ev = (Array.isArray(m.events) ? m.events : []).filter(e => e && day.test(e.d || "")).slice(0, 300)
        .map(e => ({ id: String(e.id || "").slice(0, 80), t: String(e.t || "").slice(0, 120), d: e.d, time: /^\d{2}:\d{2}$/.test(e.time || "") ? e.time : "", dur: Math.max(0, Math.min(1440, Math.round(+e.dur || 0))) }));
      const S = ctx.S, old = JSON.stringify((S.phoneCal || {}).ev || []);
      if (old !== JSON.stringify(ev)) { S.phoneCal = { ev }; ctx.save(); ctx.render(); }
    }
    if (m.k === "error" && m.say) ctx.toast(String(m.say).slice(0, 120));
  };

  // on open and on return to the app
  function ask() { if (!on()) return; post({ k: "health", days: 7 }); post({ k: "cal", days: 14 }); }

  // the coming reminders (the same list the web push uses), without the phone's own calendar events (they alert already)
  let sig = "", timer = null;
  function remind() {
    if (!on()) return;
    const it = ctx.items().filter(x => !/^p:/.test(x.tag)).slice(0, 60); // iOS keeps at most 64 pending
    const s = JSON.stringify(it.map(x => [x.tag, x.at, x.title]));
    if (s === sig) return; sig = s;
    post({ k: "notify", items: it.map(x => ({ id: x.tag, at: x.at, title: x.title, body: x.body || "" })) });
  }
  const soon = () => { if (!on()) return; clearTimeout(timer); timer = setTimeout(remind, 3000); };

  return { on, ask, remind, soon };
}

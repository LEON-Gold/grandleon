// «هوش لئون» undo, generic: keep the change one AI action made (diff of before/after state) and take back only that change
// later, even after other edits. A spot that was changed again since is left alone (counted as a conflict), so an old
// undo never wipes newer work. Arrays whose items all have an `id` are matched by id (a task added later doesn't block it).
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const idArr = a => Array.isArray(a) && a.every(x => isObj(x) && x.id != null);
const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));

export function diff(a, b, path = [], out = []) {
  if (eq(a, b)) return out;
  if (isObj(a) && isObj(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], [...path, k], out); return out; }
  if (idArr(a) && idArr(b)) {
    const A = new Map(a.map(x => [x.id, x])), B = new Map(b.map(x => [x.id, x]));
    for (const id of new Set([...A.keys(), ...B.keys()])) { const x = A.get(id), y = B.get(id);
      if (x && y) diff(x, y, [...path, { id }], out); else out.push({ path: [...path, { id }], before: clone(x), after: clone(y), at: x ? a.indexOf(x) : -1 }); }
    return out;
  }
  out.push({ path, before: clone(a), after: clone(b) }); return out;
}

// walk to the parent of the last step; {id} steps find the item in an array
function walk(root, path) {
  let o = root;
  for (const s of path.slice(0, -1)) { if (o == null) return null; o = typeof s === "object" ? (Array.isArray(o) ? o.find(x => x && x.id === s.id) : null) : o[s]; }
  return o == null || typeof o !== "object" ? null : o;
}

export function revert(root, d) {
  let ok = 0, conflicts = 0;
  for (const c of [...d].reverse()) {
    const p = walk(root, c.path), k = c.path[c.path.length - 1];
    if (!p) { if (c.before === undefined) ok++; else conflicts++; continue; }
    if (typeof k === "object") {
      if (!Array.isArray(p)) { conflicts++; continue; }
      const i = p.findIndex(x => x && x.id === k.id), cur = i < 0 ? undefined : p[i];
      if (!eq(cur, c.after)) { conflicts++; continue; }
      if (c.before === undefined) p.splice(i, 1); else if (i < 0) p.splice(Math.min(c.at < 0 ? p.length : c.at, p.length), 0, clone(c.before)); else p[i] = clone(c.before);
    } else {
      if (!eq(p[k], c.after)) { conflicts++; continue; }
      if (c.before === undefined) delete p[k]; else p[k] = clone(c.before);
    }
    ok++;
  }
  return { ok, conflicts };
}

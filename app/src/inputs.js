// Qumrh 1.4.7 — "keys on the video" (Settings → Capture, off until it is turned on): while a game is in front, the usual game
// keys, the mouse buttons and the controller are noted as they go down and up, in memory only. When a clip is saved, the presses
// of its own moments are kept next to it (in the clips folder, never sent anywhere). Everything older is dropped.
const MAX = 60000; // a very long recording: about 3 hours of busy play
let ev = [], keep = 0, from0 = () => 0;

/** one line of the helper: "IN <unix ms> <key> <value>" */
function line(l) {
  const m = /^IN (\d{13}) ([A-Za-z0-9]{1,5}) (\d)$/.exec(l); if (!m) return false;
  ev.push([Number(m[1]), m[2], Number(m[3])]);
  if (ev.length % 512 === 0) { keep = from0() || 0; trim(); }
  return true;
}
function trim() { let i = 0; while (i < ev.length && ev[i][0] < keep) i++; if (ev.length - i > MAX) i = ev.length - MAX + 5000; if (i) { for (const e of ev.slice(0, i)) (e[2] ? base.set(e[1], e[2]) : base.delete(e[1])); ev = ev.slice(i); } }
const base = new Map(); // what was held before the oldest press still kept
/** fn(): nothing from before this time is needed any more (the replay's length, or the start of a recording) */
function need(fn) { from0 = fn; }
/** the presses between two moments, times counted from the first one (ms): [[0,'W',1],[1240,'W',0],…]; null when nothing was pressed */
function part(from, to) {
  const st = new Map(base), out = []; let any = 0;
  for (const [t, k, v] of ev) { if (t > to) break; if (t <= from) { if (v) st.set(k, v); else st.delete(k); } else { if (!out.length && st.size) for (const [q, w] of st) out.push([0, q, w]); st.clear(); out.push([t - from, k, v]); if (v) any++; } }
  return any ? out : null;
}
/** the presses of a clip: b = when its pieces began ({ t0, marks: [[real ms, ms in the joined file]…], cut }), secs = its length */
function clip(b, secs) {
  const at = (ms) => { let i = b.marks.length - 1; while (i > 0 && b.marks[i][0] > ms) i--; const n = b.marks[i + 1], x = b.marks[i][1] + (ms - b.marks[i][0]); return (n ? Math.min(x, n[1]) : x) - b.cut; };
  const from = b.t0, p = part(from, from + 36e5 * 6); if (!p) return null;
  const st = new Map(), out = []; let any = 0;
  for (const [ms, k, v] of p) {
    const x = Math.round(at(ms)); if (x > secs * 1000) break;
    if (x <= 0) { if (v) st.set(k, v); else st.delete(k); continue; }
    if (!out.length) for (const [q, w] of st) { out.push([0, q, w]); any++; } out.push([x, k, v]); if (v) any++;
  }
  return any ? out : null;
}
function clear() { ev = []; base.clear(); }
module.exports = { line, need, part, clip, clear, size: () => ev.length };

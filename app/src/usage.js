// Qumrh 1.4.7 — what Qumrh costs this PC (Help → PC usage). Measured only after the page is opened, once a second, by a small
// helper that asks Windows (native/SmrhPc.cs); it keeps going while the window is minimised so the cost during play can be
// seen, and stops by itself. Kept in memory only.
const os = require('os');
const bin = require('./bin');

const MAX_MS = 20 * 60e3; // left open and forgotten: stops after 20 minutes
let U = null;

const blank = () => ({ n: 0, cpu: 0, mb: 0, io: 0, busy: 0, cpuX: 0, mbX: 0, ioX: 0, busyX: 0 });
const add = (a, x) => { a.n++; for (const k of ['cpu', 'mb', 'io', 'busy']) { a[k] += x[k]; a[k + 'X'] = Math.max(a[k + 'X'], x[k]); } };
const avg = (a) => (a.n ? { n: a.n, cpu: a.cpu / a.n, mb: a.mb / a.n, io: a.io / a.n, busy: a.busy / a.n, cpuX: a.cpuX, mbX: a.mbX, ioX: a.ioX, busyX: a.busyX } : { n: 0 });

/** which part of Qumrh a program is. Reading and writing is counted for the programs that record and save: the window's own
 *  numbers also hold what its parts say to each other in memory, which never reaches the drive. */
function partOf(p, kinds) {
  const n = String(p.n || '').toLowerCase();
  if (/^qumrh-capture|^ffmpeg/.test(n)) return 'rec';
  if (/^qumrh-(audio|voice)|^whisper/.test(n)) return 'help';
  const k = kinds.get(p.pid); return k === 'window' || k === 'gpu' ? 'win' : 'core';
}
function sum(line, kinds) {
  const parts = { rec: { cpu: 0, mb: 0, io: 0 }, win: { cpu: 0, mb: 0, io: 0 }, core: { cpu: 0, mb: 0, io: 0 }, help: { cpu: 0, mb: 0, io: 0 } };
  for (const p of line.parts || []) { const k = partOf(p, kinds), g = parts[k]; g.cpu += p.cpu; g.mb += p.mb; if (k === 'rec' || k === 'help') g.io += (p.r + p.w) / 1e6; }
  const all = Object.values(parts), t = (k) => all.reduce((n, g) => n + g[k], 0);
  return { cpu: t('cpu'), mb: t('mb'), io: t('io'), busy: Math.max(0, ...(line.disks || []).map((d) => d.busy)), parts, disks: line.disks || [], pc: line.pc || {} };
}

/** opts: { dirs: folders whose drives are watched, back(): the window is away, kinds(): pid → part, send(data), log } */
function start(opts) {
  if (U) { U.opts = opts; U.until = Date.now() + MAX_MS; return state(); }
  if (!bin.has(bin.audioHelper())) return null;
  const letters = [...new Set((opts.dirs || []).map((d) => (/^([a-z]):/i.exec(String(d || '')) || [])[1]).filter(Boolean).map((c) => c.toUpperCase()))].join('') || 'C';
  const p = bin.start(bin.audioHelper(), ['usage', String(process.pid), letters], { priority: 10 }), me = { p, opts, t0: Date.now(), until: Date.now() + MAX_MS, front: blank(), back: blank(), save: blank(), last: null, letters };
  U = me; let buf = '';
  p.on('error', () => {}); p.stdin.on('error', () => {});
  p.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l.startsWith('USE ')) continue;
      let x; try { x = JSON.parse(l.slice(4)); } catch { continue; }
      const away = me.opts.back(); me.last = sum(x, me.opts.kinds());
      if (me.skip > 0) me.skip--; else { add(away ? me.back : me.front, me.last); if (me.opts.saving()) add(me.save, me.last); }
      if (me.was !== away) { me.was = away; me.skip = 3; } // opening or minimising the window is not what either state costs
      if (Date.now() > me.until) { stop(); return; }
      if (!away) me.opts.send(state());
    }
  });
  p.on('close', () => { if (U === me) U = null; });
  return state();
}
function state() { return U ? { on: true, secs: Math.round((Date.now() - U.t0) / 1000), now: U.last, front: avg(U.front), back: avg(U.back), save: avg(U.save) } : { on: false }; }
function stop() { const u = U; U = null; if (u) { try { u.p.stdin.end(); } catch {} setTimeout(() => { try { u.p.kill(); } catch {} }, 1500); } }

/** the PC in a few words, for the picture that is sent to the team */
function pc() {
  const c = os.cpus() || [], rel = os.release().split('.'), build = Number(rel[2]) || 0;
  return { cpu: String((c[0] || {}).model || '').replace(/\((R|TM)\)/gi, '').replace(/\s+/g, ' ').replace(/ CPU| Processor/i, '').trim(), cores: c.length, ram: Math.round(os.totalmem() / 1073741824), os: `Windows ${build >= 22000 ? 11 : 10} (${build})` };
}
module.exports = { start, stop, state, pc, sum, partOf };

// Locks the packed Qumrh.exe (Electron "fuses"): it can't be started as a plain Node runtime, it ignores NODE_OPTIONS and
// --inspect debugging flags, and it only loads the app from its own app.asar. Never stops the build if anything goes wrong.
const fs = require('fs'), path = require('path');
const SENTINEL = Buffer.from('dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX');
// fuse order (wire v1): 0 RunAsNode, 1 CookieEncryption, 2 NodeOptions env, 3 Node CLI inspect, 4 asar integrity, 5 only load app from asar
const SET = { 0: '0', 2: '0', 3: '0', 5: '1' };
exports.default = async function (ctx) {
  try {
    const exe = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.exe');
    const buf = fs.readFileSync(exe), at = buf.indexOf(SENTINEL);
    if (at < 0) { console.log('  fuses: wire not found, skipped'); return; }
    const v = at + SENTINEL.length, ver = buf[v], len = buf[v + 1], base = v + 2;
    if (ver !== 1) { console.log('  fuses: unknown wire version ' + ver + ', skipped'); return; }
    for (const [i, val] of Object.entries(SET)) { const k = Number(i); if (k < len && buf[base + k] !== 0x72 /* 'r' removed */) buf[base + k] = val.charCodeAt(0); }
    fs.writeFileSync(exe, buf);
    console.log('  fuses: set (' + Array.from(buf.slice(base, base + len)).map((c) => String.fromCharCode(c)).join('') + ')');
  } catch (e) { console.log('  fuses: skipped (' + (e && e.message) + ')'); }
};

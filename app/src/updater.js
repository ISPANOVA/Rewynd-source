// In-app updates. The owner publishes an update from the website admin panel (version, GitHub download link,
// notes, mandatory/optional). The app checks on start and every 6 hours, downloads inside the app and installs silently.
const fs = require('fs');
const path = require('path');
const https = require('https');
const { app } = require('electron');
const { spawn } = require('child_process');
const share = require('./share');

const cmp = (a, b) => {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) > (pb[i] || 0)) return 1; if ((pa[i] || 0) < (pb[i] || 0)) return -1; }
  return 0;
};

async function check() {
  const base = share.cloud();
  if (!base) return null;
  try {
    const r = await share.request(`${base}/api/update?v=${app.getVersion()}`);
    if (r.status >= 500 || r.status === 0) throw new Error('server ' + r.status);
    const j = r.json();
    if (j === null && r.status !== 200) throw new Error('server ' + r.status);
    if (!j || !j.version || !j.url) return null;
    return cmp(j.version, app.getVersion()) > 0 ? j : null;
  } catch (e) { throw new Error('UPDATE_OFFLINE'); } // the site could not be reached: never pretend "up to date"
}

// follows redirects (GitHub sends the file from another host) and returns the final address and size
function probe(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: 'GET', headers: { 'user-agent': 'Rewynd', range: 'bytes=0-0' } }, (res) => {
      res.resume();
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 8) return probe(new URL(res.headers.location, url).toString(), redirects + 1).then(resolve, reject);
      const m = /\/(\d+)$/.exec(res.headers['content-range'] || '');
      resolve({ url, size: m ? Number(m[1]) : Number(res.headers['content-length'] || 0), ranges: res.statusCode === 206 && !!m });
    });
    req.on('error', reject); req.end();
  });
}
function getPart(url, start, end, out, onBytes, tries = 3) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'user-agent': 'Rewynd', range: `bytes=${start}-${end}` } }, (res) => {
      if (res.statusCode !== 206 && res.statusCode !== 200) { res.resume(); return reject(new Error('download ' + res.statusCode)); }
      const ws = fs.createWriteStream(out);
      res.on('data', (c) => onBytes(c.length));
      res.pipe(ws); ws.on('finish', () => ws.close(() => resolve(out))); ws.on('error', reject);
      res.on('aborted', () => reject(new Error('aborted')));
    });
    req.setTimeout(30000, () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  }).catch((e) => (tries > 1 ? getPart(url, start, end, out, onBytes, tries - 1) : Promise.reject(e)));
}
/** Downloads in 6 parts at the same time (much faster from GitHub), falls back to one stream. onProgress(fraction, got, total). */
async function download(url, onProgress) {
  const out = path.join(app.getPath('temp'), `Rewynd-Update-${Date.now()}.exe`);
  const info = await probe(url);
  let got = 0; const total = info.size; const tick = (n) => { got += n; if (total) onProgress(Math.min(1, got / total), got, total); };
  if (info.ranges && total > 4 * 1024 * 1024) {
    const N = 6, step = Math.ceil(total / N), parts = [];
    for (let i = 0; i < N; i++) { const s = i * step, e = Math.min(total - 1, s + step - 1); parts.push(getPart(info.url, s, e, out + '.p' + i, tick)); }
    const files = await Promise.all(parts);
    const ws = fs.createWriteStream(out);
    for (const f of files) { await new Promise((r, j) => { const rs = fs.createReadStream(f); rs.on('end', r); rs.on('error', j); rs.pipe(ws, { end: false }); }); try { fs.unlinkSync(f); } catch {} }
    await new Promise((r) => ws.end(r));
    if (fs.statSync(out).size !== total) throw new Error('download incomplete');
    return out;
  }
  return getPart(info.url, 0, '', out, tick);
}

async function install(info, onProgress, onInstalling) {
  const file = await download(info.url, onProgress);
  if (onInstalling) onInstalling();
  // NSIS (electron-builder): /S silent, --force-run relaunches the app after installing.
  spawn(file, ['/S', '--force-run'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  setTimeout(() => { app.isQuitting = true; app.quit(); }, 400);
}

module.exports = { check, install, cmp };

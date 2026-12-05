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
    const req = https.request(url, { method: 'GET', headers: { 'user-agent': 'Qumrh', range: 'bytes=0-0' } }, (res) => {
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
    const req = https.get(url, { headers: { 'user-agent': 'Qumrh', range: `bytes=${start}-${end}` } }, (res) => {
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
async function download(url, onProgress, ext = '.exe') {
  const out = path.join(app.getPath('temp'), `Qumrh-Update-${Date.now()}${ext}`);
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

// ---------------- small updates: only the parts of Qumrh that changed ----------------
// A small update ("patch") is a zip with the app itself and Qumrh's own small programs, plus manifest.json that says which
// install it fits: a fingerprint of every OTHER file (names and sizes: the engine, the libraries, the speech models...).
// When this PC has exactly those files, only the zip is downloaded (a few MB instead of the whole installer).
const PATCHED = (rel) => rel === 'resources/app.asar' || /^resources\/bin\/(rewynd|qumrh)-[a-z]+\.exe$/.test(rel) || /^resources\/obs\/bin\/64bit\/(rewynd|qumrh)-record\.exe$/.test(rel);
const SKIP = (rel) => PATCHED(rel) || /^[^/]+\.exe$/i.test(rel) && !/^(elevate)\.exe$/i.test(rel) || /^uninstall /i.test(rel);
function fingerprint() {
  const ofs = require('original-fs'), root = path.dirname(process.execPath), lines = [];
  const walk = (dir, rel) => { for (const e of ofs.readdirSync(dir, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name, full = path.join(dir, e.name); if (e.isDirectory()) walk(full, r); else if (e.isFile()) { const k = r.toLowerCase(); if (!SKIP(k)) lines.push(k + '|' + ofs.statSync(full).size); } } };
  walk(root, '');
  lines.sort();
  return require('crypto').createHash('sha256').update(lines.join('\n')).digest('hex');
}
function unzip(zip, dest) {
  return new Promise((resolve, reject) => {
    const ps = `$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${dest.replace(/'/g, "''")}' -Force`;
    require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 120000 }, (e) => (e ? reject(e) : resolve()));
  });
}
// the update window (bin\qumrh-update.exe): the same look as the setup. It is copied out first so the update can replace it.
function updateWindow() {
  try {
    const src = path.join(process.resourcesPath, 'bin', 'qumrh-update.exe');
    if (!fs.existsSync(src)) return null;
    const dst = path.join(app.getPath('temp'), `qumrh-update-${Date.now()}.exe`);
    fs.copyFileSync(src, dst);
    return dst;
  } catch { return null; }
}
// a setup built with Qumrh's own window ends with QUMRHPK1/2 (older plain installers do not)
function hasSetupWindow(file) {
  try { const fd = fs.openSync(file, 'r'), b = Buffer.alloc(8); fs.readSync(fd, b, 0, 8, fs.statSync(file).size - 8); fs.closeSync(fd); return /^QUMRHPK[12]$/.test(b.toString('latin1')); } catch { return false; }
}
// how much of the bar the download takes; the setup window carries it on from there
const SHARE = { patch: 0.55, full: 0.7 };

async function installPatch(info, onProgress, onInstalling, ui) {
  const zip = await download(info.patch, (p, g, t) => onProgress(p, g, t, 'patch'), '.zip');
  const dir = path.join(app.getPath('temp'), `Qumrh-Patch-${Date.now()}`);
  await unzip(zip, dir); try { fs.unlinkSync(zip); } catch {}
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  if (!man.base || man.base !== fingerprint()) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} throw new Error('PATCH_MISMATCH'); }
  if (onInstalling) onInstalling();
  const toVer = String(man.version || info.version);
  const win = updateWindow();
  if (win) {
    // the update window waits for Qumrh to close, copies the new files, notes the version and opens Qumrh again
    spawn(win, ['--apply', dir, '--pid', String(process.pid), '--exe', process.execPath, '--from', app.getVersion(), '--to', toVer, '--lang', (ui && ui.lang) || 'ar', '--start', String(SHARE.patch)], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => { app.isQuitting = true; app.quit(); }, 600);
    return;
  }
  // (no update window in this install): after Qumrh closes: copy the new files over the old ones, note the new version for Windows, and open Qumrh again
  const root = path.dirname(process.execPath), q = (x) => x.replace(/'/g, "''");
  const ps = `$ErrorActionPreference='SilentlyContinue'
$p = ${process.pid}; for ($i = 0; $i -lt 100 -and (Get-Process -Id $p -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 200 }
Get-Process -Name 'qumrh-record','qumrh-audio','qumrh-voice','rewynd-record','rewynd-audio','rewynd-voice' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 400
$src = '${q(path.join(dir, 'resources'))}'; $dst = '${q(path.join(root, 'resources'))}'
foreach ($f in Get-ChildItem -LiteralPath $src -Recurse -File) { $t = Join-Path $dst $f.FullName.Substring($src.Length + 1); New-Item -ItemType Directory -Force -Path (Split-Path $t) | Out-Null; for ($k = 0; $k -lt 10; $k++) { try { Copy-Item -LiteralPath $f.FullName -Destination $t -Force -ErrorAction Stop; break } catch { Start-Sleep -Milliseconds 500 } } }
foreach ($o in 'bin\\rewynd-audio.exe','bin\\rewynd-voice.exe','obs\\bin\\64bit\\rewynd-record.exe') { Remove-Item -LiteralPath (Join-Path $dst $o) -Force -ErrorAction SilentlyContinue }
Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall' | ForEach-Object { if ((Get-ItemProperty $_.PSPath).DisplayName -like 'Qumrh*') { Set-ItemProperty $_.PSPath -Name DisplayVersion -Value '${q(String(man.version || info.version))}' } }
Start-Process -FilePath '${q(process.execPath)}'
Remove-Item -LiteralPath '${q(dir)}' -Recurse -Force`;
  const script = path.join(app.getPath('temp'), `qumrh-patch-${Date.now()}.ps1`);
  fs.writeFileSync(script, '\ufeff' + ps, 'utf8');
  spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', script], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  setTimeout(() => { app.isQuitting = true; app.quit(); }, 400);
}

// onProgress(fraction, got, total, 'patch' | 'full'); ui = { lang }
async function install(info, onProgress, onInstalling, ui) {
  // the small update when this PC can take it; the full installer otherwise (or if anything about the small one goes wrong)
  if (info.patch) {
    try { return await installPatch(info, onProgress, onInstalling, ui); }
    catch (e) { try { require('fs').appendFileSync(path.join(app.getPath('userData'), 'engine.log'), `[${new Date().toISOString()}] small update not used: ${e.message}\n`); } catch {} }
  }
  const file = await download(info.url, (p, g, t) => onProgress(p, g, t, 'full'));
  if (onInstalling) onInstalling();
  if (hasSetupWindow(file)) {
    // Qumrh's setup window: "Updating Qumrh" in the same look, then it opens Qumrh again
    spawn(file, ['--update', '--pid', String(process.pid), '--lang', (ui && ui.lang) || 'ar', '--start', String(SHARE.full)], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => { app.isQuitting = true; app.quit(); }, 600);
    return;
  }
  // a plain installer (NSIS, electron-builder): /S silent, --force-run relaunches the app after installing.
  spawn(file, ['/S', '--force-run'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  setTimeout(() => { app.isQuitting = true; app.quit(); }, 400);
}

module.exports = { check, install, cmp, fingerprint, SHARE };

// Qumrh 1.3.9 — moving to the Microsoft Store version.
// From 1.3.9 Qumrh comes from the Microsoft Store (signed by Microsoft, updated by Windows). The version from the website:
//   1) asks once the Store listing is live (and whenever an update is out) to get Qumrh from the Store;
//   2) notices when the Store version is installed (or when it is opened while this one is running);
//   3) finishes the move: turns its own start-with-Windows off, closes, removes itself with its own uninstaller and opens
//      the Store version. Clips, settings and the account stay: they live outside the program folder.
// The Store version itself only learns about updates from the Store (store.js asks Windows).
const fs = require('fs');
const path = require('path');
const { app, shell } = require('electron');
const { execFile, spawn } = require('child_process');

const STORE = !!process.windowsStore;
const PFN_DEFAULT = 'SMRH.Qumrh_gp2cr9wxan5k6';
let cfg = () => ({});

/** Is this the Store version being opened while the website version runs? (its program sits in WindowsApps) */
const isStoreExe = (argv) => !!(argv && argv[0] && /\\WindowsApps\\/i.test(String(argv[0])));

/** Is the Store version installed for this Windows user? */
function installed() {
  if (STORE || process.platform !== 'win32') return Promise.resolve(STORE);
  const name = (cfg().storePfn || PFN_DEFAULT).split('_')[0];
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `if (Get-AppxPackage -Name '${name.replace(/'/g, '')}') { 'yes' } else { 'no' }`], { windowsHide: true, timeout: 20000 }, (err, out) => resolve(!err && /yes/.test(String(out))));
  });
}

function state() {
  const c = cfg() || {};
  return { store: STORE, live: !!(c.storeLive && c.storeId), force: !!(c.storeMove && c.storeId), storeId: c.storeId || '', pfn: c.storePfn || PFN_DEFAULT };
}

/** Opens Qumrh's page in the Microsoft Store app (the website page when the Store app is missing). */
function openPage() {
  const id = (cfg() || {}).storeId; if (!id) return false;
  shell.openExternal(`ms-windows-store://pdp/?productid=${id}&mode=mini`).catch(() => shell.openExternal(`https://apps.microsoft.com/detail/${id}`));
  return true;
}

/** The website version's uninstaller (next to Qumrh.exe), with the arguments for a quiet per-user removal. */
function uninstaller() {
  const dir = path.dirname(process.execPath);
  try {
    const f = fs.readdirSync(dir).find((n) => /^Uninstall .+\.exe$/i.test(n));
    return f ? path.join(dir, f) : '';
  } catch { return ''; }
}

/**
 * Finishes the move: this copy closes, removes itself quietly and the Store version opens.
 * Nothing that belongs to the player is touched: clips, settings and sign-in are outside the program folder.
 */
function finish(onBeforeQuit) {
  if (STORE || !app.isPackaged) return { ok: false, reason: 'not-website-version' };
  const un = uninstaller(); const pfn = (cfg() || {}).storePfn || PFN_DEFAULT;
  try { app.setLoginItemSettings({ openAtLogin: false }); } catch {}
  const ps = path.join(app.getPath('temp'), `qumrh-move-${Date.now()}.ps1`);
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
  fs.writeFileSync(ps, [
    '$ErrorActionPreference = "SilentlyContinue"',
    `$p = Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue; if ($p) { $p.WaitForExit(30000) | Out-Null }`,
    'Start-Sleep -Milliseconds 800',
    un ? `Start-Process -FilePath ${q(un)} -ArgumentList '/currentuser','/S' -Wait` : '',
    `Start-Process explorer.exe ${q(`shell:AppsFolder\\${pfn}!Qumrh`)}`,
    'Remove-Item -LiteralPath $MyInvocation.MyCommand.Path -Force',
  ].filter(Boolean).join('\r\n'), 'utf8');
  const ch = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', ps], { detached: true, stdio: 'ignore', windowsHide: true });
  ch.unref();
  try { if (onBeforeQuit) onBeforeQuit(); } catch {}
  setTimeout(() => { app.isQuitting = true; app.quit(); }, 300);
  return { ok: true };
}

/** In the Store version: is the website version still installed? (its entry in Windows' installed apps) */
function oldCopy() {
  if (!STORE) return Promise.resolve(false);
  return new Promise((resolve) => {
    execFile('reg.exe', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall', '/s', '/f', 'Uninstall Qumrh.exe', '/d'], { windowsHide: true, timeout: 15000 }, (err, out) => resolve(!err && /Uninstall Qumrh\.exe/i.test(String(out))));
  });
}
const openInstalledApps = () => shell.openExternal('ms-settings:appsfeatures');

module.exports = { init: (getCfg) => { cfg = getCfg; }, state, installed, openPage, finish, isStoreExe, oldCopy, openInstalledApps };

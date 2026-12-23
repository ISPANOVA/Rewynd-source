// Paths to bundled tools + small process helpers.
const path = require('path');
const fs = require('fs');
const { spawn, execFile } = require('child_process');
const { app } = require('electron');

const binDir = () => app.isPackaged ? path.join(process.resourcesPath, 'bin') : path.join(__dirname, '..', 'bin');
const tool = (name) => path.join(binDir(), name);
const ffmpeg = () => tool('ffmpeg.exe');
const audioHelper = () => tool('qumrh-audio.exe');
const voiceHelper = () => tool('qumrh-voice.exe');
const rnnoiseModel = () => tool('std.rnnn');
const obsDir = () => app.isPackaged ? path.join(process.resourcesPath, 'obs') : path.join(__dirname, '..', 'obs');
const obsHost = () => path.join(obsDir(), 'bin', '64bit', 'qumrh-record.exe');
const ownHost = () => tool('qumrh-capture.exe'); // Qumrh's own capture engine (app/native/rec)
const has = (p) => { try { return fs.existsSync(p); } catch { return false; } };

// Low priority + no window for every child process: keeps games smooth.
function run(file, args, opts = {}) {
  return new Promise((resolve) => {
    const p = execFile(file, args, { windowsHide: true, maxBuffer: 1 << 24, timeout: opts.timeout || 0, cwd: opts.cwd || binDir(), encoding: 'utf8' },
      (err, stdout, stderr) => resolve({ ok: !err, code: err ? err.code : 0, stdout: stdout || '', stderr: stderr || '' }));
    if (opts.onSpawn) opts.onSpawn(p);
    try { require('os').setPriority(p.pid, opts.priority ?? 10); } catch {}
  });
}

function start(file, args, opts = {}) {
  const p = spawn(file, args, { windowsHide: true, cwd: opts.cwd || binDir(), stdio: ['pipe', 'pipe', 'pipe'] });
  try { require('os').setPriority(p.pid, opts.priority ?? 10); } catch {}
  return p;
}

/** Runs ffmpeg and reports progress (0..1) using -progress pipe. */
function ffmpegProgress(args, durationSec, onProgress, cwd) {
  return new Promise((resolve) => {
    const p = spawn(module.exports.ffmpeg(), ['-hide_banner', '-y', '-progress', 'pipe:1', '-nostats', ...args], { windowsHide: true, cwd: cwd || binDir() });
    module.exports.currentJob = p;
    if (onProgress && onProgress.onSpawn) onProgress.onSpawn(p); // the caller keeps its own handle (to stop exactly this job)
    try { require('os').setPriority(p.pid, 10); } catch {}
    let err = '';
    p.stdout.on('data', (d) => {
      const m = /out_time_ms=(\d+)/.exec(d.toString());
      if (m && durationSec > 0 && onProgress) onProgress(Math.min(1, Number(m[1]) / 1e6 / durationSec));
    });
    p.stderr.on('data', (d) => { err = (err + d.toString()).slice(-4000); });
    p.on('close', (code) => resolve({ ok: code === 0, err }));
  });
}

module.exports = { binDir, tool, ffmpeg, audioHelper, voiceHelper, rnnoiseModel, obsDir, obsHost, ownHost, has, run, start, ffmpegProgress };

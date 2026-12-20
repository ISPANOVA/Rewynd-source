// Runs in its own process (Electron utilityProcess): listens to the mic and saves a clip when someone says
// "Rewind" / «ريويند». No recording of your voice is needed: the word is recognised from speech, in any voice,
// calm or shouted, alone or in the middle of talking.
//   1. Silero VAD finds the moments someone talks (cheap, every 32 ms).
//   2. Only those moments are written out as text by the speech-to-text engine on this PC (no internet).
//   3. The text must contain the word. If the PC itself was playing the word at that moment (a video, the game,
//      a friend in a voice call), it is ignored: the same moment of the PC's own sound is checked too.
const { spawn, execFile } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const E = require('./voice-engine');

const port = process.parentPort;
const send = (m) => { try { port.postMessage(m); } catch {} };

let cfg = null, models = null, mic = null, loop = null, server = null, serverPort = 0, serverReady = false;
const bootAt = Date.now();
let lastHit = 0;
const COOLDOWN = 8000;

// The word "Rewind" / «ريويند», heard the way people really say it: the speech engine writes it in English
// letters, and anything it wrote (also Arabic or Russian letters) is turned into sounds and matched loosely, so
// "ريوايند", "re-wind", "reevaind", "Ревинд" all count. Ordinary words never do: the word must START with the r-sound.
const SOUND = { 'ر': 'r', 'و': 'w', 'ي': 'y', 'ى': 'y', 'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ن': 'n', 'د': 'd', 'ت': 't', 'ط': 't', 'ف': 'f', 'ب': 'b', 'ڤ': 'v', 'ة': 'a',
  'р': 'r', 'е': 'e', 'э': 'e', 'ё': 'e', 'в': 'v', 'и': 'i', 'й': 'y', 'ы': 'i', 'н': 'n', 'д': 'd', 'т': 't', 'а': 'a', 'о': 'o', 'у': 'u', 'ф': 'f', 'б': 'b', 'ю': 'u', 'я': 'a' };
const toSounds = (w) => [...w.toLowerCase()].map((ch) => SOUND[ch] ?? ch).join('').normalize('NFD').replace(/[^a-z]/g, '');
const WORD = /^(re|ri|ree|rea|rie|ry|ra|ru)?[eiyaou]{0,3}?[wvbf]+[aeiouy]{0,4}n(d|t|th)(ed|s|ing)?$/;
// a few more ways the speech engine writes it ("we wind", "re-wined", "rewine"); ordinary words such as remind,
// reward, raven, rewin(s) never match because the w/v sound must be followed by a vowel and an n-ending
const ALSO = /^(wewind|weewind|wewinds|riwine|reewine|rewine|rewined|rewing)$/;
// the word the engine should expect: written once as a hint, so «ريويند» and quick or quiet "rewind" come out right
const PROMPT = 'Rewind.';
const START = /^r/;
const clean = (t) => String(t || '').replace(/[ً-ْـ]/g, '').replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ').trim();
function hasWord(t) {
  const words = clean(t).split(/[\s,.!?؟،:;"'«»“”\-–]+/).map(toSounds).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    for (const w of [words[i], words[i] + (words[i + 1] || '')]) {
      const x = w.replace(/^(wa|fa|bi|al|wal)(?=r)/, ''); // Arabic: «والريويند», «فريويند»
      if ((START.test(x) && WORD.test(x) && !/^(rebound|refund|refunds|refunded|rebent|ribbont)$/.test(x)) || ALSO.test(x)) return true;
    }
  }
  return false;
}

async function loadModels() { if (!models) models = await E.Models.load(cfg.modelsDir); return models; }

// ---------- speech-to-text: a small local server keeps the model loaded (fast); the command line is the fallback ----------
// 1.4.3: the server (the biggest part of voice commands in memory) runs only while people talk: it starts at the
// first speech and closes after a minute of quiet, so a quiet PC keeps none of it in memory.
const IDLE_MS = Number(process.env.QV_IDLE_MS) || 60e3;
let idleTimer = null;
function wake() { clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (!working && !queue.length) stopServer(); else wake(); }, IDLE_MS); if (!server) startServer(); }
async function waitReady(ms) { const end = Date.now() + ms; while (server && !serverReady && Date.now() < end) await new Promise((r) => setTimeout(r, 100)); return !!(server && serverReady); }
function startServer() {
  if (server || !cfg.whisperServer || !fs.existsSync(cfg.whisperServer) || !fs.existsSync(cfg.whisperModel)) return;
  serverPort = 41000 + Math.floor(Math.random() * 2000); serverReady = false;
  const p = spawn(cfg.whisperServer, ['-m', cfg.whisperModel, '-t', '4', '--host', '127.0.0.1', '--port', String(serverPort), '-l', 'en', '-nt', '-ac', '320', '-bs', '1', '-bo', '1'],
    { windowsHide: true, cwd: path.dirname(cfg.whisperServer), stdio: ['ignore', 'pipe', 'pipe'] });
  server = p;
  try { os.setPriority(p.pid, 10); } catch {}
  const watch = (d) => { if (/listening|started|http/i.test(d.toString())) serverReady = true; };
  p.stdout.on('data', watch); p.stderr.on('data', watch);
  setTimeout(() => { serverReady = true; }, 6000);
  p.on('exit', () => { if (server === p) { server = null; serverReady = false; } }); // the next speech starts it again
}
function stopServer() { clearTimeout(idleTimer); const p = server; server = null; serverReady = false; if (p) try { p.kill(); } catch {} }

function wavBuffer(a) {
  const n = a.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(E.SR, 24); b.writeUInt32LE(E.SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(a[i] * 32767))), 44 + i * 2);
  return b;
}
function viaServer(wav) {
  return new Promise((resolve, reject) => {
    const bd = '----rw' + Date.now();
    const head = Buffer.from(`--${bd}\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\n`);
    const field = (k, v) => `\r\n--${bd}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}`;
    const tail = Buffer.from(field('temperature', '0') + field('response_format', 'verbose_json') + field('prompt', PROMPT) + `\r\n--${bd}--\r\n`);
    const body = Buffer.concat([head, wav, tail]);
    const req = http.request({ host: '127.0.0.1', port: serverPort, path: '/inference', method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=' + bd, 'content-length': body.length } }, (res) => {
      let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => { try { const j = JSON.parse(d); if (j.error) return reject(new Error(String(j.error))); resolve({ text: j.text || (j.segments || []).map((x) => x.text).join(' '), segs: j.segments || [] }); } catch { resolve({ text: d, segs: [] }); } });
    });
    req.setTimeout(8000, () => req.destroy(new Error('timeout'))); req.on('error', reject); req.end(body);
  });
}
function viaCli(wav) {
  return new Promise((resolve) => {
    const f = path.join(os.tmpdir(), `rewynd-voice-${process.pid}-${Date.now()}.wav`); fs.writeFileSync(f, wav);
    execFile(cfg.whisperCli, ['-m', cfg.whisperModel, '-f', f, '-l', 'en', '-t', '4', '-nt', '-np', '-ac', '320', '-bs', '1', '-bo', '1', '--prompt', PROMPT], { windowsHide: true, timeout: 15000, cwd: path.dirname(cfg.whisperCli) },
      (err, out) => { try { fs.unlinkSync(f); } catch {} resolve({ text: err ? '' : String(out || ''), segs: [] }); });
  });
}
async function transcribe(audio) {
  const wav = wavBuffer(audio);
  wake(); if (server && (serverReady || await waitReady(5000))) { try { return await viaServer(wav); } catch {} }
  // (both answers: { text, segs } — segs carry how sure the engine was, when it says)
  if (cfg.whisperCli && fs.existsSync(cfg.whisperCli) && fs.existsSync(cfg.whisperModel)) return viaCli(wav);
  return { text: '', segs: [] };
}

// ---------- what the PC itself is playing (last 12 s, 16 kHz) ----------
const LOOP_MAX = E.SR * 12; let loopBuf = new Float32Array(LOOP_MAX), loopLen = 0;
function startLoop() {
  stopLoop(); if (!cfg.ignorePc) return;
  const p = spawn(cfg.audioHelper, ['capture', 'system', '-'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  loop = p; const rs = new E.Resampler(); let rest = Buffer.alloc(0);
  p.stdout.on('data', (buf) => {
    buf = rest.length ? Buffer.concat([rest, buf]) : buf;
    const frames = Math.floor(buf.length / 4); rest = buf.subarray(frames * 4);
    const mono = new Float32Array(frames);
    for (let i = 0; i < frames; i++) mono[i] = (buf.readInt16LE(i * 4) + buf.readInt16LE(i * 4 + 2)) / 65536;
    const d = rs.process(mono);
    if (d.length >= LOOP_MAX) { loopBuf.set(d.subarray(d.length - LOOP_MAX)); loopLen = LOOP_MAX; return; }
    const keep = Math.min(loopLen, LOOP_MAX - d.length);
    loopBuf.copyWithin(0, loopLen - keep, loopLen); loopBuf.set(d, keep); loopLen = keep + d.length;
  });
  p.on('close', () => { if (loop === p) { loop = null; setTimeout(() => { if (!loop && cfg && cfg.ignorePc && mic) startLoop(); }, 3000); } });
}
function stopLoop() { const p = loop; loop = null; loopLen = 0; if (p) try { p.kill(); } catch {} }
function lastLoop(seconds) { const n = Math.min(loopLen, Math.round(seconds * E.SR)); return loopBuf.slice(loopLen - n, loopLen); }

// ---------- the microphone ----------
const PRE = 8, END_QUIET = 8, MAX_WIN = Math.round(4 * E.SR / E.CHUNK), OVERLAP = Math.round(1.3 * E.SR / E.CHUNK);
let queue = [], working = false;
function enqueue(chunks) {
  if (chunks.length < 8) return; // shorter than a quarter second: not a word
  queue.push(E.joinChunks ? E.joinChunks(chunks) : join(chunks));
  if (queue.length > 2) queue.shift(); // never fall behind: keep only the newest moments
  pump();
}
const join = (chunks) => { const a = new Float32Array(chunks.length * E.CHUNK); chunks.forEach((c, i) => a.set(c, i * E.CHUNK)); return a; };
async function pump() {
  if (working) return; working = true;
  try {
    while (queue.length) {
      const audio = queue.shift();
      const r = await transcribe(audio), text = clean(r.text);
      if (!text) continue;
      let hit = hasWord(text);
      // the hint makes the word easy to catch; a guess the engine itself was unsure of is not taken as the word
      if (hit) { const lp = r.segs.filter((x) => hasWord(x.text)).map((x) => x.avg_logprob).filter((v) => typeof v === 'number'); if (lp.length && Math.max(...lp) < -1.15) { hit = false; send({ type: 'log', text: `voice: unsure "${text.slice(0, 60)}" (${Math.max(...lp).toFixed(2)}), ignored` }); } }
      if (cfg.debug) send({ type: 'heard', text: text.slice(0, 120), hit });
      if (!hit || !cfg.enabled || Date.now() - bootAt < 6000 || Date.now() - lastHit < COOLDOWN) continue;
      // the PC played the word itself? (video, game, someone in a voice call) -> not you, ignore it
      if (cfg.ignorePc && loop) {
        const pc = lastLoop(audio.length / E.SR + 1.5);
        if (E.rms(pc) > 0.004 && hasWord((await transcribe(pc)).text)) { send({ type: 'log', text: 'voice: the word came from the PC itself, ignored' }); if (cfg.debug) send({ type: 'heard', text: text.slice(0, 120), hit: false, fromPc: true }); continue; }
      }
      lastHit = Date.now();
      send({ type: 'hit', text: text.slice(0, 120) });
    }
  } catch (e) { send({ type: 'log', text: 'voice: ' + e.message }); }
  working = false;
}

let micRetry = null;
function startMic() {
  stopMic(); clearTimeout(micRetry);
  const p = spawn(cfg.audioHelper, ['capture', 'mic', '-', cfg.micId || 'default'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  mic = p;
  const resampler = new E.Resampler(), vad = models.newVad();
  let pending = new Float32Array(0), rest = Buffer.alloc(0), busy = Promise.resolve();
  let recent = [], speech = null, quiet = 0, peak = -150, n = 0, agcPeak = 0.05, agcGain = 1;
  p.stderr.on('data', (d) => {
    const t = d.toString(); if (/ERROR|FALLBACK/.test(t)) send({ type: 'log', text: 'mic: ' + t.trim() });
    // the chosen mic wasn't ready (plugged in late, still waking up after start-up...): listen on another one for now and try the chosen one again soon
    if (/FALLBACK/.test(t) && cfg && cfg.micId && cfg.micId !== 'default') { clearTimeout(micRetry); micRetry = setTimeout(() => { if (mic === p && cfg) { send({ type: 'log', text: 'mic: trying the chosen microphone again' }); startMic(); } }, 6000); }
  });
  p.stdout.on('data', (buf) => {
    buf = rest.length ? Buffer.concat([rest, buf]) : buf;
    const frames = Math.floor(buf.length / 4); rest = buf.subarray(frames * 4);
    const mono = new Float32Array(frames);
    for (let i = 0; i < frames; i++) mono[i] = (buf.readInt16LE(i * 4) + buf.readInt16LE(i * 4 + 2)) / 65536;
    const down = resampler.process(mono);
    const all = new Float32Array(pending.length + down.length); all.set(pending); all.set(down, pending.length);
    let used = 0; const todo = [];
    for (; used + E.CHUNK <= all.length; used += E.CHUNK) todo.push(all.slice(used, used + E.CHUNK));
    pending = all.slice(used);
    busy = busy.then(async () => {
      for (const chunk of todo) {
        // a quiet voice is lifted (up to 6x, slowly), a loud one is never pushed further
        let pk = 0; for (const v of chunk) { const a = v < 0 ? -v : v; if (a > pk) pk = a; }
        agcPeak = pk > agcPeak ? pk : agcPeak * 0.999 + pk * 0.001;
        const want = Math.min(6, Math.max(1, 0.25 / Math.max(agcPeak, 1e-4)));
        agcGain += (want - agcGain) * (want < agcGain ? 0.5 : 0.05);
        if (agcGain > 1.01) for (let i = 0; i < chunk.length; i++) chunk[i] = Math.max(-1, Math.min(1, chunk[i] * agcGain));
        let s = 0; for (const v of chunk) s += v * v; const db = 10 * Math.log10(s / chunk.length + 1e-12);
        if (db > peak) peak = db;
        if (++n % 3 === 0) { if (cfg.debug) send({ type: 'level', v: Math.max(0, Math.min(100, Math.round((peak + 90) * 1.45))) }); peak = -150; }
        const prob = await models.speechProbability(vad, chunk);
        if (!speech) {
          if (prob >= 0.5) { speech = [...recent, chunk]; quiet = 0; recent = []; wake(); } // someone talks: get the speech-to-text ready now
          else { recent.push(chunk); if (recent.length > PRE) recent.shift(); }
          continue;
        }
        speech.push(chunk);
        quiet = prob < 0.35 ? quiet + 1 : 0;
        if (quiet >= END_QUIET) { enqueue(speech.slice(0, speech.length - END_QUIET + 4)); speech = null; continue; }
        // long talking (a video, a conversation): check it in 4-second pieces that overlap, so the word is never cut in half
        if (speech.length >= MAX_WIN) { enqueue(speech); speech = speech.slice(speech.length - OVERLAP); }
      }
    }).catch((e) => send({ type: 'log', text: 'voice: ' + e.message }));
  });
  p.on('close', () => { if (mic === p) { mic = null; setTimeout(() => { if (!mic && cfg) startMic(); }, 2000); } });
}
function stopMic() { const p = mic; mic = null; if (p) try { p.kill(); } catch {} }

// ---------- messages from the app ----------
port.on('message', async (e) => {
  const m = e.data || e;
  try {
    if (m.type === 'config') {
      const micChanged = !cfg || cfg.micId !== m.cfg.micId;
      cfg = m.cfg;
      await loadModels();
      const need = cfg.debug || cfg.enabled;
      if (!need) { stopMic(); stopLoop(); stopServer(); }
      else {
        if (!mic || micChanged) startMic();
        if (cfg.ignorePc && !loop) startLoop(); else if (!cfg.ignorePc) stopLoop();
      }
      send({ type: 'ready' });
    } else if (m.type === 'remic') { if (mic && cfg) startMic(); // a microphone was plugged in or removed: open the chosen one again
    } else if (m.type === 'stop') { stopMic(); stopLoop(); stopServer(); process.exit(0); }
  } catch (err) { send({ type: 'log', text: 'voice error: ' + (err && err.message) }); }
});
send({ type: 'boot' });

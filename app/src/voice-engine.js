// Rewynd Smart Save engine — neural phrase spotting, offline, any language.
// Same method as Kairos (GPL-2.0, github.com/BasilForge/Kairos), ported to JavaScript:
//   * Silero VAD (MIT) says when someone is talking (32 ms chunks).
//   * openWakeWord's mel front end + Google's speech-embedding model (Apache-2.0) turn speech into a
//     96-number fingerprint every 80 ms — robust to noise, mic quality and small voice changes.
//   * Your 3 recordings (plus 10% slower/faster copies) are matched with subsequence DTW (cosine distance).
//   * The threshold adapts to how much your own 3 recordings differ ("spread").
const fs = require('fs');
const path = require('path');
const ort = require('onnxruntime-node');

const SR = 16000;
const CHUNK = 512;                 // 32 ms (Silero's frame)
const MEL_WINDOW = 76, MEL_STEP = 8, MEL_BANDS = 32, EMB = 96;

// ---------------------------------------------------------------- thresholds (Kairos' measured values)
// Exactly Kairos' values (Settings/AppSettings.cs): real attempts score 0.05-0.08, ordinary talk 0.114 and up.
const MAX_THRESHOLD = 0.100;
const SENS = { strict: [0.052, 1.5], normal: [0.060, 1.8], easy: [0.066, 2.1] };
function threshold(sens, spread = 0) {
  const [floor, factor] = SENS[sens] || SENS.normal;
  return Math.min(MAX_THRESHOLD, Math.max(floor, factor * spread));
}
const MIN_SECONDS = 0.4, MAX_SECONDS = 2.5;
const MAX_ENROLL_COST = 1.6 * threshold('easy');
const MAX_SPREAD = 0.066, TIGHT_SPREAD = 0.055, LOOSE_RETRIES = 2;
const COOLDOWN_MS = 10000;

// ---------------------------------------------------------------- models
class Models {
  static async load(dir) {
    const opt = { intraOpNumThreads: 1, interOpNumThreads: 1, executionMode: 'sequential', graphOptimizationLevel: 'all' };
    const m = new Models();
    m.vad = await ort.InferenceSession.create(path.join(dir, 'silero_vad.onnx'), opt);
    m.mel = await ort.InferenceSession.create(path.join(dir, 'melspectrogram.onnx'), opt);
    m.emb = await ort.InferenceSession.create(path.join(dir, 'embedding_model.onnx'), opt);
    m.sr = new ort.Tensor('int64', BigInt64Array.from([BigInt(SR)]), []);
    return m;
  }
  newVad() { return { h: new Float32Array(128), c: new Float32Array(128) }; }

  /** 0..1: is this 512-sample chunk speech? */
  async speechProbability(state, chunk) {
    const out = await this.vad.run({
      input: new ort.Tensor('float32', Float32Array.from(chunk), [1, chunk.length]), sr: this.sr,
      h: new ort.Tensor('float32', state.h, [2, 1, 64]), c: new ort.Tensor('float32', state.c, [2, 1, 64]),
    });
    state.h = Float32Array.from(out.hn.data); state.c = Float32Array.from(out.cn.data);
    return out.output.data[0];
  }

  /** One 96-number embedding per 80 ms of 16 kHz audio (padded with 0.4 s of silence each side). */
  async embed(audio) {
    const pad = Math.round(0.4 * SR);
    const x = new Float32Array(audio.length + 2 * pad);
    // same loudness every time: one gain for the whole piece, measured on its voiced parts only, so a shouted or a quiet
    // phrase is compared at the level of the calm recording, and silence/background between words is never pumped up
    const B = 1600; let e = 0, k = 0;
    for (let o = 0; o + B <= audio.length; o += B) { const r = rms(audio.subarray(o, o + B)); if (r > 0.004) { e += r * r; k++; } }
    const level = k ? Math.sqrt(e / k) : rms(audio);
    const g = Math.min(12, Math.max(0.25, 0.1 / (level + 1e-6)));
    for (let i = 0; i < audio.length; i++) x[pad + i] = Math.max(-1, Math.min(1, audio[i] * g)) * 32767;
    const mo = await this.mel.run({ input: new ort.Tensor('float32', x, [1, x.length]) });
    const t = mo[this.mel.outputNames[0]];
    let frames = Number(t.dims[2]);
    let mel = Float32Array.from(t.data, (v) => v / 10 + 2);
    if (frames < MEL_WINDOW) {
      let floor = Infinity; for (const v of mel) if (v < floor) floor = v; if (!isFinite(floor)) floor = 0;
      const padded = new Float32Array(MEL_WINDOW * MEL_BANDS).fill(floor); padded.set(mel); mel = padded; frames = MEL_WINDOW;
    }
    const windows = Math.floor((frames - MEL_WINDOW) / MEL_STEP) + 1;
    const batch = new Float32Array(windows * MEL_WINDOW * MEL_BANDS);
    for (let w = 0; w < windows; w++) batch.set(mel.subarray(w * MEL_STEP * MEL_BANDS, w * MEL_STEP * MEL_BANDS + MEL_WINDOW * MEL_BANDS), w * MEL_WINDOW * MEL_BANDS);
    const eo = await this.emb.run({ input_1: new ort.Tensor('float32', batch, [windows, MEL_WINDOW, MEL_BANDS, 1]) });
    const flat = eo[this.emb.outputNames[0]].data;
    const res = [];
    for (let w = 0; w < windows; w++) res.push(Float32Array.from(flat.subarray(w * EMB, (w + 1) * EMB)));
    return res;
  }
}

// ---------------------------------------------------------------- matching (subsequence DTW, cosine distance)
function normalize(seq) {
  return seq.map((v) => { let n = 0; for (const x of v) n += x * x; const s = 1 / (Math.sqrt(n) + 1e-6); return Float32Array.from(v, (x) => x * s); });
}
function dist(a, b) { let d = 0; for (let k = 0; k < a.length; k++) d += a[k] * b[k]; return 1 - d; }
function cost(template, query, maxStart = Infinity) {
  const n = template.length, m = query.length;
  if (n === 0 || m < n / 2) return Infinity;
  const t = normalize(template), q = normalize(query);
  let prev2 = null, prev = new Float64Array(m), cur;
  for (let j = 0; j < m; j++) prev[j] = j < maxStart ? dist(t[0], q[j]) : Infinity;
  for (let i = 1; i < n; i++) {
    cur = new Float64Array(m);
    for (let j = 0; j < m; j++) {
      let best = Infinity;
      if (j >= 1) { best = Math.min(best, prev[j - 1]); if (i >= 2) best = Math.min(best, prev2[j - 1]); }
      if (j >= 2) best = Math.min(best, prev[j - 2]);
      cur[j] = best === Infinity ? Infinity : best + dist(t[i], q[j]);
    }
    prev2 = prev; prev = cur;
  }
  let end = Infinity; for (let j = 0; j < m; j++) end = Math.min(end, prev[j]);
  return end / n;
}
/** Mean cost of the two templates that fit best. */
function score(templates, query, maxStart = Infinity) {
  let first = Infinity, second = Infinity;
  for (const t of templates) { const c = cost(t, query, maxStart); if (c < first) { second = first; first = c; } else if (c < second) second = c; }
  return second === Infinity ? first : (first + second) / 2;
}

// ---------------------------------------------------------------- audio helpers
/** Streaming 48 kHz -> 16 kHz: windowed-sinc low-pass at 7.2 kHz, then every third sample. */
class Resampler {
  constructor() {
    const T = 127, cutoff = 7200 / 48000, h = new Float64Array(T); let sum = 0;
    for (let i = 0; i < T; i++) {
      const t = i - (T - 1) / 2;
      const sinc = t === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * t) / (Math.PI * t);
      const bl = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / (T - 1)) + 0.08 * Math.cos(4 * Math.PI * i / (T - 1));
      h[i] = sinc * bl; sum += h[i];
    }
    this.k = Float32Array.from(h, (v) => v / sum); this.T = T;
    this.hist = new Float32Array(T - 1); this.next = T - 1;
  }
  process(input) {
    const T = this.T, x = new Float32Array(this.hist.length + input.length);
    x.set(this.hist); x.set(input, this.hist.length);
    const out = []; let p = this.next;
    for (; p < x.length; p += 3) { let acc = 0; for (let k = 0; k < T; k++) acc += this.k[k] * x[p - k]; out.push(acc); }
    this.next = p - input.length;
    this.hist = x.slice(x.length - (T - 1));
    return Float32Array.from(out);
  }
}

/** Cuts leading/trailing quiet (30 dB under the loudest 128 ms frame). */
function trim(audio) {
  const frame = 2048, hop = 512, frames = Math.floor(audio.length / hop) + 1;
  const db = new Float64Array(frames); let max = -Infinity;
  for (let f = 0; f < frames; f++) {
    const c = f * hop, s = Math.max(0, c - frame / 2), e = Math.min(audio.length, c + frame / 2); let sum = 0;
    for (let i = s; i < e; i++) sum += audio[i] * audio[i];
    db[f] = 10 * Math.log10(sum / frame + 1e-12); if (db[f] > max) max = db[f];
  }
  let first = -1, last = -1;
  for (let f = 0; f < frames; f++) if (db[f] > max - 30) { if (first < 0) first = f; last = f; }
  if (first < 0) return audio;
  const from = first * hop, to = Math.min(audio.length, (last + 1) * hop);
  return to - from > SR / 10 ? audio.slice(from, to) : audio;
}
const rms = (x) => { if (!x.length) return 0; let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); };

/** Higher pitch by factor f (also shorter by f; stretch it back afterwards). */
function repitch(x, f) {
  const n = Math.floor(x.length / f), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = i * f, k = Math.floor(p), t = p - k; y[i] = (x[k] || 0) * (1 - t) + (x[k + 1] || 0) * t; }
  return y;
}
/** Changes speed, keeps pitch (WSOLA). rate 0.9 = slower, 1.1 = faster. */
function stretch(x, rate, frame = 512, hop = 256, tol = 128) {
  const outLen = Math.floor(x.length / rate);
  const src = new Float32Array(x.length + frame + 2 * tol + hop); src.set(x);
  const win = Float32Array.from({ length: frame }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (frame - 1)));
  const sum = new Float32Array(outLen + frame), wt = new Float32Array(outLen + frame);
  let previous = 0;
  for (let k = 0; k * hop < outLen; k++) {
    let pos = 0;
    if (k > 0) {
      const nominal = Math.round(k * hop * rate), lo = Math.max(0, nominal - tol), hi = Math.min(nominal + tol, src.length - frame);
      const tg = previous + hop; let best = -Infinity;
      for (let p = lo; p <= hi; p++) { let c = 0; for (let i = 0; i < frame; i++) c += src[p + i] * src[tg + i]; if (c > best) { best = c; pos = p; } }
    }
    const o = k * hop;
    for (let i = 0; i < frame; i++) { sum[o + i] += src[pos + i] * win[i]; wt[o + i] += win[i]; }
    previous = pos;
  }
  const y = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) y[i] = sum[i] / Math.max(wt[i], 1e-3);
  return y;
}

// ---------------------------------------------------------------- WAV (16 kHz mono PCM16)
function writeWav(file, audio) {
  const n = audio.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(audio[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(file, b);
}
function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, fmt = 1, ch = 1, bits = 16, rate = SR, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') { fmt = b.readUInt16LE(p + 8); ch = b.readUInt16LE(p + 10); rate = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); }
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + size); break; }
    p += 8 + size + (size & 1);
  }
  if (!data) return new Float32Array(0);
  const bps = bits / 8, n = Math.floor(data.length / bps / ch), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < ch; c++) { const o = (i * ch + c) * bps; s += fmt === 3 ? data.readFloatLE(o) : data.readInt16LE(o) / 32768; }
    out[i] = s / ch;
  }
  if (rate === 48000) { const r = new Resampler(); return r.process(out); }
  return out;
}

// ---------------------------------------------------------------- segmenter (Kairos' VoiceSegmenter)
const START_P = 0.45, END_P = 0.32, PRE_ROLL = 10, HANGOVER = 25, BREATH = 8, MAX_SPEECH = 94;
const PHRASE_STARTS_WITHIN = 1.6;
const TAIL = 12; // chunks of quiet (~0.4 s) that must follow the phrase
const headFor = (sec) => Math.max(24, Math.min(MAX_SPEECH, Math.ceil(sec * 1.3 * SR / CHUNK) + PRE_ROLL + TAIL + 2));
const join = (chunks) => { const a = new Float32Array(chunks.length * CHUNK); chunks.forEach((c, i) => a.set(c, i * CHUNK)); return a; };

class Segmenter {
  constructor(enrolling = false) {
    this.enrolling = enrolling; this.recent = []; this.speech = []; this.starts = [];
    this.inSpeech = false; this.quiet = 0; this.quietSinceSpoken = 0; this.sinceSpoken = 0; this.head = MAX_SPEECH;
  }
  push(chunk, p) { return this.enrolling ? this.pushWhole(chunk, p) : this.pushListening(chunk, p); }
  pushListening(copy, p) {
    const found = []; const spoken = p >= START_P;
    const quietBefore = this.quietSinceSpoken, sinceBefore = this.sinceSpoken;
    this.quiet = p < END_P ? this.quiet + 1 : 0;
    if (p < END_P) this.quietSinceSpoken++;
    this.sinceSpoken++;
    if (spoken) this.quietSinceSpoken = this.sinceSpoken = 0;
    const startsNow = spoken && (!this.inSpeech || quietBefore >= BREATH);
    for (let i = 0; i < this.starts.length; i++) {
      const s = this.starts[i]; s.chunks.push(copy); s.len++;
      if (this.quiet >= HANGOVER || s.len >= this.head) {
        const a = join(s.chunks);
        // how it was said: quiet before it, quiet after it, and how long the talking itself was
        a.pre = s.pre; a.tail = this.quiet; a.speech = Math.max(0, s.len - this.quiet) * CHUNK / SR;
        found.push(a); this.starts.splice(i--, 1);
      }
    }
    if (startsNow && this.starts.length < 3) {
      const pre = this.inSpeech ? Math.min(sinceBefore, PRE_ROLL) : PRE_ROLL;
      this.starts.push({ chunks: [...this.recent.slice(Math.max(0, this.recent.length - pre)), copy], len: 1, pre: quietBefore });
    }
    if (spoken) this.inSpeech = true; else if (this.quiet >= HANGOVER) this.inSpeech = false;
    this.recent.push(copy); if (this.recent.length > PRE_ROLL) this.recent.shift();
    return found;
  }
  pushWhole(copy, p) {
    const found = [];
    if (!this.inSpeech) {
      if (p >= START_P) { this.inSpeech = true; this.quiet = 0; this.speech = [...this.recent, copy]; this.recent = []; }
      else { this.recent.push(copy); if (this.recent.length > PRE_ROLL) this.recent.shift(); }
      return found;
    }
    this.speech.push(copy); if (this.speech.length > PRE_ROLL + MAX_SPEECH + HANGOVER) this.speech.shift();
    this.quiet = p < END_P ? this.quiet + 1 : 0;
    if (this.quiet >= HANGOVER) { found.push(join(this.speech)); this.inSpeech = false; this.speech = []; }
    return found;
  }
}

// ---------------------------------------------------------------- phrases
async function buildPhrase(models, samples) {
  const per = [], plain = []; let seconds = 0;
  for (const raw of samples) {
    const s = trim(raw); seconds = Math.max(seconds, s.length / SR);
    const e = await models.embed(s); plain.push(e);
    // the recording, 10% slower/faster, and the same phrase in a slightly higher, excited voice (how it sounds when you
    // shout in a game). Loudness itself is handled by the levelling in embed(). No distorted copies: they made the
    // phrase look like ordinary talk and caused saves nobody asked for.
    per.push([e, await models.embed(stretch(s, 0.9)), await models.embed(stretch(s, 1.1)), await models.embed(stretch(repitch(s, 1.12), 1 / 1.12))]);
  }
  let spread = 0, worst = -1;
  if (samples.length > 1) for (let i = 0; i < samples.length; i++) {
    const others = per.filter((_, j) => j !== i).flat();
    const sc = score(others, plain[i]);
    if (sc > spread) { spread = sc; worst = i; }
  }
  return { templates: per.flat(), groups: per, spread, worst, seconds };
}
function verdict(spread, retries) {
  return spread > MAX_SPREAD ? 'again' : spread <= TIGHT_SPREAD ? 'keep' : retries < LOOSE_RETRIES ? 'again' : 'loose';
}
async function checkSample(models, sample, earlier) {
  const s = trim(sample), sec = s.length / SR;
  if (sec < MIN_SECONDS || rms(s) < 0.0015) return 'short';
  if (sec > MAX_SECONDS) return 'long';
  if (!earlier.length) return null;
  const e = await models.embed(s); let best = Infinity;
  for (const x of earlier) best = Math.min(best, cost(await models.embed(trim(x)), e));
  return best <= MAX_ENROLL_COST ? null : 'different';
}
/** Scores a piece of speech against each of your recordings separately.
 *  best = closest recording, second = the next one. A real phrase is close to all of them. */
async function scoreAtStart(models, phrase, audio) {
  const q = await models.embed(audio);
  const sec = Math.max(1e-3, audio.length / SR);
  const maxStart = Math.max(1, Math.ceil(q.length * PHRASE_STARTS_WITHIN / sec));
  const groups = phrase.groups && phrase.groups.length ? phrase.groups : [phrase.templates];
  const per = groups.map((g) => { let m = Infinity; for (const t of g) m = Math.min(m, cost(t, q, maxStart)); return m; }).sort((a, b) => a - b);
  return { best: per[0], second: per.length > 1 ? per[1] : per[0], all: per };
}

module.exports = { SR, CHUNK, Models, Resampler, Segmenter, buildPhrase, verdict, checkSample, scoreAtStart, threshold, trim, rms, readWav, writeWav, headFor, TAIL, COOLDOWN_MS, score, cost };

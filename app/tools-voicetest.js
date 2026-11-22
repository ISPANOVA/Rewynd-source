// Offline check of the Smart Save engine with synthetic voices: node tools-voicetest.js <dir>
const path = require('path');
const E = require('./src/voice-engine');
(async () => {
  const dir = process.argv[2];
  const m = await E.Models.load(path.join(__dirname, 'models'));
  const wav = (n) => E.readWav(path.join(dir, n + '.wav'));
  const enroll = ['p1', 'p2', 'p3'].map(wav);
  for (const [i, s] of enroll.entries()) console.log('check take', i + 1, await E.checkSample(m, s, enroll.slice(0, i)), (s.length / 16000).toFixed(2) + 's');
  const ph = await E.buildPhrase(m, enroll);
  const th = E.threshold('normal', ph.spread);
  console.log('spread', ph.spread.toFixed(3), 'threshold(normal)', th.toFixed(3), 'templates', ph.templates.length);
  for (const n of ['pos1', 'pos2', 'neg1', 'neg2', 'neg3', 'neg4']) {
    const a = wav(n); const sc = (await E.scoreAtStart(m, ph, a)).best;
    console.log(n.padEnd(5), sc.toFixed(3), sc < th ? 'HIT' : '-');
  }
  // streaming: the full pipeline as the app runs it (VAD + segmenter + scoring) over a long recording
  const stream = wav('stream'); const vad = m.newVad(); const seg = new E.Segmenter(false); seg.head = E.headFor(ph.seconds);
  let hits = 0, segs = 0;
  for (let i = 0; i + 512 <= stream.length; i += 512) {
    const c = stream.slice(i, i + 512); const p = await m.speechProbability(vad, c);
    for (const s of seg.push(c, p)) { segs++; const sc = (await E.scoreAtStart(m, ph, s)).best; console.log(' segment at', (i / 16000).toFixed(1) + 's', sc.toFixed(3), sc < th ? 'HIT' : '-'); if (sc < th) hits++; }
  }
  console.log('stream segments', segs, 'hits', hits, '(expected 2)');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });

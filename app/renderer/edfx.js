/* global S, t, $, $$, esc, flash, fmtTime, EdLayers, Editor, CM */
// Qumrh 1.3.7 — editor: meme effects (zoom punch, freeze frame, own sound effects), one-click templates, export presets,
// and a live preview of the effects on the player (the zoom, the pause, the sound) — what you see is what is saved.
const FX_SOUNDS = ['boom', 'whoosh', 'ding', 'horn'];
const FX_PRESETS = { orig: {}, dc10: { targetMB: 9.5, height: 720 }, dc50: { targetMB: 48, height: 1080 }, yt: { height: 1080 }, tt: { vertical: true } };
// The sounds come from sounds.js (the saved video uses the same samples). The audio output runs only while something plays:
// it is put to sleep right after, and only the last few sounds are kept ready.
let fxCtx = null, fxIdle = 0; const fxBufs = new Map(), fxLive = new Set();
function fxPlay(kind, vol = 0.8, off = 0) {
  try {
    if (typeof QSounds === 'undefined' || !QSounds.BY[kind] || !(vol > 0)) return;
    fxCtx = fxCtx || new AudioContext(); clearTimeout(fxIdle); if (fxCtx.state === 'suspended') fxCtx.resume();
    let b = fxBufs.get(kind);
    if (!b) { const d = QSounds.pcm(kind); b = fxCtx.createBuffer(1, d.length, 48000); b.copyToChannel(d, 0); if (fxBufs.size >= 16) fxBufs.delete(fxBufs.keys().next().value); } else fxBufs.delete(kind);
    fxBufs.set(kind, b); if (off >= b.duration) return;
    const src = fxCtx.createBufferSource(), g = fxCtx.createGain(); src.buffer = b; g.gain.value = Math.min(2, vol); src.connect(g); g.connect(fxCtx.destination); fxLive.add(src);
    src.onended = () => { fxLive.delete(src); try { g.disconnect(); } catch {} if (!fxLive.size) { clearTimeout(fxIdle); fxIdle = setTimeout(() => { if (!fxLive.size && fxCtx) fxCtx.suspend().catch(() => {}); }, 1200); } };
    src.start(0, Math.max(0, off));
  } catch {}
}
function fxStop() { for (const s of fxLive) { try { s.stop(); } catch {} } }
const punchAt = (list, x) => list.reduce((z, p) => { const d = x - p.at; return z + (d >= 0 && d < 0.07 ? d / 0.07 : d >= 0.07 && d < 0.55 ? (1 - (d - 0.07) / 0.48) ** 2 : 0); }, 0);

const EdFx = {
  reset(ed) { ed.fx = { punches: [], freezes: [], sfx: [] }; ed.preset = 'orig'; },
  now() { const v = $('#ed-video'); return v ? v.currentTime || 0 : 0; },
  add(ed, kind, extra = {}) {
    const at = +this.now().toFixed(3);
    if (kind === 'punch') { if (ed.fx.punches.some((p) => Math.abs(p.at - at) < 0.3)) return flash(t('fx_close'), 1800); ed.fx.punches.push({ at }); }
    else if (kind === 'freeze') { if (ed.fx.freezes.some((p) => Math.abs(p.at - at) < 0.2)) return flash(t('fx_close'), 1800); ed.fx.freezes.push({ at, dur: extra.dur || 1 }); }
    else { EdSnd.add(ed, kind, at); return; }
    this.draw(ed); EdLayers.lanes(ed);
  },
  list(ed) {
    return [...ed.fx.punches.map((x, i) => ({ k: 'punch', i, at: x.at, lab: t('fx_punch') })), ...ed.fx.freezes.map((x, i) => ({ k: 'freeze', i, at: x.at, lab: `${t('fx_freeze')} · ${x.dur}${S.settings.language === 'en' ? 's' : 'ث'}` })),
      ...ed.fx.sfx.map((x, i) => ({ k: 'sfx', i, at: x.at, lab: '♪ ' + EdSnd.name(x.kind) }))].sort((a, b) => a.at - b.at);
  },
  // the effects panel, the templates and the "smooth" switch of the speed parts
  draw(ed) {
    const host = $('#ed-meme'); if (!host) return;
    const L = this.list(ed);
    host.innerHTML = `<div class="fx-add"><button type="button" class="fx-b" data-fx="punch"><i>⤢</i>${t('fx_punch')}</button><button type="button" class="fx-b" data-fx="freeze"><i>❚❚</i>${t('fx_freeze')}</button></div>
      <div class="fx-snd">${FX_SOUNDS.map((k) => `<button type="button" class="fx-s" data-fxs="${k}" title="${t('fx_snd_t')}"><i>${{ boom: '💥', whoosh: '💨', ding: '🔔', horn: '📯' }[k]}</i>${t('fx_' + k)}</button>`).join('')}</div>
      <button type="button" class="btn sm ghost" data-fxall style="width:100%;margin-top:6px">♪ ${LL('كل الأصوات', 'All sounds')}</button>
      <div class="hint" style="margin:6px 0 8px">${t('fx_hint')}</div>
      ${L.map((x) => `<div class="fx-row k-${x.k}"><button type="button" class="num fx-at" data-fxseek="${x.at}" dir="ltr">${fmtTime(x.at)}<small>.${String(Math.floor((x.at % 1) * 10))}</small></button><span>${esc(x.lab)}</span><span class="grow"></span>${x.k === 'freeze' ? `<select data-fxdur="${x.i}">${[0.5, 1, 1.5, 2, 3].map((d) => `<option value="${d}" ${ed.fx.freezes[x.i].dur === d ? 'selected' : ''}>${d}s</option>`).join('')}</select>` : ''}<button type="button" class="btn sm ghost" data-fxdel="${x.k}:${x.i}">✕</button></div>`).join('')}`;
    $$('[data-fx]', host).forEach((b) => (b.onclick = () => this.add(ed, b.dataset.fx)));
    $$('[data-fxs]', host).forEach((b) => { b.onclick = () => this.add(ed, b.dataset.fxs); b.oncontextmenu = (e) => { e.preventDefault(); fxPlay(b.dataset.fxs); }; });
    $('[data-fxall]', host).onclick = () => $('[data-tab="snd"]')?.click();
    $$('[data-fxseek]', host).forEach((b) => (b.onclick = () => { const v = $('#ed-video'); if (v) v.currentTime = Math.max(0, Number(b.dataset.fxseek) - 0.6); }));
    $$('[data-fxdur]', host).forEach((sl) => (sl.onchange = () => { ed.fx.freezes[Number(sl.dataset.fxdur)].dur = Number(sl.value); }));
    $$('[data-fxdel]', host).forEach((b) => (b.onclick = () => { const [k, i] = b.dataset.fxdel.split(':'); ed.fx[k === 'punch' ? 'punches' : k === 'freeze' ? 'freezes' : 'sfx'].splice(Number(i), 1); this.draw(ed); EdLayers.drawAll(ed); }));
    this.drawTpl(ed);
  },
  drawTpl(ed) {
    const host = $('#ed-tpl'); if (!host) return;
    host.innerHTML = `<div class="tpl-grid">${[['short', '📱'], ['intro', '🎬'], ['outro', '🏁'], ['meme', '💥']].map(([k, e]) => `<button type="button" class="tpl" data-tpl="${k}"><i>${e}</i><b>${t('tpl_' + k)}</b><span>${t('tpl_' + k + '_d')}</span></button>`).join('')}</div>`;
    $$('[data-tpl]', host).forEach((b) => (b.onclick = () => this.template(ed, b.dataset.tpl)));
  },
  template(ed, k) {
    const game = (ed.clip && ed.clip.game && ed.clip.game !== 'Desktop') ? ed.clip.game : 'Qumrh';
    const ov = (o) => { ed.ovs.push({ id: ++EdLayers.uid, x: 0.5, y: 0.3, size: 0.08, anim: 'pop', font: 'black', style: 'outline', color: '#ffffff', ...o }); };
    if (k === 'short') {
      ed.vmode = ed.clip && ed.clip.facecam ? 'cam' : 'blur';
      const len = ed.kept().reduce((n, [a, b]) => n + (b - a), 0);
      if (len > 60 && !ed.cuts.length) { ed.start = Math.max(0, ed.end - 60); ed.updateTl(); }
      const vm = $('#ed-vmode'); if (vm) { vm.value = ed.vmode; vm.dispatchEvent(new Event('change')); }
    } else if (k === 'intro') {
      ov({ kind: 'badge', text: game, color: '#ff5b3a', font: /[؀-ۿ]/.test(game) ? 'alex' : 'black', from: ed.start, to: Math.min(ed.end, ed.start + 2.5), y: 0.22 });
      ed.fx.sfx.push({ at: +ed.start.toFixed(3), kind: 'whoosh' });
    } else if (k === 'outro') {
      const who = (typeof CM !== 'undefined' && CM.me && CM.me.name) || 'GG';
      const e = Math.max(ed.start, ed.end - 0.05);
      ov({ kind: 'badge', text: 'GG', color: '#ffb000', from: Math.max(ed.start, e - 0.35), to: ed.end, y: 0.42, size: 0.11 });
      if (who !== 'GG') ov({ kind: 'text', text: who, from: Math.max(ed.start, e - 0.35), to: ed.end, y: 0.6, size: 0.06, font: /[؀-ۿ]/.test(who) ? 'alex' : 'black' });
      if (!ed.fx.freezes.some((f) => Math.abs(f.at - e) < 0.2)) ed.fx.freezes.push({ at: +e.toFixed(3), dur: 2 });
      ed.fx.sfx.push({ at: +Math.max(ed.start, e - 0.3).toFixed(3), kind: 'ding' });
    } else if (k === 'meme') {
      const at = +this.now().toFixed(3);
      ed.fx.punches.push({ at }); ed.fx.sfx.push({ at, kind: 'boom' }); fxPlay('boom');
    }
    EdLayers.drawAll(ed); this.draw(ed);
    flash(t('tpl_done'), 2200);
  },
  // markers on the speed lane: where each effect is
  marks(ed, pc) {
    if (!ed.fx) return '';
    return (typeof EdVfx !== 'undefined' ? EdVfx.marks(ed, pc) : '') + this.list(ed).filter((x) => x.k !== 'sfx').map((x) => `<i class="fxm k-${x.k}" style="left:${pc(x.at)}" title="${esc(x.lab)} · ${fmtTime(x.at)}"></i>`).join('');
  },
  forExport(ed) {
    return { punches: ed.fx.punches.map((p) => ({ at: p.at })), freezes: ed.fx.freezes.map((f) => ({ at: f.at, dur: f.dur })), sfx: ed.fx.sfx.map((x) => ({ at: x.at, kind: x.kind, vol: x.vol == null ? 0.8 : x.vol })) };
  },
  preset(ed, vertical) {
    const p = FX_PRESETS[ed.preset || 'orig'] || {};
    const o = { ...(p.targetMB ? { targetMB: p.targetMB } : {}), ...(p.height ? { height: p.height } : {}) };
    if (p.vertical && !vertical) o.vertical = { mode: ed.clip && ed.clip.facecam ? 'cam' : 'blur', facecam: ed.clip && ed.clip.facecam ? { corner: ed.camCorner, size: ed.camSize } : null };
    return o;
  },
  presetChips(ed) {
    return `<div class="ex-pre"><em>${t('ex_title')}</em><div>${Object.keys(FX_PRESETS).map((k) => `<button type="button" data-pre="${k}" class="${(ed.preset || 'orig') === k ? 'on' : ''}"><b>${t('ex_' + k)}</b><span>${t('ex_' + k + '_d')}</span></button>`).join('')}</div></div>`;
  },
  // the preview: the picture punches in, stops on a freeze, the sounds play — while the player runs
  watch(ed) {
    const v = $('#ed-video'); if (!v || v._fxw) return; v._fxw = true;
    let last = v.currentTime, raf = 0, holding = 0, thaw = 0;
    const stage = $('#ed-stage');
    const tick = () => {
      raf = 0; if (!ed.fx || !document.body.contains(v)) return;
      const x = v.currentTime, z = 1 + 0.32 * punchAt(ed.fx.punches, x);
      v.style.transform = z > 1.001 ? `scale(${z.toFixed(4)})` : ''; if (stage) stage.classList.toggle('fxz', z > 1.001);
      if (!v.paused && !holding && x > last && x - last < 0.5) {
        for (const s of ed.fx.sfx) if (s.at > last && s.at <= x) fxPlay(s.kind, s.vol == null ? 0.8 : s.vol);
        const f = ed.fx.freezes.find((q) => q.at > last && q.at <= x + 0.02);
        if (f) { holding = 1; v.pause(); stage && stage.classList.add('fxfr'); setTimeout(() => { holding = 0; stage && stage.classList.remove('fxfr'); last = v.currentTime + 0.001; if (document.body.contains(v)) { thaw = 1; v.play().catch(() => {}); } }, f.dur * 1000); }
      }
      if (!holding) last = x;
      if (!v.paused) raf = requestAnimationFrame(tick);
    };
    // started in the middle of a sound: it plays from there; paused: it stops with the picture (a frozen moment lets it ring)
    v.addEventListener('play', () => { if (thaw) thaw = 0; else if (!holding && ed.fx) { fxStop(); const x = v.currentTime; for (const s of ed.fx.sfx) if (s.at < x - 0.02 && x - s.at < QSounds.dur(s.kind)) fxPlay(s.kind, s.vol == null ? 0.8 : s.vol, x - s.at); } if (!raf) raf = requestAnimationFrame(tick); });
    v.addEventListener('pause', () => { if (!holding) fxStop(); });
    v.addEventListener('seeked', () => { last = v.currentTime; if (!raf) raf = requestAnimationFrame(tick); });
  },
};
// hooked into the editor: a new clip starts with no effects; the panel is drawn with the other tools
(() => {
  const r0 = EdLayers.reset; EdLayers.reset = function (ed) { r0.call(this, ed); EdFx.reset(ed); };
  const b0 = EdLayers.bind; EdLayers.bind = function (ed) { const out = b0.apply(this, arguments); EdFx.draw(ed); EdFx.watch(ed); return out; };
})();

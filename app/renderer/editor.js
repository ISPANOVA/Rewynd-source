const ED_ICONS = {"mic": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"9\" y=\"3\" width=\"6\" height=\"11\" rx=\"3\"/><path d=\"M5 11a7 7 0 0 0 14 0M12 18v3\"/></svg>", "chat": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 5h16v11H9l-5 4z\"/></svg>", "game": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"2\" y=\"7\" width=\"20\" height=\"11\" rx=\"5\"/><path d=\"M7 11v3M5.5 12.5h3M16 12h.01M18 14h.01\"/></svg>", "mix": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2\"/></svg>", "app": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 9h18\"/></svg>", "video": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"14\" height=\"14\" rx=\"2\"/><path d=\"M17 10l4-2v8l-4-2\"/></svg>", "vert": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"7\" y=\"2\" width=\"10\" height=\"20\" rx=\"2\"/></svg>", "fx": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l1.8 4.7L19 9l-4.2 2.9L16 17l-4-2.8L8 17l1.2-5.1L5 9l5.2-1.3z\"/></svg>", "caps": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M7 12h4M13 12h4M7 15h10\"/></svg>", "save": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3v12m0 0-4-4m4 4 4-4M5 21h14\"/></svg>"};
/* Qumrh — editor: frame-accurate trim, separate audio tracks, 9:16 crop, speed, compress, share */
const Editor = {
  clip: null, info: null, start: 0, end: 0, vols: [], muted: [], speed: 1, crop: false, keepTracks: true, strip: '', audios: [], syncTimer: null,
  vmode: 'none', camCorner: 'br', camSize: 24, slow: null, slowRate: 0.5, texts: [], blurs: [], caps: [], burnCaps: true, capLang: 'auto', drawing: false, tab: 'audio', offs: [],

  async open(clip) {
    this.pause();
    this.clip = clip; this.info = null; this.strip = ''; this.speed = 1; this.crop = false;
    this.vmode = 'none'; this.slow = null; this.texts = []; this.blurs = []; this.caps = []; this.drawing = false;
    if (clip.facecam) { this.camCorner = clip.facecam.corner || 'br'; this.camSize = clip.facecam.size || 24; }
    go('editor'); this.render(); // shows "opening…" at once (never the empty page)
    try {
      this.info = await call('lib:extract', clip.file);
      this.start = 0; this.end = this.info.duration || clip.duration || 0;
      this.vols = this.info.tracks.map(() => 1); this.muted = this.info.tracks.map(() => false); this.offs = this.info.tracks.map(() => 0);
      this.marks = [...(clip.markers || [])]; this.hl = [];
      this.render();
      if ((this.end || 0) >= 20) call('lib:highlights', clip.file).then((h) => { if (this.clip === clip) { this.hl = h || []; this.drawMarks(); } }).catch(() => {});
      call('lib:strip', clip.file, this.end).then((u) => { this.strip = u; const tl = $('#ed-tl'); if (tl && u) tl.style.backgroundImage = `url("${u}")`; });
    } catch (e) { flash(t('error') + ': ' + e.message, 4000); }
  },

  unload() { this.pause(); const v = $('#ed-video'); if (v) { v.removeAttribute('src'); v.load(); } (this.audios || []).forEach((a) => { if (a) { a.pause(); a.src = ''; } }); this.audios = []; this.clip = null; this.info = null; if (S.view === 'editor') this.render(); },

  pause() { const v = $('#ed-video'); if (v) v.pause(); (this.audios || []).forEach((a) => a && a.pause()); clearInterval(this.syncTimer); },

  trackRow(n, i) {
    const kind = /^Micro(phone)?$/i.test(n) ? 'mic' : /Discord|Voice/i.test(n) ? 'chat' : /Game/i.test(n) ? 'game' : 'mix';
    const ico = ED_ICONS[kind] || ED_ICONS.mix;
    return `<div class="trk2 ${this.muted[i] ? 'off' : ''}" data-trk="${i}">
      <div class="top"><span class="ico">${ico}</span><div class="names"><b>${esc(trName(n))}</b><span>${t('trk_' + kind)}</span></div>
        <span class="pct mono" data-pct="${i}">${Math.round(this.vols[i] * 100)}%</span>
        <button class="btn mute ${this.muted[i] ? 'on' : ''}" data-mute="${i}" title="${t('mute')}">${this.muted[i] ? icon('i-mute') : icon('i-sound')}</button>
        <button class="btn sm exp" data-axp="${i}" title="${t('ed_audio_export')}">${icon('i-dl')}</button></div>
      <input type="range" min="0" max="2" step="0.05" value="${this.vols[i]}" data-vol="${i}">
    </div>`;
  },

  separate() { return this.info && this.info.trackFiles.length > 1; },

  render() {
    const root = $('#view-editor');
    if (this.clip && !this.info) {
      root.innerHTML = `<div class="page-head"><div><h1>${t('ed_title')}</h1><div class="sub">${esc(this.clip.name)}</div></div></div><div class="rule"></div>
        <div class="empty"><div class="spin-lg"></div><p>${t('ed_opening')}</p></div>`;
      return;
    }
    if (!this.clip || !this.info) {
      root.innerHTML = `<div class="page-head"><div><h1>${t('ed_title')}</h1><div class="sub">${t('ed_sub')}</div></div></div><div class="rule"></div>
        ${emptyHtml('editor')}`;
      return;
    }
    const c = this.clip, inf = this.info, sep = this.separate();
    const tabs = [['audio', ED_ICONS.mix, t('tab_audio')], ['vertical', ED_ICONS.vert, t('tab_vertical')], ['fx', ED_ICONS.fx, t('tab_fx')], ['caps', ED_ICONS.caps, t('tab_caps')], ['out', ED_ICONS.save, t('tab_out')]];
    const lanes = sep ? inf.tracks.map((n, i) => i).filter((i) => i > 0 && !((inf.trackFiles[i] || {}).silent && !/^Micro(phone)?$|Game|^Mix/i.test(inf.tracks[i] || ''))) : inf.tracks.length ? [0] : [];
    root.innerHTML = `
      <div class="page-head"><div><h1>${t('ed_title')}</h1><div class="sub">${esc(c.name)}</div></div></div><div class="rule"></div>
      <div class="ed2">
        <div class="ed2-top">
          <div class="ed2-view">
            <div class="stage" id="ed-stage">
              <video id="ed-video" src="${esc(c.url)}" preload="auto"></video>
              <div class="crop-guide ${this.vmode !== 'none' ? '' : 'hidden'}" id="ed-crop"></div>
              <div class="boxes" id="ed-boxes"></div>
              <div class="overlay-controls"><button class="btn sm" id="ed-play2">${icon('i-play')}</button><span class="grow"></span><button class="btn sm" id="ed-fs2">${icon('i-full')}</button></div>
            </div>
            <div class="transport">
              <button class="btn icon" id="ed-fprev" title="${t('frame_prev')}">${icon('i-fprev')}</button>
              <button class="btn icon brass" id="ed-play">${icon('i-play')}</button>
              <button class="btn icon" id="ed-fnext" title="${t('frame_next')}">${icon('i-fnext')}</button>
              <span class="timecode" id="ed-tc">0:00.000</span>
              <button class="btn sm" id="ed-in">[ ${t('set_in')}</button>
              <button class="btn sm" id="ed-out">${t('set_out')} ]</button>
              <button class="btn sm" id="ed-mark" title="M">◆ ${t('mk_add')}</button>
              <span class="grow"></span>
              <select id="ed-speed" title="${t('speed')}">${[0.25, 0.5, 1, 1.5, 2].map((x) => `<option value="${x}" ${x === this.speed ? 'selected' : ''}>${x}×</option>`).join('')}</select>
              <button class="btn icon" id="ed-fs" title="${t('fullscreen')}">${icon('i-full')}</button>
            </div>
          </div>
          <aside class="ed2-side card ed-tools">
            <div class="ed2-acc">
            <button class="acc-h ${this.tab === 'audio' ? 'on' : ''}" data-tab="audio"><i>${tabs.find((x) => x[0] === 'audio')[1]}</i><span>${tabs.find((x) => x[0] === 'audio')[2]}</span><svg class="chev"><use href="#i-chev"/></svg></button>
            <div class="ed2-pane acc-b ${this.tab === 'audio' ? 'open' : ''}" data-pane="audio">
              <h3>${t('audio_tracks')}</h3><div class="hint" style="margin-top:0">${t('lanes_d')}</div>
              ${sep ? `<label class="row" style="margin-top:10px;font-size:14px"><input type="checkbox" id="ed-keep" ${this.keepTracks ? 'checked' : ''}> ${t('keep_tracks')}</label>` : `<div class="hint">${t('single_track')}</div>`}
              <div class="spacer"></div><button class="btn sm" id="ed-offreset">${t('offs_reset')}</button>
            </div>
            <button class="acc-h ${this.tab === 'vertical' ? 'on' : ''}" data-tab="vertical"><i>${tabs.find((x) => x[0] === 'vertical')[1]}</i><span>${tabs.find((x) => x[0] === 'vertical')[2]}</span><svg class="chev"><use href="#i-chev"/></svg></button>
            <div class="ed2-pane acc-b ${this.tab === 'vertical' ? 'open' : ''}" data-pane="vertical">
              <h3>${t('ed_vertical')}</h3>
              <select id="ed-vmode" style="width:100%">${['none', 'center', 'blur', 'cam'].map((m) => `<option value="${m}" ${this.vmode === m ? 'selected' : ''}>${t('v_' + m)}</option>`).join('')}</select>
              <div class="item ${this.vmode === 'cam' ? '' : 'hidden'}" id="ed-camopts" style="margin-top:8px"><span class="muted">${t('s_cam_corner')}</span>
                <select id="ed-camc">${['br', 'bl', 'tr', 'tl'].map((k) => `<option value="${k}" ${this.camCorner === k ? 'selected' : ''}>${t('c_' + k)}</option>`).join('')}</select>
                <select id="ed-cams">${[16, 20, 24, 30, 36].map((x) => `<option value="${x}" ${this.camSize === x ? 'selected' : ''}>${x}%</option>`).join('')}</select></div>
            </div>
            <button class="acc-h ${this.tab === 'fx' ? 'on' : ''}" data-tab="fx"><i>${tabs.find((x) => x[0] === 'fx')[1]}</i><span>${tabs.find((x) => x[0] === 'fx')[2]}</span><svg class="chev"><use href="#i-chev"/></svg></button>
            <div class="ed2-pane acc-b ${this.tab === 'fx' ? 'open' : ''}" data-pane="fx">
              <div class="sec"><h3>${t('ed_slow')}</h3><div class="item">
                <button class="btn sm" id="ed-slowa">${t('slow_from')}</button><button class="btn sm" id="ed-slowb">${t('slow_to')}</button>
                <select id="ed-slowr">${[0.25, 0.5, 0.75].map((x) => `<option value="${x}" ${this.slowRate === x ? 'selected' : ''}>${x}×</option>`).join('')}</select>
                <button class="btn sm ${this.slow ? '' : 'hidden'}" id="ed-slowx">${t('slow_clear')}</button></div><div class="hint mono" id="ed-slowtxt"></div></div>
              <div class="sec"><h3>${t('ed_text')}</h3><div id="ed-texts"></div><button class="btn sm" id="ed-tadd">${t('text_add')}</button></div>
              <div class="sec"><h3>${t('ed_blur')}</h3><div id="ed-blurs"></div><button class="btn sm" id="ed-badd">${t('blur_add')}</button></div>
            </div>
            <button class="acc-h ${this.tab === 'caps' ? 'on' : ''}" data-tab="caps"><i>${tabs.find((x) => x[0] === 'caps')[1]}</i><span>${tabs.find((x) => x[0] === 'caps')[2]}</span><svg class="chev"><use href="#i-chev"/></svg></button>
            <div class="ed2-pane acc-b ${this.tab === 'caps' ? 'open' : ''}" data-pane="caps">
              <h3>${t('ed_caps')}</h3>
              <div class="item"><select id="ed-clang">${['auto', 'ar', 'en'].map((l) => `<option value="${l}" ${this.capLang === l ? 'selected' : ''}>${t('lang_' + l)}</option>`).join('')}</select>
                ${inf.tracks.length > 1 ? `<select id="ed-ctrack" title="${t('track_src')}">${inf.tracks.map((n, i) => `<option value="${i}" ${/^Micro(phone)?$/i.test(n) ? 'selected' : ''}>${esc(trName(n))}</option>`).join('')}</select>` : ''}
                <button class="btn sm" id="ed-cgo">${t('caps_make')}</button></div>
              <div class="progress hidden" id="ed-cprog"><div></div></div><div class="hint" id="ed-cmsg"></div>
              <div class="cues" id="ed-cues"></div>
              <label class="row ${this.caps.length ? '' : 'hidden'}" id="ed-cburnl" style="font-size:14px;margin-top:6px"><input type="checkbox" id="ed-cburn" ${this.burnCaps ? 'checked' : ''}> ${t('caps_burn')}</label>
            </div>
            <button class="acc-h ${this.tab === 'out' ? 'on' : ''}" data-tab="out"><i>${tabs.find((x) => x[0] === 'out')[1]}</i><span>${tabs.find((x) => x[0] === 'out')[2]}</span><svg class="chev"><use href="#i-chev"/></svg></button>
            <div class="ed2-pane acc-b ${this.tab === 'out' ? 'open' : ''}" data-pane="out">
              <button class="btn brass" id="ed-save" style="width:100%">${t('save_edit')}</button>
              <div class="spacer"></div>
              <div class="row"><button class="btn grow" id="ed-share">${icon('i-share')} ${t('share')}</button><button class="btn grow" id="ed-cmp">${icon('i-zip')} ${t('compress')}</button></div>
              <div class="spacer"></div>
              <div class="row"><button class="btn grow" id="ed-dc">${icon('i-discord')} ${t('dc_small')}</button><button class="btn grow" id="ed-gif">GIF</button></div>
              <div class="hint" style="margin-top:6px">${t('gif_hint')}</div>
              <div class="spacer"></div>
              <div class="row"><button class="btn sm grow" id="ed-reveal">${icon('i-folder')} ${t('reveal')}</button><button class="btn sm grow" id="ed-rename">${t('rename')}</button></div>
              <div class="spacer"></div>
              <div class="muted" style="font-size:13px">${inf.width || '?'}×${inf.height || '?'} · ${Math.round(inf.fps)} fps · ${fmtSize(c.size)}</div>
            </div>
            </div>
            <div class="ed2-foot"><div class="progress hidden" id="ed-prog"><div></div></div><div class="hint" id="ed-msg" style="margin:0"></div>
              ${this.tab === 'out' ? '' : `<button class="btn brass sm" id="ed-save2" style="width:100%">${t('save_edit')}</button>`}</div>
          </aside>
        </div>
        <div class="ed2-tl" dir="ltr" id="ed-tlw" style="--z:${this.zoom || 1}">
          <div class="lane ruler"><div class="lh"><span class="zoom num" id="ed-zoom">${Math.round((this.zoom || 1) * 100)}%</span></div><div class="lb"><div class="rul" id="ed-rul"></div></div></div>
          <div class="lane vid"><div class="lh"><span class="ico">${ED_ICONS.video}</span><div class="names"><b>${t('lane_video')}</b></div></div>
            <div class="lb"><div class="timeline" id="ed-tl" style="${this.strip ? `background-image:url('${this.strip}')` : ''}">
              <div class="slowmark hidden" id="ed-slowmark"></div><div class="shade" id="ed-sl"></div><div class="shade" id="ed-sr"></div><div class="range" id="ed-range"></div>
              <div class="marks" id="ed-marks"></div><div class="handle" id="ed-hs"></div><div class="handle" id="ed-he"></div><div class="playhead" id="ed-ph"></div></div></div></div>
          <div class="moments" id="ed-moments"></div>
          ${lanes.map((i) => this.lane(inf.tracks[i], i, sep)).join('')}
          <div class="ed2-times"><span class="muted">${t('start')}</span> <b class="mono" id="ed-s"></b> <span class="muted">${t('end')}</span> <b class="mono" id="ed-e"></b> <span class="muted">${t('length')}</span> <b class="mono" id="ed-l"></b>
            <span class="grow"></span><span class="hint" style="margin:0" dir="auto">${t('ed_keys')}</span></div>
        </div>
      </div>`;
    this.bind();
  },

  /** One sound = one lane (like a video editor): name of its source, level, mute, export, and a block you can drag to move it in time. */
  lane(n, i, sep) {
    const kind = /^Micro(phone)?$/i.test(n) ? 'mic' : /Discord|Voice/i.test(n) ? 'chat' : /Game/i.test(n) ? 'game' : /^Other sounds$/i.test(n) ? 'other' : /^Mix/i.test(n) ? 'mix' : 'app';
    const ico = ED_ICONS[kind === 'other' ? 'mix' : kind] || ED_ICONS.mix;
    const tf = this.info.trackFiles[i] || {};
    return `<div class="lane ${this.muted[i] ? 'off' : ''}" data-lane="${i}">
      <div class="lh"><span class="ico">${ico}</span><div class="names" dir="auto"><b>${esc(trName(n))}</b><span>${t('trk_' + kind)}</span></div>
        <button class="btn mute ${this.muted[i] ? 'on' : ''}" data-mute="${i}" title="${t('mute')}">${this.muted[i] ? icon('i-mute') : icon('i-sound')}</button>
        <button class="btn sm exp" data-axp="${i}" title="${t('ed_audio_export')}">${icon('i-dl')}</button>
        <input type="range" min="0" max="2" step="0.05" value="${this.vols[i]}" data-vol="${i}"><span class="pct mono" data-pct="${i}">${Math.round(this.vols[i] * 100)}%</span></div>
      <div class="lb"><div class="ablock ${sep ? '' : 'fixed'}" data-ab="${i}" title="${sep ? t('lane_drag') : ''}"><i style="${tf.waveUrl ? `-webkit-mask-image:url('${tf.waveUrl}')` : ''}"></i><span data-off="${i}"></span></div><div class="ph2"></div></div>
    </div>`;
  },

  bind() {
    const v = $('#ed-video'), inf = this.info, fps = inf.fps || 60;
    const sep = this.separate();
    (this.audios || []).forEach((a) => { if (a) { a.pause(); a.src = ''; } });
    this.audios = [];
    if (sep) {
      v.muted = true;
      this.audios = inf.trackFiles.map((tf, i) => { if (i === 0) return null; const a = new Audio(tf.url); a.preload = 'auto'; return a; });
    }
    const applyVol = () => {
      if (sep) this.audios.forEach((a, i) => { if (a) a.volume = this.muted[i] ? 0 : Math.min(1, this.vols[i]); });
      else { v.muted = !!this.muted[0]; v.volume = Math.min(1, this.vols[0] ?? 1); }
    };
    applyVol();
    const each = (fn) => this.audios.forEach((a) => a && fn(a));
    // each sound follows the picture, shifted by where its block was dragged to
    const sync = () => this.audios.forEach((a, i) => { if (!a) return; const want = v.currentTime - (this.offs[i] || 0);
      if (want < 0) { if (!a.paused) a.pause(); a._wait = true; return; }
      if (a._wait && !v.paused) { a._wait = false; a.currentTime = want; a.play().catch(() => {}); }
      if (Math.abs(a.currentTime - want) > 0.08) a.currentTime = want; a.playbackRate = v.playbackRate; });
    this._sync = sync;
    v.playbackRate = this.speed;
    v.onplay = () => { sync(); this.audios.forEach((a, i) => { if (a && v.currentTime - (this.offs[i] || 0) >= 0) a.play().catch(() => {}); }); this.syncTimer = setInterval(sync, 250); $('#ed-play').innerHTML = icon('i-pause'); $('#ed-play2').innerHTML = icon('i-pause'); };
    v.onpause = () => { each((a) => a.pause()); clearInterval(this.syncTimer); $('#ed-play').innerHTML = icon('i-play'); $('#ed-play2').innerHTML = icon('i-play'); };
    v.onseeked = sync;
    v.onloadedmetadata = () => { if (!this.end) this.end = v.duration; v.currentTime = this.start; this.updateTl(); };
    // safety net: if this PC can't show the picture, play a browser-friendly copy instead
    const useProxy = async () => {
      if (this._proxyTried === this.clip.file) return; this._proxyTried = this.clip.file;
      flash(t('ed_preparing'), 4000);
      const u = await call('lib:proxy', this.clip.file).catch(() => '');
      if (u && document.body.contains(v)) { const ct = v.currentTime; v.src = u; v.currentTime = ct; }
    };
    v.onerror = useProxy;
    setTimeout(() => { if (document.body.contains(v) && v.readyState >= 1 && !v.videoWidth) useProxy(); }, 2500);
    const loop = () => {
      if (v.currentTime >= this.end - 0.01 && !v.paused) { v.currentTime = this.start; }
      this.updateTl();
      if (document.body.contains(v)) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    const toggle = () => (v.paused ? (v.currentTime >= this.end - 0.05 && (v.currentTime = this.start), v.play()) : v.pause());
    const step = (d) => { v.pause(); v.currentTime = Math.min(this.end, Math.max(0, v.currentTime + d)); };
    $('#ed-play').onclick = toggle; $('#ed-play2').onclick = toggle; v.onclick = toggle;
    $('#ed-fprev').onclick = () => step(-1 / fps); $('#ed-fnext').onclick = () => step(1 / fps);
    $('#ed-in').onclick = () => { this.start = Math.min(v.currentTime, this.end - 0.1); this.updateTl(); };
    $('#ed-out').onclick = () => { this.end = Math.max(v.currentTime, this.start + 0.1); this.updateTl(); };
    $('#ed-speed').onchange = (e) => { this.speed = Number(e.target.value); v.playbackRate = this.speed; sync(); };
    const fs = () => (document.fullscreenElement ? document.exitFullscreen() : $('#ed-stage').requestFullscreen());
    $('#ed-fs').onclick = fs; $('#ed-fs2').onclick = fs;
    $$('[data-mute]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.mute); this.muted[i] = !this.muted[i]; b.classList.toggle('on', this.muted[i]); b.innerHTML = this.muted[i] ? icon('i-mute') : icon('i-sound'); const row = b.closest('.lane'); if (row) row.classList.toggle('off', this.muted[i]); applyVol(); }));
    // tabs: one group of tools at a time
    $$('[data-tab]').forEach((b) => (b.onclick = () => { this.tab = this.tab === b.dataset.tab ? '' : b.dataset.tab; $$('[data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === this.tab)); $$('[data-pane]').forEach((x) => x.classList.toggle('open', x.dataset.pane === this.tab)); const s2 = $('#ed-save2'); if (s2) s2.classList.toggle('hidden', this.tab === 'out'); }));
    if ($('#ed-save2')) $('#ed-save2').onclick = (e) => this.saveMenu(e.currentTarget);
    // drag a sound's block left / right to move it in time (double-click puts it back)
    const offLabel = (i) => { const o = this.offs[i] || 0, el = $(`[data-off="${i}"]`), ab = $(`[data-ab="${i}"]`); if (el) el.textContent = o ? `${o > 0 ? '+' : ''}${o.toFixed(2)}s` : ''; if (ab) { ab.style.left = (o / this.end0() * 100).toFixed(3) + '%'; ab.classList.toggle('moved', !!o); } };
    $$('.ablock:not(.fixed)').forEach((ab) => {
      const i = Number(ab.dataset.ab); offLabel(i);
      ab.onmousedown = (e) => {
        if (e.button !== 0) return; e.preventDefault();
        const w = ab.parentElement.getBoundingClientRect().width, x0 = e.clientX, o0 = this.offs[i] || 0, D = this.end0(), lim = Math.min(10, D / 2);
        const mv = (ev) => { let o = o0 + (ev.clientX - x0) / w * D; if (Math.abs(o) < 0.03) o = 0; this.offs[i] = Math.max(-lim, Math.min(lim, Math.round(o * 100) / 100)); offLabel(i); sync(); };
        const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
        window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
      };
      ab.ondblclick = () => { this.offs[i] = 0; offLabel(i); sync(); };
    });
    if ($('#ed-offreset')) $('#ed-offreset').onclick = () => { this.offs = this.offs.map(() => 0); $$('.ablock:not(.fixed)').forEach((ab) => offLabel(Number(ab.dataset.ab))); sync(); };
    $$('[data-vol]').forEach((r) => (r.oninput = () => { const i = Number(r.dataset.vol); this.vols[i] = Number(r.value); const pc = $(`[data-pct="${i}"]`); if (pc) pc.textContent = Math.round(this.vols[i] * 100) + '%'; applyVol(); }));
    if ($('#ed-keep')) $('#ed-keep').onchange = (e) => (this.keepTracks = e.target.checked);
    $$('[data-axp]').forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try { const out = await call('lib:exportAudio', this.clip.file, Number(b.dataset.axp), this.start, this.end); flash(t('audio_saved') + ': ' + out.split(/[\\/]/).pop(), 3500); call('lib:reveal', out); }
      catch (e) { flash(t('error') + ': ' + e.message.slice(0, 160), 4000); }
      b.disabled = false;
    }));
    this.bindTools(v);

    // timeline drag
    const tl = $('#ed-tl');
    const pos = (e) => { const r = tl.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * this.end0(); };
    let drag = null;
    tl.onmousedown = (e) => {
      if (e.target.id === 'ed-hs') drag = 's'; else if (e.target.id === 'ed-he') drag = 'e'; else { drag = 'p'; v.currentTime = pos(e); }
      const mv = (ev) => {
        const x = pos(ev);
        if (drag === 's') { this.start = Math.min(x, this.end - 0.1); v.currentTime = this.start; }
        else if (drag === 'e') { this.end = Math.max(x, this.start + 0.1); v.currentTime = this.end; }
        else v.currentTime = x;
        this.updateTl();
      };
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); drag = null; };
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    };

    // keys
    document.onkeydown = (e) => {
      if (S.view !== 'editor' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox') return;
      const k = e.key;
      if (k === ' ') { e.preventDefault(); toggle(); }
      else if (k === ',') step(-1 / fps); else if (k === '.') step(1 / fps);
      else if (k === 'ArrowLeft') step(-1); else if (k === 'ArrowRight') step(1);
      else if (k === 'i' || k === 'I') $('#ed-in').click(); else if (k === 'o' || k === 'O') $('#ed-out').click();
      else if (k === 'f' || k === 'F') fs();
      else if (k === 'm' || k === 'M') $('#ed-mark').click();
    };

    $('#ed-mark').onclick = () => { const x = +v.currentTime.toFixed(2); if (!this.marks.some((m) => Math.abs(m - x) < 0.3)) { this.marks.push(x); this.marks.sort((a, b) => a - b); call('lib:markers', this.clip.name, this.marks).catch(() => {}); } this.drawMarks(); };
    $('#ed-dc').onclick = (e) => this.discord(e.currentTarget);
    $('#ed-gif').onclick = (e) => this.gif(e.currentTarget);
    this.drawMarks(); this.drawRuler();
    $('#ed-tlw').onwheel = (e) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; e.preventDefault();
      const w = $('#ed-tlw'), z0 = this.zoom || 1, z = Math.max(1, Math.min(20, z0 * (e.deltaY < 0 ? 1.25 : 0.8)));
      if (z === z0) return; const r = w.getBoundingClientRect(), fx = (e.clientX - r.left + w.scrollLeft) / w.scrollWidth;
      this.zoom = z; w.style.setProperty('--z', z); $('#ed-zoom').textContent = Math.round(z * 100) + '%';
      w.scrollLeft = fx * w.scrollWidth - (e.clientX - r.left); this.drawRuler();
    };
    $('#ed-save').onclick = (e) => this.saveMenu(e.currentTarget);
    $('#ed-share').onclick = () => openShare(this.clip);
    $('#ed-cmp').onclick = () => this.compressDialog();
    $('#ed-reveal').onclick = () => call('lib:reveal', this.clip.file);
    $('#ed-rename').onclick = () => this.renameDialog();
    this.updateTl();
  },

  // ---------------- tools: vertical, slow part, text, blur, captions ----------------
  bindTools(v) {
    $('#ed-vmode').onchange = (e) => { this.vmode = e.target.value; $('#ed-crop').classList.toggle('hidden', this.vmode === 'none'); $('#ed-camopts').classList.toggle('hidden', this.vmode !== 'cam'); };
    $('#ed-camc').onchange = (e) => (this.camCorner = e.target.value);
    $('#ed-cams').onchange = (e) => (this.camSize = Number(e.target.value));
    const slowUi = () => {
      $('#ed-slowx').classList.toggle('hidden', !this.slow);
      const tc = (x) => `${Math.floor(x / 60)}:${(x % 60).toFixed(2).padStart(5, '0')}`;
      $('#ed-slowtxt').textContent = this.slow ? `${tc(this.slow.from)} → ${tc(this.slow.to)} · ${this.slowRate}×` : '';
      this.updateTl();
    };
    $('#ed-slowa').onclick = () => { const x = v.currentTime; this.slow = { from: x, to: Math.max(x + 0.5, this.slow ? this.slow.to : x + 2) }; if (this.slow.to > this.end) this.slow.to = this.end; slowUi(); };
    $('#ed-slowb').onclick = () => { const x = v.currentTime; this.slow = { from: Math.min(this.slow ? this.slow.from : x - 2, x - 0.2), to: x }; if (this.slow.from < this.start) this.slow.from = this.start; slowUi(); };
    $('#ed-slowr').onchange = (e) => { this.slowRate = Number(e.target.value); slowUi(); };
    $('#ed-slowx').onclick = () => { this.slow = null; slowUi(); };
    slowUi();

    const sel = () => ({ start: this.start, end: this.end });
    const drawTexts = () => {
      $('#ed-texts').innerHTML = this.texts.map((x, i) => `<div class="item" data-ti="${i}"><input type="text" value="${esc(x.text)}" placeholder="${t('text_ph')}" data-tk="text">
        <select data-tk="y">${[[0.08, 'pos_top'], [0.5, 'pos_mid'], [0.88, 'pos_bot']].map(([y, k]) => `<option value="${y}" ${x.y === y ? 'selected' : ''}>${t(k)}</option>`).join('')}</select>
        <select data-tk="size">${[0.05, 0.07, 0.1, 0.14].map((z) => `<option value="${z}" ${x.size === z ? 'selected' : ''}>${Math.round(z * 100)}</option>`).join('')}</select>
        <input type="color" value="${x.color || '#ffffff'}" data-tk="color" style="width:34px;height:30px;padding:0;border:0;background:none">
        <button class="btn sm" data-tdel="${i}">✕</button>
        <span class="hint" style="flex-basis:100%;margin:0">${x.whole ? t('whole') : t('this_part')}</span></div>`).join('');
      $$('[data-ti]').forEach((row) => {
        const i = Number(row.dataset.ti);
        $$('[data-tk]', row).forEach((inp) => (inp.oninput = () => { const k = inp.dataset.tk; this.texts[i][k] = k === 'y' || k === 'size' ? Number(inp.value) : inp.value; this.drawBoxes(); }));
      });
      $$('[data-tdel]').forEach((b) => (b.onclick = () => { this.texts.splice(Number(b.dataset.tdel), 1); drawTexts(); this.drawBoxes(); }));
      this.drawBoxes();
    };
    $('#ed-tadd').onclick = () => {
      const whole = this.start <= 0.05 && this.end >= this.end0() - 0.05;
      this.texts.push({ text: '', x: 0.5, y: 0.08, size: 0.07, color: '#ffffff', whole, ...(whole ? { start: 0, end: 0 } : sel()) });
      drawTexts(); const ins = $$('#ed-texts input[type=text]'); if (ins.length) ins[ins.length - 1].focus();
    };
    const drawBlurs = () => {
      $('#ed-blurs').innerHTML = this.blurs.map((b, i) => `<div class="item"><span class="mono">#${i + 1}</span><span class="hint" style="margin:0">${b.whole ? t('whole') : t('this_part')}</span><span class="grow"></span><button class="btn sm" data-bdel="${i}">✕</button></div>`).join('');
      $$('[data-bdel]').forEach((b) => (b.onclick = () => { this.blurs.splice(Number(b.dataset.bdel), 1); drawBlurs(); this.drawBoxes(); }));
      this.drawBoxes();
    };
    $('#ed-badd').onclick = () => {
      const stage = $('#ed-stage'); stage.classList.add('drawing'); flash(t('blur_draw'), 2500); v.pause();
      const r = () => this.videoRect();
      const p01 = (e) => { const b = r(); return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) }; };
      let a = null, box = null;
      const down = (e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); a = p01(e); const whole = this.start <= 0.05 && this.end >= this.end0() - 0.05; box = { x: a.x, y: a.y, w: 0, h: 0, whole, ...(whole ? { start: 0, end: 0 } : sel()) }; this.blurs.push(box); };
      const move = (e) => { if (!a) return; const q = p01(e); box.x = Math.min(a.x, q.x); box.y = Math.min(a.y, q.y); box.w = Math.abs(q.x - a.x); box.h = Math.abs(q.y - a.y); this.drawBoxes(); };
      const up = () => {
        stage.removeEventListener('mousedown', down, true); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
        stage.classList.remove('drawing');
        if (box && (box.w < 0.01 || box.h < 0.01)) this.blurs.pop();
        drawBlurs();
      };
      stage.addEventListener('mousedown', down, true); window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    };
    drawTexts(); drawBlurs();

    // captions
    const drawCues = () => {
      $('#ed-cues').innerHTML = this.caps.map((c, i) => `<div class="cue"><span class="mono muted" style="cursor:pointer" data-cseek="${i}">${c.start.toFixed(1)}</span><input type="text" value="${esc(c.text)}" data-ci="${i}"><button class="btn sm" data-cdel="${i}">✕</button></div>`).join('');
      $$('[data-ci]').forEach((inp) => (inp.oninput = () => (this.caps[Number(inp.dataset.ci)].text = inp.value)));
      $$('[data-cdel]').forEach((b) => (b.onclick = () => { this.caps.splice(Number(b.dataset.cdel), 1); drawCues(); }));
      $$('[data-cseek]').forEach((b) => (b.onclick = () => { v.currentTime = this.caps[Number(b.dataset.cseek)].start; }));
      $('#ed-cburnl').classList.toggle('hidden', !this.caps.length);
    };
    $('#ed-cburn').onchange = (e) => (this.burnCaps = e.target.checked);
    $('#ed-clang').onchange = (e) => (this.capLang = e.target.value);
    $('#ed-cgo').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true;
      const st = await call('lib:whisper').catch(() => ({}));
      if (!st.cli) { $('#ed-cmsg').textContent = t('caps_nowhisper'); b.disabled = false; return; }
      $('#ed-cprog').classList.remove('hidden'); $('#ed-cmsg').textContent = st.model ? t('caps_working') : t('caps_dl');
      const off = window.smrh.on('progress', ({ kind, p }) => { if (kind !== 'captions' || !$('#ed-cprog')) return; $('#ed-cprog div').style.width = (p * 100).toFixed(1) + '%'; if (p >= 0.5) $('#ed-cmsg').textContent = t('caps_working'); });
      try {
        const tr = $('#ed-ctrack') ? Number($('#ed-ctrack').value) : 0;
        this.caps = await call('lib:captions', this.clip.file, { start: this.start, end: this.end, lang: this.capLang, track: tr });
        $('#ed-cmsg').textContent = this.caps.length ? '' : t('caps_none'); drawCues();
      } catch (er) { $('#ed-cmsg').textContent = t('error') + ': ' + er.message.slice(0, 160); }
      off(); if ($('#ed-cprog')) $('#ed-cprog').classList.add('hidden'); b.disabled = false;
    };
    drawCues();
    new ResizeObserver(() => this.drawBoxes()).observe($('#ed-stage'));
    v.addEventListener('loadedmetadata', () => this.drawBoxes());
  },

  /** Where the picture actually is inside the player (letterboxing taken out). */
  videoRect() {
    const v = $('#ed-video'), b = v.getBoundingClientRect();
    const vw = v.videoWidth || 16, vh = v.videoHeight || 9, k = Math.min(b.width / vw, b.height / vh);
    const w = vw * k, h = vh * k;
    return { left: b.left + (b.width - w) / 2, top: b.top + (b.height - h) / 2, width: w, height: h };
  },
  drawBoxes() {
    const host = $('#ed-boxes'), stage = $('#ed-stage'); if (!host || !stage) return;
    const r = this.videoRect(), sb = stage.getBoundingClientRect(), ox = r.left - sb.left, oy = r.top - sb.top;
    host.innerHTML = this.blurs.map((b) => `<div class="bx" style="left:${ox + b.x * r.width}px;top:${oy + b.y * r.height}px;width:${b.w * r.width}px;height:${b.h * r.height}px"></div>`).join('') +
      this.texts.filter((x) => x.text).map((x) => `<div class="tx" style="left:${ox + r.width / 2}px;top:${oy + (x.y * 0.9 + 0.05) * r.height}px;font-size:${x.size * r.height}px;color:${esc(x.color || '#fff')}">${esc(x.text)}</div>`).join('');
  },

  end0() { return this.info.duration || $('#ed-video').duration || 1; },

  updateTl() {
    const v = $('#ed-video'); if (!v) return;
    const D = this.end0(), pc = (x) => (x / D * 100).toFixed(3) + '%';
    $('#ed-sl').style.cssText = `left:0;width:${pc(this.start)}`;
    $('#ed-sr').style.cssText = `left:${pc(this.end)};right:0`;
    $('#ed-range').style.cssText = `left:${pc(this.start)};width:${pc(this.end - this.start)}`;
    const sm = $('#ed-slowmark'); if (sm) { sm.classList.toggle('hidden', !this.slow); if (this.slow) sm.style.cssText = `left:${pc(this.slow.from)};width:${pc(this.slow.to - this.slow.from)}`; }
    $$('.ed2-tl .ph2').forEach((x) => (x.style.left = pc(v.currentTime || 0)));
    $('#ed-hs').style.left = pc(this.start); $('#ed-he').style.left = pc(this.end); $('#ed-ph').style.left = pc(v.currentTime || 0);
    const tc = (x) => { const m = Math.floor(x / 60), s = (x % 60).toFixed(3).padStart(6, '0'); return `${m}:${s}`; };
    const fr = Math.round((v.currentTime || 0) * (this.info.fps || 60));
    $('#ed-tc').textContent = `${tc(v.currentTime || 0)}  ·  #${fr}`;
    $('#ed-s').textContent = tc(this.start); $('#ed-e').textContent = tc(this.end); $('#ed-l').textContent = tc(this.end - this.start);
  },

  progress(kindWanted, label) {
    const pr = $('#ed-prog'); pr.classList.remove('hidden'); $('#ed-msg').textContent = label;
    return window.smrh.on('progress', ({ kind, p }) => { if (kind === kindWanted) { pr.firstElementChild.style.width = (p * 100).toFixed(1) + '%'; $('#ed-msg').textContent = `${label} ${Math.round(p * 100)}%`; } });
  },

  saveMenu(btn) {
    document.querySelector('.ed-savemenu')?.remove();
    const m = document.createElement('div'); m.className = 'ed-savemenu';
    m.innerHTML = `<button data-sm="new"><b>${t('save_new')}</b><span>${t('save_new_d')}</span></button><button data-sm="replace"><b>${t('save_replace')}</b><span>${t('save_replace_d')}</span></button>`;
    document.body.appendChild(m);
    const r = btn.getBoundingClientRect(); m.style.width = Math.max(r.width, 260) + 'px'; m.style.left = Math.min(r.left, innerWidth - Math.max(r.width, 260) - 8) + 'px';
    m.style.top = (r.top - m.offsetHeight - 8 > 8 ? r.top - m.offsetHeight - 8 : r.bottom + 8) + 'px';
    const close = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', close, true); } };
    setTimeout(() => document.addEventListener('mousedown', close, true));
    m.querySelectorAll('[data-sm]').forEach((b) => (b.onclick = () => { m.remove(); document.removeEventListener('mousedown', close, true); this.export(b.dataset.sm === 'replace'); }));
  },

  async export(replace = false) {
    this.pause();
    const btn = $('#ed-save'); btn.disabled = true;
    const off = this.progress('export', t('exporting'));
    try {
      const volumes = this.vols.map((v, i) => (this.muted[i] ? 0 : v));
      const texts = this.texts.filter((x) => x.text.trim()).map((x) => ({ ...x, x: 0.5, y: x.y }));
      const vertical = this.vmode === 'none' ? null : { mode: this.vmode, facecam: this.vmode === 'cam' ? { corner: this.camCorner, size: this.camSize } : null };
      const slow = this.slow ? { from: this.slow.from, to: this.slow.to, rate: this.slowRate } : null;
      const out = await call('lib:export', this.clip.file, { start: this.start, end: this.end, volumes, offsets: this.offs, keepTracks: this.keepTracks, vertical, speed: this.speed, slow,
        texts, blurs: this.blurs.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, start: b.start, end: b.end })), captions: this.burnCaps ? this.caps : [], game: this.clip.game });
      if (replace) {
        $('#ed-msg').textContent = t('replacing');
        document.querySelectorAll('#view-editor video, #view-editor audio, .ed2 video, .ed2 audio').forEach((v) => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} });
        const done = await call('lib:replace', this.clip.file, out);
        await refreshClips(); flash(t('replaced'), 3500); doneScreen(done);
      } else { await refreshClips(); doneScreen(out); }
    } catch (e) { flash(t('error') + ': ' + e.message.slice(0, 200), 5000); }
    off(); btn.disabled = false;
  },

/** seconds ruler above the lanes (more ticks when zoomed in) */
  drawRuler() {
    const el = $('#ed-rul'); if (!el) return;
    const D = this.end0(), px = el.getBoundingClientRect().width || 800;
    const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300], step = steps.find((x) => px / (D / x) >= 70) || 600;
    let h = ''; for (let x = 0; x <= D + 0.001; x += step) h += `<span style="left:${(x / D * 100).toFixed(3)}%">${fmtTime(x)}</span>`;
    el.innerHTML = h;
  },

  /** markers (from the key during play, or added here) + loud moments found in the sound */
  drawMarks() {
    const host = $('#ed-marks'), row = $('#ed-moments'), v = $('#ed-video'); if (!host || !v) return;
    const D = this.end0(), pc = (x) => (x / D * 100).toFixed(3) + '%';
    const all = [...(this.marks || []).map((x) => ({ t: x, k: 'mk' })), ...(this.hl || []).filter((h) => !(this.marks || []).some((m) => Math.abs(m - h) < 2)).map((x) => ({ t: x, k: 'hl' }))].sort((a, b) => a.t - b.t);
    host.innerHTML = all.map((m) => `<button class="pin ${m.k}" style="left:${pc(m.t)}" data-t="${m.t}" title="${m.k === 'mk' ? t('mk_one') : t('hl_one')} · ${fmtTime(m.t)}"></button>`).join('');
    row.innerHTML = all.length ? `<span class="lbl">${t('moments')}</span>` + all.map((m) => `<span class="mo ${m.k}" data-t="${m.t}">${m.k === 'mk' ? '◆' : '★'} ${fmtTime(m.t)}${m.k === 'mk' ? `<i data-rm="${m.t}" title="${t('del')}">✕</i>` : ''}</span>`).join('')
      + `<span class="grow"></span><span class="hint" style="margin:0">${t('moments_hint')}</span>` : '';
    const jump = (x, around) => { v.pause(); if (around) { this.start = Math.max(0, x - 6); this.end = Math.min(D, x + 6); } v.currentTime = Math.max(0, x); this.updateTl(); };
    $$('[data-t]', host).forEach((b) => (b.onmousedown = (e) => { e.stopPropagation(); jump(Number(b.dataset.t)); }));
    $$('.mo', row).forEach((b) => (b.onclick = (e) => {
      const rm = e.target.closest('[data-rm]');
      if (rm) { this.marks = this.marks.filter((m) => m !== Number(rm.dataset.rm)); call('lib:markers', this.clip.name, this.marks).catch(() => {}); return this.drawMarks(); }
      jump(Number(b.dataset.t), false);
    }));
    $$('.mo', row).forEach((b) => (b.ondblclick = () => jump(Number(b.dataset.t), true)));
  },

  async discord(btn) {
    this.pause(); btn.disabled = true;
    const off = this.progress('compress', t('compressing'));
    try { const out = await call('lib:discord', this.clip.file); await refreshClips(); doneScreen(out, t('dc_done')); }
    catch (e) { flash(t('error') + ': ' + e.message.slice(0, 200), 5000); }
    off(); btn.disabled = false; $('#ed-prog').classList.add('hidden');
  },

  async gif(btn) {
    this.pause(); btn.disabled = true;
    const len = this.end - this.start, start = len > 30 ? Math.max(this.start, ($('#ed-video').currentTime || this.start) - 3) : this.start;
    const off = this.progress('gif', t('gif_making'));
    try { const out = await call('lib:gif', this.clip.file, { start, end: Math.min(this.end, start + 30), fps: 15, width: 480 }); doneScreen(out); }
    catch (e) { flash(t('error') + ': ' + e.message.slice(0, 200), 5000); }
    off(); btn.disabled = false; $('#ed-prog').classList.add('hidden');
  },

  compressDialog() {
    const m = modal(`<h2>${t('cmp_title')}</h2><div class="hint">${t('cmp_sub')}</div>
      <div class="field"><label>${t('target_size')}</label><div class="chips" id="cm-sizes">
        ${[[10, '10 MB · Discord'], [25, '25 MB'], [50, '50 MB'], [100, '100 MB'], [0, t('custom_mb')]].map(([v, l], i) => `<span class="chip ${i === 0 ? 'active' : ''}" data-mb="${v}">${l}</span>`).join('')}</div>
        <input type="number" id="cm-custom" class="hidden" placeholder="MB" min="2" style="margin-top:8px;width:140px"></div><div class="spacer"></div>
      <div class="field"><label>${t('resolution')}</label><select id="cm-res"><option value="0">${t('keep_res')}</option><option value="1080">1080p</option><option value="720">720p</option><option value="480">480p</option></select></div>
      <div class="spacer"></div><div class="progress hidden" id="cm-prog"><div></div></div><div class="hint" id="cm-msg"></div>
      <button class="btn red" id="cm-go">${t('do_compress')}</button>`);
    let mb = 10; const el = m.el;
    $$('[data-mb]', el).forEach((c) => (c.onclick = () => { $$('[data-mb]', el).forEach((x) => x.classList.remove('active')); c.classList.add('active'); mb = Number(c.dataset.mb); $('#cm-custom', el).classList.toggle('hidden', mb !== 0); }));
    $('#cm-go', el).onclick = async (e) => {
      const target = mb || Number($('#cm-custom', el).value) || 0; const height = Number($('#cm-res', el).value) || 0;
      if (!target && !height) return;
      e.target.disabled = true; $('#cm-prog', el).classList.remove('hidden');
      const off = window.smrh.on('progress', ({ kind, p }) => { if (kind === 'compress') { $('#cm-prog div', el).style.width = (p * 100).toFixed(1) + '%'; $('#cm-msg', el).textContent = `${t('compressing')} ${Math.round(p * 100)}%`; } });
      try { const out = await call('lib:compress', this.clip.file, { targetMB: target, height, game: this.clip.game }); m.close(); await refreshClips(); doneScreen(out); }
      catch (er) { flash(t('error') + ': ' + er.message.slice(0, 200), 5000); e.target.disabled = false; }
      off();
    };
  },

  renameDialog() {
    const base = this.clip.name.replace(/\.(mp4|png)$/i, '');
    const m = modal(`<h2>${t('rename')}</h2><div class="spacer"></div><input type="text" id="rn" value="${esc(base)}" style="width:100%"><div class="spacer"></div><button class="btn red" id="rn-ok">${t('ok')}</button>`);
    $('#rn-ok', m.el).onclick = async () => {
      this.pause();
      const out = await call('lib:rename', this.clip.file, $('#rn', m.el).value); m.close(); await refreshClips();
      const nc = S.clips.find((c) => c.file === out); if (nc) this.open(nc);
    };
  }
};

function trName(n) {
  const ar = S.settings.language === 'ar';
  return ({ 'Mix (all sounds)': ar ? 'كل الأصوات' : 'All sounds', 'Mix': ar ? 'كل الأصوات' : 'All sounds', 'Game & PC': ar ? 'اللعبة والجهاز' : 'Game & PC', 'Discord': ar ? 'ديسكورد' : 'Discord', 'Microphone': ar ? 'الميكروفون' : 'Microphone', 'Voice chat': ar ? 'المحادثة الصوتية' : 'Voice chat', 'Other sounds': ar ? 'اللعبة وباقي الأصوات' : 'Game & other sounds' })[n] || n;
}

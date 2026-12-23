const ED_ICONS = {"cut": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"6\" cy=\"6\" r=\"3\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><path d=\"M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12\"/></svg>", "trash": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13\"/></svg>", "undo": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10a6 6 0 0 1 0 12h-3\"/></svg>", "crop": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 2v14a2 2 0 0 0 2 2h14\"/><path d=\"M2 6h14a2 2 0 0 1 2 2v14\"/></svg>", "mic": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"9\" y=\"3\" width=\"6\" height=\"11\" rx=\"3\"/><path d=\"M5 11a7 7 0 0 0 14 0M12 18v3\"/></svg>", "chat": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 5h16v11H9l-5 4z\"/></svg>", "game": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"2\" y=\"7\" width=\"20\" height=\"11\" rx=\"5\"/><path d=\"M7 11v3M5.5 12.5h3M16 12h.01M18 14h.01\"/></svg>", "mix": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2\"/></svg>", "app": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M3 9h18\"/></svg>", "video": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"14\" height=\"14\" rx=\"2\"/><path d=\"M17 10l4-2v8l-4-2\"/></svg>", "vert": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"7\" y=\"2\" width=\"10\" height=\"20\" rx=\"2\"/></svg>", "fx": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l1.8 4.7L19 9l-4.2 2.9L16 17l-4-2.8L8 17l1.2-5.1L5 9l5.2-1.3z\"/></svg>", "caps": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M7 12h4M13 12h4M7 15h10\"/></svg>", "text": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 6V4h14v2M12 4v16M9 20h6\"/></svg>", "speed": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 13l4-4\"/><path d=\"M3.5 17a9 9 0 1 1 17 0\"/></svg>", "save": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3v12m0 0-4-4m4 4 4-4M5 21h14\"/></svg>"};
Object.assign(ED_ICONS, {
  gen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  tin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4v16"/><path d="M18 8l-6 4 6 4z"/></svg>',
  tout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 4v16"/><path d="M6 8l6 4-6 4z"/></svg>',
});
// the render window: our logo rewinding while the video is made, the share, then "Video ready!" with what to do next
const ED_LOGO = '<svg viewBox="0 0 256 256" class="rd-mark"><path class="rd-body" d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z"/><g class="rd-arr"><path d="M76 128 L126 95 L126 161 Z"/><path d="M126 128 L176 95 L176 161 Z"/></g></svg>';
function edRender() {
  document.querySelector('.ed-rend')?.remove();
  const el = document.createElement('div'); el.className = 'ed-rend';
  el.innerHTML = `<div class="rd-card" role="dialog" aria-live="polite">
    <div class="rd-head"><b id="rd-h">${t('ed_rend_h')}</b><button class="rd-x hidden" id="rd-x" aria-label="✕">✕</button></div>
    <div class="rd-logo"><svg class="rd-ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="54"/><circle class="rd-run" cx="60" cy="60" r="54" pathLength="100"/></svg>${ED_LOGO}</div>
    <p class="rd-s" id="rd-s">${t('ed_rend_s')}</p>
    <div class="rd-bar" id="rd-bar"><i></i></div><b class="rd-p num" id="rd-p">0%</b>
    <div class="rd-acts hidden" id="rd-acts"></div></div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
  const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 220); };
  $('#rd-x', el).onclick = close;
  const api = {
    set(p) { const v = Math.max(0, Math.min(1, p)); $('#rd-bar i', el).style.width = (v * 100).toFixed(1) + '%'; $('#rd-p', el).textContent = Math.round(v * 100) + '%'; el.style.setProperty('--p', v * 100); },
    label(x) { $('#rd-s', el).textContent = x; },
    done(file) {
      const c = S.clips.find((x) => x.file === file);
      el.classList.add('ok'); $('#rd-h', el).textContent = t('ed_done_h'); $('#rd-s', el).textContent = t('ed_done_s');
      $('#rd-x', el).classList.remove('hidden'); $('#rd-bar', el).classList.add('hidden'); $('#rd-p', el).classList.add('hidden');
      const acts = $('#rd-acts', el); acts.classList.remove('hidden');
      acts.innerHTML = `<button class="btn" data-rd="view">${t('ed_view')}</button>${c && c.type === 'video' ? `<button class="btn brass" data-rd="post">${icon('i-up')} ${t('ed_post_now')}</button>` : ''}<button class="btn ghost" data-rd="keep">${t('ed_keep')}</button>`;
      $$('[data-rd]', acts).forEach((b) => (b.onclick = () => { close(); const a = b.dataset.rd; if (a === 'view') doneScreen(file); else if (a === 'post' && c) cmPublish(c); }));
    },
    fail(msg) {
      el.classList.add('bad'); $('#rd-h', el).textContent = t('error'); $('#rd-s', el).textContent = msg; $('#rd-x', el).classList.remove('hidden');
      $('#rd-bar', el).classList.add('hidden'); $('#rd-p', el).classList.add('hidden');
      const acts = $('#rd-acts', el); acts.classList.remove('hidden'); acts.innerHTML = `<button class="btn" data-rd="keep">${t('ok')}</button>`; $('[data-rd]', acts).onclick = close;
    },
    close,
  };
  return api;
}
// the editor fills the window: the video takes what is left above the bar and the timeline
function edFit() {
  const box = $('#ed-viewbox'), ed = $('#ed3'), tl = $('#ed-tlw'), bar = $('.ed3-bar'), mn = $('#main');
  if (!box || !ed || !ed.offsetParent) return;
  const top = ed.getBoundingClientRect().top, below = (bar ? bar.offsetHeight : 0) + (tl ? tl.offsetHeight : 0) + 26;
  const h = Math.max(240, Math.floor(innerHeight - top - below));
  ed.style.height = h + 'px';
  box.style.setProperty('--avail', Math.max(160, h - 24) + 'px');
  if (mn && mn.scrollHeight > mn.clientHeight + 2) { const over = mn.scrollHeight - mn.clientHeight; ed.style.height = Math.max(240, h - over) + 'px'; box.style.setProperty('--avail', Math.max(160, h - over - 24) + 'px'); }
}
addEventListener('resize', () => { if (S.view === 'editor') requestAnimationFrame(edFit); });
/* Qumrh — editor: frame-accurate trim, separate audio tracks, 9:16 crop, speed, compress, share */
const Editor = {
  clip: null, info: null, start: 0, end: 0, vols: [], muted: [], speed: 1, crop: false, keepTracks: true, strip: '', audios: [], syncTimer: null,
  vmode: 'none', camCorner: 'br', camSize: 24, slow: null, slowRate: 0.5, texts: [], blurs: [], caps: [], burnCaps: true, capLang: 'auto', drawing: false, tab: 'audio', offs: [], cuts: [], removed: [], selSeg: null, hist: [], cropRect: null, cropEdit: false, vwin: { x: 0.5, y: 0.5, h: 1 },

  async open(clip) {
    this.pause();
    this.clip = clip; this.info = null; this.strip = null; this.speed = 1; this.crop = false;
    this.vmode = 'none'; this.slow = null; this.texts = []; this.blurs = []; this.caps = []; this.drawing = false;
    this.cuts = []; this.removed = []; this.selSeg = null; this.hist = []; this.fut = []; this.rmMode = false; this.cropRect = null; this.cropEdit = false; this.vwin = { x: 0.5, y: 0.5, h: 1 }; this.solo = null;
    EdLayers.reset(this); EdLook.reset(this); EdVfx.reset(this); EdCaps.reset(this); EdKeys.reset(this); this.vtrack = null;
    if (clip.facecam) { this.camCorner = clip.facecam.corner || 'br'; this.camSize = clip.facecam.size || 24; }
    go('editor'); this.render(); // shows "opening…" at once (never the empty page)
    try {
      this.info = await call('lib:extract', clip.file);
      this.start = 0; this.end = this.info.duration || clip.duration || 0;
      this.vols = this.info.tracks.map(() => 1); this.muted = this.info.tracks.map(() => false); this.offs = this.info.tracks.map(() => 0);
      this.marks = [...(clip.markers || [])]; this.hl = [];
      this.render();
      if ((this.end || 0) >= 20) call('lib:highlights', clip.file).then((h) => { if (this.clip === clip) { this.hl = h || []; this.drawMarks(); } }).catch(() => {});
      EdKeys.load(this, clip);
      call('lib:strip', clip.file, this.end).then((st) => { if (this.clip !== clip || !st) return; this.strip = st; this.drawStrip(); }).catch(() => {});
    } catch (e) { flash(t('error') + ': ' + e.message, 4000); }
  },

  unload() { this.pause(); fxStop(); fxBufs.clear(); const v = $('#ed-video'); if (v) { v.removeAttribute('src'); v.load(); } (this.audios || []).forEach((a) => { if (a) { a.pause(); a.src = ''; } }); this.audios = []; this.clip = null; this.info = null; if (S.view === 'editor') this.render(); },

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
    // left: things you add to the clip · right: the clip's own settings · the panel between them shows the one picked
    // 1.4.8: seven tools instead of fifteen. Each opens one panel; what belongs together sits in it side by side (data-tab)
    const GR = this.groups(), side = (x) => GR.filter((g) => g.side === x), grpOf = (k) => GR.find((g) => g.tabs.some(([q]) => q === k));
    if (!grpOf(this.tab) || this.hideTab(this.tab)) this.tab = 'gen';
    const cur = grpOf(this.tab);
    const railBtn = (g) => `<button data-grp="${g.k}" class="${g === cur && this.panel !== false ? 'on' : ''} ${g.tabs.every(([k]) => this.hideTab(k)) ? 'hidden' : ''}" title="${esc(g.n)}"><i>${g.ic}</i><span>${g.n}</span></button>`;
    const lanes = sep ? inf.tracks.map((n, i) => i).filter((i) => i > 0 && !((inf.trackFiles[i] || {}).silent && !/^Micro(phone)?$|Game|^Mix/i.test(inf.tracks[i] || ''))) : inf.tracks.length ? [0] : [];
    root.innerHTML = `
      <div class="ed3-top">
        <button class="btn sm ghost ed3-exit" id="ed-back" title="${t('cm_back')}">${icon('i-arrow')}<span>${t('ed_exit')}</span></button>
        <div class="ed-ht"><div class="ed3-name" dir="auto" title="${esc(c.name)}">${icon('i-edit')}<b>${esc(c.name.replace(/\.mp4$/i, ''))}</b></div></div>
        <span class="grow"></span>
        <button class="btn sm ed-style" id="ed-style" title="${LL('انسخ شكل هذا التعديل على فيديوهات أخرى', 'Copy this edit’s style onto other videos')}">${icon('i-copy')} ${LL('الشكل', 'Style')}</button>
        <select class="ed3-orient" id="ed-orient" title="${t('ed_vertical')}">${this.shapes().map(([k, n]) => `<option value="${k}" ${this.vmode === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <span class="grow"></span>
        <span class="ed-meta num" dir="ltr">${inf.width || '?'}×${inf.height || '?'} · ${Math.round(inf.fps)} fps</span>
        <button class="btn brass ed-savetop" id="ed-save">${icon('i-dl')} ${t('ed_render')}</button>
      </div>
      <div class="ed-bin hidden" id="ed-bin"></div>
      <div class="ed2 ed3 ${this.panel === false ? 'nopanel' : ''}" id="ed3">
        <nav class="ed3-rail l">${side('l').map(railBtn).join('')}</nav>
        <div class="ed3-view ed2-view" id="ed-viewbox">
          <div class="stage" id="ed-stage">
            <video id="ed-video" src="${esc(c.url)}" preload="auto"></video>
            <div class="crop-guide hidden" id="ed-crop" title="${t('vw_tip')}">${['nw', 'ne', 'se', 'sw'].map((h) => `<i data-vh="${h}"></i>`).join('')}<span class="vw-tag">${t('vw_tag')}</span></div>
            <div class="edges hidden" id="ed-edges">${['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((h) => `<i data-e="${h}" title="${t('edge_tip')}"></i>`).join('')}</div>
            <div class="cropbox hidden" id="ed-cropbox">${['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((h) => `<i data-h="${h}"></i>`).join('')}<span class="cb-size num" id="ed-cbsize"></span>
              <div class="cb-bar"><button type="button" data-cb="reset">↺ ${t('cb_all')}</button><button type="button" data-cb="done" class="ok">✓ ${t('cb_done')}</button></div></div>
            <div class="boxes" id="ed-boxes"></div><div class="ovl" id="ed-ovl"></div><div class="guides" id="ed-guides"></div>
            <div class="overlay-controls"><button class="btn sm" id="ed-play2">${icon('i-play')}</button><span class="grow"></span><button class="btn sm" id="ed-fs2">${icon('i-full')}</button></div>
          </div>
        </div>
        <aside class="ed3-panel ed2-side ed-tools">
          <div class="ed3-ph"><b id="ed-ptitle">${esc(cur.n)}</b><button class="ed3-px" id="ed-pclose" title="${t('ed_panel_x')}">✕</button></div>
          ${GR.map((g) => `<div class="ed3-sub ${g === cur ? '' : 'hidden'} ${g.tabs.length < 2 ? 'one' : ''}" data-edsub="${g.k}" role="tablist">${g.tabs.map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" class="${k === this.tab ? 'on' : ''} ${this.hideTab(k) ? 'hidden' : ''}">${n}</button>`).join('')}</div>`).join('')}
          <div class="ed2-acc">
            <div class="ed2-pane ${this.tab === 'gen' ? '' : 'hidden'}" data-pane="gen">
              <div id="lk-gen">${EdLook.genHtml(this)}</div>
              <div class="ed3-card"><h4>${t('ed_prev_speed')}</h4>
                <div class="ed3-seg" id="ed-spdbtn">${[0.5, 1, 1.5, 2].map((x) => `<button type="button" data-ps="${x}" class="${x === this.speed ? 'on' : ''}">${x}×</button>`).join('')}</div>
                <select id="ed-speed" class="hidden">${[0.25, 0.5, 1, 1.5, 2].map((x) => `<option value="${x}" ${x === this.speed ? 'selected' : ''}>${x}×</option>`).join('')}</select></div>
              <div class="ed3-card"><h4>${t('ed_tools')}</h4>
                <div class="ed3-grid2"><button class="btn sm tool ${this.cropRect ? 'on' : ''}" id="ed-cropbtn" title="C">${ED_ICONS.crop}<span>${t('ed_crop')}</span></button>
                <button class="btn sm tool" id="ed-mark" title="M">◆ <span>${t('mk_add')}</span></button></div></div>
              <div class="ed3-card"><h4>${t('ed_info')}</h4>
                <dl class="ed3-info"><div><dt>${t('start')}</dt><dd class="mono" id="ed-s"></dd></div><div><dt>${t('end')}</dt><dd class="mono" id="ed-e"></dd></div><div><dt>${t('length')}</dt><dd class="mono" id="ed-l"></dd></div>
                <div><dt>${t('ed_res')}</dt><dd class="num" dir="ltr">${inf.width || '?'}×${inf.height || '?'} · ${Math.round(inf.fps)} fps</dd></div><div><dt>${t('ed_size')}</dt><dd class="num">${fmtSize(c.size)}</dd></div></dl>
                <p class="hint" style="margin:8px 0 0" dir="auto">${t('ed_keys')}</p></div>
            </div>
            <div class="ed2-pane ${this.tab === 'audio' ? '' : 'hidden'}" data-pane="audio">
              <div id="lk-audio">${EdLook.audioHtml(this)}</div>
              <h3>${t('audio_tracks')}</h3><div class="hint" style="margin-top:0">${t('lanes_d')}</div>
              ${sep ? `<label class="row" style="margin-top:10px;font-size:14px"><input type="checkbox" id="ed-keep" ${this.keepTracks ? 'checked' : ''}> ${t('keep_tracks')}</label>` : `<div class="hint">${t('single_track')} ${t('single_track_how')}</div>`}
              <div class="spacer"></div><button class="btn sm" id="ed-offreset">${t('offs_reset')}</button>
            </div>
            <div class="ed2-pane ${this.tab === 'ovl' ? '' : 'hidden'}" data-pane="ovl"><div id="ed-ovl-side"></div></div>
            ${EdVfx.panes(this)}
            <div class="ed2-pane ${this.tab === 'vertical' ? '' : 'hidden'}" data-pane="vertical">
              <select id="ed-vmode" class="hidden">${['none', 'center', 'blur', 'cam'].map((m) => `<option value="${m}" ${this.vmode === m ? 'selected' : ''}>${t('v_' + m)}</option>`).join('')}</select>
              <div class="item ${this.vmode === 'cam' ? '' : 'hidden'}" id="ed-camopts" style="margin-top:8px"><span class="muted">${t('s_cam_corner')}</span>
                <select id="ed-camc">${['br', 'bl', 'tr', 'tl'].map((k) => `<option value="${k}" ${this.camCorner === k ? 'selected' : ''}>${t('c_' + k)}</option>`).join('')}</select>
                <select id="ed-cams">${[16, 20, 24, 30, 36].map((x) => `<option value="${x}" ${this.camSize === x ? 'selected' : ''}>${x}%</option>`).join('')}</select></div>
              <div class="ed3-card lk-card" style="margin-top:10px" id="ed-vtrackc"></div>
            </div>
            <div class="ed2-pane ${this.tab === 'fx' ? '' : 'hidden'}" data-pane="fx">
              <div class="sec"><h3>${LL('مؤثرات في لحظة معينة', 'Effects at a moment')}</h3><div id="ed-tfx"></div></div>
              <div class="sec"><h3>${t('tpl_title')}</h3><div id="ed-tpl"></div></div>
              <div class="sec"><h3>${t('ed_speedparts')}</h3><div id="ed-spd"></div></div>
              <div class="sec"><h3>${t('fx_title')}</h3><div id="ed-meme"></div></div>
              <div class="sec"><h3>${t('ed_blur')}</h3><div id="ed-blurs"></div><button class="btn sm" id="ed-badd">${t('blur_add')}</button></div>
            </div>
            <div class="ed2-pane ${this.tab === 'caps' ? '' : 'hidden'}" data-pane="caps">${EdCaps.paneHtml(this, inf)}</div>
            <div class="ed2-pane ${this.tab === 'keys' ? '' : 'hidden'}" data-pane="keys"><div id="ed-kb"></div></div>
            ${EdLook.panes(this)}
            <div class="ed2-pane ${this.tab === 'out' ? '' : 'hidden'}" data-pane="out">
              <div class="ed-tiles">
                <button class="ed-tile" id="ed-share">${icon('i-share')}<b>${t('share')}</b><span>${t('ed_t_share')}</span></button>
                <button class="ed-tile" id="ed-dc">${icon('i-discord')}<b>${t('ed_t_dc')}</b><span>${t('ed_t_dc_d')}</span></button>
                <button class="ed-tile" id="ed-cmp">${icon('i-zip')}<b>${t('compress')}</b><span>${t('ed_t_cmp')}</span></button>
                <button class="ed-tile" id="ed-gif"><em>GIF</em><b>GIF</b><span>${t('ed_t_gif')}</span></button>
              </div>
              <div class="row ed-small"><button class="btn sm ghost grow" id="ed-reveal">${icon('i-folder')} ${t('reveal')}</button><button class="btn sm ghost grow" id="ed-rename">${icon('i-edit')} ${t('rename')}</button></div>
              <div class="muted" style="font-size:12.5px;margin-top:10px">${inf.width || '?'}×${inf.height || '?'} · ${Math.round(inf.fps)} fps · ${fmtSize(c.size)}</div>
            </div>
          </div>
          <div class="ed2-foot"><div class="progress hidden" id="ed-prog"><div></div></div><div class="hint" id="ed-msg" style="margin:0"></div></div>
        </aside>
        <nav class="ed3-rail r">${side('r').map(railBtn).join('')}</nav>
      </div>
      <div class="ed3-bar transport" dir="ltr">
        <div class="ed3-bl">
          <button class="btn tool ed-rmtool" id="ed-rmtool" title="${t('ed_rm_tool_t')} (X)">${ED_ICONS.cut}<span>${t('ed_rm_tool')}</span></button>
          <button class="btn icon tool" id="ed-split" title="${t('ed_split')} (S)">${ED_ICONS.split || ED_ICONS.cut}</button>
          <button class="btn icon tool" id="ed-del" title="${t('ed_del_part')} (Delete)" disabled>${ED_ICONS.trash}<span id="ed-del-l" class="hidden">${t('ed_del_part')}</span></button>
          <button class="btn icon tool" id="ed-in" title="${t('ed_trim_in')}">${ED_ICONS.tin}</button>
          <button class="btn icon tool" id="ed-out" title="${t('ed_trim_out')}">${ED_ICONS.tout}</button>
        </div>
        <div class="ed3-bc">
          <button class="btn icon" id="ed-fprev" title="${t('frame_prev')}">${icon('i-fprev')}</button>
          <button class="btn icon brass" id="ed-play">${icon('i-play')}</button>
          <button class="btn icon" id="ed-fnext" title="${t('frame_next')}">${icon('i-fnext')}</button>
          <span class="timecode" id="ed-tc">0:00.000</span><span class="ed3-total num" id="ed-tt">/ ${fmtTime(inf.duration || 0)}</span>
        </div>
        <div class="ed3-br">
          <button class="btn icon tool" id="ed-undo" title="${t('ed_undo')} (Ctrl+Z)" disabled>${ED_ICONS.undo}</button>
          <button class="btn icon tool ed-redo" id="ed-redo" title="${t('ed_redo')} (Ctrl+Y)" disabled>${ED_ICONS.undo}</button>
          <button class="btn icon" id="ed-fs" title="${t('fullscreen')}">${icon('i-full')}</button>
          <span class="tp-sep"></span>
          <div class="ed-zm" title="${t('ed_zoom_t')}"><button type="button" data-zm="-">−</button><input type="range" id="ed-zr" min="0" max="1" step="0.001" value="${Math.log(this.zoom || 1) / Math.log(40)}"><button type="button" data-zm="+">+</button><button type="button" class="fit" data-zm="fit" title="${t('ed_zoom_fit')}">⤢</button><span class="zoom num" id="ed-zoom">${Math.round((this.zoom || 1) * 100)}%</span></div>
        </div>
      </div>
      <div class="ed2-tl ed3-tl" dir="ltr" id="ed-tlw" style="--z:${this.zoom || 1}">
        <div class="lane ruler"><div class="lh"></div><div class="lb"><div class="rul" id="ed-rul"></div></div></div>
          <div class="lane vid"><div class="lh"><span class="ico">${ED_ICONS.video}</span><div class="names"><b>${t('lane_video')}</b></div></div>
            <div class="lb"><div class="timeline" id="ed-tl"><div class="fstrip" id="ed-fstrip"></div>
              <div class="slowmark hidden" id="ed-slowmark"></div><div class="shade" id="ed-sl"></div><div class="shade" id="ed-sr"></div><div class="range" id="ed-range"></div>
              <div class="segs" id="ed-segs"></div><div class="rmsel hidden" id="ed-rmsel"><b></b></div>
              <div class="marks" id="ed-marks"></div><div class="handle" id="ed-hs"></div><div class="handle" id="ed-he"></div><div class="playhead" id="ed-ph"></div></div></div></div>
          ${EdLayers.laneHtml()}
          <div class="moments" id="ed-moments"></div>
          ${lanes.map((i) => this.lane(inf.tracks[i], i, sep)).join('')}
      </div>`;
    edFit();
    this.bind();
    EdLook.bind(this); EdVfx.bind(this); EdKeys._k = ''; EdKeys.draw(this);
  },

  /** One sound = one lane (like a video editor): name of its source, level, mute, export, and a block you can drag to move it in time. */
  lane(n, i, sep) {
    const kind = /^Micro(phone)?$/i.test(n) ? 'mic' : /Discord|Voice/i.test(n) ? 'chat' : /Game/i.test(n) ? 'game' : /^Other sounds$/i.test(n) ? 'other' : /^Mix/i.test(n) ? 'mix' : 'app';
    const ico = ED_ICONS[kind === 'other' ? 'mix' : kind] || ED_ICONS.mix;
    const tf = this.info.trackFiles[i] || {};
    return `<div class="lane ${this.muted[i] ? 'off' : ''}" data-lane="${i}">
      <div class="lh"><span class="ico">${ico}</span><div class="names" dir="auto"><b>${esc(trName(n))}</b><span>${t('trk_' + kind)}</span></div>
        <button class="btn mute ${this.muted[i] ? 'on' : ''}" data-mute="${i}" title="${t('mute')}">${this.muted[i] ? icon('i-mute') : icon('i-sound')}</button>
        ${sep ? `<button class="btn solo ${this.solo === i ? 'on' : ''}" data-solo="${i}" title="${t('solo_t')}">S</button>` : ''}
        <button class="btn sm exp" data-axp="${i}" title="${t('ed_audio_export')}">${icon('i-dl')}</button>
        <input type="range" min="0" max="2" step="0.05" value="${this.vols[i]}" data-vol="${i}"><span class="pct mono" data-pct="${i}">${Math.round(this.vols[i] * 100)}%</span></div>
      <div class="lb"><div class="ablock ${sep ? '' : 'fixed'}" data-ab="${i}" data-wave="${esc(tf.waveUrl || '')}" title="${sep ? t('lane_drag') : ''}"><i style="${tf.waveUrl ? `-webkit-mask-image:url('${tf.waveUrl}')` : ''}"></i><span data-off="${i}"></span></div><div class="ph2"></div></div>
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
      if (sep) this.audios.forEach((a, i) => { if (a) a.volume = this.muted[i] || (this.solo != null && this.solo !== i) ? 0 : Math.min(1, this.vols[i]); });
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
      if (v.currentTime >= this.end - 0.01 && !v.paused) { v.currentTime = this.firstKept(); }
      if (!v.paused && this.removed.length) { const g = this.segs().find((x) => x.gone && v.currentTime >= x.a - 0.001 && v.currentTime < x.b - 0.02); if (g) v.currentTime = g.b >= this.end - 0.02 ? this.firstKept() : g.b; }
      EdLayers.tick(this, v);
      this.updateTl();
      if (document.body.contains(v)) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    const toggle = () => (v.paused ? (v.currentTime >= this.end - 0.05 && (v.currentTime = this.firstKept()), v.play()) : v.pause());
    const step = (d) => { v.pause(); v.currentTime = Math.min(this.end, Math.max(0, v.currentTime + d)); };
    $('#ed-play').onclick = toggle; $('#ed-play2').onclick = toggle; v.onclick = toggle;
    $('#ed-fprev').onclick = () => step(-1 / fps); $('#ed-fnext').onclick = () => step(1 / fps);
    $('#ed-in').onclick = () => { this.start = Math.min(v.currentTime, this.end - 0.1); this.updateTl(); };
    $('#ed-out').onclick = () => { this.end = Math.max(v.currentTime, this.start + 0.1); this.updateTl(); };
    $('#ed-speed').onchange = (e) => { this.speed = Number(e.target.value); v.playbackRate = this.speed; sync(); };
    // full screen: the same player as the library (seek bar with the cut-out parts, frame steps, speed)
    if (this.qp) this.qp.destroy();
    this.qp = qPlayer(v, { frame: $('#ed-stage'), onlyFullscreen: true, click: false, keys: 'fs', frames: true, fps, noAudio: true,
      gaps: () => this.segs().filter((x) => x.gone).map((x) => [x.a, x.b]),
      onRate: (r) => { this.speed = r; const sp = $('#ed-speed'); if (sp) { if (![...sp.options].some((o) => Number(o.value) === r)) sp.add(new Option(r + '×', r)); sp.value = r; } $$('[data-ps]').forEach((x) => x.classList.toggle('on', Number(x.dataset.ps) === r)); sync(); } });
    const fs = () => this.qp.fs();
    $('#ed-fs').onclick = fs; $('#ed-fs2').onclick = fs;
    $$('[data-solo]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.solo); this.solo = this.solo === i ? null : i; $$('[data-solo]').forEach((x) => x.classList.toggle('on', Number(x.dataset.solo) === this.solo)); $$('.lane[data-lane]').forEach((l) => l.classList.toggle('dim', this.solo != null && Number(l.dataset.lane) !== this.solo)); applyVol(); }));
    $$('[data-mute]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.mute); this.muted[i] = !this.muted[i]; b.classList.toggle('on', this.muted[i]); b.innerHTML = this.muted[i] ? icon('i-mute') : icon('i-sound'); const row = b.closest('.lane'); if (row) row.classList.toggle('off', this.muted[i]); applyVol(); }));
    // tabs: one group of tools at a time
    // the rails: a tool opens its panel; the same tool again (or ✕) folds the panel away and the video gets the room
    const GR = this.groups(), grpOf = (k) => GR.find((g) => g.tabs.some(([q]) => q === k));
    const showPanel = (open) => { this.panel = open; $('#ed3').classList.toggle('nopanel', !open); this.paintTabs(); requestAnimationFrame(edFit); };
    $$('[data-tab]').forEach((b) => (b.onclick = () => { this.tab = b.dataset.tab; this.lastTab = { ...this.lastTab, [grpOf(this.tab).k]: this.tab }; showPanel(true); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }));
    $$('[data-grp]').forEach((b) => (b.onclick = () => {
      const g = GR.find((x) => x.k === b.dataset.grp); if (g === grpOf(this.tab) && this.panel !== false) return showPanel(false);
      const free = g.tabs.map(([k]) => k).filter((k) => !this.hideTab(k)), last = (this.lastTab || {})[g.k]; $(`[data-tab="${free.includes(last) ? last : free[0]}"]`).click();
    }));
    $('#ed-pclose').onclick = () => showPanel(false);
    $$('[data-ps]').forEach((b) => (b.onclick = () => { const sp = $('#ed-speed'); sp.value = b.dataset.ps; sp.dispatchEvent(new Event('change')); $$('[data-ps]').forEach((x) => x.classList.toggle('on', x === b)); }));
    // the shape of the picture is picked at the top; a vertical one gets its own settings next to the picture's
    $('#ed-orient').onchange = (e) => { const vm = $('#ed-vmode'); if (!vm) return; vm.value = e.target.value; vm.dispatchEvent(new Event('change')); if (!this.hideTab('vertical')) $('[data-tab="vertical"]').click(); };
    // drag a sound's block left / right to move it in time (double-click puts it back)
    const offLabel = (i) => { const o = this.offs[i] || 0, el = $(`[data-off="${i}"]`), ab = $(`[data-ab="${i}"]`); if (el) el.textContent = o ? `${o > 0 ? '+' : ''}${o.toFixed(2)}s` : ''; if (ab) { ab.style.left = (o / this.end0() * 100).toFixed(3) + '%'; ab.classList.toggle('moved', !!o); } };
    $$('.ablock:not(.fixed)').forEach((ab) => {
      const i = Number(ab.dataset.ab); offLabel(i);
      ab.onmousedown = (e) => {
        if (e.button !== 0) return; e.preventDefault();
        const w = ab.parentElement.getBoundingClientRect().width, x0 = e.clientX, o0 = this.offs[i] || 0, D = this.end0(), lim = Math.min(10, D / 2);
        const mv = (ev) => { let o = o0 + (ev.clientX - x0) / w * D; if (Math.abs(o) < 0.03) o = 0; this.offs[i] = Math.max(0, Math.min(lim, Math.round(o * 100) / 100)); /* never before the start of the video */ offLabel(i); sync(); };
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
    const pos = (e) => { const r = tl.getBoundingClientRect(); return this.ix(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * this.dk()); };
    let drag = null;
    // snap to the things that matter (cuts, markers, loud moments, the playhead) when within ~8 px
    const snap = (x, skipPh) => {
      const r = tl.getBoundingClientRect(), tol = 8 / Math.max(1, r.width) * this.dk();
      const pts = [0, this.end0(), ...this.cuts, ...(this.marks || []), ...(this.hl || []), ...(skipPh ? [] : [v.currentTime])];
      let best = x, d = tol; const cx = this.mx(x); for (const p of pts) { const dd = Math.abs(this.mx(p) - cx); if (dd < d) { d = dd; best = p; } }
      return best;
    };
    const sel = $('#ed-rmsel');
    const showSel = (a, b) => { sel.classList.remove('hidden'); sel.style.left = this.pcx(a); sel.style.width = ((this.mx(b) - this.mx(a)) / this.dk() * 100).toFixed(3) + '%'; sel.firstElementChild.textContent = '✂ ' + fmtTime(b - a); };
    tl.onmousedown = (e) => {
      if (e.button !== 0) return;
      // a part taken out: a click brings it back
      const gone = e.target.closest && e.target.closest('.seg.gone');
      if (gone && !this.rmMode) { this.restorePart(Number(gone.dataset.a)); return; }
      // the edge of a cut: drag it to fine-tune where the part starts or ends
      const edge = e.target.closest && e.target.closest('.cutl:not(.join)');
      if (edge) {
        const i = Number(edge.dataset.i), from = this.cuts[i]; this.snapshot();
        const lo = (this.cuts[i - 1] ?? 0) + 0.1, hi = (this.cuts[i + 1] ?? this.end0()) - 0.1;
        const mv = (ev) => { const x = Math.min(hi, Math.max(lo, snap(pos(ev), true))); this.removed = this.removed.map((r) => (r === this.cuts[i] ? x : r)); this.cuts[i] = x; if (this.selSeg === from) this.selSeg = x; v.currentTime = x; this.drawSegs(); this.updateTl(); };
        const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); if (this.cuts[i] === from) this.hist.pop(); this.drawSegs(); };
        window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up); return;
      }
      if (e.target.id === 'ed-hs') drag = 's'; else if (e.target.id === 'ed-he') drag = 'e';
      else if (this.rmMode) {
        // remove tool: drag over the part to take out — it goes as soon as you let go (Ctrl+Z brings it back)
        const a0 = snap(pos(e)); showSel(a0, a0);
        const mv = (ev) => { const x = snap(pos(ev)); showSel(Math.min(a0, x), Math.max(a0, x)); v.currentTime = x; };
        const up = (ev) => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); sel.classList.add('hidden'); const x = snap(pos(ev)); this.removeRange(Math.min(a0, x), Math.max(a0, x)); };
        window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up); return;
      } else { drag = 'p'; const x = pos(e); v.currentTime = x; const sg = this.segs().find((g) => x >= g.a && x < g.b); this.selSeg = this.cuts.length && sg ? sg.a : null; this.drawSegs(); }
      const mv = (ev) => {
        const x = drag === 'p' ? pos(ev) : snap(pos(ev), true);
        if (drag === 's') { this.start = Math.min(x, this.end - 0.1); v.currentTime = this.start; }
        else if (drag === 'e') { this.end = Math.max(x, this.start + 0.1); v.currentTime = this.end; }
        else v.currentTime = x;
        this.updateTl();
      };
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); drag = null; };
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    };
    tl.onmousemove = (e) => { tl.classList.toggle('rm', this.rmMode); };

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
      else if (k === 's' || k === 'S') $('#ed-split').click();
      else if (k === 'x' || k === 'X') $('#ed-rmtool').click();
      else if (k === 'j' || k === 'J') step(-5); else if (k === 'l' || k === 'L') step(5); else if (k === 'k' || k === 'K') toggle();
      else if (((k === 'y' || k === 'Y') && (e.ctrlKey || e.metaKey)) || ((k === 'z' || k === 'Z') && (e.ctrlKey || e.metaKey) && e.shiftKey)) { e.preventDefault(); $('#ed-redo').click(); }
      else if (k === 'Escape' && this.rmMode) $('#ed-rmtool').click();
      else if (k === 'Delete' || k === 'Backspace') { if (EdLayers.del(this)) return; if (!$('#ed-del').disabled) $('#ed-del').click(); }
      else if (k === 't' || k === 'T') { e.preventDefault(); EdLayers.addOv(this, { kind: 'text', text: '' }); }
      else if ((k === 'z' || k === 'Z') && (e.ctrlKey || e.metaKey) && !e.shiftKey) { e.preventDefault(); $('#ed-undo').click(); }
      else if (k === 'c' || k === 'C') $('#ed-cropbtn').click();
      else if ((k === 'Escape' || k === 'Enter') && this.cropEdit) { e.preventDefault(); $('#ed-cropbtn').click(); }
    };

    $('#ed-mark').onclick = () => { const x = +v.currentTime.toFixed(2); if (!this.marks.some((m) => Math.abs(m - x) < 0.3)) { this.marks.push(x); this.marks.sort((a, b) => a - b); call('lib:markers', this.clip.name, this.marks).catch(() => {}); } this.drawMarks(); };
    $('#ed-dc').onclick = (e) => this.discord(e.currentTarget);
    $('#ed-gif').onclick = (e) => this.gif(e.currentTarget);
    this.drawMarks(); this.drawRuler();
    // timeline like a pro editor: the wheel scrolls the page; Ctrl/Alt + wheel zooms smoothly around the mouse;
    // Shift + wheel (or a sideways swipe) moves along the timeline. The frames are redrawn sharp at every zoom.
    const tlw = $('#ed-tlw'); this.zoomT = this.zoom || 1;
    tlw.onwheel = (e) => {
      if (e.ctrlKey || e.altKey) { e.preventDefault(); this.zoomTo((this.zoomT || this.zoom || 1) * Math.exp(-e.deltaY * (e.deltaMode ? 0.06 : 0.0022)), e.clientX); return; }
      if ((e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) && (this.zoom || 1) > 1) { e.preventDefault(); tlw.scrollLeft += (e.shiftKey ? e.deltaY : e.deltaX); }
    };
    $('#ed-zr').oninput = (e) => this.zoomTo(Math.pow(40, Number(e.target.value)), null, true);
    $$('[data-zm]').forEach((b) => (b.onclick = () => { const z = this.zoomT || this.zoom || 1; this.zoomTo(b.dataset.zm === 'fit' ? 1 : z * (b.dataset.zm === '+' ? 1.5 : 1 / 1.5), null); }));
    if (this._ro) this._ro.disconnect();
    this._ro = new ResizeObserver(() => { this.drawStrip(); this.drawRuler(); }); this._ro.observe(tlw);
    if (this.strip) this.drawStrip();
    $('#ed-save').onclick = (e) => this.saveMenu(e.currentTarget);
    $('#ed-share').onclick = () => openShare(this.clip);
    $('#ed-style').onclick = () => EdStyle.open();
    $('#ed-cmp').onclick = () => this.compressDialog();
    $('#ed-reveal').onclick = () => call('lib:reveal', this.clip.file);
    $('#ed-rename').onclick = () => this.renameDialog();
    $('#ed-back').onclick = () => { this.pause(); go(S.prevView && !['editor'].includes(S.prevView) ? S.prevView : 'library'); };
    // cut the clip into parts at the playhead, take parts out, see the result before saving
    $('#ed-rmtool').onclick = () => { this.rmMode = !this.rmMode; $('#ed-rmtool').classList.toggle('on', this.rmMode); tl.classList.toggle('rm', this.rmMode); if (this.rmMode) flash(t('ed_rm_hint'), 3500); };
    $('#ed-split').onclick = () => { const x = +v.currentTime.toFixed(3), D = this.end0(); if (x < 0.05 || x > D - 0.05 || this.cuts.some((c) => Math.abs(c - x) < 0.05)) return; this.snapshot(); const parent = this.segs().find((g) => x > g.a && x < g.b); this.cuts.push(x); this.cuts.sort((a, b) => a - b); if (parent && parent.gone) this.removed.push(x); this.selSeg = x; this.drawSegs(); };
    $('#ed-del').onclick = () => { const a = this.selSeg; if (a === null || a === undefined) return; const was = this.removed.includes(a); if (was) return this.restorePart(a); if (this.segs().filter((g) => !g.gone).length <= 1) { flash(t('ed_keep_one'), 2500, { kind: 'err' }); return; } this.snapshot(); this.removed = [...this.removed, a]; this.drawSegs(); };
    $('#ed-undo').onclick = () => { const h = this.hist.pop(); if (!h) return; this.fut.push(this.state()); this.setState(h); };
    $('#ed-redo').onclick = () => { const h = this.fut.pop(); if (!h) return; this.hist.push(this.state()); this.setState(h); };
    // crop: draw the part of the picture to keep, right on the video
    $('#ed-cropbtn').onclick = () => { this.cropEdit = !this.cropEdit; if (this.cropEdit) { this._cropBefore = this.state(); if (!this.cropRect) this.cropRect = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }; } else { if (this.cropRect && this.cropRect.w >= 0.995 && this.cropRect.h >= 0.995) this.cropRect = null; if (this._cropBefore && JSON.stringify(this._cropBefore.cropRect) !== JSON.stringify(this.cropRect)) { this.hist.push(this._cropBefore); this.fut = []; } } this.applyCrop(); this.drawSegs(); };
    this.bindCrop(v);
    new ResizeObserver(() => { if (this.cropEdit) this.placeCrop(); this.placeFrames(); }).observe($('#ed-stage'));
    v.addEventListener('loadedmetadata', () => this.placeFrames());
    this.applyCrop(); this.drawSegs();
    this.updateTl();
  },

  // ---------------- the timeline after a cut: removed parts take no room on any lane (picture, sounds, text, ruler) ----------------
  goneSegs() { return this.segs().filter((g) => g.gone); },
  dk() { return Math.max(0.001, this.end0() - this.goneSegs().reduce((n, g) => n + (g.b - g.a), 0)); },
  /** clip time -> time on the joined timeline */
  mx(x) { let c = x; for (const g of this.goneSegs()) { if (x >= g.b) c -= g.b - g.a; else if (x > g.a) c -= x - g.a; } return Math.max(0, c); },
  /** time on the joined timeline -> clip time */
  ix(c) { let x = c; for (const g of this.goneSegs()) if (x >= g.a - 1e-6) x += g.b - g.a; return Math.min(this.end0(), x); },
  pcx(x) { return (this.mx(x) / this.dk() * 100).toFixed(3) + '%'; },
  // the removed parts, kept aside at the top of the editor: a click puts each back where it was
  drawBin() {
    const host = $('#ed-bin'); if (!host) return;
    const gone = this.goneSegs(), st = this.strip;
    host.classList.toggle('hidden', !gone.length);
    if (!gone.length) { host.innerHTML = ''; return; }
    const frame = (x) => { if (!st) return ''; const k = Math.min(st.n - 1, Math.floor(x / st.every)), c = k % st.cols, r = Math.floor(k / st.cols); return `background-image:url('${st.url}');background-size:${st.cols * 100}% ${st.rows * 100}%;background-position:${st.cols > 1 ? (c / (st.cols - 1)) * 100 : 0}% ${st.rows > 1 ? (r / (st.rows - 1)) * 100 : 0}%`; };
    host.innerHTML = `<span class="bin-h">${ED_ICONS.cut || '✂'}<b>${t('ed_bin')}</b><em class="num">${gone.length}</em></span><div class="bin-l">${gone.map((g) => `<button type="button" class="bin-i" data-bin="${g.a}" title="${t('ed_bin_back')}"><i style="${frame((g.a + g.b) / 2)}"></i><span class="num" dir="ltr">${fmtTime(g.a)}–${fmtTime(g.b)}</span><em class="num">${(g.b - g.a).toFixed(1)}s</em><u>↺</u></button>`).join('')}</div>`;
    $$('[data-bin]', host).forEach((b) => (b.onclick = () => { const a = Number(b.dataset.bin); this.restorePart(a); const v = $('#ed-video'); if (v) v.currentTime = a; flash(t('ed_bin_done'), 1800); }));
  },
  // ---------------- parts (cut points) ----------------
  segs() { const D = this.end0(), pts = [0, ...this.cuts.filter((c) => c > 0 && c < D), D]; const out = []; for (let i = 0; i < pts.length - 1; i++) out.push({ a: pts[i], b: pts[i + 1], gone: this.removed.includes(pts[i]) }); return out; },
  kept() { return this.segs().filter((g) => !g.gone).map((g) => [Math.max(g.a, this.start), Math.min(g.b, this.end)]).filter(([a, b]) => b - a > 0.04); },
  firstKept() { const k = this.kept(); return k.length ? k[0][0] : this.start; },
  // history: every change to the parts (cut, take out, bring back, move an edge, crop) can be undone and redone
  state() { return { cuts: [...this.cuts], removed: [...this.removed], cropRect: this.cropRect ? { ...this.cropRect } : null }; },
  setState(h) { this.cuts = [...h.cuts]; this.removed = [...h.removed]; this.cropRect = h.cropRect; this.selSeg = null; this.applyCrop(); this.drawSegs(); this.updateTl(); },
  snapshot() { this.hist.push(this.state()); if (this.hist.length > 200) this.hist.shift(); this.fut = []; },
  // take out [a, b] in one go (the remove tool); cut points that end up between two kept parts are tidied away
  removeRange(a, b) {
    const D = this.end0(); a = Math.max(0, a); b = Math.min(D, b);
    if (b - a < 0.1) return;
    if (this.segs().filter((g) => !g.gone).reduce((t0, g) => t0 + Math.max(0, Math.min(g.b, D) - g.a) - Math.max(0, Math.min(g.b, b) - Math.max(g.a, a)), 0) < 0.2) { flash(t('ed_keep_one'), 2500, { kind: 'err' }); return; }
    this.snapshot();
    const near = (x) => this.cuts.find((c) => Math.abs(c - x) < 0.05);
    const parentA = this.segs().find((g) => a > g.a && a < g.b), parentB = this.segs().find((g) => b > g.a && b < g.b);
    if (a > 0.05 && !near(a)) { this.cuts.push(+a.toFixed(3)); if (parentA && parentA.gone) this.removed.push(+a.toFixed(3)); }
    if (b < D - 0.05 && !near(b)) { this.cuts.push(+b.toFixed(3)); if (parentB && parentB.gone) this.removed.push(+b.toFixed(3)); }
    this.cuts.sort((x, y) => x - y);
    const A = near(a) ?? 0, B = near(b) ?? D;
    for (const g of this.segs()) if (g.a >= A - 0.001 && g.b <= B + 0.001 && !this.removed.includes(g.a)) this.removed.push(g.a);
    this.tidy(); this.selSeg = null; this.drawSegs(); this.updateTl();
    const v = $('#ed-video'); if (v && v.currentTime >= A && v.currentTime < B) v.currentTime = Math.min(B, D - 0.01);
    flash(`${t('ed_rm_done')} · ${fmtTime(B - A)} — Ctrl+Z`, 2500);
  },
  restorePart(a) { if (!this.removed.includes(a)) return; this.snapshot(); this.removed = this.removed.filter((r) => r !== a); this.tidy(); this.drawSegs(); this.updateTl(); },
  // a cut point between two kept parts (or two removed parts) does nothing: it goes
  tidy() {
    const D = this.end0();
    for (let again = true; again;) {
      again = false; const pts = [0, ...this.cuts, D];
      for (let i = 1; i < pts.length - 1; i++) {
        const left = this.removed.includes(pts[i - 1]), right = this.removed.includes(pts[i]);
        if (left === right) { this.cuts = this.cuts.filter((c) => c !== pts[i]); this.removed = this.removed.filter((r) => r !== pts[i]); again = true; break; }
      }
    }
    this.removed = this.removed.filter((r) => r === 0 || this.cuts.includes(r));
  },
  drawSegs() {
    const host = $('#ed-segs'); if (!host) return;
    const sg = this.segs(), wd = (g) => ((this.mx(g.b) - this.mx(g.a)) / this.dk() * 100).toFixed(3) + '%';
    const joinAt = (c) => sg.some((g) => g.gone && (Math.abs(g.a - c) < 1e-6 || Math.abs(g.b - c) < 1e-6));
    host.innerHTML = this.cuts.length || this.removed.length ? sg.filter((g) => !g.gone).map((g) => `<div class="seg ${this.selSeg === g.a ? 'sel' : ''}" data-a="${g.a}" style="left:${this.pcx(g.a)};width:${wd(g)}"></div>`).join('')
      + [...new Set(this.cuts.map((c) => this.mx(c).toFixed(3)))].map((cx) => { const i = this.cuts.findIndex((c) => this.mx(c).toFixed(3) === cx), c = this.cuts[i], j = joinAt(c); return `<i class="cutl ${j ? 'join' : ''}" data-i="${i}" style="left:${(Number(cx) / this.dk() * 100).toFixed(3)}%" title="${j ? t('ed_join_t') : t('ed_drag_edge')}">${j ? '<b>✂</b>' : ''}</i>`; }).join('') : '';
    const sel = sg.find((g) => g.a === this.selSeg), del = $('#ed-del');
    if (del) { del.disabled = !sel; $('#ed-del-l').textContent = sel && sel.gone ? t('ed_restore_part') : t('ed_del_part'); del.classList.toggle('on', !!(sel && sel.gone)); }
    const un = $('#ed-undo'); if (un) un.disabled = !this.hist.length;
    const rd = $('#ed-redo'); if (rd) rd.disabled = !(this.fut && this.fut.length);
    const cb = $('#ed-cropbtn'); if (cb) cb.classList.toggle('on', this.cropEdit || !!this.cropRect);
    const total = this.kept().reduce((t0, [a, b]) => t0 + (b - a), 0), l = $('#ed-l'); if (l && (this.cuts.length || this.removed.length)) l.textContent = fmtTime(total);
    const tt = $('#ed-tt'); if (tt) tt.textContent = '/ ' + fmtTime(this.dk());
    this.drawBin(); this.drawRuler(); this.drawStrip(); this.drawMarks(); this.drawWaves(); if (typeof EdLayers !== 'undefined') EdLayers.lanes(this);
  },

  // ---------------- crop ----------------
  applyCrop() {
    const v = $('#ed-video'), box = $('#ed-cropbox'); if (!v || !box) return;
    const r = this.cropRect;
    v.style.objectViewBox = r && !this.cropEdit ? `inset(${(r.y * 100).toFixed(3)}% ${((1 - r.x - r.w) * 100).toFixed(3)}% ${((1 - r.y - r.h) * 100).toFixed(3)}% ${(r.x * 100).toFixed(3)}%)` : '';
    box.classList.toggle('hidden', !this.cropEdit);
    $('#ed-stage').classList.toggle('cropping', this.cropEdit);
    if (this.cropEdit) this.placeCrop();
    this.placeFrames();
  },
  placeCrop() {
    const box = $('#ed-cropbox'), stage = $('#ed-stage'); if (!box || !stage || !this.cropRect) return;
    const vr = this.videoRect(), sb = stage.getBoundingClientRect(), r = this.cropRect;
    box.style.left = (vr.left - sb.left + r.x * vr.width) + 'px'; box.style.top = (vr.top - sb.top + r.y * vr.height) + 'px';
    box.style.width = (r.w * vr.width) + 'px'; box.style.height = (r.h * vr.height) + 'px';
    const W = this.info.width || 1920, H = this.info.height || 1080;
    $('#ed-cbsize').textContent = `${Math.round(r.w * W / 2) * 2}×${Math.round(r.h * H / 2) * 2}`;
  },
  /** drag one handle (or the whole box) of the crop rectangle */
  cropDrag(h, e) {
    const vr = this.videoRect(), r0 = { ...this.cropRect }, x0 = e.clientX, y0 = e.clientY, MIN = 0.08;
    const mv = (ev) => {
      const dx = (ev.clientX - x0) / vr.width, dy = (ev.clientY - y0) / vr.height; let { x, y, w, h: hh } = r0;
      if (h === 'move') { x = Math.min(1 - w, Math.max(0, x + dx)); y = Math.min(1 - hh, Math.max(0, y + dy)); }
      else {
        if (h.includes('w')) { const nx = Math.min(x + w - MIN, Math.max(0, x + dx)); w += x - nx; x = nx; }
        if (h.includes('e')) w = Math.min(1 - x, Math.max(MIN, w + dx));
        if (h.includes('n')) { const ny = Math.min(y + hh - MIN, Math.max(0, y + dy)); hh += y - ny; y = ny; }
        if (h.includes('s')) hh = Math.min(1 - y, Math.max(MIN, hh + dy));
      }
      this.cropRect = { x, y, w, h: hh }; this.placeCrop();
    };
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  },
  bindCrop(v) {
    const box = $('#ed-cropbox'); if (!box) return;
    box.onmousedown = (e) => {
      if (e.button !== 0 || e.target.closest('.cb-bar')) return; e.preventDefault(); e.stopPropagation();
      this.cropDrag(e.target.dataset.h || 'move', e);
    };
    // double-click: the whole picture again
    box.ondblclick = (e) => { if (e.target.closest('.cb-bar')) return; this.cropRect = { x: 0, y: 0, w: 1, h: 1 }; this.placeCrop(); };
    $$('[data-cb]', box).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); if (b.dataset.cb === 'reset') { this.cropRect = { x: 0, y: 0, w: 1, h: 1 }; this.placeCrop(); } else $('#ed-cropbtn').click(); }));
    // 1.3.8: landscape — handles on the picture's edges: drag one inwards to cut that side off (no button needed)
    const edges = $('#ed-edges');
    if (edges) edges.onmousedown = (e) => {
      const hd = e.target.dataset.e; if (e.button !== 0 || !hd) return; e.preventDefault(); e.stopPropagation(); v.pause();
      this._cropBefore = this.state(); if (!this.cropRect) this.cropRect = { x: 0, y: 0, w: 1, h: 1 };
      this.cropEdit = true; this.applyCrop(); this.drawSegs(); this.cropDrag(hd, e);
    };
    // 1.3.8: vertical — the 9:16 frame can be moved anywhere on the picture and made smaller (zoom in) from its corners
    const g = $('#ed-crop');
    if (g) g.onmousedown = (e) => {
      if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); v.pause();
      const sr = this.shownRect(), w0 = { ...this.vwin }, x0 = e.clientX, y0 = e.clientY, hd = e.target.dataset.vh || 'move', f0 = this.vframe();
      const mv = (ev) => {
        const dx = (ev.clientX - x0) / sr.width, dy = (ev.clientY - y0) / sr.height;
        if (hd === 'move') this.vwin = { ...w0, x: w0.x + dx, y: w0.y + dy };
        else { const sy = hd.includes('n') ? -1 : 1, sx = hd.includes('w') ? -1 : 1; const grow = Math.max(sy * dy, sx * dx * (f0.h / f0.w)); /* the frame keeps its shape */ this.vwin = { ...w0, h: Math.min(1, Math.max(0.3, w0.h + 2 * grow)) }; }
        this.placeFrames();
      };
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    };
    if (g) g.ondblclick = () => { this.vwin = { x: 0.5, y: 0.5, h: 1 }; this.placeFrames(); };
  },
  /** where the picture is on screen right now (the cut part, when a crop is applied) */
  shownRect() {
    const v = $('#ed-video'), b = v.getBoundingClientRect(), r = this.cropRect && !this.cropEdit ? this.cropRect : { x: 0, y: 0, w: 1, h: 1 };
    const vw = (v.videoWidth || 16) * r.w, vh = (v.videoHeight || 9) * r.h, k = Math.min(b.width / vw, b.height / vh);
    return { left: b.left + (b.width - vw * k) / 2, top: b.top + (b.height - vh * k) / 2, width: vw * k, height: vh * k, pw: vw, ph: vh };
  },
  /** the vertical frame as parts of the shown picture: { x, y, w, h } (top-left and size, 0–1); vwin is kept inside the picture */
  vframe() {
    const sr = this.shownRect(), A = this.vmode === 'cam' ? 1080 / 1280 : 9 / 16;
    let h = Math.min(1, Math.max(0.3, this.vwin.h || 1)), w = h * sr.ph * A / sr.pw;
    if (w > 1) { w = 1; h = sr.pw / (A * sr.ph); }
    const x = Math.min(1 - w / 2, Math.max(w / 2, this.vwin.x)), y = Math.min(1 - h / 2, Math.max(h / 2, this.vwin.y));
    this.vwin = { x, y, h };
    return { x: x - w / 2, y: y - h / 2, w, h };
  },
  placeFrames() {
    const stage = $('#ed-stage'), g = $('#ed-crop'), edges = $('#ed-edges'); if (!stage || !g) return;
    const sb = stage.getBoundingClientRect(), sr = this.shownRect();
    const showV = (this.vmode === 'center' || this.vmode === 'cam') && !this.cropEdit;
    g.classList.toggle('hidden', !showV);
    if (showV) { const f = this.vframe(); Object.assign(g.style, { left: (sr.left - sb.left + f.x * sr.width) + 'px', top: (sr.top - sb.top + f.y * sr.height) + 'px', width: (f.w * sr.width) + 'px', height: (f.h * sr.height) + 'px' }); }
    const showE = this.vmode === 'none' && !this.cropEdit;
    edges.classList.toggle('hidden', !showE);
    if (showE) Object.assign(edges.style, { left: (sr.left - sb.left) + 'px', top: (sr.top - sb.top) + 'px', width: sr.width + 'px', height: sr.height + 'px' });
  },

  // ---------------- tools: vertical, slow part, text, blur, captions ----------------
  bindTools(v) {
    $('#ed-vmode').onchange = (e) => { this.vmode = e.target.value; this.placeFrames(); EdVfx.drawTrack(this); $('#ed-camopts').classList.toggle('hidden', this.vmode !== 'cam'); const o = $('#ed-orient'); if (o) o.value = this.vmode; if (this.tab === 'vertical' && this.hideTab('vertical')) this.tab = 'gen'; this.paintTabs(); };
    $('#ed-camc').onchange = (e) => (this.camCorner = e.target.value);
    $('#ed-cams').onchange = (e) => (this.camSize = Number(e.target.value));
    const sel = () => ({ start: this.start, end: this.end });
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
    drawBlurs(); EdLayers.bind(this);

    // captions
    const drawCues = () => {
      $('#ed-cues').innerHTML = this.caps.map((c, i) => `<div class="cue"><span class="mono muted" style="cursor:pointer" data-cseek="${i}">${c.start.toFixed(1)}</span><input type="text" value="${esc(c.text)}" data-ci="${i}"><button class="btn sm" data-cdel="${i}">✕</button></div>`).join('');
      $$('[data-ci]').forEach((inp) => (inp.oninput = () => { this.caps[Number(inp.dataset.ci)].text = inp.value; EdCaps.frame(this, true); }));
      $$('[data-cdel]').forEach((b) => (b.onclick = () => { this.caps.splice(Number(b.dataset.cdel), 1); drawCues(); }));
      $$('[data-cseek]').forEach((b) => (b.onclick = () => { v.currentTime = this.caps[Number(b.dataset.cseek)].start; }));
      $('#ed-cburnl').classList.toggle('hidden', !this.caps.length);
    };
    $('#ed-cburn').onchange = (e) => { this.burnCaps = e.target.checked; EdCaps.frame(this, true); };
    $('#ed-clang').onchange = (e) => (this.capLang = e.target.value);
    $('#ed-cgo').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true;
      const st = await call('lib:whisper').catch(() => ({}));
      if (!st.cli) { $('#ed-cmsg').textContent = t('caps_nowhisper'); b.disabled = false; return; }
      $('#ed-cprog').classList.remove('hidden'); $('#ed-cmsg').textContent = st.model ? t('caps_working') : t('caps_dl');
      const off = window.smrh.on('progress', ({ kind, p }) => { if (kind !== 'captions' || !$('#ed-cprog')) return; $('#ed-cprog div').style.width = (p * 100).toFixed(1) + '%'; if (p >= 0.5) $('#ed-cmsg').textContent = t('caps_working'); });
      try {
        const tr = $('#ed-ctrack') ? Number($('#ed-ctrack').value) : 0;
        this.caps = await call('lib:captions', this.clip.file, { start: this.start, end: this.end, lang: this.capLang, track: tr, translate: !!this.capTr });
        $('#ed-cmsg').textContent = this.caps.length ? '' : t('caps_none'); drawCues();
      } catch (er) { $('#ed-cmsg').textContent = t('error') + ': ' + er.message.slice(0, 160); }
      off(); if ($('#ed-cprog')) $('#ed-cprog').classList.add('hidden'); b.disabled = false; EdCaps.frame(this, true);
    };
    drawCues(); EdCaps.bind(this);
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
    const pc = (x) => this.pcx(x), span = (a, b) => ((this.mx(b) - this.mx(a)) / this.dk() * 100).toFixed(3) + '%';
    $('#ed-sl').style.cssText = `left:0;width:${pc(this.start)}`;
    $('#ed-sr').style.cssText = `left:${pc(this.end)};right:0`;
    $('#ed-range').style.cssText = `left:${pc(this.start)};width:${span(this.start, this.end)}`;
    const sm = $('#ed-slowmark'); if (sm) { sm.classList.toggle('hidden', !this.slow); if (this.slow) sm.style.cssText = `left:${pc(this.slow.from)};width:${span(this.slow.from, this.slow.to)}`; }
    $$('.ed2-tl .ph2').forEach((x) => (x.style.left = pc(v.currentTime || 0)));
    $('#ed-hs').style.left = pc(this.start); $('#ed-he').style.left = pc(this.end); $('#ed-ph').style.left = pc(v.currentTime || 0);
    const tc = (x) => { const m = Math.floor(x / 60), s = (x % 60).toFixed(3).padStart(6, '0'); return `${m}:${s}`; };
    const fr = Math.round((v.currentTime || 0) * (this.info.fps || 60));
    $('#ed-tc').textContent = `${tc(v.currentTime || 0)}  ·  #${fr}`;
    $('#ed-s').textContent = tc(this.start); $('#ed-e').textContent = tc(this.end); $('#ed-l').textContent = tc(this.cuts.length ? this.kept().reduce((t0, [x, y]) => t0 + (y - x), 0) : this.end - this.start);
  },

  // each sound lane joins up like the picture: only its kept pieces, side by side
  drawWaves() {
    const gone = this.goneSegs(), D = this.end0(), K = this.dk();
    $$('.ablock[data-ab]').forEach((ab) => {
      const url = ab.dataset.wave; if (!url) return;
      if (!gone.length) { ab.innerHTML = `<i style="-webkit-mask-image:url('${url}')"></i><span data-off="${ab.dataset.ab}">${$('[data-off]', ab) ? $('[data-off]', ab).textContent : ''}</span>`; return; }
      const keep = this.segs().filter((g) => !g.gone), full = (D / K * 100).toFixed(4);
      ab.innerHTML = keep.map((g) => { const L = this.mx(g.a) / K * 100, W = (g.b - g.a) / K * 100; return `<i class="wp" style="left:${L.toFixed(4)}%;width:${W.toFixed(4)}%;-webkit-mask-image:url('${url}');-webkit-mask-size:${(full / W * 100).toFixed(4)}% 100%;-webkit-mask-position:${D - (g.b - g.a) > 1e-6 ? ((g.a / (D - (g.b - g.a))) * 100).toFixed(4) : 0}% 0"></i>`; }).join('') + `<span data-off="${ab.dataset.ab}"></span>`;
    });
  },

  progress(kindWanted, label) {
    const pr = $('#ed-prog'); pr.classList.remove('hidden'); $('#ed-msg').textContent = label;
    return window.smrh.on('progress', ({ kind, p }) => { if (kind === kindWanted) { pr.firstElementChild.style.width = (p * 100).toFixed(1) + '%'; $('#ed-msg').textContent = `${label} ${Math.round(p * 100)}%`; } });
  },

  saveMenu(btn) {
    document.querySelector('.ed-savemenu')?.remove();
    const m = document.createElement('div'); m.className = 'ed-savemenu';
    m.innerHTML = EdFx.presetChips(this) + `<button data-sm="new"><b>${t('save_new')}</b><span>${t('save_new_d')}</span></button><button data-sm="replace"><b>${t('save_replace')}</b><span>${t('save_replace_d')}</span></button>`;
    document.body.appendChild(m);
    const r = btn.getBoundingClientRect(); m.style.width = Math.max(r.width, 340) + 'px'; m.style.left = Math.min(r.left, innerWidth - Math.max(r.width, 340) - 8) + 'px';
    m.style.top = (r.top - m.offsetHeight - 8 > 8 ? r.top - m.offsetHeight - 8 : r.bottom + 8) + 'px';
    const close = (e) => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', close, true); } };
    setTimeout(() => document.addEventListener('mousedown', close, true));
    m.querySelectorAll('[data-pre]').forEach((b) => (b.onclick = () => { this.preset = b.dataset.pre; m.querySelectorAll('[data-pre]').forEach((x) => x.classList.toggle('on', x === b)); }));
    m.querySelectorAll('[data-sm]').forEach((b) => (b.onclick = () => { m.remove(); document.removeEventListener('mousedown', close, true); this.export(b.dataset.sm === 'replace'); }));
  },

  // the tools: what is added to the video on the first side, how the video itself looks on the other
  groups() {
    const caps = t('tab_caps');
    return [
      { k: 'text', side: 'l', ic: ED_ICONS.text, n: LL('نص وعناصر', 'Text & stickers'), tabs: [['ovl', LL('نص', 'Text')], ['elm', LL('عناصر', 'Stickers')]] },
      { k: 'sound', side: 'l', ic: VX_ICONS.snd, n: LL('الأصوات', 'Sound'), tabs: [['snd', LL('لوحة الأصوات', 'Sound board')], ['audio', LL('مستوى الصوت', 'Volume')]] },
      { k: 'caps', side: 'l', ic: ED_ICONS.caps, n: caps, tabs: [['caps', caps]] },
      { k: 'clips', side: 'l', ic: VX_ICONS.lib, n: LL('مقاطع', 'Clips'), tabs: [['lib', LL('أضف مقطعًا', 'Add a clip')], ['tr', LL('الانتقالات', 'Transitions')]] },
      { k: 'keys', side: 'r', ic: EdKeys.tab()[1], n: EdKeys.tab()[2], tabs: [['keys', EdKeys.tab()[2]]] },
      { k: 'pic', side: 'r', ic: ED_ICONS.gen, n: LL('الصورة', 'Picture'), tabs: [['gen', t('ed_general')], ['color', LL('الألوان', 'Colours')], ['vertical', LL('الطولي', 'Vertical')]] },
      { k: 'fx', side: 'r', ic: LK_ICONS.vfx, n: LL('المؤثرات', 'Effects'), tabs: [['fx', LL('لحظة', 'Moment')], ['filt', LL('الفلاتر', 'Filters')], ['vfx', LL('كل الفيديو', 'Whole clip')], ['anim', LL('بداية ونهاية', 'Start/end')]] },
      { k: 'share', side: 'r', ic: icon('i-share'), n: t('share'), tabs: [['out', t('share')]] },
    ];
  },
  /** tools that make no sense for this clip are not shown */
  hideTab(k) { return (k === 'keys' && !(this.keys || (this.clip && this.clip.keys))) || (k === 'vertical' && !/^(center|cam)$/.test(this.vmode)); },
  shapes() { return [['none', t('ed_land')], ['center', LL('طولي · قص', 'Vertical · crop')], ['blur', LL('طولي · خلفية ضبابية', 'Vertical · blurred sides')], ['cam', LL('طولي · الكاميرا فوق', 'Vertical · camera on top')]]; },
  /** which tool is open */
  paintTabs() {
    const g = this.groups().find((x) => x.tabs.some(([k]) => k === this.tab)), open = this.panel !== false; if (!g || !$('#ed3')) return;
    $$('[data-pane]').forEach((x) => x.classList.toggle('hidden', x.dataset.pane !== this.tab));
    $$('.ed3-sub [data-tab]').forEach((x) => { x.classList.toggle('on', x.dataset.tab === this.tab); x.classList.toggle('hidden', this.hideTab(x.dataset.tab)); });
    $$('[data-edsub]').forEach((x) => x.classList.toggle('hidden', x.dataset.edsub !== g.k));
    $$('[data-grp]').forEach((x) => { const q = this.groups().find((z) => z.k === x.dataset.grp); x.classList.toggle('on', open && q.k === g.k); x.classList.toggle('hidden', q.tabs.every(([k]) => this.hideTab(k))); });
    const ttl = $('#ed-ptitle'); if (ttl) ttl.textContent = g.n;
  },

  /** everything the export needs to know about this edit (also asked for clips that are not open: edstyle.js) */
  async exportOpts() {
    const volumes = this.vols.map((v, i) => (this.muted[i] ? 0 : v));
    const overlays = await EdLayers.forExport(this);
    const vertical = this.vmode === 'none' ? null : { mode: this.vmode, facecam: this.vmode === 'cam' ? { corner: this.camCorner, size: this.camSize } : null, win: this.vmode !== 'blur' ? this.vframe() : null, track: this.vmode !== 'blur' && this.vtrack ? this.vtrack : undefined };
    return { start: this.start, end: this.end, ranges: this.kept(), cropRect: this.cropRect && (this.cropRect.w < 0.995 || this.cropRect.h < 0.995) ? this.cropRect : null, volumes, offsets: this.offs, keepTracks: this.keepTracks, vertical, speed: this.speed, speeds: this.speeds.map((x) => ({ from: x.from, to: x.to, rate: x.rate, ramp: !!x.ramp })), ...EdFx.forExport(this),
      overlays, blurs: this.blurs.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, start: b.start, end: b.end })), captions: this.burnCaps ? this.caps : [], game: this.clip.game, look: EdLook.out(this), ...EdVfx.forExport(this), ...EdCaps.forExport(this), ...EdKeys.forExport(this), ...EdFx.preset(this, vertical) };
  },

  async export(replace = false) {
    this.pause();
    const btn = $('#ed-save'); btn.disabled = true;
    const ov = edRender(); // the render window: the logo working, then "Video ready!"
    const off = window.smrh.on('progress', ({ kind, p }) => { if (kind === 'export') ov.set(p); });
    try {
      const out = await call('lib:export', this.clip.file, await this.exportOpts());
      ov.set(1);
      if (replace) {
        ov.label(t('ed_rend_rep'));
        document.querySelectorAll('#view-editor video, #view-editor audio, .ed2 video, .ed2 audio').forEach((v) => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} });
        const done = await call('lib:replace', this.clip.file, out);
        await refreshClips(); ov.done(done);
      } else { await refreshClips(); ov.done(out); }
      if (window.rwSpin) rwSpin();
    } catch (e) { ov.fail(e.message.slice(0, 200)); }
    off(); btn.disabled = false;
  },

/** seconds ruler above the lanes (more ticks when zoomed in) */
  /** smooth zoom of the timeline toward z, keeping the time under the mouse (or the playhead) in place */
  zoomTo(z, clientX, instant) {
    const w = $('#ed-tlw'); if (!w) return;
    z = Math.max(1, Math.min(40, z)); this.zoomT = z;
    const tl = $('#ed-tl'), r = w.getBoundingClientRect(), v = $('#ed-video');
    const t0 = tl.getBoundingClientRect();
    // the point that stays still: under the mouse, else the playhead (if it is on screen), else the middle
    let ax = clientX;
    if (ax == null) { const px = t0.left + (v ? this.mx(v.currentTime) / this.dk() : 0) * t0.width; ax = px > r.left + 40 && px < r.right - 20 ? px : (Math.max(t0.left, r.left) + r.right) / 2; }
    const frac = Math.min(1, Math.max(0, (ax - t0.left) / t0.width));
    const apply = (zz) => {
      this.zoom = zz; w.style.setProperty('--z', zz);
      const t1 = tl.getBoundingClientRect();
      w.scrollLeft += (t1.left + frac * t1.width) - ax;
      const zl = $('#ed-zoom'); if (zl) zl.textContent = Math.round(zz * 100) + '%';
      const zr = $('#ed-zr'); if (zr && document.activeElement !== zr) zr.value = Math.log(zz) / Math.log(40);
      this.drawRuler(); this.drawStrip();
    };
    cancelAnimationFrame(this._zraf);
    if (instant) return apply(z);
    const tick = () => {
      const cur = this.zoom || 1, nz = cur + (this.zoomT - cur) * 0.28;
      if (Math.abs(nz - this.zoomT) < 0.002 * this.zoomT) return apply(this.zoomT);
      apply(nz); this._zraf = requestAnimationFrame(tick);
    };
    this._zraf = requestAnimationFrame(tick);
  },

  /** the video lane: real frames side by side (like a pro editor), each at its own size — never one stretched picture */
  drawStrip() {
    const host = $('#ed-fstrip'), st = this.strip; if (!host || !st) return;
    cancelAnimationFrame(this._sraf);
    this._sraf = requestAnimationFrame(() => {
      const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return;
      const tw = Math.round(H * 16 / 9), count = Math.ceil(W / tw), D = this.end0() || 1;
      let h = '';
      for (let i = 0; i < count; i++) {
        const tm = Math.min(D - 0.001, this.ix(((i + 0.5) * tw / W) * this.dk())), k = Math.min(st.n - 1, Math.floor(tm / st.every));
        const c = k % st.cols, r = Math.floor(k / st.cols);
        h += `<i style="left:${i * tw}px;width:${tw}px;background-position:${-c * tw}px ${-r * H}px"></i>`;
      }
      host.style.setProperty('--sheet', `url("${st.url}")`); host.style.setProperty('--sw', `${st.cols * tw}px`); host.style.setProperty('--sh', `${st.rows * H}px`);
      host.innerHTML = h;
    });
  },

  drawRuler() {
    const el = $('#ed-rul'); if (!el) return;
    const D = this.dk(), px = el.getBoundingClientRect().width || 800;
    const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300], step = steps.find((x) => px / (D / x) >= 70) || 600;
    let h = ''; for (let x = 0; x <= D + 0.001; x += step) h += `<span style="left:${(x / D * 100).toFixed(3)}%">${fmtTime(x)}</span>`;
    el.innerHTML = h;
  },

  /** markers (from the key during play, or added here) + loud moments found in the sound */
  drawMarks() {
    const host = $('#ed-marks'), row = $('#ed-moments'), v = $('#ed-video'); if (!host || !v) return;
    const D = this.end0(), pc = (x) => this.pcx(x), out = (x) => this.goneSegs().some((g) => x > g.a && x < g.b);
    const all = [...(this.marks || []).map((x) => ({ t: x, k: 'mk' })), ...(this.hl || []).filter((h) => !(this.marks || []).some((m) => Math.abs(m - h) < 2)).map((x) => ({ t: x, k: 'hl' }))].sort((a, b) => a.t - b.t);
    host.innerHTML = all.filter((m) => !out(m.t)).map((m) => `<button class="pin ${m.k}" style="left:${pc(m.t)}" data-t="${m.t}" title="${m.k === 'mk' ? t('mk_one') : t('hl_one')} · ${fmtTime(m.t)}"></button>`).join('');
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
      <button class="btn brass" id="cm-go">${t('do_compress')}</button>`);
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
    const m = modal(`<h2>${t('rename')}</h2><div class="spacer"></div><input type="text" id="rn" value="${esc(base)}" style="width:100%"><div class="spacer"></div><button class="btn brass" id="rn-ok">${t('ok')}</button>`);
    $('#rn-ok', m.el).onclick = async () => {
      this.pause();
      const out = await call('lib:rename', this.clip.file, $('#rn', m.el).value); m.close(); await refreshClips();
      const nc = S.clips.find((c) => c.file === out); if (nc) this.open(nc);
    };
  }
};

function trName(n) {
  const ar = S.settings.language === 'ar';
  return ({ 'Mix (all sounds)': ar ? 'كل الأصوات' : 'All sounds', 'Mix': ar ? 'كل الأصوات' : 'All sounds', 'Game & PC': ar ? 'اللعبة والجهاز' : 'Game & PC', 'Discord': 'Discord', 'Microphone': ar ? 'الميكروفون' : 'Microphone', 'Voice chat': ar ? 'المحادثة الصوتية' : 'Voice chat', 'Other sounds': ar ? 'اللعبة وباقي الأصوات' : 'Game & other sounds' })[n] || n;
}

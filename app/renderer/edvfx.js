// Qumrh 1.4.4 — the editor's left-hand panels that live next to the timeline: short effects at a time (VFX), transitions
// between the kept parts, sounds and music, and the library (clips to add after this one, your pictures).
/* global LookMath, EdLook, EdLayers, EdFx, LL, fxPlay */
const VX_ICONS = {
  lib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="3" y="13" width="8" height="7" rx="1.5"/><path d="M17 14v6M14 17h6" stroke-linecap="round"/></svg>',
  elm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><circle cx="8" cy="8" r="4.5"/><rect x="12.5" y="12.5" width="8" height="8" rx="1.5"/><path d="M15 3l3.5 6h-7z"/></svg>',
  tr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="2.5" y="6" width="8" height="12" rx="1.5"/><rect x="13.5" y="6" width="8" height="12" rx="1.5" stroke-dasharray="2.5 2"/><path d="M8 12h8M14 10l2 2-2 2" stroke-linecap="round"/></svg>',
  snd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
};
const VX_KINDS = [['shake', '〰', ['اهتزاز', 'Shake']], ['flash', '✦', ['وميض', 'Flash']], ['glitch', '▚', ['تشويش', 'Glitch']], ['bw', '◐', ['أبيض وأسود', 'Black & white']], ['blur', '◌', ['ضبابية', 'Blur']], ['invert', '◑', ['ألوان معكوسة', 'Invert']]];
const VX_TR_NAME = { none: ['بدون', 'Cut'], fade: ['تلاشي', 'Fade'], fadeblack: ['عبر الأسود', 'Through black'], fadewhite: ['عبر الأبيض', 'Through white'], dissolve: ['ذوبان', 'Dissolve'], slideleft: ['انزلاق يسار', 'Slide left'], slideright: ['انزلاق يمين', 'Slide right'], slideup: ['انزلاق لأعلى', 'Slide up'], wipeleft: ['مسح', 'Wipe'], circleopen: ['دائرة', 'Circle'], radial: ['دوران', 'Clock'], zoomin: ['تكبير', 'Zoom'], pixelize: ['بكسلة', 'Pixelate'], hblur: ['ضبابية', 'Blur'] };
const VX_SFX_NAME = { doum: ['دُم (طبلة)', 'Doum'], tek: ['تَك (طبلة)', 'Tek'], darbuka: ['إيقاع دربكة', 'Darbuka beat'], oud: ['نغمة عود', 'Oud pluck'], mizmar: ['مزمار', 'Mizmar'], trill: ['زغرودة', 'Trill'], boom: ['انفجار', 'Boom'], whoosh: ['هواء', 'Whoosh'], ding: ['رنّة', 'Ding'], horn: ['بوق', 'Horn'], pop: ['فرقعة', 'Pop'], laser: ['ليزر', 'Laser'], riser: ['تصاعد', 'Riser'], drop: ['هبوط', 'Drop'], coin: ['عملة', 'Coin'], click: ['نقرة', 'Click'], bell: ['جرس', 'Bell'], kick: ['طبلة', 'Kick'], fail: ['فشل', 'Fail'] };
const VX_SFX_IC = { doum: '🥁', tek: '🪘', darbuka: '🪘', oud: '🪕', mizmar: '🎶', trill: '🎉', boom: '💥', whoosh: '💨', ding: '🔔', horn: '📯', pop: '🫧', laser: '🔫', riser: '📈', drop: '⬇️', coin: '🪙', click: '🖱️', bell: '🛎️', kick: '🥁', fail: '🎺' };
const vxL = (p) => LL(p[0], p[1]);
let vxId = 0;

const EdVfx = {
  reset(ed) { ed.tfx = []; ed.trans = []; ed.music = []; ed.append = []; ed.appendTr = 'fade'; this.stopMusic(); },
  tabsLeft(ed) {
    return [['lib', VX_ICONS.lib, LL('المكتبة', 'Library')], ['ovl', ED_ICONS.text, LL('نص', 'Text')], ['elm', VX_ICONS.elm, LL('عناصر', 'Elements')], ['fx', ED_ICONS.fx, t('tab_fx')],
      ['tr', VX_ICONS.tr, LL('انتقالات', 'Transitions')], ['snd', VX_ICONS.snd, LL('أصوات', 'Audio')]];
  },
  panes(ed) {
    const p = (k, html) => `<div class="ed2-pane ${ed.tab === k ? '' : 'hidden'}" data-pane="${k}">${html}</div>`;
    return p('lib', '<div id="ed-lib"></div>') + p('elm', '<div id="ed-elm-side"></div>') + p('tr', '<div id="ed-trans"></div>') + p('snd', '<div id="ed-snd"></div>');
  },
  bind(ed) { this.drawTrack(ed); this.drawTfx(ed); this.drawTrans(ed); this.drawSnd(ed); this.drawLib(ed); const tb = $('[data-tab="tr"]'); if (tb && !tb._vx) { tb._vx = 1; tb.addEventListener('click', () => this.drawTrans(ed)); } },
  now() { const v = $('#ed-video'); return v ? v.currentTime || 0 : 0; },

  // ---------- vertical: the frame follows the action ----------
  drawTrack(ed) {
    const host = $('#ed-vtrackc'); if (!host) return;
    const on = !!(ed.vtrack && ed.vtrack.length), usable = ed.vmode === 'center' || ed.vmode === 'cam';
    host.innerHTML = `<h4>${LL('تتبّع تلقائي', 'Auto follow')}</h4>
      <p class="hint lk-hint">${LL('الإطار العمودي يتحرك وحده مع مكان الحركة في الفيديو (مثل الاشتباك أو اللاعب)، بدل أن يبقى ثابتًا في المنتصف.', 'The vertical frame moves by itself to where the action is (a fight, the player), instead of staying in the middle.')}</p>
      ${usable ? `<div class="ol-chips"><button type="button" class="ol-chip ${on ? '' : 'kf-add'}" id="vt-go">${on ? LL('أعد التحليل', 'Analyse again') : '◎ ' + LL('تتبّع الحركة', 'Follow the action')}</button>${on ? `<button type="button" class="ol-chip" id="vt-off">${LL('أوقف التتبّع', 'Stop following')}</button>` : ''}</div><div class="hint" id="vt-msg">${on ? LL('التتبّع يعمل — شغّل الفيديو لترى الإطار يتحرك.', 'Following — play the video to see the frame move.') : ''}</div>`
        : `<div class="hint">${LL(`اختر «${t('v_center')}» أو «${t('v_cam')}» أولًا.`, `Pick “${t('v_center')}” or “${t('v_cam')}” first.`)}</div>`}`;
    const go = $('#vt-go', host); if (go) go.onclick = async () => {
      go.disabled = true; $('#vt-msg', host).textContent = LL('جارٍ تحليل الحركة…', 'Looking for the action…');
      try { ed.vtrack = await call('ed:track', ed.clip.file, ed.start, ed.end); this.drawTrack(ed); }
      catch (e) { $('#vt-msg', host).textContent = t('error') + ': ' + e.message; go.disabled = false; }
    };
    const off = $('#vt-off', host); if (off) off.onclick = () => { ed.vtrack = null; this.drawTrack(ed); };
  },
  // ---------- short effects at a time ----------
  drawTfx(ed) {
    const host = $('#ed-tfx'); if (!host) return;
    const durs = [0.2, 0.4, 0.6, 1, 1.5, 2, 3, 5];
    host.innerHTML = `<div class="vx-add">${VX_KINDS.map(([k, ic, n]) => `<button type="button" class="fx-b" data-vx="${k}"><i>${ic}</i>${vxL(n)}</button>`).join('')}</div>
      <div class="hint" style="margin:6px 0 8px">${LL('يُضاف عند مكان المؤشر. غيّر المدة والقوة من القائمة.', 'Added at the playhead. Set its length and strength below.')}</div>
      ${ed.tfx.slice().sort((a, b) => a.from - b.from).map((x) => `<div class="vx-row k-${x.kind}">
        <button type="button" class="num fx-at" data-vxseek="${x.id}" dir="ltr">${fmtTime(x.from)}</button><b>${vxL(VX_KINDS.find((q) => q[0] === x.kind)[2])}</b><span class="grow"></span>
        <select data-vxdur="${x.id}" title="${LL('المدة', 'Length')}">${durs.map((d) => `<option value="${d}" ${Math.abs((x.to - x.from) - d) < 0.01 ? 'selected' : ''}>${d}${LL('ث', 's')}</option>`).join('')}</select>
        <input type="range" min="10" max="100" value="${Math.round(x.k * 100)}" data-vxk="${x.id}" title="${LL('القوة', 'Strength')}">
        <button type="button" class="fx-x" data-vxdel="${x.id}">✕</button></div>`).join('')}`;
    const find = (id) => ed.tfx.find((q) => q.id === Number(id));
    $$('[data-vx]', host).forEach((b) => (b.onclick = () => {
      const k = b.dataset.vx, a = +this.now().toFixed(3), d = k === 'flash' ? 0.4 : 1, D = ed.end0 ? ed.end0() : ed.end;
      ed.tfx.push({ id: ++vxId, kind: k, from: a, to: Math.min(D, a + d), k: 0.6 }); this.drawTfx(ed); EdLayers.lanes(ed);
      const v = $('#ed-video'); if (v && v.paused) { v.currentTime = Math.max(0, a - 0.3); v.play().catch(() => {}); }
    }));
    $$('[data-vxseek]', host).forEach((b) => (b.onclick = () => { const x = find(b.dataset.vxseek), v = $('#ed-video'); if (x && v) v.currentTime = Math.max(0, x.from - 0.4); }));
    $$('[data-vxdur]', host).forEach((s) => (s.onchange = () => { const x = find(s.dataset.vxdur); if (x) { x.to = x.from + Number(s.value); EdLayers.lanes(ed); } }));
    $$('[data-vxk]', host).forEach((r) => (r.oninput = () => { const x = find(r.dataset.vxk); if (x) x.k = Number(r.value) / 100; }));
    $$('[data-vxdel]', host).forEach((b) => (b.onclick = () => { ed.tfx = ed.tfx.filter((q) => q.id !== Number(b.dataset.vxdel)); this.drawTfx(ed); EdLayers.lanes(ed); }));
  },
  marks(ed, pc) {
    return (ed.tfx || []).map((x) => { const a = parseFloat(pc(x.from)), b = parseFloat(pc(x.to)); return `<i class="vxm k-${x.kind}" style="left:${a}%;width:${Math.max(0.4, b - a)}%" title="${esc(vxL(VX_KINDS.find((q) => q[0] === x.kind)[2]))}"></i>`; }).join('');
  },

  // ---------- transitions between the kept parts ----------
  joints(ed) { const k = ed.kept ? ed.kept() : []; return k.slice(1).map((r, i) => ({ i, at: k[i][1], next: r[0] })); },
  drawTrans(ed) {
    const host = $('#ed-trans'); if (!host) return;
    const J = this.joints(ed);
    if (!J.length) { host.innerHTML = `<div class="vx-empty"><i>${VX_ICONS.tr}</i><b>${LL('لا توجد أجزاء محذوفة بعد', 'No cuts yet')}</b><p>${LL('احذف جزءًا من الفيديو بأداة «احذف جزء» أسفل الفيديو، وستظهر هنا نقطة الوصل لتختار لها انتقالًا. لبداية ونهاية الفيديو استخدم لوحة «الحركة».', 'Remove a part with “Remove part” under the video and each join shows up here to get a transition. For the start and end of the video use the Animation panel.')}</p></div>`; return; }
    ed.trans = J.map((_, i) => ed.trans[i] || { type: 'none', d: 0.5 });
    host.innerHTML = J.map((j) => { const x = ed.trans[j.i]; return `<div class="ed3-card vx-tr">
      <h4><button type="button" class="num fx-at" data-trseek="${j.i}" dir="ltr">${fmtTime(j.at)}</button> ${LL('نقطة وصل', 'Join')} ${j.i + 1}</h4>
      <div class="vx-trg">${LookMath.TRANS.map((k) => `<button type="button" class="vx-t ${x.type === k ? 'on' : ''}" data-trset="${j.i}:${k}"><i class="vx-ti t-${k}"></i><span>${vxL(VX_TR_NAME[k])}</span></button>`).join('')}</div>
      ${x.type !== 'none' ? EdLook.slider('tr' + j.i, LL('المدة', 'Length'), 0.1, 2, 0.1, x.d, 's').replace(/data-elk(n?)=/g, 'data-trd$1=') : ''}</div>`; }).join('')
      + (J.length > 1 ? `<button class="btn sm ghost lk-reset" id="tr-all">${LL('طبّق الانتقال الأول على الكل', 'Use the first one everywhere')}</button>` : '');
    $$('[data-trset]', host).forEach((b) => (b.onclick = () => { const [i, k] = b.dataset.trset.split(':'); ed.trans[i] = { ...ed.trans[i], type: k }; this.drawTrans(ed); const v = $('#ed-video'); if (v && k !== 'none') { v.currentTime = Math.max(0, J[i].at - 1); v.play().catch(() => {}); } }));
    $$('[data-trd], [data-trdn]', host).forEach((r) => (r.oninput = r.onchange = () => { const i = Number((r.dataset.trd || r.dataset.trdn).slice(2)); ed.trans[i].d = Math.min(2, Math.max(0.1, Number(r.value) || 0.5)); $$(`[data-trd="tr${i}"], [data-trdn="tr${i}"]`, host).forEach((q) => (q.value = ed.trans[i].d)); }));
    $$('[data-trseek]', host).forEach((b) => (b.onclick = () => { const v = $('#ed-video'); if (v) { v.currentTime = Math.max(0, J[Number(b.dataset.trseek)].at - 1); v.play().catch(() => {}); } }));
    const all = $('#tr-all', host); if (all) all.onclick = () => { ed.trans = ed.trans.map(() => ({ ...ed.trans[0] })); this.drawTrans(ed); };
  },

  // ---------- sounds: effects made here + music from the PC ----------
  drawSnd(ed) {
    const host = $('#ed-snd'); if (!host) return;
    const arab = ['doum', 'tek', 'darbuka', 'oud', 'mizmar', 'trill'], sfxBtn = (k) => `<button type="button" data-sfx="${k}" title="${LL('اضغط للإضافة عند المؤشر · كليك يمين للاستماع', 'Click to add at the playhead · right-click to listen')}"><i>${VX_SFX_IC[k]}</i><span>${vxL(VX_SFX_NAME[k])}</span><em data-sfxp="${k}">▶</em></button>`;
    host.innerHTML = `<div class="ol-sec"><h4>${LL('أصوات عربية', 'Arabic sounds')}</h4><div class="vx-sfx">${arab.map(sfxBtn).join('')}</div></div>
      <div class="ol-sec"><h4>${LL('مؤثرات صوتية', 'Sound effects')}</h4><div class="vx-sfx">${Object.keys(LookMath.SFX).filter((k) => !arab.includes(k)).map((k) => `<button type="button" data-sfx="${k}" title="${LL('اضغط للإضافة عند المؤشر · كليك يمين للاستماع', 'Click to add at the playhead · right-click to listen')}"><i>${VX_SFX_IC[k]}</i><span>${vxL(VX_SFX_NAME[k])}</span><em data-sfxp="${k}">▶</em></button>`).join('')}</div>
      <div class="hint" style="margin:6px 0 0">${LL('الأصوات المضافة تظهر في لوحة المؤثرات وعلى الخط الزمني.', 'Added sounds show in the VFX panel and on the timeline.')}</div></div>
      <div class="ol-sec"><h4>${LL('موسيقى وأصوات من جهازك', 'Music & sounds from your PC')}</h4><button class="btn sm brass" id="snd-add" style="width:100%">${VX_ICONS.snd} ${LL('أضف ملف صوت', 'Add an audio file')}</button>
      ${ed.music.map((m) => `<div class="ed3-card vx-mu"><h4><span dir="auto" class="vx-mn">${esc(m.name)}</span><button type="button" class="fx-x" data-mudel="${m.id}">✕</button></h4>
        <div class="row" style="gap:6px;margin-bottom:6px"><button type="button" class="num fx-at" data-museek="${m.id}" dir="ltr">${fmtTime(m.at)}</button><button type="button" class="ol-chip" data-muhere="${m.id}">${LL('ابدأ من المؤشر', 'Start at playhead')}</button></div>
        ${[['vol', LL('مستوى الصوت', 'Volume'), 0, 200, 1, Math.round(m.vol * 100), '%'], ['off', LL('ابدأ من ثانية', 'Start from second'), 0, Math.max(1, Math.floor(m.len || 60)), 0.5, m.off, 's'], ['fin', LL('ظهور تدريجي', 'Fade in'), 0, 5, 0.1, m.fin, 's'], ['fout', LL('اختفاء تدريجي', 'Fade out'), 0, 5, 0.1, m.fout, 's']].map(([k, n, a, b, st, v, u]) => `<div class="lk-sl"><span>${n}</span><input type="range" min="${a}" max="${b}" step="${st}" value="${v}" data-mu="${m.id}:${k}"><em class="num" data-muv="${m.id}:${k}">${v}${u}</em></div>`).join('')}</div>`).join('')}
      <div class="hint" style="margin:6px 0 0">${LL('الموسيقى تستمر من مكانها حتى نهاية الفيديو، ولا تتأثر بالحذف أو تغيير السرعة.', 'Music plays from its place to the end, untouched by cuts or speed changes.')}</div></div>`;
    $$('[data-sfx]', host).forEach((b) => { b.onclick = (e) => { if (e.target.closest('[data-sfxp]')) { fxPlay(b.dataset.sfx); return; } EdFx.add(ed, b.dataset.sfx); }; b.oncontextmenu = (e) => { e.preventDefault(); fxPlay(b.dataset.sfx); }; });
    $('#snd-add').onclick = async () => { try { const r = await call('ed:pickAudio'); if (!r) return; ed.music.push({ id: ++vxId, ...r, at: +this.now().toFixed(2), vol: 0.8, off: 0, fin: 0, fout: 1 }); this.drawSnd(ed); } catch (e) { flash(t('error') + ': ' + e.message, 3000); } };
    const find = (id) => ed.music.find((q) => q.id === Number(id));
    $$('[data-mu]', host).forEach((r) => (r.oninput = () => { const [id, k] = r.dataset.mu.split(':'), m = find(id); if (!m) return; m[k] = k === 'vol' ? Number(r.value) / 100 : Number(r.value); const l = $(`[data-muv="${r.dataset.mu}"]`, host); if (l) l.textContent = r.value + (k === 'vol' ? '%' : 's'); if (k === 'off') this.stopMusic(); }));
    $$('[data-mudel]', host).forEach((b) => (b.onclick = () => { ed.music = ed.music.filter((q) => q.id !== Number(b.dataset.mudel)); this.stopMusic(); this.drawSnd(ed); }));
    $$('[data-muhere]', host).forEach((b) => (b.onclick = () => { const m = find(b.dataset.muhere); if (m) { m.at = +this.now().toFixed(2); this.stopMusic(); this.drawSnd(ed); } }));
    $$('[data-museek]', host).forEach((b) => (b.onclick = () => { const m = find(b.dataset.museek), v = $('#ed-video'); if (m && v) v.currentTime = m.at; }));
  },
  stopMusic() { for (const a of Object.values(this._aud || {})) { try { a.pause(); a.src = ''; } catch {} } this._aud = {}; },

  // ---------- library: clips to put after this one, your pictures ----------
  drawLib(ed) {
    const host = $('#ed-lib'); if (!host) return;
    const me = ed.clip && ed.clip.file, all = (S.clips || []).filter((c) => c.file !== me);
    const vids = all.filter((c) => c.type !== 'image').slice(0, ed.libMore ? 120 : 18), pics = all.filter((c) => c.type === 'image').slice(0, 24);
    const vert = ed.vmode && ed.vmode !== 'none';
    host.innerHTML = `<div class="ol-sec"><h4>${LL('أضف مقاطع بعد هذا المقطع', 'Add clips after this one')}</h4>
      ${vert ? `<div class="hint">${LL('غير متاح في الوضع العمودي.', 'Not available in vertical mode.')}</div>` : `
      <div class="vx-lib">${vids.map((c) => { const n = ed.append.indexOf(c.file); return `<button type="button" class="vx-clip ${n >= 0 ? 'on' : ''}" data-app="${esc(c.file)}" title="${esc(c.name)}">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" alt="" loading="lazy">` : '<span class="vx-noimg"></span>'}${n >= 0 ? `<em>${n + 1}</em>` : ''}<span class="num">${fmtTime(c.duration || 0)}</span></button>`; }).join('')}</div>
      ${!ed.libMore && all.filter((c) => c.type !== 'image').length > 18 ? `<button class="btn sm ghost" id="lib-more" style="width:100%;margin-top:6px">${LL('عرض المزيد', 'Show more')}</button>` : ''}
      ${ed.append.length ? `<label style="margin-top:10px;display:block">${LL('الانتقال بينها', 'Transition between them')}</label><div class="ol-chips">${[['fade', LL('تلاشي', 'Fade')], ['slide', LL('انزلاق', 'Slide')], ['zoom', LL('تكبير', 'Zoom')], ['black', LL('عبر الأسود', 'Through black')], ['none', LL('بدون', 'Cut')]].map(([k, n]) => `<button type="button" class="ol-chip ${ed.appendTr === k ? 'on' : ''}" data-apptr="${k}">${n}</button>`).join('')}</div>
        <div class="hint">${LL(`سيُضاف ${ed.append.length} مقطع بعد هذا المقطع عند الحفظ.`, `${ed.append.length} clip(s) will be added after this one when you save.`)}</div>` : `<div class="hint">${LL('اختر مقطعًا أو أكثر بالترتيب الذي تريده.', 'Pick one or more clips, in the order you want.')}</div>`}`}</div>
      <div class="ol-sec"><h4>${LL('صورك', 'Your pictures')}</h4>${pics.length ? `<div class="vx-lib">${pics.map((c) => `<button type="button" class="vx-clip" data-pic="${esc(c.file)}" title="${esc(c.name)}"><img src="${esc(c.thumbUrl || c.url)}" alt="" loading="lazy"></button>`).join('')}</div>` : `<div class="hint">${LL('لا توجد لقطات شاشة بعد.', 'No screenshots yet.')}</div>`}
        <button class="btn sm" id="lib-pc" style="width:100%;margin-top:8px">${icon('i-folder')} ${LL('صورة من جهازك', 'Picture from your PC')}</button></div>`;
    $$('[data-app]', host).forEach((b) => (b.onclick = () => { const f = b.dataset.app, i = ed.append.indexOf(f); if (i >= 0) ed.append.splice(i, 1); else if (ed.append.length < 10) ed.append.push(f); this.drawLib(ed); }));
    $$('[data-apptr]', host).forEach((b) => (b.onclick = () => { ed.appendTr = b.dataset.apptr; this.drawLib(ed); }));
    const more = $('#lib-more', host); if (more) more.onclick = () => { ed.libMore = true; this.drawLib(ed); };
    $$('[data-pic]', host).forEach((b) => (b.onclick = async () => { try { const r = await call('ed:readImage', b.dataset.pic); EdLayers.addOv(ed, { kind: 'image', src: r.src, text: r.name, size: 0.15, anim: 'fade' }); } catch (e) { flash(t('error') + ': ' + e.message, 3000); } }));
    $('#lib-pc', host).onclick = () => $('#ol-addimg')?.click();
  },

  // ---------- every frame: the join being played, the music in time with the picture ----------
  frame(ed, v) {
    const t0 = v.currentTime, playing = !v.paused, J = (ed.trans || []).length ? this.joints(ed) : [];
    const cv = $('#lk-trc');
    if (cv && J.length) {
      for (const j of J) {
        const x = ed.trans[j.i]; if (!x || x.type === 'none') continue;
        if (playing && t0 >= j.at - 0.3 && t0 <= j.at + 0.02) { this._snap = j.i; const w = v.videoWidth ? Math.min(960, v.videoWidth) : 640, h = Math.round(w * (v.videoHeight || 9) / (v.videoWidth || 16)); if (cv.width !== w) { cv.width = w; cv.height = h; } try { cv.getContext('2d').drawImage(v, 0, 0, w, h); } catch {} }
        if (playing && this._snap === j.i && this._lastT != null && this._lastT >= j.at - 0.35 && Math.abs(t0 - j.next) < 0.35) { this._tr = { type: x.type, d: Math.max(0.1, x.d || 0.5), t: performance.now() }; this._snap = null; }
      }
    }
    if (cv) {
      const tr = this._tr, p = tr ? (performance.now() - tr.t) / 1000 / tr.d : 1;
      if (!tr || p >= 1) { if (cv.style.opacity !== '0') { cv.style.cssText = 'opacity:0'; } this._tr = null; }
      else {
        let st = 'opacity:1;';
        switch (tr.type) {
          case 'fade': case 'dissolve': case 'pixelize': st = `opacity:${1 - p}`; break;
          case 'hblur': st = `opacity:${1 - p};filter:blur(${p * 20}px)`; break;
          case 'fadeblack': case 'fadewhite': st = p < 0.5 ? `opacity:1;filter:brightness(${tr.type === 'fadeblack' ? 1 - 2 * p : 1 + 6 * p})` : `opacity:${2 - 2 * p};filter:brightness(${tr.type === 'fadeblack' ? 0 : 4})`; break;
          case 'slideleft': st += `translate:${-p * 100}% 0`; break;
          case 'slideright': st += `translate:${p * 100}% 0`; break;
          case 'slideup': st += `translate:0 ${-p * 100}%`; break;
          case 'wipeleft': st += `clip-path:inset(0 ${p * 100}% 0 0)`; break;
          case 'circleopen': st += `-webkit-mask-image:radial-gradient(circle at center, transparent ${p * 75}%, #000 ${p * 75 + 0.5}%)`; break;
          case 'radial': st += `-webkit-mask-image:conic-gradient(transparent ${p * 360}deg, #000 0)`; break;
          case 'zoomin': st = `opacity:${1 - p};scale:${1 + p * 0.6}`; break;
          default: st = `opacity:${1 - p}`;
        }
        cv.style.cssText = st;
      }
    }
    this._lastT = t0;
    // vertical frame following the action
    if (ed.vtrack && ed.vtrack.length && (ed.vmode === 'center' || ed.vmode === 'cam') && ed.vwin) {
      const x = LookMath.kfAt(ed.vtrack, t0, 'x', 0.5), nx = Math.min(1 - ed.vwin.w, Math.max(0, x - ed.vwin.w / 2));
      if (Math.abs(nx - ed.vwin.x) > 0.0005) { ed.vwin.x = nx; if (ed.placeFrames) ed.placeFrames(); }
    }
    // music: each file from its place, in time with the picture
    this._aud = this._aud || {};
    for (const m of ed.music || []) {
      let a = this._aud[m.id]; if (!a) { a = new Audio(m.url); a.preload = 'auto'; this._aud[m.id] = a; }
      const want = t0 - m.at + (m.off || 0), inside = t0 >= m.at && want < (m.len || 1e9);
      if (!playing || !inside) { if (!a.paused) a.pause(); continue; }
      const fin = m.fin > 0 ? Math.min(1, (t0 - m.at) / m.fin) : 1, rest = (ed.end || v.duration) - t0, fout = m.fout > 0 ? Math.min(1, Math.max(0, rest / m.fout)) : 1;
      a.volume = Math.max(0, Math.min(1, (m.vol || 0) * fin * fout));
      if (a.paused) { a.currentTime = Math.max(0, want); a.play().catch(() => {}); } else if (Math.abs(a.currentTime - want) > 0.35) a.currentTime = Math.max(0, want);
    }
  },
  forExport(ed) {
    return {
      tfx: (ed.tfx || []).map((x) => ({ kind: x.kind, start: x.from, end: x.to, k: x.k })),
      trans: (ed.trans || []).map((x) => ({ type: x.type, d: x.d })),
      music: (ed.music || []).map((m) => ({ file: m.file, at: m.at, vol: m.vol, off: m.off, fin: m.fin, fout: m.fout, len: m.len })),
      append: ed.vmode && ed.vmode !== 'none' ? [] : (ed.append || []), appendTrans: ed.appendTr || 'fade',
    };
  },
};

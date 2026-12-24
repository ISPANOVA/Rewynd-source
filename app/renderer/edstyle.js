// Qumrh 1.4.7 — copy the style of one edit onto other clips: colours and effects, texts and stickers, sounds, levels, the
// vertical shape or crop, the keys' look. Paste it into the clip open in the editor, or apply it to several clips at once
// (each one is saved as a new video; the originals are not touched). What belongs to one moment of one clip is not copied:
// cuts, slow parts, freezes, camera motion and the words of the captions.
/* global S, $, $$, esc, LL, call, modal, flash, t, icon, fmtTime, Editor, EdLook, EdLayers, EdFx, EdVfx, EdCaps, EdKeys, EdSnd, LK_DEF, refreshClips */
const EdStyle = {
  copied: null,
  PARTS: () => [['look', LL('الألوان والفلاتر والمؤثرات', 'Colours, filters, effects')], ['text', LL('النصوص والملصقات', 'Texts and stickers')], ['snd', LL('الأصوات والموسيقى', 'Sounds and music')], ['lvl', LL('مستويات الصوت', 'Sound levels')], ['shape', LL('طولي أو قص الصورة', 'Vertical or crop')], ['caps', LL('شكل الترجمة', 'Caption look')], ['keys', LL('شكل الأزرار', 'Look of the keys')], ['after', LL('المقاطع المضافة في النهاية', 'Clips added at the end')]],
  /** the style of this edit; every part that was changed */
  take(ed) {
    const cp = (x) => JSON.parse(JSON.stringify(x)), L = cp(ed.look || LK_DEF()), D = LK_DEF(), au = {}, st = { from: ed.clip ? ed.clip.name.replace(/\.mp4$/i, '') : '', a: ed.start, b: ed.end, has: [] };
    if (L.tf) delete L.tf.kf; for (const k of ['au', 'vol', 'afin', 'afout']) { au[k] = L[k]; L[k] = D[k]; }
    if (JSON.stringify(L) !== JSON.stringify(D)) { st.look = L; st.has.push('look'); }
    if (ed.ovs.length) { st.ovs = cp(ed.ovs); st.has.push('text'); }
    if (ed.fx.sfx.length || ed.music.length) { st.sfx = cp(ed.fx.sfx); st.music = cp(ed.music); st.has.push('snd'); }
    const names = (ed.info && ed.info.tracks) || [], lv = names.map((n, i) => ({ n, v: ed.vols[i], m: !!ed.muted[i] }));
    if (['au', 'vol', 'afin', 'afout'].some((k) => JSON.stringify(au[k]) !== JSON.stringify(D[k])) || lv.some((x) => x.m || x.v !== 1)) { st.au = au; st.lv = lv; st.has.push('lvl'); }
    if ((ed.vmode && ed.vmode !== 'none') || (ed.cropRect && (ed.cropRect.w < 0.995 || ed.cropRect.h < 0.995)) || ed.speed !== 1) { st.shape = cp({ vmode: ed.vmode, vwin: ed.vwin, crop: ed.cropRect, cc: ed.camCorner, cs: ed.camSize, speed: ed.speed }); st.has.push('shape'); }
    if ((ed.caps || []).length || JSON.stringify(ed.capSt) !== '{"style":"yellow","pos":"bottom","size":1,"upper":false}') { st.capSt = cp(ed.capSt); st.has.push('caps'); }
    if (ed.keys) { st.kb = cp(ed.kb); st.has.push('keys'); }
    if ((ed.append || []).length) { st.append = [...ed.append]; st.appendTr = ed.appendTr; st.has.push('after'); }
    return st;
  },
  /** a time of the first clip in another one: what covered it all covers it all, what was near the end stays near the end */
  span(st, from, to, D) {
    const L = st.b - st.a, a = from - st.a, b = to - st.a; if (b <= 0 || a >= L) return null;
    if (a <= 0.3 && b >= L - 0.3) return [0, D];
    let r = a > L / 2 && L - b <= 1 ? [D - (L - a), D - (L - b)] : [a, b]; r = [Math.max(0, r[0]), Math.min(D, r[1])]; return r[1] - r[0] > 0.15 ? r : null;
  },
  point(st, at, D) { const L = st.b - st.a, a = at - st.a; if (a < 0 || a > L) return null; const x = a > L / 2 && L - a <= 3 ? D - (L - a) : a; return x >= 0 && x <= D - 0.05 ? x : null; },
  /** put these parts of the style on an edit (the one in the editor, or one made for a clip of the batch) */
  put(ed, st, parts) {
    const on = (k) => parts.includes(k) && st.has.includes(k), cp = (x) => JSON.parse(JSON.stringify(x)), D = ed.end0 ? ed.end0() : ed.info.duration, off = ed.start || 0, len = (ed.end || D) - off;
    if (on('look')) { const keep = {}; for (const k of ['au', 'vol', 'afin', 'afout']) keep[k] = ed.look[k]; ed.look = { ...cp(st.look), ...keep }; }
    if (on('lvl')) { for (const k of ['au', 'vol', 'afin', 'afout']) ed.look[k] = cp(st.au[k] === undefined ? null : st.au[k]) ?? LK_DEF()[k]; const names = ed.info.tracks || []; names.forEach((n, i) => { const x = st.lv.find((q) => q.n === n) || (i === 0 ? st.lv[0] : null); if (x) { ed.vols[i] = x.v; ed.muted[i] = x.m; } }); }
    if (on('text')) for (const o of cp(st.ovs)) { const s = this.span(st, o.from, o.to, len); if (!s) continue; const d = s[0] + off - o.from; ed.ovs.push({ ...o, id: ++EdLayers.uid, from: s[0] + off, to: s[1] + off, ...(o.kf ? { kf: o.kf.map((k) => ({ ...k, t: k.t + d })) } : {}) }); }
    if (on('snd')) { for (const x of cp(st.sfx)) { const p = this.point(st, x.at, len); if (p != null) ed.fx.sfx.push({ ...x, id: ++EdLayers.uid, at: +(p + off).toFixed(3) }); } for (const m of cp(st.music)) { const p = this.point(st, m.at, len); if (p != null) ed.music.push({ ...m, id: Date.now() + Math.random(), at: +(p + off).toFixed(2) }); } }
    if (on('shape')) { const q = cp(st.shape); ed.vmode = q.vmode === 'cam' && !(ed.clip && ed.clip.facecam) ? 'center' : q.vmode; ed.vwin = q.vwin; ed.cropRect = q.crop; ed.speed = q.speed || 1; if (!(ed.clip && ed.clip.facecam)) { ed.camCorner = q.cc; ed.camSize = q.cs; } }
    if (on('caps')) ed.capSt = cp(st.capSt);
    if (on('keys')) ed.kb = { ...ed.kb, ...cp(st.kb) };
    if (on('after')) { ed.append = st.append.filter((f) => f !== (ed.clip && ed.clip.file)); ed.appendTr = st.appendTr; }
  },
  /** paste into the clip that is open: the whole editor is drawn again with it */
  paste(parts) {
    const ed = Editor, v = $('#ed-video'), at = v ? v.currentTime : 0; this.put(ed, this.copied, parts); ed._kst = null; ed.render(); const w = $('#ed-video'); if (w) w.addEventListener('loadedmetadata', () => { w.currentTime = at; }, { once: true });
    EdLayers.drawAll(ed); flash(LL('تم لصق الشكل', 'Style pasted'), 2200);
  },
  /** an edit made for a clip that is not open (only what the export asks for) */
  async make(clip, st, parts) {
    const inf = await call('lib:probe', clip.file); if (!inf || !(inf.duration > 0)) throw new Error(LL('تعذّر فتح المقطع', 'Could not open the clip'));
    const ed = Object.create(Editor), n = (inf.tracks || []).length, W = inf.width || 1920, H = inf.height || 1080;
    Object.assign(ed, { clip, info: { ...inf, trackFiles: [] }, start: 0, end: inf.duration, speed: 1, vols: Array(n).fill(1), muted: Array(n).fill(false), offs: Array(n).fill(0), keepTracks: true, cuts: [], removed: [], speeds: [], ovs: [], blurs: [], texts: [], caps: [], burnCaps: false, vtrack: null, preset: 'orig', cropRect: null, cropEdit: false, vmode: 'none', vwin: { x: 0.5, y: 0.5, h: 1 }, camCorner: (clip.facecam && clip.facecam.corner) || 'br', camSize: (clip.facecam && clip.facecam.size) || 24 });
    ed.fx = { punches: [], freezes: [], sfx: [] }; ed.look = LK_DEF(); ed.tfx = []; ed.trans = []; ed.music = []; ed.append = []; ed.appendTr = 'fade'; ed.capSt = { ...Editor.capSt }; ed.kb = { ...Editor.kb }; ed.keys = null; ed._kst = null;
    ed.shownRect = function () { const r = this.cropRect || { w: 1, h: 1 }; return { left: 0, top: 0, width: W * r.w, height: H * r.h, pw: W * r.w, ph: H * r.h }; };
    if (clip.keys && parts.includes('keys') && st.has.includes('keys')) ed.keys = await call('lib:keys', clip.name).catch(() => null);
    this.put(ed, st, parts); return ed;
  },

  open() {
    const ed = Editor; if (!ed.clip || !ed.info) return; ed.pause();
    const mine = this.take(ed), cp = this.copied && this.copied.from !== mine.from ? this.copied : null, P = this.PARTS(), use = new Set(mine.has), pick = [];
    const vids = (S.clips || []).filter((c) => c.type !== 'image' && c.file !== ed.clip.file), chips = (has, id) => P.filter(([k]) => has.includes(k)).map(([k, n]) => `<label class="es-p"><input type="checkbox" data-${id}="${k}" checked><span>${n}</span></label>`).join('');
    const m = modal(`<div class="es"><h2>${LL('نسخ شكل التعديل', 'Copy the edit’s style')}</h2><p class="hint">${LL('خذ شكل هذا التعديل وضعه على فيديوهات أخرى. القص والسرعة والتجميد ونص الترجمة لا تُنسخ، لأنها تخص لحظات هذا المقطع.', 'Take the style of this edit and put it on other videos. Cuts, slow parts, freezes and the words of the captions are not copied: they belong to this clip’s own moments.')}</p>
      ${cp ? `<div class="es-c got"><h4>${LL('لديك شكل منسوخ من', 'You have a style copied from')} <b dir="auto">${esc(cp.from)}</b></h4><div class="es-ps">${chips(cp.has, 'got')}</div><button class="btn brass" id="es-paste">${LL('الصقه على هذا المقطع', 'Paste it on this clip')}</button></div>` : ''}
      ${mine.has.length ? `<div class="es-c"><h4>${LL('ما الذي تريد نسخه من هذا المقطع؟', 'What to copy from this clip?')}</h4><div class="es-ps">${chips(mine.has, 'mine')}</div>
        <button class="btn" id="es-copy">${icon('i-copy')} ${LL('انسخ، ثم افتح مقطعًا آخر والصقه', 'Copy, then open another clip and paste it')}</button></div>
      <div class="es-c"><h4>${LL('أو طبّقه الآن على عدة مقاطع', 'Or apply it now to several clips')} <em class="num" id="es-n"></em></h4><p class="hint" style="margin:0 0 8px">${LL('يُحفظ كل مقطع كفيديو جديد، والأصل لا يتغيّر. حتى 20 مقطعًا في المرة.', 'Each clip is saved as a new video and the original is not changed. Up to 20 at a time.')}</p>
        <div class="vx-lib es-l">${vids.slice(0, 60).map((c) => `<button type="button" class="vx-clip" data-es="${esc(c.file)}" title="${esc(c.name)}">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" alt="" loading="lazy">` : '<span class="vx-noimg"></span>'}<span class="num">${fmtTime(c.duration || 0)}</span></button>`).join('') || `<p class="hint">${LL('لا توجد مقاطع أخرى.', 'No other clips.')}</p>`}</div>
        <button class="btn brass" id="es-go" disabled>${LL('اختر مقاطع', 'Pick clips')}</button></div>`
      : `<div class="es-c"><p class="hint" style="margin:0">${LL('لم تعدّل شيئًا يمكن نسخه بعد. غيّر الألوان أو أضف نصًا أو صوتًا، ثم افتح هذه النافذة.', 'Nothing to copy yet. Change the colours, add a text or a sound, then open this window again.')}</p></div>`}</div>`);
    const el = m.el, chosen = (id) => $$(`[data-${id}]`, el).filter((x) => x.checked).map((x) => x.dataset[id]);
    const pb = $('#es-paste', el); if (pb) pb.onclick = () => { const k = chosen('got'); m.close(); if (k.length) this.paste(k); };
    const cb = $('#es-copy', el); if (cb) cb.onclick = () => { const k = chosen('mine'); if (!k.length) return; this.copied = { ...mine, has: k }; m.close(); flash(LL('نُسخ الشكل. افتح مقطعًا آخر في الإيديتور واضغط «الشكل».', 'Style copied. Open another clip in the editor and press “Style”.'), 4000); };
    const go = $('#es-go', el), say = () => { const n = pick.length; go.disabled = !n; go.textContent = n ? LL(n === 1 ? 'طبّقه على مقطع واحد' : n === 2 ? 'طبّقه على مقطعين' : n <= 10 ? `طبّقه على ${n} مقاطع` : `طبّقه على ${n} مقطعًا`, `Apply to ${n} clip${n === 1 ? '' : 's'}`) : LL('اختر مقاطع', 'Pick clips'); };
    $$('[data-es]', el).forEach((b) => (b.onclick = () => { const i = pick.indexOf(b.dataset.es); if (i >= 0) pick.splice(i, 1); else if (pick.length < 20) pick.push(b.dataset.es); b.classList.toggle('on', pick.includes(b.dataset.es)); say(); }));
    if (go) go.onclick = () => { const k = chosen('mine'); if (!k.length || !pick.length) return; m.close(); this.batch(pick.map((f) => vids.find((c) => c.file === f)).filter(Boolean), mine, k); };
  },
  /** one clip after the other (never two at once: the PC stays free for other things) */
  async batch(clips, st, parts) {
    let stop = false, done = 0; const bad = [], n = clips.length;
    const m = modal(`<div class="es"><h2>${LL('جاري تطبيق الشكل', 'Applying the style')}</h2><p class="es-now" dir="auto" id="eb-n"></p><div class="progress"><div id="eb-p"></div></div><p class="hint num" id="eb-c" dir="ltr"></p><div class="row" style="margin-top:14px"><button class="btn" id="eb-x">${LL('توقّف بعد المقطع الحالي', 'Stop after this clip')}</button></div></div>`, { locked: true });
    const bar = $('#eb-p', m.el), off = window.smrh.on('progress', ({ kind, p }) => { if (kind === 'export') bar.style.width = ((done + bad.length + p) / n * 100).toFixed(1) + '%'; });
    $('#eb-x', m.el).onclick = (e) => { stop = true; e.target.disabled = true; };
    for (const c of clips) {
      if (stop) break; $('#eb-n', m.el).textContent = c.name.replace(/\.mp4$/i, ''); $('#eb-c', m.el).textContent = `${done + bad.length + 1} / ${n}`;
      try { const ed = await this.make(c, st, parts); await call('lib:export', c.file, await ed.exportOpts()); done++; } catch (e) { bad.push([c.name, String(e.message || e).slice(0, 120)]); }
      bar.style.width = ((done + bad.length) / n * 100).toFixed(1) + '%';
    }
    off(); await refreshClips();
    m.el.querySelector('.es').innerHTML = `<h2>${LL('انتهى', 'Done')}</h2><p>${LL(`حُفظ ${done} من ${n} في المكتبة.`, `${done} of ${n} saved to the library.`)}</p>${bad.length ? `<div class="es-bad">${bad.map(([a, b]) => `<div dir="auto"><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join('')}</div>` : ''}<div class="row" style="margin-top:14px"><button class="btn brass" id="eb-ok">${t('ok')}</button><button class="btn" id="eb-lib">${LL('افتح المكتبة', 'Open the library')}</button></div>`;
    $('#eb-ok', m.el).onclick = m.close; $('#eb-lib', m.el).onclick = () => { m.close(); go('library'); };
  },
};

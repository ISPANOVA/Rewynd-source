// Qumrh 1.4.4 — Settings → Per-game settings: a game can have its own quality, how much is kept and sound levels.
// They are used while that game is in front (main.js profileFor → recorder.setProfile); anything left on "Same as general"
// follows the general settings.
/* global LL, saveSettings, oneSection, renderSettings */
const PG = {
  async card() {
    const v = $('#view-settings'); if (!v || $('#pg-card', v)) return;
    v.insertAdjacentHTML('beforeend', `<div class="card" id="pg-card"><h2>${t('s_pergame')}</h2><div id="pg-body"><div class="gp-spin"></div></div></div>`);
    let games = []; try { games = (await call('games:detected')).filter((g) => g && g.game && g.exe); } catch {}
    this.games = games; this.draw();
  },
  list() { return Array.isArray(S.settings.gameProfiles) ? S.settings.gameProfiles.map((p) => ({ ...p })) : []; },
  async put(list) { await saveSettings({ gameProfiles: list }, true); this.draw(); flash(t('saved'), 900); },
  draw() {
    const box = $('#pg-body'); if (!box) return;
    const L = this.list(), have = new Set(L.map((p) => String(p.exe).toLowerCase())), add = (this.games || []).filter((g) => !have.has(String(g.exe).toLowerCase()));
    const same = LL('مثل الإعداد العام', 'Same as general');
    const sel = (i, k, opts, cur) => `<select data-pg="${i}:${k}"><option value="">${same}</option>${opts.map(([v, n]) => `<option value="${v}" ${String(cur ?? '') === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const vols = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((x) => [x, Math.round(x * 100) + '%']);
    box.innerHTML = `<p class="hint" style="margin:0 0 12px">${LL('عندما تكون اللعبة أمامك تُستخدم إعداداتها هنا وحدها. عند تغيّر الجودة أو المدة يبدأ الحفظ من جديد لتلك اللعبة.', 'While a game is in front, its settings here are used by themselves. When its quality or length differs, the replay starts again for that game.')}</p>
      <div class="pg-add"><select id="pg-new">${add.length ? add.map((g) => `<option value="${esc(g.exe)}">${esc(g.name || g.exe)}</option>`).join('') : `<option value="">${LL('لم تُكتشف ألعاب بعد', 'No games found yet')}</option>`}</select>
        <button class="btn sm brass" id="pg-addb" ${add.length ? '' : 'disabled'}>${icon('i-plus')} ${LL('أضف لعبة', 'Add a game')}</button></div>
      ${L.length ? L.map((p, i) => `<div class="pg-item ${p.on === false ? 'off' : ''}">
        <div class="pg-h"><b>${esc(p.name || p.exe)}</b><span class="muted mono">${esc(p.exe)}</span><span class="grow"></span>
          <label class="lk-sw"><span>${LL('مفعّل', 'On')}</span><input type="checkbox" data-pgon="${i}" ${p.on === false ? '' : 'checked'}><i></i></label>
          <button class="btn sm ghost" data-pgdel="${i}" title="${t('del')}">✕</button></div>
        <div class="pg-grid">
          <label>${t('s_buffer')}${sel(i, 'bufferSeconds', [30, 60, 120, 300, 600, 900, 1200, 1800, 3600].map((x) => [x, durTxt(x)]), p.bufferSeconds)}</label>
          <label>${t('s_fps')}${sel(i, 'fps', [30, 60, 120, 144].map((x) => [x, x]), p.fps)}</label>
          <label>${t('s_res')}${sel(i, 'resolution', [['native', t('native')], ['1440', '1440p'], ['1080', '1080p'], ['720', '720p']], p.resolution)}</label>
          <label>${t('s_bitrate')}${sel(i, 'bitrate', [6, 10, 16, 25, 40, 60].map((x) => [x, x + ' Mbps']), p.bitrate)}</label>
          <label>${t('s_vol_game')}${sel(i, 'gameVolume', vols, p.gameVolume)}</label>
          <label>${t('s_vol_mic')}${sel(i, 'micVolume', vols, p.micVolume)}</label>
          <label>${t('s_vol_voice')}${sel(i, 'voiceVolume', vols, p.voiceVolume)}</label>
        </div></div>`).join('') : `<div class="empty2 pg-none">${icon('i-pad')}<h3>${LL('لا توجد ألعاب لها إعدادات خاصة', 'No game has its own settings yet')}</h3><p>${LL('مثلًا: لعبة ثقيلة بجودة أخف، أو لعبة بالميكروفون مغلقًا. اختر اللعبة من الأعلى ثم اضغط «أضف لعبة».', 'For example, a heavy game in a lighter quality, or a game with the microphone off. Pick the game above, then press “Add a game”.')}</p></div>`}`;
    const ab = $('#pg-addb', box); if (ab) ab.onclick = () => { const exe = $('#pg-new', box).value; const g = (this.games || []).find((x) => x.exe === exe); if (!g) return; this.put([...this.list(), { exe: g.exe, name: g.name || g.exe, on: true }]); };
    $$('[data-pg]', box).forEach((s) => (s.onchange = () => { const [i, k] = s.dataset.pg.split(':'), L2 = this.list(); const val = s.value === '' ? undefined : (k === 'resolution' ? s.value : Number(s.value)); if (val === undefined) delete L2[i][k]; else L2[i][k] = val; this.put(L2); }));
    $$('[data-pgon]', box).forEach((c) => (c.onchange = () => { const L2 = this.list(); L2[Number(c.dataset.pgon)].on = c.checked; this.put(L2); }));
    $$('[data-pgdel]', box).forEach((b) => (b.onclick = () => { const L2 = this.list(); L2.splice(Number(b.dataset.pgdel), 1); this.put(L2); }));
  },
};
// added to the settings page each time it is drawn (as its 9th section)
const _renderSettings = renderSettings;
renderSettings = async function (...a) { const r = await _renderSettings.apply(this, a); await PG.card(); oneSection(); return r; };

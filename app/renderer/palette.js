// Ctrl+K: one box to reach anything — a page, an action (save a clip, screenshot, record…), a clip by name or game,
// a setting by what it is called. Arrow keys move, Enter goes, Esc closes.
'use strict';

const PAL = { open: false, sel: 0, items: [] };
const PT = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
const palNorm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

function palActions() {
  const s = S.settings || {}, st = S.status || {}, rec = !!(st.recording);
  const acts = (s.hotkeys || []).map((h) => ({ k: 'act', ic: 'i-rec', t: `${t('save_last')} ${durTxt(h.seconds)}`, hint: h.accel || '', run: () => call('rec:save', Number(h.seconds), h.monitor), off: !st.running }));
  acts.push(
    { k: 'act', ic: 'i-cam', t: PT('لقطة شاشة', 'Take a screenshot'), hint: s.screenshotHotkey || '', run: () => call('rec:screenshot').then(() => flash(t('saved'))) },
    { k: 'act', ic: 'i-full', t: PT('صوّر جزءًا من الشاشة', 'Capture part of the screen'), hint: s.regionHotkey || '', run: () => call('rec:region') },
    { k: 'act', ic: rec ? 'i-recstop' : 'i-rec', t: rec ? PT('أوقف التسجيل الطويل', 'Stop the long recording') : PT('ابدأ تسجيلًا طويلًا', 'Start a long recording'), hint: s.recordHotkey || '', run: () => call('rec:toggleRecord'), off: !st.running && !rec },
    { k: 'act', ic: st.running ? 'i-pause' : 'i-play', t: st.running ? PT('أوقف التسجيل في الخلفية', 'Pause instant replay') : PT('شغّل التسجيل في الخلفية', 'Start instant replay'), run: async () => { S.status = await call('rec:toggleBuffer').catch(() => S.status); renderStatus(); if (S.view === 'home') renderHome(); } },
    { k: 'act', ic: 'i-folder', t: PT('افتح مجلد اللقطات', 'Open the clips folder'), run: () => call('lib:openFolder') },
    { k: 'act', ic: 'i-up', t: PT('انشر لقطة', 'Post a clip'), run: () => { go('home'); setTimeout(() => { if (typeof cmPickClip === 'function') cmPickClip(); }, 250); } },
    { k: 'act', ic: 'i-refresh', t: PT('ابحث عن تحديث', 'Check for updates'), run: () => go('about') },
  );
  return acts;
}
function palPages() {
  const pages = [['home', 'i-home', t('nav_home')], ['library', 'i-lib', t('nav_library')], ['editor', 'i-edit', t('nav_editor')], ['hotkeys', 'i-key', t('nav_hotkeys')], ['voice', 'i-voice', t('nav_voice')], ['help', 'i-info', t('nav_help')], ['about', 'i-info', t('nav_about')]];
  if (!$('#nav-admin')?.hidden) pages.push(['admin', 'i-user', t('nav_admin')]);
  const out = pages.map(([v, ic, l]) => ({ k: 'page', ic, t: l, run: () => go(v) }));
  // every settings section by name
  for (const [k, l, ic] of SUB()) if (k.startsWith('set:')) out.push({ k: 'page', ic, t: `${t('nav_settings')} › ${l}`, run: () => { S.setQ = ''; S.sec = Number(k.slice(4)); go('settings'); } });
  return out;
}
// the settings rows already drawn in this window (Settings opened once): each one by its own title
function palSettings() {
  const v = $('#view-settings'); if (!v) return [];
  const out = [];
  $$(':scope > .card', v).forEach((card, sec) => $$('.setting', card).forEach((row) => {
    const b = $('.txt b', row); if (!b) return;
    const title = b.textContent.trim(), desc = ($('.txt span', row)?.textContent || '').trim();
    if (title) out.push({ k: 'set', ic: SET_ICON[sec] || 'i-gear', t: title, sub: desc, run: () => palGoRow(sec, title) });
  }));
  return out;
}
function palGoRow(sec, title) {
  S.setQ = ''; S.sec = sec; go('settings');
  let n = 0;
  const find = () => {
    const row = $$('#view-settings .setting').find((r) => ($('.txt b', r)?.textContent || '').trim() === title);
    if (!row) { if (n++ < 40) setTimeout(find, 60); return; }
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row.classList.remove('spot'); void row.offsetWidth; row.classList.add('spot');
  };
  setTimeout(find, 80);
}
function palClips() {
  return (S.clips || []).slice(0, 400).map((c) => ({ k: 'clip', ic: c.type === 'image' ? 'i-cam' : 'i-film', t: c.name.replace(/\.(mp4|png)$/i, ''), sub: `${c.game || ''} · ${dayLabel(c.created)}${c.duration ? ' · ' + fmtTime(c.duration) : ''}`, thumb: c.thumbUrl, run: () => (c.type === 'image' ? viewImage(c) : Editor.open(c)) }));
}

function palGames() {
  const seen = new Map(); for (const c of S.clips || []) if (c.game && c.game !== 'Desktop') seen.set(c.game, (seen.get(c.game) || 0) + 1);
  return [...seen].map(([g, n]) => ({ k: 'game', ic: 'i-pad', t: g, sub: `${n} ${PT('ملف', 'files')}`, run: () => { S.filter = g; go('library'); } }));
}
function palFind(q) {
  const n = palNorm(q.trim());
  const pages = palPages(), acts = palActions();
  if (!n) return [...acts.slice(0, 6), ...pages.slice(0, 7), ...palClips().slice(0, 5)];
  const words = n.split(/\s+/).filter(Boolean);
  const score = (it) => { const h = palNorm(it.t), all = h + ' ' + palNorm(it.sub || ''); if (!words.every((w) => all.includes(w))) return -1; return (h.startsWith(n) ? 6 : 0) + (h.includes(n) ? 3 : 0) + ({ act: 2, page: 2, game: 2, set: 1, clip: 0 }[it.k] || 0); };
  const hits = [...acts, ...pages, ...palGames(), ...palSettings(), ...palClips()].map((it) => [score(it), it]).filter(([sc]) => sc >= 0).sort((a, b) => b[0] - a[0]).slice(0, 40).map(([, it]) => it);
  // nothing found among what is on screen: look through every setting by its words
  hits.push({ k: 'more', ic: 'i-search', t: PT(`ابحث في الإعدادات عن «${q.trim()}»`, `Search settings for “${q.trim()}”`), run: () => { S.setQ = q.trim(); go('settings'); setTimeout(() => { const i = $('#set-q'); if (i) { i.value = S.setQ; setSearch(); } }, 150); } });
  return hits;
}

// players and games of the community, asked for a moment after the typing stops
let palSeq = 0, palT = 0;
function palOnline(v) {
  const my = ++palSeq; clearTimeout(palT); if (v.trim().length < 2) return;
  palT = setTimeout(async () => {
    const r = await call('cm:api', 'GET', '/api/s/search?q=' + encodeURIComponent(v.trim())).catch(() => null); if (!r || my !== palSeq || !PAL.open) return;
    const there = (f) => () => { go('home'); setTimeout(f, 200); };
    const add = [...(r.users || []).slice(0, 6).map((u) => ({ k: 'user', ic: 'i-user', t: u.name || u.handle, sub: '\u200e@' + u.handle, art: avatarHtml(u, 30), run: there(() => cmProfile(u.handle)) })),
      ...(r.games || []).slice(0, 4).map((g) => ({ k: 'cgame', ic: 'i-pad', t: g.name, art: gameArt(g, 'gi'), run: there(() => cmPickGame(g.name)) }))];
    if (!add.length) return;
    // under the best match and the pages, above the settings and clips; what is picked stays picked
    const at = PAL.items.findIndex((x, i) => i > 0 && /^(set|clip|more)$/.test(x.k)), was = PAL.items[PAL.sel], n = PAL.items[0].k === 'more' ? 0 : at < 0 ? PAL.items.length : at;
    PAL.items.splice(n, 0, ...add); PAL.sel = n === 0 ? 0 : Math.max(0, PAL.items.indexOf(was)); palDraw();
  }, 220);
}

const PAL_GROUP = { user: ['لاعبون', 'Players'], cgame: ['ألعاب المجتمع', 'Community games'], game: ['ألعابي', 'My games'], act: ['أوامر', 'Actions'], page: ['صفحات', 'Pages'], set: ['إعدادات', 'Settings'], clip: ['لقطات', 'Clips'], more: ['', ''] };
function palDraw() {
  const box = $('#pal'); if (!box) return;
  const list = $('.pal-l', box);
  let last = '', i = 0;
  list.innerHTML = PAL.items.map((it, k) => {
    const g = it.k !== last && PAL_GROUP[it.k][0] ? `<div class="pal-g">${PT(...PAL_GROUP[it.k])}</div>` : ''; last = it.k;
    const art = it.art ? `<i class="pal-ic pal-av">${it.art}</i>` : it.thumb ? `<i class="pal-th" style="background-image:url('${esc(it.thumb)}')"></i>` : `<i class="pal-ic">${icon(it.ic)}</i>`;
    return `${g}<button class="pal-it${k === PAL.sel ? ' on' : ''}${it.off ? ' off' : ''}" data-k="${k}">${art}<span class="pal-tx"><b dir="auto">${esc(it.t)}</b>${it.sub ? `<em dir="auto">${esc(it.sub)}</em>` : ''}</span>${it.hint ? `<kbd>${esc(it.hint)}</kbd>` : ''}</button>`;
  }).join('') || `<p class="pal-none">${PT('لا توجد نتائج', 'Nothing found')}</p>`;
  void i;
  $$('.pal-it', list).forEach((b) => { b.onmousemove = () => { const k = Number(b.dataset.k); if (k !== PAL.sel) { PAL.sel = k; $$('.pal-it', list).forEach((x) => x.classList.toggle('on', x === b)); } }; b.onclick = () => palRun(Number(b.dataset.k)); });
  $('.pal-it.on', list)?.scrollIntoView({ block: 'nearest' });
}
function palRun(k) {
  const it = PAL.items[k]; if (!it || it.off) return;
  palClose();
  try { const r = it.run(); if (r && r.catch) r.catch((e) => flash(friendly(e.message || e))); } catch (e) { flash(friendly(e.message || e)); }
}
function palClose() { const b = $('#pal'); if (!b) return; PAL.open = false; palSeq++; clearTimeout(palT); b.classList.add('out'); setTimeout(() => b.remove(), 160); }
async function palOpen() {
  if (PAL.open) return palClose();
  if (!S.settings || document.getElementById('gate')) return;
  PAL.open = true; PAL.sel = 0;
  if (!S.clips || !S.clips.length) S.clips = await call('lib:list').catch(() => S.clips || []);
  const b = document.createElement('div'); b.id = 'pal';
  b.innerHTML = `<div class="pal-box" role="dialog"><div class="pal-q">${icon('i-search')}<input type="text" dir="auto" autocomplete="off" spellcheck="false" placeholder="${esc(PT('ابحث عن لقطة، لاعب، لعبة، إعداد…', 'Find a clip, a player, a game, a setting…'))}"><kbd>Esc</kbd></div><div class="pal-l"></div>
    <div class="pal-f"><span><kbd>↑</kbd><kbd>↓</kbd> ${PT('تنقّل', 'move')}</span><span><kbd>Enter</kbd> ${PT('افتح', 'open')}</span><span class="grow"></span><span dir="ltr"><kbd>Ctrl</kbd><kbd>K</kbd></span></div></div>`;
  document.body.appendChild(b);
  const inp = $('input', b);
  const refresh = () => { PAL.items = palFind(inp.value); PAL.sel = 0; palDraw(); palOnline(inp.value); };
  inp.oninput = refresh;
  inp.onkeydown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); PAL.sel = Math.min(PAL.items.length - 1, PAL.sel + 1); palDraw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); PAL.sel = Math.max(0, PAL.sel - 1); palDraw(); }
    else if (e.key === 'Enter') { e.preventDefault(); palRun(PAL.sel); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); palClose(); }
  };
  b.addEventListener('pointerdown', (e) => { if (e.target === b) palClose(); });
  refresh(); inp.focus();
}
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.code === 'KeyK')) { e.preventDefault(); palOpen(); }
}, true);
document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('tb-find'); if (b) b.onclick = () => palOpen(); });
(() => { const b = document.getElementById('tb-find'); if (b) b.onclick = () => palOpen(); })();

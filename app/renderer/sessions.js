/* global S, t, call, esc, icon, modal, flash, $, $$, fmtTime, fmtSize, durTxt, refreshClips, viewClip, viewImage, cmPublish, go, renderLibrary, gameChipArt, gk */
// Qumrh 1.3.7 — the page of a play session (after a game closes), the list of sessions, and the monthly recap
const SL = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
const hm = (sec) => { sec = Math.max(0, Math.round(sec || 0)); const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return h ? SL(`${h}س ${m}د`, `${h}h ${m}m`) : SL(`${m || 1} د`, `${m || 1} min`); };
const whenTxt = (ts, o) => new Date(ts).toLocaleString(SL('ar-EG-u-nu-latn', 'en-GB'), o);
let SESS = [];
async function sessLoad() { SESS = await call('sessions:list').catch(() => []); return SESS; }
// the clips that belong to a session: saved from its start until a little after it closed (never into the next one)
function sessClips(s) {
  const i = SESS.findIndex((x) => x.id === s.id), next = i > 0 ? SESS[i - 1] : null;
  const to = Math.min(s.end + 120e3, next ? next.start : Infinity);
  return (S.clips || []).filter((c) => c.created >= s.start - 5000 && c.created <= to).sort((a, b) => a.created - b.created);
}
function sessArtBg(game) { const a = S.gameArt && S.gameArt.get(gk(game)); const u = a && (a.cover || a.cloud || a.icon); return u ? `style="--sbg:url('${esc(u)}')"` : ''; }

async function openSession(id) {
  await Promise.all([sessLoad(), refreshClips().catch(() => {})]);
  const s = SESS.find((x) => x.id === id) || SESS[0]; if (!s) return openSessions();
  const clips = sessClips(s), vids = clips.filter((c) => c.type === 'video');
  const size = clips.reduce((n, c) => n + (c.size || 0), 0);
  const m = modal(`<div class="ssp">
    <header class="ssp-hero" ${sessArtBg(s.game)}><div class="ssp-bg"></div>
      <div class="ssp-id">${gameChipArt(s.game).replace('gc-art', 'gc-art ssp-art')}<div><em>${SL('الجلسة', 'Session')} · ${esc(whenTxt(s.start, { weekday: 'long', day: 'numeric', month: 'long' }))}</em><h2 dir="auto">${esc(s.game)}</h2>
        <span class="num">${esc(whenTxt(s.start, { hour: 'numeric', minute: '2-digit' }))} ${SL('←', '→')} ${esc(whenTxt(s.end, { hour: 'numeric', minute: '2-digit' }))}</span></div></div>
      <div class="ssp-stats"><div><b class="num">${hm(s.played)}</b><span>${t('ss_played')}</span></div><div><b class="num">${clips.length}</b><span>${t('ss_clips')}</span></div>${s.kills ? `<div><b class="num">${s.kills}</b><span>${t('ss_kills')}</span></div>` : ''}${size ? `<div><b class="num">${fmtSize(size)}</b><span>${SL('المساحة', 'Size')}</span></div>` : ''}</div>
    </header>
    ${clips.length ? `<div class="ssp-grid">${clips.map((c, i) => `<button class="ssp-c" data-i="${i}" style="--d:${i * 40}ms">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" alt="" loading="lazy">` : ''}<span class="ssp-t num">${c.type === 'image' ? icon('i-cam') : fmtTime(c.duration)}</span><span class="ssp-at num">${esc(whenTxt(c.created, { hour: 'numeric', minute: '2-digit' }))}</span><i class="ssp-play">${icon('i-play')}</i></button>`).join('')}</div>`
      : `<div class="ssp-none">${t('ss_none')}</div>`}
    <footer class="row ssp-acts">${vids.length > 1 ? `<button class="btn" id="ss-mt">${icon('i-film')} ${t('ss_montage')}</button>` : ''}${vids.length && typeof cmPublish === 'function' ? `<button class="btn" id="ss-post">${icon('i-up')} ${t('ss_post')}</button>` : ''}<span class="grow"></span>
      <button class="btn ghost" id="ss-all">${icon('i-list')} ${t('ss_list')}</button>${clips.length ? `<button class="btn brass" id="ss-lib">${icon('i-lib')} ${t('ss_lib')}</button>` : ''}</footer></div>`);
  m.el.classList.add('ssp-modal');
  $$('.ssp-c', m.el).forEach((b) => (b.onclick = () => { const c = clips[Number(b.dataset.i)]; m.close(); if (c.type === 'image') viewImage(c); else viewClip(c); }));
  // hover: the clip plays silently in its square
  $$('.ssp-c', m.el).forEach((b) => { const c = clips[Number(b.dataset.i)]; if (c.type !== 'video') return; let v = null, tm = 0;
    b.onmouseenter = () => { tm = setTimeout(() => { v = document.createElement('video'); v.muted = true; v.loop = true; v.src = c.url; v.currentTime = Math.min(2, (c.duration || 4) / 4); b.appendChild(v); v.play().catch(() => {}); requestAnimationFrame(() => v && v.classList.add('on')); }, 300); };
    b.onmouseleave = () => { clearTimeout(tm); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); v = null; } }; });
  if ($('#ss-mt', m.el)) $('#ss-mt', m.el).onclick = () => { m.close(); S.selecting = true; S.delSel = null; S.picked = vids.map((c) => c.file); S.filter = 'all'; go('library'); };
  if ($('#ss-post', m.el)) $('#ss-post', m.el).onclick = () => { m.close(); cmPublish([...vids].sort((a, b) => b.duration - a.duration)[0]); };
  if ($('#ss-lib', m.el)) $('#ss-lib', m.el).onclick = () => { m.close(); S.filter = (S.clips || []).some((c) => c.game === s.game) ? s.game : 'all'; go('library'); };
  $('#ss-all', m.el).onclick = () => { m.close(); openSessions(); };
}

async function openSessions() {
  await Promise.all([sessLoad(), refreshClips().catch(() => {})]);
  const m = modal(`<div class="ssl"><h3>${t('ss_list')}</h3>
    ${SESS.length ? `<div class="ssl-list">${SESS.slice(0, 60).map((s) => { const n = sessClips(s).length; return `<button class="ssl-i" data-id="${esc(s.id)}">${gameChipArt(s.game)}<div><b dir="auto">${esc(s.game)}</b><span>${esc(whenTxt(s.start, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}</span></div><em class="num">${hm(s.played)}</em><em class="num ${n ? 'on' : ''}">${n} ${SL('لقطة', n === 1 ? 'clip' : 'clips')}</em></button>`; }).join('')}</div>` : `<p class="hint">${t('ss_list_e')}</p>`}</div>`);
  m.el.classList.add('ssl-modal');
  $$('.ssl-i', m.el).forEach((b) => (b.onclick = () => { m.close(); openSession(b.dataset.id); }));
}

// a session just ended while the app is open: a small card in the corner (the notification covers the other case)
function sessCard(s) {
  if (document.hidden) return;
  $$('.ss-card').forEach((x) => x.remove());
  setTimeout(async () => { // the "game closed" clip is registered a moment after
    await refreshClips().catch(() => {}); await sessLoad();
    const n = sessClips(s).length, el = document.createElement('div'); el.className = 'ss-card';
    el.innerHTML = `${gameChipArt(s.game)}<div><em>${t('ss_ended')}</em><b dir="auto">${esc(s.game)}</b><span class="num">${hm(s.played)} · ${n} ${SL(n === 1 ? 'لقطة' : n === 2 ? 'لقطتين' : n <= 10 ? 'لقطات' : 'لقطة', n === 1 ? 'clip' : 'clips')}${s.kills ? ` · ${s.kills} ${SL('قتلة', 'kills')}` : ''}</span></div><button class="btn sm brass">${t('ss_view')}</button><button class="ss-x" aria-label="✕">✕</button>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    const bye = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); };
    $('.btn', el).onclick = () => { bye(); openSession(s.id); }; $('.ss-x', el).onclick = bye; setTimeout(bye, 14000);
  }, 3500);
}
window.smrh.on('session-end', (s) => sessCard(s));
window.smrh.on('open-session', (id) => openSession(id));

// ---------------- the monthly recap ----------------
async function openRecap(ym) {
  await Promise.all([sessLoad(), refreshClips().catch(() => {})]);
  const now = new Date(); if (!ym) { ym = [now.getFullYear(), now.getMonth()]; if (now.getDate() <= 3) ym = [now.getFullYear(), now.getMonth() - 1]; } // the first days of a month: last month's recap
  const d0 = new Date(ym[0], ym[1], 1); ym = [d0.getFullYear(), d0.getMonth()];
  const from = d0.getTime(), to = new Date(ym[0], ym[1] + 1, 1).getTime();
  const mName = new Date(from).toLocaleString(SL('ar-EG-u-nu-latn', 'en-GB'), { month: 'long', year: 'numeric' });
  const clips = (S.clips || []).filter((c) => c.created >= from && c.created < to), vids = clips.filter((c) => c.type === 'video');
  const ses = SESS.filter((x) => x.start >= from && x.start < to);
  const played = ses.reduce((n, x) => n + (x.played || 0), 0), kills = ses.reduce((n, x) => n + (x.kills || 0), 0);
  const byGame = new Map(); for (const c of vids) if (c.game && c.game !== 'Desktop') byGame.set(c.game, (byGame.get(c.game) || 0) + 1);
  const pt = new Map(); for (const x of ses) pt.set(x.game, (pt.get(x.game) || 0) + (x.played || 0));
  const games = new Set([...byGame.keys(), ...pt.keys()]);
  const top = [...games].sort((a, b) => (byGame.get(b) || 0) - (byGame.get(a) || 0) || (pt.get(b) || 0) - (pt.get(a) || 0))[0] || '';
  const perDay = new Map(); for (const c of vids) { const d = new Date(c.created).getDate(); perDay.set(d, (perDay.get(d) || 0) + 1); }
  const busy = [...perDay.entries()].sort((a, b) => b[1] - a[1])[0];
  const longest = [...vids].sort((a, b) => b.duration - a.duration)[0];
  const days = new Set([...vids.map((c) => new Date(c.created).getDate()), ...ses.map((x) => new Date(x.start).getDate())]);
  let streak = 0, run = 0; for (let d = 1; d <= 31; d++) { if (days.has(d)) { run++; streak = Math.max(streak, run); } else run = 0; }
  const mosaic = [...vids].sort((a, b) => b.duration - a.duration).slice(0, 6).filter((c) => c.thumbUrl);
  const busyTxt = busy ? new Date(ym[0], ym[1], busy[0]).toLocaleDateString(SL('ar-EG-u-nu-latn', 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const isNow = ym[0] === now.getFullYear() && ym[1] === now.getMonth();
  const m = modal(`<div class="rcp">
    <div class="rcp-nav"><button class="btn sm ghost" id="rc-prev">${t('rc_prev')}</button><span class="grow"></span>${isNow ? '' : `<button class="btn sm ghost" id="rc-next">${t('rc_next')}</button>`}</div>
    <div class="rcp-card" id="rc-card" ${sessArtBg(top)}>
      <div class="rcp-mos">${mosaic.map((c) => `<i style="background-image:url('${esc(c.thumbUrl)}')"></i>`).join('')}</div><div class="rcp-sh"></div>
      <div class="rcp-in">
        <div class="rcp-brand"><svg viewBox="0 0 256 256"><use href="#reel"/></svg><b>Qumrh</b><span>${esc(t('rc_title').replace('{m}', mName))}</span></div>
        ${vids.length || ses.length ? `<div class="rcp-big"><b class="num">${vids.length}</b><span>${t('rc_clips')}</span></div>
        <div class="rcp-row"><div><b class="num">${played ? hm(played) : hm(vids.reduce((n, c) => n + (c.duration || 0), 0))}</b><span>${played ? t('rc_hours') : t('rc_rec')}</span></div><div><b class="num">${games.size}</b><span>${t('rc_games')}</span></div><div><b class="num">${streak}</b><span>${t('rc_streak')}</span></div></div>
        ${top ? `<div class="rcp-top">${gameChipArt(top)}<div><em>${t('rc_top')}</em><b dir="auto">${esc(top)}</b><span class="num">${byGame.get(top) || 0} ${t('rc_clips')}${pt.get(top) ? ' · ' + hm(pt.get(top)) : ''}</span></div></div>` : ''}
        <div class="rcp-facts">${busy ? `<div><em>${t('rc_day')}</em><b>${esc(busyTxt)}</b><span class="num">${busy[1]} ${t('rc_clips')}</span></div>` : ''}${longest ? `<div><em>${t('rc_long')}</em><b class="num">${fmtTime(longest.duration)}</b><span dir="auto">${esc(longest.game || '')}</span></div>` : ''}${kills ? `<div><em>${t('rc_kills')}</em><b class="num">${kills}</b><span>${SL('🎯', '🎯')}</span></div>` : ''}</div>`
        : `<div class="rcp-empty">${t('rc_empty')}</div>`}
        <div class="rcp-foot">qumrh.com</div>
      </div>
    </div>
    <div class="row" style="margin-top:14px"><span class="grow"></span><button class="btn ghost" data-close>${t('close')}</button>${vids.length ? `<button class="btn brass" id="rc-save">${icon('i-dl')} ${t('rc_save')}</button>` : ''}</div></div>`);
  m.el.classList.add('rcp-modal');
  $('#rc-prev', m.el).onclick = () => { m.close(); openRecap([ym[0], ym[1] - 1]); };
  if ($('#rc-next', m.el)) $('#rc-next', m.el).onclick = () => { m.close(); openRecap([ym[0], ym[1] + 1]); };
  if ($('#rc-save', m.el)) $('#rc-save', m.el).onclick = async () => {
    const card = $('#rc-card', m.el); card.scrollIntoView({ block: 'nearest' }); await new Promise((r) => setTimeout(r, 120));
    const r = card.getBoundingClientRect();
    try { const f = await call('app:capture', { x: r.left, y: r.top, w: r.width, h: r.height, name: `Qumrh recap ${ym[0]}-${String(ym[1] + 1).padStart(2, '0')}` }); flash(t('rc_saved'), 4000, { action: { label: t('reveal'), run: () => call('lib:reveal', f) } }); } catch (e) { flash(t('error') + ': ' + e.message, 4000); }
  };
}

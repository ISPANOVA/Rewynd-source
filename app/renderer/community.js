// Qumrh community: a feed of clips from people you follow and everyone, profiles, likes and comments.
// Sign in with Google or Discord (opens in the browser). All data goes through the main process (cm:* calls).
const CM = { me: null, tab: 'all', feed: [], profile: null, busy: false, ready: false, signing: false, view: 'feed' };
const cmT = (k) => t('cm_' + k);
const ago = (ms) => {
  const s = Math.max(1, Math.round((Date.now() - ms) / 1000)), ar = S.settings.language !== 'en';
  const u = s < 60 ? [s, ar ? 'ث' : 's'] : s < 3600 ? [Math.floor(s / 60), ar ? 'د' : 'm'] : s < 86400 ? [Math.floor(s / 3600), ar ? 'س' : 'h'] : s < 604800 ? [Math.floor(s / 86400), ar ? 'ي' : 'd'] : null;
  return u ? u[0] + u[1] : new Date(ms).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' });
};
const nfmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n || 0));
// the first letters of a name; whole characters only, and an emoji is not a letter
const initials = (n) => { const w = String(n || '?').trim().split(/\s+/), l = w.map((x) => (x.match(/[\p{L}\p{N}]/u) || [''])[0]).filter(Boolean); return (l.length ? l.slice(0, 2).join('') : [...w[0]][0] || '?').toUpperCase(); };
// avatar frames: opened by level or trophy, or given by the owner (the ring is drawn around the picture; it only moves on big pictures)
const FRAMES = { ember: { lv: 5 }, gold: { tr: 10 }, neon: { lv: 10 }, rewind: { tr: 50 }, aurora: { lv: 20 }, royal: { tr: 100 }, inferno: { lv: 35 }, legend: { tr: 500 }, staff: { team: 1 }, founder: { gift: 1 }, og: { gift: 1 } };
function avatarHtml(u, size = 40) {
  const st = `--sz:${size}px`;
  const inner = u && u.avatar ? `<span class="cm-av" style="${st}"><img data-n="${esc(initials(u.name || u.handle))}" src="${esc(u.avatar)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>`
    : `<span class="cm-av ph" style="${st}"><b>${esc(initials(u && (u.name || u.handle)))}</b></span>`;
  const f = u && u.frame && FRAMES[u.frame] ? u.frame : '';
  return f ? `<span class="av-fr fr-${f} ${size >= 56 ? 'big' : ''}" style="${st}">${inner}</span>` : inner;
}
// a picture that is gone from where it was: the letters stand in for it
document.addEventListener('error', (e) => {
  const i = e.target; if (!i || i.tagName !== 'IMG' || i.dataset.n == null || !i.parentElement) return;
  const x = document.createElement('b'); x.textContent = i.dataset.n; i.parentElement.classList.add('ph'); i.replaceWith(x);
}, true);
const REACT = { fire: '🔥', lol: '😂', wow: '😮', skull: '💀' };
// 1.3.11 the level badge: a ring in the colour of its tens (1–9 steel, 10s red … 90s pink) and a new shape every hundred
const LV_COL = ['#9aa3b2', '#ff5b3a', '#ff9b3a', '#ffc93c', '#8fe04a', '#2fd6b5', '#38c8ff', '#6f86ff', '#b06bff', '#ff4fb8'];
const lvCol = (lv) => LV_COL[Math.floor((lv % 100) / 10)];
const LV_SHAPE = [
  'M16 2.4a13.6 13.6 0 1 1 0 27.2a13.6 13.6 0 1 1 0-27.2z', // 1–99 a circle
  'M16 2.2 28 9.1v13.8L16 29.8 4 22.9V9.1z', // 100s a hexagon
  'M16 2.3 27.6 6.4v9.2c0 7-5 12-11.6 14.4C9.4 27.6 4.4 22.6 4.4 15.6V6.4z', // 200s a shield
  'M10.6 2.4h10.8l8.2 8.2v10.8l-8.2 8.2H10.6l-8.2-8.2V10.6z', // 300s an octagon
  'M16 1.6 20 6.3l6.2-.5-.5 6.2 4.7 4-4.7 4 .5 6.2-6.2-.5-4 4.7-4-4.7-6.2.5.5-6.2-4.7-4 4.7-4-.5-6.2 6.2.5z', // 400s a burst
  'M16 2.4A13.6 13.6 0 0 0 16 29.6H29.6V16A13.6 13.6 0 0 0 16 2.4z', // 500+ the Qumrh logo (a circle with one square corner)
];
let LVN = 0;
function lvBadge(lv, size = 26, cls = '') {
  lv = Math.max(1, Math.min(999, Math.floor(Number(lv) || 1)));
  const c = lvCol(lv), h = Math.min(5, Math.floor(lv / 100)), d = String(lv).length, id = 'lvg' + ++LVN;
  const fs = d === 1 ? 14 : d === 2 ? 12.5 : 10.2, ty = h === 2 ? 15.2 : 16;
  return `<svg class="lvb h${h} ${cls}" viewBox="0 0 32 32" width="${size}" height="${size}" style="--lc:${c}" role="img" aria-label="Level ${lv}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="${h ? 0.42 : 0.2}"/><stop offset="1" stop-color="${c}" stop-opacity="${h ? 0.12 : 0.04}"/></linearGradient></defs>
    <path d="${LV_SHAPE[h]}" fill="#141418"/><path d="${LV_SHAPE[h]}" fill="url(#${id})" stroke="${c}" stroke-width="${h ? 2 : 2.2}" stroke-linejoin="round"/>${h === 5 ? `<circle cx="25.6" cy="25.6" r="1.7" fill="${c}"/>` : ''}
    <text x="16" y="${ty}" text-anchor="middle" dominant-baseline="central" font-size="${fs}" font-weight="800" fill="#fff" style="font-family:inherit;letter-spacing:-.02em">${lv}</text></svg>`;
}
const LV_CHIP = (u) => (u && u.lv ? `<span class="lv-chip" title="${esc(cmT('lv'))} ${u.lv}">${lvBadge(u.lv, 22)}</span>` : '');
const ICO = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.5 1.1 4.8 2.8C13.3 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.6 3.8c-.4.3-.9 0-.9-.4V16A2.5 2.5 0 0 1 4 13.5z"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M9 3.5h6l-1 5.2 3.5 3.3v1.5H6.5V12L10 8.7 9 3.5zM12 13.5v7"/></svg>',
  repost: '<svg viewBox="0 0 24 24"><path d="M17 2.5 20.5 6 17 9.5"/><path d="M4 11.5V10a4 4 0 0 1 4-4h12.5M7 21.5 3.5 18 7 14.5"/><path d="M20 12.5V14a4 4 0 0 1-4 4H3.5"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v15.6a.6.6 0 0 1-1 .5L12 16.8l-5.5 3.8a.6.6 0 0 1-1-.5V4.5a1 1 0 0 1 1-1z"/></svg>',
  dots: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>',
  pic: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.8"/><path d="m21 16-5-5-8 8"/></svg>',
  pad: '<svg viewBox="0 0 24 24"><path d="M7 7h10a5 5 0 0 1 4.9 6l-.7 3.6a2.7 2.7 0 0 1-4.7 1.2L15 16H9l-1.5 1.8a2.7 2.7 0 0 1-4.7-1.2L2.1 13A5 5 0 0 1 7 7z"/><path d="M7.5 10v4M5.5 12h4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.8 3.3-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.7H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.7 14a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7l3.6 2.8C6.6 7.3 9.1 5.4 12 5.4z"/></svg>',
  discord: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.6 5.3A17 17 0 0 0 15.4 4l-.5 1.1a15.6 15.6 0 0 0-5.8 0L8.6 4a17 17 0 0 0-4.2 1.3C1.7 9.3 1 13.2 1.3 17a17 17 0 0 0 5.2 2.6l1.1-1.8c-.6-.2-1.2-.5-1.8-.9l.4-.3a12.1 12.1 0 0 0 11.6 0l.4.3c-.6.4-1.2.7-1.8.9l1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.4-.7-8.3-3.1-11.7zM8.7 14.7c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2zm6.6 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2z"/></svg>',
};

const VB = (u) => (u && u.verified ? `<svg class="vb" role="img" aria-label="${cmT('verified')}"><title>${cmT('verified')}</title><use href="#vb"/></svg>` : '');
// the developer of Qumrh: name in the brand colours + a badge; the Qumrh team: a small badge
const ROLE_B = (u) => (u && u.role === 'dev' ? `<span class="rb dev" title="${cmT('role_dev_t')}" aria-label="${cmT('role_dev_t')}"><svg viewBox="0 0 24 24"><path d="m9 8-4 4 4 4M15 8l4 4-4 4"/></svg></span>`
  : u && u.role === 'team' ? `<span class="rb team" title="${cmT('role_team')}" aria-label="${cmT('role_team')}"><svg viewBox="0 0 256 256"><use href="#reel"/></svg></span>` : '');
// all the badges sit together, right after the name
// 1.3.8: Qumrh Pro members carry a small gold PRO mark
// 1.3.11: the Pro mark is a gem whose colour grows with how long the account has had Pro (hover: since when, what is next)
// 1.3.11: Qumrh's own steps, named after making a clip (not any other app's ranks): Rec → Clip → Replay → Spotlight → Montage → Director → Legend → Timeless
const PRO_TIERS = [['rec', 0], ['clip', 2], ['replay', 4], ['spotlight', 8], ['montage', 12], ['director', 18], ['legend', 30], ['timeless', 48]];
const proMonths = (since) => (since > 0 ? Math.max(0, (Date.now() - since) / (30.44 * 864e5)) : 0);
const proTierOf = (u) => (u && u.proTier && PRO_TIERS.some((x) => x[0] === u.proTier) ? u.proTier : PRO_TIERS.filter((x) => proMonths(u && u.proSince) >= x[1]).pop()[0]);
const cmPro = () => !!((S.pro && S.pro.active) || (CM.me && (CM.me.owner || (CM.me.proInfo && CM.me.proInfo.active))));
// 1.3.11: the Pro mark is the Qumrh logo itself (the rewind arrows in the cut circle). It grows with time: every step has
// its own colour from Qumrh's own palette (the REC red, the brand gold, then the night-drive neons) AND its own shape —
// the plain logo, a ring, a double ring, a tilted frame, a cut hexagon, an octagon with wings, a star, and at four years
// a living aurora burst with a crown.
const PRO_COL = { rec: ['#ffd4c8', '#ff5b3a', '#a3220a'], clip: ['#fff4c4', '#ffc93c', '#a86e00'], replay: ['#eaffc9', '#8fe04a', '#2f8a12'],
  spotlight: ['#dcf6ff', '#38c8ff', '#0a6fb0'], montage: ['#efe6ff', '#9a6bff', '#4b23c4'], director: ['#ffe0f3', '#ff4fb8', '#a3106a'],
  legend: ['#fff2c2', '#e0aa2a', '#2b2210'], timeless: ['#ffe1f7', '#b07bff', '#2fd8ff'] };
const proLogo = (cx, cy, r, fill) => { const k = r / 104, X = (v) => (cx + v * k).toFixed(2), Y = (v) => (cy + v * k).toFixed(2);
  return `<path fill="${fill}" fill-rule="evenodd" d="M${X(104)} ${Y(0)}V${Y(104)}H${X(0)}A${(104 * k).toFixed(2)} ${(104 * k).toFixed(2)} 0 1 1 ${X(104)} ${Y(0)}ZM${X(-52)} ${Y(0)}L${X(-2)} ${Y(-33)}L${X(-2)} ${Y(33)}ZM${X(-2)} ${Y(0)}L${X(48)} ${Y(-33)}L${X(48)} ${Y(33)}Z"/>`; };
// every drawing gets its own gradient ids: a shared id points at the first copy on the page, and when that copy is hidden the mark loses its colour
let PQN = 0;
function proMark(tier) {
  const step = Math.max(0, PRO_TIERS.findIndex((x) => x[0] === tier)), key = PRO_TIERS[step][0];
  const c = PRO_COL[key], g = `pq-${key}-${++PQN}`, G = `url(#${g})`, dark = '#121216';
  const defs = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>${key === 'legend' ? `<linearGradient id="${g}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a30"/><stop offset="1" stop-color="#0c0c0f"/></linearGradient>` : ''}${key === 'timeless' ? `<linearGradient id="${g}b" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2fd8ff"/><stop offset=".35" stop-color="#b07bff"/><stop offset=".7" stop-color="#ff5bd8"/><stop offset="1" stop-color="#ffc93c"/></linearGradient>` : ''}</defs>`;
  const star = (n, R, r0) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (Math.PI / n) * i - Math.PI / 2, rr = i % 2 ? r0 : R; d += `${i ? 'L' : 'M'}${(16 + rr * Math.cos(a)).toFixed(2)} ${(16 + rr * Math.sin(a)).toFixed(2)}`; } return d + 'Z'; };
  const poly = (n, R, rot = 0) => { let d = ''; for (let i = 0; i < n; i++) { const a = (2 * Math.PI / n) * i - Math.PI / 2 + rot; d += `${i ? 'L' : 'M'}${(16 + R * Math.cos(a)).toFixed(2)} ${(16 + R * Math.sin(a)).toFixed(2)}`; } return d + 'Z'; };
  const sparkle = (x, y, r, f = c[0]) => `<path fill="${f}" d="M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z"/>`;
  const recDot = `<circle cx="26.6" cy="5.4" r="3" fill="#ff5b3a" stroke="${dark}" stroke-width="1"/>`;
  const crown = (f) => `<path fill="${f}" stroke="${dark}" stroke-width=".6" stroke-linejoin="round" d="M10.4 6.2 9.6 1.6l3.3 2.4L16 .6l3.1 3.4 3.3-2.4-.8 4.6z"/>`;
  let art;
  switch (step) {
    case 1: art = `<circle cx="16" cy="16" r="14.6" fill="none" stroke="${G}" stroke-width="1.8"/>${proLogo(16, 16, 10.6, G)}`; break; // Clip: a ring
    case 2: art = `<circle cx="16" cy="16" r="14.6" fill="none" stroke="${G}" stroke-width="2"/><circle cx="16" cy="16" r="12.3" fill="none" stroke="${c[1]}" stroke-opacity=".55" stroke-width=".7" stroke-dasharray="2 1.6"/>${proLogo(16, 16, 10.1, G)}${sparkle(26.4, 5.6, 3.6)}`; break; // Replay: a double ring (a tape) + spark
    case 3: art = `<path d="M16 .8 31.2 16 16 31.2.8 16z" fill="${dark}" stroke="${G}" stroke-width="1.8" stroke-linejoin="round"/>${proLogo(16, 16, 9.4, G)}`; break; // Spotlight: a tilted frame
    case 4: art = `<path d="${poly(6, 15.2)}" fill="${dark}" stroke="${G}" stroke-width="1.8" stroke-linejoin="round"/><path d="${poly(6, 12.2)}" fill="none" stroke="${c[1]}" stroke-opacity=".45" stroke-width=".7"/>${proLogo(16, 16.4, 8.8, G)}${sparkle(27.4, 4.6, 3.2)}`; break; // Montage: a cut hexagon
    case 5: art = `<path d="M3.2 11 .4 16l2.8 5M28.8 11l2.8 5-2.8 5" fill="none" stroke="${G}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="${poly(8, 13.4, Math.PI / 8)}" fill="${dark}" stroke="${G}" stroke-width="1.8" stroke-linejoin="round"/>${proLogo(16, 16.2, 8.4, G)}`; break; // Director: an octagon with wings
    case 6: art = `<path d="${star(8, 15.6, 11.6)}" fill="url(#${g}k)" stroke="${G}" stroke-width="1.2" stroke-linejoin="round"/><circle cx="16" cy="16" r="9.6" fill="none" stroke="${G}" stroke-width=".8"/>${proLogo(16, 16.1, 7.6, G)}`; break; // Legend: a black-and-gold star
    case 7: art = `<path d="${star(12, 15.6, 12.2)}" fill="url(#${g}b)" stroke="${dark}" stroke-width=".5" stroke-linejoin="round"/><circle cx="16" cy="17" r="10.4" fill="${dark}"/>${proLogo(16, 17.1, 7.8, `url(#${g}b)`)}${crown(`url(#${g}b)`)}`; break; // Timeless: a living aurora with a crown
    default: art = `${proLogo(16, 16, 13.4, G)}${recDot}`; // Rec: the logo itself, recording
  }
  return `<svg viewBox="0 0 32 32" aria-hidden="true">${defs}${art}</svg>`;
}
const PRO_GEM = proMark('clip');
const PRO_B = (u) => (u && u.pro ? `<span class="pgem t-${proTierOf(u)}" data-pro-since="${Number(u.proSince) || 0}" data-pro-tier="${proTierOf(u)}" aria-label="Qumrh Pro">${proMark(proTierOf(u))}</span>` : '');
const nameHtml = (u) => { const b = VB(u) + ROLE_B(u) + PRO_B(u); return `<bdi dir="auto" class="${u && u.role === 'dev' && u.nfx === 'dev' ? 'nm-dev' : ''} ${u && /^(glow|gradient|rainbow)$/.test(u.nfx || '') ? 'nfx-' + u.nfx : ''}">${esc(u.name)}</bdi>${b ? `<span class="bdgs">${b}</span>` : ''}`; };
const LINKS = {
  youtube: ['YouTube', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15V9l5.8 3z"/></svg>'],
  twitch: ['Twitch', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4.3 2 3 5.4v13.8h4.7V22h2.6l2.7-2.8h3.9L22 14V2zm16 11.2-2.9 3h-4.7l-2.6 2.6v-2.6H6.2V3.7h14.1zM17.4 7v5h-1.7V7zm-4.7 0v5H11V7z"/></svg>'],
  tiktok: ['TikTok', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16.6 2h-3.4v13.6a3 3 0 1 1-3-3V9.2a6.4 6.4 0 1 0 6.4 6.4V8.8a8 8 0 0 0 4.7 1.5V6.9a4.7 4.7 0 0 1-4.7-4.9z"/></svg>'],
  x: ['X', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M17.5 3h3.3l-7.2 8.2L22 21h-6.6l-5.2-6.8L4.2 21H.9l7.7-8.8L.5 3h6.8l4.7 6.2zm-1.2 16h1.8L6.3 4.9H4.4z"/></svg>'],
  instagram: ['Instagram', '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor"/></svg>'],
  kick: ['Kick', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 3h6v4.5h1.5V6H12V4.5h1.5V3H21v6h-1.5v1.5H18V12h-1.5v1.5H18V15h1.5v1.5H21V21h-7.5v-1.5H12V18h-1.5v-1.5H9V21H3z"/></svg>'],
  discord: ['Discord', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.6 5.3A17 17 0 0 0 15.4 4l-.5 1.1a15.6 15.6 0 0 0-5.8 0L8.6 4a17 17 0 0 0-4.2 1.3C1.7 9.3 1 13.2 1.3 17a17 17 0 0 0 5.2 2.6l1.1-1.8c-.6-.2-1.2-.5-1.8-.9l.4-.3a12.1 12.1 0 0 0 11.6 0l.4.3c-.6.4-1.2.7-1.8.9l1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.4-.7-8.3-3.1-11.7zM8.7 14.7c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2zm6.6 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2z"/></svg>'],
};
// game accounts on a profile (text + copy): Riot ID, Steam, Epic, PlayStation, Xbox
const GIDS = {
  riot: ['Riot ID', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13.5 2 2 7.3l2.9 11 2.2-.3-.6-7.5.8-.4 1.4 7.7 2.4-.3-.5-8.8.8-.3 1.3 8.9 2.5-.4-.5-9.9.8-.3 1.3 10.1 3.3-.5L22 5zM13 19.4l.4 2.6 6.7 1-.4-4.6z"/></svg>'],
  steam: ['Steam', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-10 9.2l5.4 2.2a2.8 2.8 0 0 1 1.6-.5h.2l2.4-3.5v-.1a3.8 3.8 0 1 1 3.8 3.8h-.1l-3.4 2.4v.1a2.8 2.8 0 0 1-5.6.3L2.4 14.4A10 10 0 1 0 12 2zM8.3 17.2l-1.2-.5a2.1 2.1 0 1 0 1.2-2.9l1.3.5a1.5 1.5 0 1 1-1.3 2.9zm7.1-5.9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm0-4.4a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8z"/></svg>'],
  epic: ['Epic Games', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 2h16v15.5L12 22l-8-4.5zm2 2v12.3l6 3.4 6-3.4V4zm2 2h3v1.5H9.6v2H11V11H9.6v2H11v1.5H8zm4 0h2.4a1.4 1.4 0 0 1 1.4 1.4v2.2a1.4 1.4 0 0 1-1.4 1.4h-.8v3.5H12z"/></svg>'],
  psn: ['PlayStation', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M9.5 3v16.6l3.7 1.2V6.9c0-.7.3-1.2.8-1 .6.2.8.8.8 1.5v5.5c2.3 1.1 4.1 0 4.1-3 0-3.1-1.1-4.5-4.3-5.6A30 30 0 0 0 9.5 3zm4.4 15.3 6-2.1c.7-.3.8-.6.2-.8a4.3 4.3 0 0 0-2.7-.1l-3.5 1.3V15l.2-.1s1-.3 2.4-.5a4.3 4.3 0 0 1 2.3.3c1.6.5 1.8 1.2 1.4 1.8-.4.5-1.4.9-1.4.9l-4.9 1.8zM2.9 18c-1.7-.5-2-1.5-1.2-2.1a6.2 6.2 0 0 1 1.6-.8l4.6-1.6v1.8l-3.3 1.2c-.6.2-.7.5-.2.7a3.6 3.6 0 0 0 2.2 0l1.3-.5v1.6l-.3.1a9.3 9.3 0 0 1-4.7-.4z"/></svg>'],
  xbox: ['Xbox', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4.1 4.3A10 10 0 0 1 12 2a10 10 0 0 1 7.9 2.3c-1.6-.9-4.6.8-7.9 3.6-3.3-2.8-6.3-4.5-7.9-3.6zM3 5.8c-1.3 1.8-2 4-2 6.2a10 10 0 0 0 3.5 7.6C3 17 6.6 11.4 9.3 9.2 6.6 6.8 4.1 5.3 3 5.8zm18 0c-1.1-.5-3.6 1-6.3 3.4 2.7 2.2 6.3 7.8 4.8 10.4A10 10 0 0 0 23 12c0-2.2-.7-4.4-2-6.2zM12 11.3c-2.9 2.4-7.3 8.4-6 9.5A10 10 0 0 0 12 22a10 10 0 0 0 6-1.2c1.3-1.1-3.1-7.1-6-9.5z"/></svg>'],
};
const FLAG = '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>';
const PIN = '<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/></svg>';

async function cmLoadMe() {
  if (typeof cmNote === 'function' && !CM.me) cmNote('cmLoadMe begin');
  if (!(await call('cm:signedIn'))) { CM.me = null; CM.pending = false; cmTb(); if (typeof showGate === 'function') showGate(); return null; }
  // a new window shows your account at once from what was kept last time, then checks it with the server behind
  if (!CM.me) {
    const k = await call('cm:kept', '/api/s/me').catch(() => null);
    if (k && k.me) { CM.me = k.me; CM.usedGB = k.usedGB; CM.capGB = k.capGB; CM.pending = false; cmTb(); cmNote('account from the kept copy'); cmLoadMe().catch(() => {}); return CM.me; }
  }
  // a moment without internet keeps you signed in; only the server saying "sign in first" signs you out here
  const had = !!CM.me;
  try { const r = await call('cm:api', 'GET', '/api/s/me'); CM.me = r.me; CM.usedGB = r.usedGB; CM.capGB = r.capGB; CM.pending = false; cmRetry(true); }
  catch (e) { if (/sign in first|^banned|HTTP 401/i.test(String(e && e.message || e))) { CM.me = null; CM.pending = false; } else { CM.pending = !CM.me; cmRetry(); } }
  cmTb(); if (typeof cmNote === 'function') cmNote('cmLoadMe done me=' + !!CM.me + ' pending=' + !!CM.pending);
  // the account arrived late (the PC had just started and the internet wasn't ready): fill in what was drawn without it
  if (!had && CM.me && CM.ready && S.view === 'home' && typeof renderCommunity === 'function') renderCommunity();
  if (CM.me && CM.me.activate) whenLoaded(() => actCheck()); // (the account can arrive before the last script of the page)
  return CM.me;
}
// still signed in but the server couldn't be reached: try again by itself (3 s, 6 s, … up to a minute), and at once when
// the internet comes back or the window is opened
let cmRetryT = null, cmRetryN = 0;
function cmRetry(done) {
  clearTimeout(cmRetryT); cmRetryT = null;
  if (done || CM.me) { cmRetryN = 0; return; }
  cmRetryT = setTimeout(() => cmLoadMe().catch(() => {}), Math.min(60e3, 3000 * 2 ** cmRetryN++));
}
addEventListener('online', () => { if (CM.pending) cmLoadMe().catch(() => {}); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && CM.pending) cmLoadMe().catch(() => {}); });
// what was shown last time appears at once; the fresh answer replaces it when it comes (only if something changed)
async function cmFast(p, draw) {
  let shown = '';
  const k = await call('cm:kept', p).catch(() => null);
  if (k) { shown = JSON.stringify(k); await draw(k); }
  try { const r = await call('cm:api', 'GET', p); if (JSON.stringify(r) !== shown) await draw(r); return r; }
  catch (e) { if (!k) throw e; return k; }
}
// titlebar: your picture opens your profile, or a sign-in button
function cmTb() {
  const b = $('#tb-me'); if (!b) return;
  // signed in but the account hasn't arrived yet: a small waiting sign, never a wrong "Sign in" button
  b.innerHTML = CM.me ? `${avatarHtml(CM.me, 26)}<span>${esc(CM.me.name)}</span>` : CM.pending ? '<i class="spin tb-wait"></i>' : `<span>${cmT('signin')}</span>`;
  b.classList.toggle('in', !!CM.me);
  b.onclick = () => (CM.me ? cmMeMenu(b) : CM.pending ? cmLoadMe() : cmSignInModal());
  const bell = $('#tb-bell'); if (bell) { bell.hidden = !CM.me; bell.onclick = cmNotes; }
  if (typeof dmButton === 'function') dmButton(); // 1.4.4: messages
  if (CM.me) cmPollNotes(); else cmSetUnread(0);
  if (typeof adRail === 'function') adRail();
}
// the name at the top: a small menu with the profile and logging out
function cmMeMenu(btn) {
  const old = document.querySelector('.me-menu'); if (old) { old.remove(); return; }
  const m = document.createElement('div'); m.className = 'me-menu'; m.setAttribute('role', 'menu');
  m.innerHTML = `<div class="mm-who">${avatarHtml(CM.me, 34)}<div><b>${nameHtml(CM.me)}</b><span><bdi dir="ltr">@${esc(CM.me.handle)}</bdi></span></div></div>
    <button role="menuitem" data-mm="prof"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg><span>${cmT('mm_profile')}</span></button>
    <button role="menuitem" data-mm="set">${icon('r-gear')}<span>${t('nav_settings')}</span></button>
    <button role="menuitem" data-mm="help">${icon('r-help')}<span>${t('nav_help')}</span></button>
    <button role="menuitem" data-mm="out" class="out"><svg viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/></svg><span>${cmT('signout')}</span></button>`;
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect(), w = Math.max(220, r.width);
  m.style.width = w + 'px'; m.style.top = (r.bottom + 8) + 'px';
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, document.dir === 'rtl' ? r.left : r.right - w)) + 'px';
  const close = () => { m.classList.add('bye'); setTimeout(() => m.remove(), 140); document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', esc1, true); };
  const outside = (e) => { if (!m.contains(e.target) && !btn.contains(e.target)) close(); };
  const esc1 = (e) => { if (e.key === 'Escape') close(); };
  setTimeout(() => { document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', esc1, true); });
  $('[data-mm="prof"]', m).onclick = () => { close(); CM.view = 'profile'; cmProfile(CM.me.handle); };
  $('[data-mm="set"]', m).onclick = () => { close(); go('settings'); }; $('[data-mm="help"]', m).onclick = () => { close(); go('help'); };
  $('[data-mm="out"]', m).onclick = async () => { close(); await call('cm:signOut').catch(() => {}); CM.me = null; cmTb(); CM.view = 'feed'; if (typeof GT !== 'undefined') { GT.lit = false; GT.tab = 'in'; } showGate(); };
}
function cmSetUnread(n) { if (n > (CM.unread || 0) && CM.unreadSeen) sfxNote(); CM.unreadSeen = true; CM.unread = n; const d = $('#tb-bell i'); if (d) { d.textContent = n > 99 ? '99+' : n; d.hidden = !n; } }
let cmNotesTimer = null;
const cmNotesNow = () => { if (CM.me) call('cm:api', 'GET', '/api/s/notes/count').then((r) => cmSetUnread(r.unread)).catch(() => {}); };
function cmPollNotes() {
  clearInterval(cmNotesTimer);
  const tick = () => { if (!CM.me || document.hidden) return; call('cm:api', 'GET', '/api/s/notes/count').then((r) => cmSetUnread(r.unread)).catch(() => {}); };
  tick(); cmNotesTimer = setInterval(tick, 60000);
}
window.addEventListener('focus', () => { if (CM.me) call('cm:api', 'GET', '/api/s/notes/count').then((r) => cmSetUnread(r.unread)).catch(() => {}); });
// the bell: who liked, commented on or followed you
async function cmNotes() {
  const old = $('#nt-pop'); if (old) { old.remove(); return; }
  const pop = document.createElement('div'); pop.id = 'nt-pop'; pop.className = 'nt-pop';
  pop.innerHTML = `<div class="nt-h"><b>${cmT('notes')}</b></div><div class="nt-list"><div class="cm-load sm"><div class="spin"></div></div></div>`;
  document.body.appendChild(pop);
  const br = $('#tb-bell').getBoundingClientRect(); pop.style.insetInlineEnd = 'auto'; pop.style.insetInlineStart = 'auto'; pop.style.top = br.bottom + 8 + 'px'; pop.style.left = Math.max(10, Math.min(innerWidth - 390, br.left + br.width / 2 - 190)) + 'px';
  const close = (e) => { if (!pop.contains(e.target) && !e.target.closest('#tb-bell')) { pop.remove(); document.removeEventListener('pointerdown', close, true); } };
  setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
  const escN = (e) => { if (!pop.isConnected) return removeEventListener('keydown', escN); if (e.key === 'Escape') { pop.remove(); removeEventListener('keydown', escN); $('#tb-bell').focus(); } }; addEventListener('keydown', escN);
  let r; try { r = await call('cm:api', 'GET', '/api/s/notes'); } catch (e) { $('.nt-list', pop).innerHTML = `<p class="nt-empty">${esc(friendly(e.message))}</p>`; return; }
  const txt = (n) => (n.kind === 'freq' ? PVL('يريد متابعتك', 'wants to follow you') : n.kind === 'faccept' ? PVL('قبل طلب متابعتك', 'accepted your follow request') : cmT('nt_' + n.kind));
  // the same thing on the same clip by many people becomes one line: "Ahmed and 4 others liked your clip"
  const groups = [];
  for (const n of r.notes) {
    const g = ['like', 'follow', 'react', 'repost'].includes(n.kind) && groups.find((x) => x.kind === n.kind && (x.post || '') === (n.post || '') && x.created - n.created < 3 * 864e5);
    if (g) { g.more.push(n.user); if (!n.seen) g.seen = false; } else groups.push({ ...n, more: [] });
  }
  const who = (n) => n.more.length ? `<b>${nameHtml(n.user)}</b> ${cmT('nt_and').replace('{n}', `<b class="num">${n.more.length}</b>`)}` : `<b>${nameHtml(n.user)}</b>`;
  const av = (n) => n.more.length ? `<span class="nt-avs">${avatarHtml(n.user, 30)}${avatarHtml(n.more[0], 30)}</span>` : avatarHtml(n.user, 36);
  r.notes = groups;
  $('.nt-list', pop).innerHTML = r.notes.length ? r.notes.map((n) => `<${n.waiting ? 'div role="button" tabindex="0"' : 'button'} class="nt ${n.seen ? '' : 'new'}" data-nk="${n.kind}" data-np="${esc(n.post || '')}" data-nh="${esc(n.user.handle)}">
      ${n.kind === 'trophy' ? `<span class="nt-cele tr">${trophyIcon(Number(n.body) || 1, 30)}</span><span class="nt-tx"><span>${trophyNote(Number(n.body) || 1)}</span><em>${ago(n.created)}</em></span>`
        : n.kind === 'ach' ? `<span class="nt-cele tr">${achMedal(n.body, null, 30)}</span><span class="nt-tx"><span>${AL('إنجاز جديد', 'New achievement')}: <b>${esc(achName(n.body))}</b></span><em>${ago(n.created)}</em></span>`
        : n.kind === 'pro' ? `<span class="nt-cele tr"><span class="pgem t-clip">${proMark('clip')}</span></span><span class="nt-tx"><span>${n.body === 'life' ? AL('هدية: Qumrh Pro مدى الحياة 🎁', 'A gift: Qumrh Pro for life 🎁') : AL(`هدية: Qumrh Pro لمدة ${esc(n.body)} يوم 🎁`, `A gift: Qumrh Pro for ${esc(n.body)} days 🎁`)}</span><em>${ago(n.created)}</em></span>`
        : n.kind === 'invite' ? `<span class="nt-cele tr">${achMedal('invite_1', 'silver', 30)}</span><span class="nt-tx"><span>${(/\|pro$/.test(n.body || '') ? AL(`<b>${nameHtml(n.user)}</b> أنشأ حسابًا بكود دعوتك، وحصل كل منكما على ${esc(String(n.body).split('|')[0])} نقطة وأسبوع Pro`, `<b>${nameHtml(n.user)}</b> joined with your invite code — you both got ${esc(String(n.body).split('|')[0])} points and a Pro week`) : AL(`<b>${nameHtml(n.user)}</b> أنشأ حسابًا بكود دعوتك، وحصل كل منكما على ${esc(n.body)} نقطة`, `<b>${nameHtml(n.user)}</b> joined with your invite code — you both got ${esc(n.body)} points`))}</span><em>${ago(n.created)}</em></span>`
        : n.kind === 'views' ? `<span class="nt-cele">🎉</span><span class="nt-tx"><span>${cmT('nt_views').replace('{n}', `<b class="num">${nfmt(Number(n.body) || 0)}</b>`).replace('{t}', `<b dir="auto">${esc(n.title || '')}</b>`)}</span><em>${ago(n.created)}</em></span>`
        : n.kind === 'verify_ok' || n.kind === 'verify_no' ? `<span class="nt-cele">${n.kind === 'verify_ok' ? '✅' : '✉️'}</span><span class="nt-tx"><span>${txt(n)}</span><em>${ago(n.created)}</em></span>`
        : n.kind === 'react' ? `${av(n)}<span class="nt-tx"><span>${who(n)} ${txt(n)} ${[n.body, ...n.more.map(() => '')].filter(Boolean).slice(0, 1).map((e) => `<i class="nt-rx">${REACT[e] || ''}</i>`).join('')}</span><em>${ago(n.created)}</em></span>`
        : `${av(n)}<span class="nt-tx"><span>${who(n)} ${txt(n)}</span>${n.body && !n.more.length ? `<q dir="auto">${esc(n.body)}</q>` : ''}<em>${ago(n.created)}</em>${n.waiting ? pvButtons(n.user.id) : ''}</span>`}
      ${n.thumb ? `<img src="${esc(n.thumb)}" alt="" loading="lazy" decoding="async">` : ''}</${n.waiting ? 'div' : 'button'}>`).join('') : `<p class="nt-empty">${cmT('nt_empty')}</p>`;
  pvBindButtons(pop, (b, yes) => { b.closest('.pv-ans').outerHTML = `<em class="pv-done">${yes ? PVL('أصبح يتابعك', 'Now follows you') : PVL('رُفض الطلب', 'Request declined')}</em>`; });
  $$('.nt', pop).forEach((b) => (b.onclick = () => { pop.remove(); if (b.dataset.nk === 'ticket') { go('help'); return helpTicket(b.dataset.np); } if ((b.dataset.nk === 'trophy' || b.dataset.nk === 'ach' || b.dataset.nk === 'verify_ok' || b.dataset.nk === 'verify_no') && CM.me) return cmProfile(CM.me.handle); if (b.dataset.np) cmOpenPost(b.dataset.np); else cmProfile(b.dataset.nh); }));
  if (r.unread) { call('cm:api', 'POST', '/api/s/notes').catch(() => {}); cmSetUnread(0); }
}
// emoji for comments: a small panel by the box; a click puts the emoji where the cursor is (recent ones first)
const CM_EMO = {
  smile: ['😂', '🤣', '😅', '😁', '😎', '🥹', '😍', '🤩', '😏', '🤔', '😮', '😱', '😭', '😤', '😡', '🤯', '🥶', '🥵', '😴', '🤡', '💀', '👻', '🫡', '🤫'],
  hands: ['👍', '👎', '👏', '🙌', '🙏', '💪', '🤝', '✌️', '🤞', '👌', '🫶', '👀', '🫠', '🤌', '☝️', '👊'],
  game: ['🔥', '💯', '⚡', '🎯', '🏆', '🥇', '👑', '🎮', '🕹️', '🔫', '💣', '💥', '🚗', '⚽', '🏀', '🐐', '🗿', '🧠', '🎉', '✨'],
  heart: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💔', '❤️‍🔥', '💖', '😘']
};
function cmEmoji(btn, input) {
  const old = document.querySelector('.emo-pop'); if (old) { old.remove(); if (old._for === input) return; }
  let rec = []; try { rec = JSON.parse(localStorage.getItem('emo-rec') || '[]'); } catch {}
  const pop = document.createElement('div'); pop.className = 'emo-pop'; pop._for = input;
  const tabs = [['rec', '🕘'], ['smile', '😂'], ['hands', '👍'], ['game', '🔥'], ['heart', '❤️']].filter(([k]) => k !== 'rec' || rec.length);
  let cur = tabs[0][0];
  const draw = () => {
    const list = cur === 'rec' ? rec : CM_EMO[cur];
    pop.innerHTML = `<div class="emo-tabs">${tabs.map(([k, i]) => `<button type="button" data-et="${k}" class="${k === cur ? 'on' : ''}" title="${cmT('emo_' + k)}">${i}</button>`).join('')}</div>
      <div class="emo-grid">${list.map((e) => `<button type="button" data-e="${e}">${e}</button>`).join('')}</div>`;
    $$('[data-et]', pop).forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); cur = b.dataset.et; draw(); }));
    $$('[data-e]', pop).forEach((b) => (b.onclick = (ev) => {
      ev.stopPropagation(); const e = b.dataset.e, st = input.selectionStart ?? input.value.length, en = input.selectionEnd ?? st;
      if (input.value.length + e.length > (input.maxLength > 0 ? input.maxLength : 500)) return;
      input.value = input.value.slice(0, st) + e + input.value.slice(en); input.focus(); input.setSelectionRange(st + e.length, st + e.length); input.dispatchEvent(new Event('input'));
      rec = [e, ...rec.filter((x) => x !== e)].slice(0, 16); try { localStorage.setItem('emo-rec', JSON.stringify(rec)); } catch {}
    }));
  };
  draw(); document.body.appendChild(pop);
  const r = btn.getBoundingClientRect(), w = 300, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  pop.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + 'px';
  const close = (e) => { if (!pop.contains(e.target) && e.target !== btn) { pop.remove(); document.removeEventListener('pointerdown', close, true); } };
  setTimeout(() => document.addEventListener('pointerdown', close, true));
}
// report a clip, a comment or an account
function cmReport(kind, id) {
  if (!CM.me) return cmSignInModal();
  const reasons = ['spam', 'nsfw', 'hate', 'violence', 'other'];
  const m = modal(`<h3>${cmT('rep_h_' + kind)}</h3><p class="hint">${cmT('rep_d')}</p>
    <div class="rep-r">${reasons.map((k, i) => `<label><input type="radio" name="rr" value="${k}" ${i ? '' : 'checked'}><span>${cmT('rep_' + k)}</span></label>`).join('')}</div>
    <label class="cm-fl"><span>${cmT('rep_more')}</span><textarea id="rp-t" rows="2" maxlength="250" dir="auto"></textarea></label>
    <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn red" id="rp-go">${cmT('rep_send')}</button></div>`, { small: true });
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#rp-go', m.el).onclick = async () => {
    const why = cmT('rep_' + $('input[name=rr]:checked', m.el).value) + ($('#rp-t', m.el).value.trim() ? ' — ' + $('#rp-t', m.el).value.trim() : '');
    try { await call('cm:api', 'POST', '/api/s/report', { kind, id, reason: why }); m.close(); flash(cmT('rep_done'), 3500); } catch (e) { flash(friendly(e.message)); }
  };
}

// Home (below the recording strip): games with posts, clips from friends, then everyone's clips
async function renderCommunity() {
  const root = $('#view-community'); if (!root) return;
  if (!CM.ready) cmNote('renderCommunity first');
  $('#view-home').classList.remove('prof');
  if (!CM.ready) { root.innerHTML = `<div class="cm-load"><div class="spin"></div></div>`; await cmLoadMe(); CM.ready = true; }
  if (CM.view === 'profile' && CM.profileHandle) return cmProfile(CM.profileHandle);
  if (CM.view === 'game' && CM.gamePage) return cmGamePage(CM.gamePage);
  if (CM.view === 'tag' && CM.tagPage) return cmTagPage(CM.tagPage);
  CM.game = '';
  if (CM.tab === 'following') CM.tab = 'all';
  root.innerHTML = `
    ${CM.me ? '' : `<div class="hf-join"><div class="hf-join-t"><b>${cmT('gate_h')}</b><span>${cmT('gate_short')}</span></div><div class="cm-gate-btns row" id="hf-sso"></div></div>`}
    <div class="hf-sec"><div class="hf-h"><h2>${cmT('games')}</h2></div><div class="hf-games" id="hf-games">${'<span class="hf-g sk"><i></i><b></b></span>'.repeat(7)}</div></div>
    <div class="hf-sec" id="hf-friends-sec" hidden><div class="hf-h"><h2>${cmT('friends')}</h2></div><div class="hf-row" id="hf-friends"></div></div>
    <div class="hf-sec">
      <div class="hf-h"><h2 id="hf-title">${CM.game ? esc(CM.game) : cmT('public')}</h2>
        <div class="cm-tabs" role="tablist">${['all', 'top'].map((k) => `<button class="${CM.tab === k ? 'on' : ''}" data-cmtab="${k}" ${CM.game && k === 'top' ? 'hidden' : ''}>${cmT('tab_' + k)}</button>`).join('')}</div>
        <span class="grow"></span><button class="btn ghost sm" id="cm-drafts" hidden>${cmT('drafts')} <i class="cm-drafts-n num"></i></button><button class="btn brass sm" id="cm-new">${icon('i-up')}<span>${cmT('post')}</span></button></div>
      <div class="hf-grid" id="cm-feed">${'<div class="hf-t sk"><div class="hf-th"></div><div class="hf-meta"><i></i><b></b></div></div>'.repeat(6)}</div>
    </div>
    <p class="cm-note">${cmT('storage_note')}</p>`;
  if (!CM.me) cmSsoButtons($('#hf-sso', root), () => renderCommunity());
  $$('[data-cmtab]', root).forEach((b) => (b.onclick = () => { CM.tab = b.dataset.cmtab; $$('[data-cmtab]', root).forEach((x) => x.classList.toggle('on', x === b)); cmLoadFeed(); }));
  $('#cm-new', root).onclick = () => cmPickClip();
  if ($('#cm-drafts', root)) { $('#cm-drafts', root).onclick = () => cmDraftList(); cmDraftBadge(); }
  cmLoadGames(); cmLoadFriends(); cmLoadFeed();
}

function cmPickGame(name) {
  if (name) return cmGamePage(name);
  CM.game = ''; 
  $$('[data-game]').forEach((x) => x.classList.toggle('on', x.dataset.game === CM.game));
  const h = $('#hf-title'); if (h) h.textContent = CM.game || cmT('public');
  $$('[data-cmtab]').forEach((x) => { x.hidden = !!CM.game && x.dataset.cmtab === 'top'; x.classList.toggle('on', x.dataset.cmtab === CM.tab); });
  cmLoadFriends(); cmLoadFeed();
  $('#hf-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
// a game's circle: its cover; or its logo in white on its brand colours (like a launcher icon); or its name on the colours
function gameArt(g, cls = '') {
  const bg = g.c1 ? `--b1:${esc(g.c1)};--b2:${esc(g.c2 || g.c1)}` : '';
  if (g.cover && !g.logo) return `<i class="cov ${cls}" style="background-image:url('${esc(g.cover)}')"></i>`;
  if (g.cover && g.logo) return `<i class="brand ${cls}" style="${bg}"><span style="background-image:url('${esc(g.cover)}')"></span></i>`;
  if (g.text || g.c1) return `<i class="brand txt ${cls}" style="${bg}"><em>${esc(g.text || g.name)}</em></i>`;
  return `<i class="${cls}" style="${g.thumb ? `background-image:url('${esc(g.thumb)}')` : ''}">${g.thumb ? '' : esc(initials(g.name))}</i>`;
}
async function cmLoadGames() {
  const el = $('#hf-games'); if (!el) return;
  // the games someone has posted a clip of (most clips first)
  try { await cmFast('/api/s/games', (r) => cmDrawGames(el, r)); } catch { cmDrawGames(el, {}); }
}
function cmDrawGames(el, r) {
  const games = r.games || [], fol = r.followed || [];
  if (!el.isConnected) return;
  CM.followedGames = new Set(fol);
  const all = `<button class="hf-g on" data-game=""><i class="all">${icon('i-grid')}</i><b>${cmT('games_all')}</b></button>`;
  // each game: its cover art (from the server, checked to be a real game), its proper name; every circle the same size
  el.innerHTML = all + games.map((g) => `<button class="hf-g ${CM.followedGames.has(g.name) ? 'fol' : ''}" data-game="${esc(g.name)}" title="${esc(g.name)} · ${g.posts} ${cmT('g_clips')}">${gameArt(g)}<b dir="auto">${esc(g.name)}</b><small class="num">${nfmt(g.posts)}</small></button>`).join('')
    + (games.length ? '' : `<span class="hf-g-none">${cmT('no_games')}</span>`);
  $$('[data-game]', el).forEach((b) => (b.onclick = () => cmPickGame(b.dataset.game)));
  // arrows to move along the row (like a store shelf)
  let wrap = el.parentElement;
  if (!wrap.classList.contains('hf-gw')) { wrap = document.createElement('div'); wrap.className = 'hf-gw'; el.replaceWith(wrap); wrap.appendChild(el); wrap.insertAdjacentHTML('beforeend', '<button class="hf-ga prev" aria-label="‹">‹</button><button class="hf-ga next" aria-label="›">›</button>'); }
  const rtl = document.dir === 'rtl', step = () => Math.max(240, el.clientWidth * 0.8);
  const upd = () => { const max = el.scrollWidth - el.clientWidth - 2, x = Math.abs(el.scrollLeft); wrap.classList.toggle('at-start', x <= 2); wrap.classList.toggle('at-end', x >= max); };
  $('.hf-ga.prev', wrap).onclick = () => el.scrollBy({ left: (rtl ? 1 : -1) * step(), behavior: 'smooth' });
  $('.hf-ga.next', wrap).onclick = () => el.scrollBy({ left: (rtl ? -1 : 1) * step(), behavior: 'smooth' });
  el.onscroll = upd; requestAnimationFrame(upd);
}

// a game's own page: its art, numbers, follow button, the best clips of the week and the latest ones
// every clip with one hashtag
async function cmTagPage(tag) {
  tag = String(tag || '').replace(/^#/, ''); if (!tag) return;
  CM.view = 'tag'; CM.tagPage = tag;
  if (S.view !== 'home' || !$('#view-community')) { go('home'); return setTimeout(() => cmTagPage(tag), 250); }
  const root = $('#view-community'); $('#view-home').classList.add('prof'); $('#main').scrollTop = 0;
  const back = () => { CM.view = 'feed'; CM.tagPage = ''; renderCommunity(); };
  root.innerHTML = `<div class="gp tgp"><button class="gp-back" id="cm-back">${icon('i-arrow')}<span>${cmT('back')}</span></button>
    <section class="tg-hero"><span class="tg-hash">#</span><div><span class="gp-kick">${cmT('tag_kick')}</span><h1 dir="auto"><bdi>#${esc(tag)}</bdi></h1><span class="tg-n" id="tg-n"></span></div></section>
    <div class="hf-sec"><div class="hf-grid" id="tg-grid">${'<div class="hf-t sk"><div class="hf-th"></div><div class="hf-meta"><i></i><b></b></div></div>'.repeat(3)}</div></div></div>`;
  $('#cm-back').onclick = back;
  let r; try { r = await call('cm:api', 'GET', '/api/s/tags/' + encodeURIComponent(tag)); } catch (e) { if (CM.tagPage === tag) $('#tg-grid').innerHTML = `<div class="cm-empty wide"><h3>${esc(friendly(e.message))}</h3></div>`; return; }
  if (CM.view !== 'tag' || CM.tagPage !== tag || !root.isConnected) return;
  CM.tagList = r.posts;
  $('#tg-n').textContent = r.total != null ? cmT('tag_n').replace('{n}', nfmt(r.total)) : '';
  const g = $('#tg-grid'); g.innerHTML = r.posts.length ? r.posts.map(cmPostHtml).join('') : `<div class="cm-empty wide"><h3>${cmT('tag_none')}</h3></div>`;
  cmBindPosts(g);
}
async function cmGamePage(name) {
  CM.view = 'game'; CM.gamePage = name; CM.game = name; CM.tab = 'all';
  if (S.view !== 'home' || !$('#view-community')) return go('home');
  const root = $('#view-community'); $('#view-home').classList.add('prof'); $('#main').scrollTop = 0;
  root.innerHTML = `<div class="gp"><div class="gp-hero sk"></div><div class="hf-grid">${'<div class="hf-t sk"><div class="hf-th"></div><div class="hf-meta"><i></i><b></b></div></div>'.repeat(3)}</div></div>`;
  const back = () => { CM.view = 'feed'; CM.game = ''; CM.gamePage = ''; renderCommunity(); };
  let r; try { r = await call('cm:api', 'GET', '/api/s/game?name=' + encodeURIComponent(name)); }
  catch (e) { if (CM.gamePage !== name) return; root.innerHTML = `<div class="cm-empty"><h3>${cmT('offline')}</h3><p>${esc(friendly(e.message))}</p><button class="btn" id="cm-back">${cmT('back')}</button></div>`; $('#cm-back').onclick = back; return; }
  if (CM.view !== 'game' || CM.gamePage !== name || !root.isConnected) return;
  const g = r.game, st = r.stats; CM.gtop = r.top; CM.game = g.name;
  const bg = g.cover && !g.logo ? `background-image:url('${esc(g.cover)}')` : g.thumb ? `background-image:url('${esc(g.thumb)}')` : `background:linear-gradient(135deg, ${esc(g.c1 || '#ffc93c')}, ${esc(g.c2 || g.c1 || '#1b1f2a')})`;
  const stat = (v, k) => `<div class="gp-n"><b class="num" data-num>${nfmt(v)}</b><span>${cmT(k)}</span></div>`;
  root.innerHTML = `
    <div class="gp">
      <button class="gp-back" id="cm-back">${icon('i-arrow')}<span>${cmT('back')}</span></button>
      <section class="gp-hero"><div class="gp-bg" style="${bg}"></div><div class="gp-shade"></div>
        <div class="gp-in">${gameArt(g, 'gp-art')}
          <div class="gp-tx"><span class="gp-kick">${cmT('g_game')}</span><h1><bdi>${esc(g.name)}</bdi></h1>
            <div class="gp-ns">${stat(st.posts, 'g_clips')}${stat(st.players, 'g_players')}${stat(st.followers, 'g_followers')}${stat(st.week, 'g_week')}</div></div>
          <div class="gp-btns"><button class="btn ${r.following ? 'on' : 'brass'} gp-fol" id="gp-fol">${r.following ? cmT('g_following') : cmT('g_follow')}</button>
            <button class="btn" id="gp-post">${icon('i-up')}<span>${cmT('post')}</span></button></div></div>
        <p class="gp-hint">${cmT('g_follow_d')}</p></section>
      ${r.top.length ? `<div class="hf-sec"><div class="hf-h"><h2>${r.allTime ? cmT('g_best_all') : cmT('g_best_week')}</h2></div><div class="hf-grid" id="gp-top">${r.top.map(cmPostHtml).join('')}</div></div>` : ''}
      <div class="hf-sec"><div class="hf-h"><h2>${cmT('g_latest')}</h2></div><div class="hf-grid" id="cm-feed"></div></div>
    </div>`;
  FX.count(root);
  $('#cm-back').onclick = back;
  $('#gp-post').onclick = () => cmPickClip();
  if ($('#gp-top')) cmBindPosts($('#gp-top'));
  const fb = $('#gp-fol');
  fb.onclick = async () => {
    if (!CM.me) return cmSignInModal(() => cmGamePage(name));
    const on = fb.classList.contains('on'); fb.disabled = true;
    try {
      const x = await call('cm:api', on ? 'DELETE' : 'POST', '/api/s/game/follow?name=' + encodeURIComponent(g.name));
      fb.classList.toggle('on', x.following); fb.classList.toggle('brass', !x.following); fb.textContent = x.following ? cmT('g_following') : cmT('g_follow');
      const n = $$('.gp-n b', root)[2]; if (n) n.textContent = nfmt(x.followers);
      if (x.following) flash(cmT('g_followed'), 3500);
    } catch (e) { flash(friendly(e.message)); }
    fb.disabled = false;
  };
  cmLoadFeed();
}

async function cmLoadFriends() {
  const sec = $('#hf-friends-sec'), el = $('#hf-friends'); if (!el) return;
  if (!CM.me) { sec.hidden = true; return; }
  try { await cmFast('/api/s/feed?tab=following', (r) => cmDrawFriends(sec, el, r.posts || [])); } catch { cmDrawFriends(sec, el, []); }
}
async function cmDrawFriends(sec, el, posts) {
  posts = posts.filter((p) => p.user.id !== CM.me.id && (!CM.game || p.game === CM.game)).slice(0, 12);
  CM.friends = posts;
  if (!el.isConnected) return;
  if (!posts.length) {
    // nobody to show yet: suggest people to follow instead
    let users = []; try { users = (await call('cm:kept', '/api/s/suggest')) || await call('cm:api', 'GET', '/api/s/suggest'); users = users.users || []; } catch {}
    if (!users.length || CM.game) { sec.hidden = true; return; }
    sec.hidden = false; $('h2', sec).textContent = cmT('who');
    el.innerHTML = users.map((u) => `<div class="hf-u" data-prof="${esc(u.handle)}">${avatarHtml(u, 56)}<b>${nameHtml(u)}</b><span><bdi dir="ltr">@${esc(u.handle)}</bdi></span><button class="btn sm cm-follow" data-follow="${esc(u.id)}">${cmT('follow')}</button></div>`).join('');
    cmBindProfLinks(el); cmBindFollow(el); return;
  }
  sec.hidden = false; $('h2', sec).textContent = cmT('friends');
  el.innerHTML = posts.map(cmPostHtml).join(''); cmBindPosts(el);
}

// the profile's colour: on its own page it is the colour of everything the page marks (ring, buttons, tabs, the light behind the name)
const PA = (u) => (/^#[0-9a-f]{6}$/i.test((u && u.accent) || '') ? u.accent : '#ffc93c');
const paVars = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return `--pa:${c};--pa-on:${(r * 299 + g * 587 + b * 114) / 1000 > 120 ? '#120d02' : '#fff'}`; };
function cmBanStyle(u) {
  if (u.banner) return `background-image:url('${esc(u.banner)}')`;
  const a = PA(u);
  return `background:radial-gradient(120% 140% at 0% 0%, ${a} 0%, transparent 55%), radial-gradient(90% 120% at 100% 100%, ${a}55 0%, transparent 60%), var(--surface-3)`;
}

async function cmLoadFeed(more) {
  const el = $('#cm-feed'); if (!el || (CM.busy && more)) return; CM.busy = true;
  const tok = CM.feedTok = (CM.feedTok || 0) + 1;
  try {
    const before = more && CM.feed.length ? CM.feed[CM.feed.length - 1].created : '';
    const url = `/api/s/feed?tab=${CM.tab}${CM.game ? '&game=' + encodeURIComponent(CM.game) : ''}${before ? '&before=' + before : ''}`;
    if (!more) { // the first page: what was shown last time at once, then the fresh one
      const k = await call('cm:kept', url).catch(() => null);
      if (k && tok === CM.feedTok && el.isConnected) { CM.busy = false; cmFeedDraw(el, k, false); CM.busy = true; }
      call('cm:api', 'GET', url).then((r) => { if (tok === CM.feedTok && el.isConnected && JSON.stringify(r) !== JSON.stringify(k)) cmFeedDraw(el, r, false); })
        .catch((e) => { if (!k && tok === CM.feedTok && el.isConnected) cmFeedErr(el, e); }).finally(() => { CM.busy = false; });
      return;
    }
    const r = await call('cm:api', 'GET', url);
    if (tok !== CM.feedTok || !el.isConnected) return;
    cmFeedDraw(el, r, more);
  } catch (e) { if (el.isConnected) cmFeedErr(el, e); }
  finally { if (more) CM.busy = false; }
}
function cmFeedDraw(el, r, more) {
    CM.feed = more ? CM.feed.concat(r.posts) : r.posts;
    $('#cm-more')?.remove();
    if (!CM.feed.length) el.innerHTML = `<div class="cm-empty wide"><div class="cm-empty-ic">${ICO.play}</div><h3>${CM.game ? cmT('game_empty') : cmT('empty_all')}</h3><p>${cmT('empty_d')}</p><button class="btn brass" id="cm-new2">${icon('i-up')} ${cmT('post_first')}</button></div>`;
    else el.innerHTML = CM.feed.map(cmPostHtml).join('');
    if (r.posts.length >= 20 && CM.tab !== 'top') el.insertAdjacentHTML('afterend', `<button class="btn cm-more" id="cm-more">${cmT('more')}</button>`);
    if ($('#cm-new2')) $('#cm-new2').onclick = () => cmPickClip();
    if ($('#cm-more')) $('#cm-more').onclick = () => cmLoadFeed(true);
    cmBindPosts(el);
}
function cmFeedErr(el, e) {
  el.innerHTML = `<div class="cm-empty wide"><h3>${cmT('offline')}</h3><p>${esc(friendly(e.message))}</p><button class="btn" id="cm-retry">${t('retry') || 'Retry'}</button></div>`; $('#cm-retry').onclick = () => cmLoadFeed();
}

// one clip tile: picture (plays silently on hover), who posted it, likes / comments / views
function cmPostHtml(p) {
  return `<article class="hf-t" data-post="${p.id}">
    <div class="hf-th" data-open="${p.id}">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy">` : ''}
      <span class="hf-pl">${ICO.play}</span>${p.dur ? `<span class="cm-dur num">${fmtTime(p.dur)}</span>` : ''}${p.game ? `<span class="hf-gm" dir="auto">${esc(p.game)}</span>` : ''}${p.vis && p.vis !== 'public' ? `<span class="hf-vis" title="${esc(t('vis_' + p.vis))}">${VIS_ICO[p.vis] || ''}</span>` : ''}
      ${CM.me && p.user.id === CM.me.id ? `<button class="cm-x" data-del="${p.id}" title="${cmT('delete')}">${icon('i-trash')}</button>` : ''}<span class="hf-qa"><button class="cm-a sv ${p.saved ? 'on' : ''}" data-save="${p.id}" title="${cmT(p.saved ? 'saved' : 'save')}">${ICO.save}</button><button class="cm-a" data-copy="${p.id}" title="${cmT('copy_link')}">${ICO.link}</button></span></div>
    <div class="hf-meta"><span data-prof="${esc(p.user.handle)}">${avatarHtml(p.user, 34)}</span>
      <div class="hf-tx"><b dir="auto" data-open="${p.id}" title="${esc(p.title || '')}">${p.title ? cmTitle(p.title) : esc(p.game || '—')}</b>
        <span><i data-prof="${esc(p.user.handle)}">${nameHtml(p.user)}</i> · ${ago(p.created)}</span></div></div>
    <footer class="cm-act">
      <button class="cm-a like ${p.liked ? 'on' : ''}" data-like="${p.id}">${ICO.heart}<span class="num">${nfmt(p.likes)}</span></button>
      <button class="cm-a" data-open="${p.id}">${ICO.chat}<span class="num">${nfmt(p.comments)}</span></button>
      <span class="cm-a ro">${ICO.eye}<span class="num">${nfmt(p.views)}</span></span>
      ${cmRxSum(p)}
    </footer></article>`;
}
// the reactions on a tile, small: the top ones and their total
function cmRxSum(p) {
  const e = Object.entries(p.rx || {}).filter(([k, n]) => REACT[k] && n > 0).sort((a, b) => b[1] - a[1]); if (!e.length) return '';
  return `<span class="cm-rxs" data-open="${p.id}">${e.slice(0, 3).map(([k]) => `<i>${REACT[k]}</i>`).join('')}<span class="num">${nfmt(e.reduce((a, [, n]) => a + n, 0))}</span></span>`;
}
// the reaction buttons under a clip (one tap adds, the same tap removes)
function cmRxBar(p) {
  const mine = new Set(p.myRx || []);
  return `<div class="cm-rx" data-rxp="${p.id}">${Object.entries(REACT).map(([k, e]) => `<button type="button" class="${mine.has(k) ? 'on' : ''}" data-rx="${k}"><i>${e}</i><span class="num">${(p.rx || {})[k] ? nfmt(p.rx[k]) : ''}</span></button>`).join('')}</div>`;
}
async function cmReact(p, b, box) {
  if (!CM.me) return cmSignInModal();
  b.disabled = true; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  try { const r = await call('cm:api', 'POST', `/api/s/posts/${p.id}/react`, { e: b.dataset.rx }); p.rx = r.rx; p.myRx = r.myRx; const f = cmFind(p.id); if (f) { f.rx = r.rx; f.myRx = r.myRx; } box.outerHTML = cmRxBar(p); }
  catch (e) { flash(friendly(e.message)); b.disabled = false; }
}
async function cmSave(b) {
  if (!CM.me) return cmSignInModal();
  const id = b.dataset.save, on = !b.classList.contains('on'); b.classList.toggle('on', on);
  try { await call('cm:api', on ? 'POST' : 'DELETE', `/api/s/posts/${id}/save`); flash(cmT(on ? 'saved_ok' : 'unsaved'), 1800); const f = cmFind(id); if (f) f.saved = on; $$(`[data-save="${id}"]`).forEach((x) => { x.classList.toggle('on', on); x.title = cmT(on ? 'saved' : 'save'); }); }
  catch (e) { b.classList.toggle('on', !on); flash(friendly(e.message)); }
}

function cmBindProfLinks(el) { $$('[data-prof]', el).forEach((x) => (x.onclick = (e) => { if (e.target.closest('button') && !e.target.closest('button').dataset.prof) return; e.stopPropagation(); cmProfile(x.dataset.prof); })); }
function cmBindFollow(el) {
  $$('[data-follow]', el).forEach((b) => (b.onclick = async (e) => {
    e.stopPropagation(); const on = !b.classList.contains('on'); b.disabled = true;
    try { const r = await call('cm:api', on ? 'POST' : 'DELETE', `/api/s/follow/${b.dataset.follow}`); b.classList.toggle('on', pvFollowOn(r)); b.classList.toggle('brass', !pvFollowOn(r)); b.textContent = pvFollowText(r); if (r.requested) flash(PVL('أُرسل طلب المتابعة', 'Follow request sent'), 2200); if (b.dataset.pf && CM.profile && CM.profile.user && (CM.profile.user.private || r.requested)) cmProfile(CM.profile.user.handle); } catch (er) { flash(friendly(er.message)); }
    b.disabled = false;
  }));
}
const cmFind = (id) => [CM.feed, CM.friends, CM.profile && CM.profile.posts, CM.gtop, CM.savedList, CM.tagList].reduce((f, l) => f || (l && l.find((x) => x.id === id)), null);
function cmBindPosts(el) {
  cmBindProfLinks(el);
  $$('[data-tag]', el).forEach((a) => (a.onclick = (e) => { e.stopPropagation(); cmTagPage(a.dataset.tag); }));
  $$('.hf-th', el).forEach((th) => {
    const p = cmFind(th.dataset.open); if (!p) return;
    let v = null, tm = null;
    th.onmouseenter = () => { tm = setTimeout(() => { v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.src = p.video; v.className = 'hov'; th.appendChild(v); v.play().catch(() => {}); requestAnimationFrame(() => v && v.classList.add('on')); }, 420); };
    th.onmouseleave = () => { clearTimeout(tm); if (v) { const x = v; v = null; x.classList.remove('on'); setTimeout(() => { x.pause(); x.removeAttribute('src'); x.load(); x.remove(); }, 160); } };
  });
  $$('[data-open]', el).forEach((b) => (b.onclick = (e) => { if (e.target.closest('[data-del]')) return; cmOpenPost(b.dataset.open); }));
  $$('[data-like]', el).forEach((b) => (b.onclick = () => cmLike(b)));
  $$('[data-save]', el).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); cmSave(b); }));
  $$('[data-copy]', el).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); cmCopyLink(b.dataset.copy); }));
  $$('[data-del]', el).forEach((b) => (b.onclick = async (e) => {
    e.stopPropagation(); if (!(await confirmBox(cmT('delete_q')))) return;
    try { await call('cm:api', 'DELETE', `/api/s/posts/${b.dataset.del}`); b.closest('.hf-t, .cm-tile')?.remove(); flash(cmT('deleted')); CM.feed = CM.feed.filter((x) => x.id !== b.dataset.del); if ($('#cm-feed') && !$('#cm-feed .hf-t')) cmLoadFeed(); cmLoadGames(); } catch (e2) { flash(friendly(e2.message)); }
  }));
}
async function cmCopyLink(id) {
  try { await call('share:copyText', `${await call('cm:cloud')}/p/${id}`); flash(t('copied')); } catch (e) { flash(friendly(e.message), 3500, { kind: 'err' }); }
}
async function cmLike(b) {
  if (!CM.me) return cmSignInModal();
  const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.classList.remove('pop'); void b.offsetWidth; if (on) b.classList.add('pop');
  const n = $('.num', b); const cur = Number(b.dataset.n || n.textContent.replace(/\D/g, '')) || 0; FX.num(n, nfmt(Math.max(0, cur + (on ? 1 : -1))), n.textContent);
  try { const r = await call('cm:api', on ? 'POST' : 'DELETE', `/api/s/posts/${b.dataset.like}/like`); FX.num(n, nfmt(r.likes), n.textContent); b.dataset.n = r.likes;
    for (const list of [CM.feed, CM.friends, CM.profile && CM.profile.posts]) { const p = list && list.find((x) => x.id === b.dataset.like); if (p) { p.likes = r.likes; p.liked = on; } }
  } catch (e) { b.classList.toggle('on', !on); flash(friendly(e.message)); }
}
async function confirmBox(q) {
  return new Promise((res) => {
    const m = modal(`<div class="cm-confirm"><p>${esc(q)}</p><div class="row"><span class="grow"></span><button class="btn ghost" data-n>${t('cancel')}</button><button class="btn red" data-y>${cmT('delete')}</button></div></div>`, { small: true, onClose: () => res(false) });
    $('[data-n]', m.el).onclick = () => { m.close(); }; $('[data-y]', m.el).onclick = () => { res(true); m.close(); };
  });
}

// ---------- one post with its comments ----------
async function cmOpenPost(id) {
  const m = modal(`<div class="cm-pv"><div class="cm-load"><div class="spin"></div></div></div>`, { paper: false });
  m.el.classList.add('cm-modal');
  try {
    const r = await call('cm:api', 'GET', `/api/s/posts/${id}`); const p = r.post; CM.canPin = !!r.canPin;
    m.el.querySelector('.cm-pv').innerHTML = `
      <div class="cm-pv-v"><video src="${esc(p.video)}" autoplay playsinline poster="${esc(p.thumb)}"></video></div>
      <div class="cm-pv-s">
        <header class="cm-ph" data-prof="${esc(p.user.handle)}">${avatarHtml(p.user, 40)}<div class="cm-who"><b>${nameHtml(p.user)}</b><span><bdi dir="ltr">@${esc(p.user.handle)}</bdi> · ${ago(p.created)}</span></div></header>
        ${p.title ? `<p class="cm-title" dir="auto">${cmTitle(p.title)}</p>` : ''}${p.game ? `<span class="cm-game">${ICO.pad}${esc(p.game)}</span>` : ''}
        ${p.replyTo ? `<button type="button" class="cm-rto-link" data-openpost="${esc(p.replyTo.id)}">↩ ${cmT('rclip_to').replace('{h}', `<bdi dir="ltr">@${esc(p.replyTo.handle)}</bdi>`)}</button>` : ''}
        ${cmRxBar(p)}
        <div class="cm-rcl"><div class="cm-rcl-h"><b>${cmT('rclips')}${p.replies ? ` <span class="num">${nfmt(p.replies)}</span>` : ''}</b><span class="grow"></span><button type="button" class="btn sm" id="pv-rclip">${icon('i-film')} ${cmT('rclip')}</button></div>${p.replies ? '<div class="cm-rcl-l" id="cm-rcl-l"><div class="spin"></div></div>' : ''}</div>
        <div class="cm-act"><button class="cm-a like ${p.liked ? 'on' : ''}" data-like="${p.id}">${ICO.heart}<span class="num">${nfmt(p.likes)}</span></button><span class="cm-a ro">${ICO.eye}<span class="num">${nfmt(p.views)}</span></span><button class="cm-a sv ${p.saved ? 'on' : ''}" data-save="${p.id}" title="${cmT(p.saved ? 'saved' : 'save')}">${ICO.save}</button>${!CM.me || p.user.id !== CM.me.id ? `<button class="cm-a rp ${p.reposted ? 'on' : ''}" id="pv-rp" title="${cmT(p.reposted ? 'rp_undo' : 'rp')}" ${p.vis !== 'public' ? 'hidden' : ''}>${ICO.repost}<span class="num">${p.reposts ? nfmt(p.reposts) : ''}</span></button>` : p.reposts ? `<span class="cm-a ro" title="${cmT('rp_n')}">${ICO.repost}<span class="num">${nfmt(p.reposts)}</span></span>` : ''}${CM.me && p.user.id === CM.me.id ? `<button class="cm-a" id="pv-cover" title="${cmT('cover_set')}">${ICO.pic}</button>` : ''}${CM.me && p.user.id === CM.me.id ? `<div class="pb2-vw up"><button type="button" class="cm-a pv-vis" id="pv-vis"></button><div class="pb2-vm hidden" id="pv-vm" role="menu"></div></div>` : ''}<span class="grow"></span><button class="cm-a dc" data-dshare="${p.id}" title="${cmT('share_dc')}">${ICO.discord}</button><button class="cm-a" data-copy="${p.id}" title="${cmT('copy_link')}">${ICO.link}</button>${CM.me && p.user.id !== CM.me.id ? `<button class="cm-a" data-rep="${p.id}" title="${cmT('report')}">${FLAG}</button>` : ''}</div>
        <div class="cm-cs" id="cm-cs">${cmThread(r.comments) || `<p class="cm-nocs">${cmT('no_comments')}</p>`}</div>
        ${CM.me ? `<div class="cm-rto" id="cm-rto" hidden><span></span><button type="button" class="cm-x" id="cm-rto-x">✕</button></div><form class="cm-cf" id="cm-cf">${avatarHtml(CM.me, 32)}<input type="text" maxlength="500" placeholder="${cmT('comment_ph')}" dir="auto"><button class="cm-emo-b" type="button" id="cm-emo" title="${cmT('emoji')}" aria-label="${cmT('emoji')}">😊</button><button class="btn brass sm" type="submit">${cmT('send')}</button></form>` : `<button class="btn brass cm-cf-in" id="cm-cf-in">${cmT('signin_comment')}</button>`}
      </div>`;
    call('cm:api', 'POST', `/api/s/posts/${p.id}/view`).catch(() => {});
    const el = m.el;
    if ($('#pv-vis', el)) {
      const vb = $('#pv-vis', el), vm = $('#pv-vm', el);
      const paintV = () => {
        const v = p.vis || 'public';
        vb.innerHTML = `${VIS_ICO[v]}<span>${t('vis_' + v)}</span>`; vb.title = t('vis_who');
        vm.innerHTML = VIS_KEYS.filter((k) => !(CM.me && CM.me.private && VIS_LINK(k))).map((k) => `<button type="button" role="menuitemradio" aria-checked="${k === v}" data-v="${k}">${VIS_ICO[k]}<span><b>${t('vis_' + k)}</b><small>${t('vis_' + k + '_d')}</small></span>${k === v ? '<em>✓</em>' : ''}</button>`).join('');
        $$('[data-v]', vm).forEach((b) => (b.onclick = () => { vm.classList.add('hidden'); if (b.dataset.v !== (p.vis || 'public')) cmSetVis(p, b.dataset.v, () => { paintV(); const f = cmFind(p.id); if (f) f.vis = p.vis; }); }));
      };
      paintV();
      vb.onclick = (e) => { e.stopPropagation(); vm.classList.toggle('hidden'); };
      el.addEventListener('click', (e) => { if (!e.target.closest('.pb2-vw')) vm.classList.add('hidden'); });
    }
    { const pv = $('.cm-pv-v video', el); if (pv) qPlayer(pv, { keys: true }); }
    $$('[data-like]', el).forEach((b) => (b.onclick = () => cmLike(b)));
    $$('[data-save]', el).forEach((b) => (b.onclick = () => cmSave(b)));
    $$('[data-copy]', el).forEach((b) => (b.onclick = () => cmCopyLink(b.dataset.copy))); // 1.4.6: the link button in an open post did nothing
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-rx]'); if (b && !b.disabled) cmReact(p, b, b.closest('.cm-rx')); });
    if ($('#pv-rp', el)) $('#pv-rp', el).onclick = async (e) => {
      if (!CM.me) { m.close(); return cmSignInModal(); }
      const b = e.currentTarget;
      if (p.reposted) { try { await call('cm:api', 'DELETE', `/api/s/posts/${p.id}/repost`); p.reposted = false; p.reposts = Math.max(0, (p.reposts || 1) - 1); b.classList.remove('on'); $('.num', b).textContent = p.reposts ? nfmt(p.reposts) : ''; flash(cmT('rp_undone'), 1800); } catch (er) { flash(friendly(er.message)); } return; }
      const q = modal(`<div class="rpm"><h3>${ICO.repost}${cmT('rp')}</h3><p class="hint">${cmT('rp_d')}</p><textarea id="rp-b" rows="3" maxlength="200" dir="auto" placeholder="${cmT('rp_ph')}"></textarea>
        <div class="row" style="margin-top:12px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="rp-go">${cmT('rp')}</button></div></div>`, { small: true });
      $$('[data-close]', q.el).forEach((x) => (x.onclick = q.close));
      $('#rp-go', q.el).onclick = async () => { try { await call('cm:api', 'POST', `/api/s/posts/${p.id}/repost`, { body: $('#rp-b', q.el).value }); q.close(); p.reposted = true; p.reposts = (p.reposts || 0) + 1; b.classList.add('on'); $('.num', b).textContent = nfmt(p.reposts); flash(cmT('rp_ok'), 2200); } catch (er) { flash(friendly(er.message)); } };
    };
    if ($('#pv-cover', el)) $('#pv-cover', el).onclick = async (e) => {
      const b = e.currentTarget, v = $('.cm-pv-v video', el); b.disabled = true;
      try { const r = await call('cm:cover', p.id, v ? v.currentTime : 0); if (r && r.thumb) { p.thumb = r.thumb; const f = cmFind(p.id); if (f) f.thumb = r.thumb; } flash(cmT('cover_ok'), 2200); } catch (er) { flash(friendly(er.message), 3500, { kind: 'err' }); }
      b.disabled = false;
    };
    if ($('[data-rep]', el)) $('[data-rep]', el).onclick = () => cmReport('post', p.id);
    // 1.4.4: answers with a clip
    $('#pv-rclip', el).onclick = () => { if (!CM.me) { m.close(); return cmSignInModal(); } m.close(); cmPickClip({ id: p.id, handle: p.user.handle }); };
    $$('[data-openpost]', el).forEach((b) => (b.onclick = () => { m.close(); cmOpenPost(b.dataset.openpost); }));
    if (p.replies) call('cm:api', 'GET', `/api/s/posts/${p.id}/replies`).then((rr) => {
      const box = $('#cm-rcl-l', el); if (!box) return;
      box.innerHTML = (rr.posts || []).map((q) => `<button type="button" class="cm-rcl-i" data-openpost="${esc(q.id)}" title="${esc(q.title || '')}"><img src="${esc(q.thumb)}" alt="" loading="lazy"><span>${avatarHtml(q.user, 18)}<bdi dir="ltr">@${esc(q.user.handle)}</bdi></span></button>`).join('');
      $$('[data-openpost]', box).forEach((b) => (b.onclick = () => { m.close(); cmOpenPost(b.dataset.openpost); }));
    }).catch(() => { const box = $('#cm-rcl-l', el); if (box) box.remove(); });
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-crep]'); if (b) cmReport('comment', b.dataset.crep); });
    $$('[data-prof]', el).forEach((x) => (x.onclick = () => { m.close(); cmProfile(x.dataset.prof); }));
    const bindDel = () => $$('[data-cdel]', el).forEach((b) => (b.onclick = async () => { if (b.classList.contains('mod') && !(await confirmBox(cmT('c_del_q')))) return; try { await call('cm:api', 'DELETE', `/api/s/comments/${b.dataset.cdel}`); const c = b.closest('.cm-c'); const kids = c.nextElementSibling && c.nextElementSibling.classList.contains('cm-replies') ? c.nextElementSibling : null; if (kids && !c.classList.contains('rp')) kids.remove(); c.remove(); } catch (e) { flash(friendly(e.message)); } }));
    bindDel();
    let replyTo = null;
    const setReply = (cid, handle) => { replyTo = cid; const bx = $('#cm-rto', el); if (!bx) return; bx.hidden = !cid; $('span', bx).innerHTML = cid ? cmT('replying').replace('{h}', `<bdi>@${esc(handle)}</bdi>`) : ''; const inp = $('#cm-cf input', el); if (cid) { if (!inp.value.includes('@' + handle)) inp.value = `@${handle} ` + inp.value; inp.focus(); } };
    if ($('#cm-rto-x', el)) $('#cm-rto-x', el).onclick = () => setReply(null);
    el.addEventListener('click', (e) => {
      const rb = e.target.closest('[data-creply]'); if (rb) { if (!CM.me) { m.close(); return cmSignInModal(); } setReply(rb.dataset.creply, rb.dataset.h); }
      const mb = e.target.closest('[data-mention]'); if (mb) { m.close(); cmProfile(mb.dataset.mention); }
      const tg = e.target.closest('[data-tag]'); if (tg) { e.stopPropagation(); m.close(); cmTagPage(tg.dataset.tag); }
      const ts = e.target.closest('[data-ts]'); if (ts) { const v = $('.cm-pv-v video', el); if (v) { v.currentTime = Math.min(Number(ts.dataset.ts), Math.max(0, (v.duration || 1e9) - 0.2)); v.play().catch(() => {}); } }
      const pb = e.target.closest('[data-cpin]'); if (pb) (async () => {
        const on = !(r.comments.find((c) => c.id === pb.dataset.cpin) || {}).pinned; pb.disabled = true;
        try { await call('cm:api', on ? 'PUT' : 'DELETE', `/api/s/posts/${p.id}/pin`, on ? { cid: pb.dataset.cpin } : undefined); r.comments.forEach((c) => (c.pinned = on && c.id === pb.dataset.cpin)); $('#cm-cs', el).innerHTML = cmThread(r.comments); bindDel(); flash(cmT(on ? 'c_pinned_ok' : 'c_unpinned_ok'), 1800); }
        catch (er) { flash(friendly(er.message)); pb.disabled = false; }
      })();
    });
    $$('[data-dshare]', el).forEach((b) => (b.onclick = () => (VIS_LINK(p.vis) ? cmShareDiscord(p.id) : flash(t('pb_dc_pub'), 4000))));
    if ($('#cm-cf-in', el)) $('#cm-cf-in', el).onclick = () => { m.close(); cmSignInModal(); };
    if ($('#cm-emo', el)) $('#cm-emo', el).onclick = (e) => cmEmoji(e.currentTarget, $('#cm-cf input', el));
    if ($('#cm-cf', el)) $('#cm-cf', el).onsubmit = async (e) => {
      e.preventDefault(); const inp = $('input', e.target); const body = inp.value.trim(); if (!body) return; inp.disabled = true;
      try { const c = (await call('cm:api', 'POST', `/api/s/posts/${p.id}/comments`, { body, replyTo })).comment; const cs = $('#cm-cs', el); $('.cm-nocs', cs)?.remove();
        if (c.replyTo) { const top = $(`.cm-c[data-cid="${c.replyTo}"]`, cs); let box = top && top.nextElementSibling && top.nextElementSibling.classList.contains('cm-replies') ? top.nextElementSibling : null;
          if (top && !box) { top.insertAdjacentHTML('afterend', '<div class="cm-replies"></div>'); box = top.nextElementSibling; }
          if (box) { box.insertAdjacentHTML('beforeend', cmCommentHtml(c, true)); box.lastElementChild.scrollIntoView({ block: 'nearest' }); } else cs.insertAdjacentHTML('beforeend', cmCommentHtml(c)); }
        else { cs.insertAdjacentHTML('beforeend', cmCommentHtml(c)); cs.scrollTop = cs.scrollHeight; }
        inp.value = ''; setReply(null); bindDel();
        const f = CM.feed.find((x) => x.id === p.id); if (f) f.comments++; } catch (er) { flash(/slow down/.test(er.message) ? cmT('slow') : /duplicate/.test(er.message) ? cmT('dup') : friendly(er.message), 3500); }
      inp.disabled = false; inp.focus();
    };
  } catch (e) { m.el.querySelector('.cm-pv').innerHTML = `<div class="cm-empty"><h3>${cmT('gone')}</h3></div>`; }
}
// @someone becomes a link to their profile
const TAG_RE = /(^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]{2,30})/gu;
const tagLinks = (html) => html.replace(TAG_RE, (all, pre, tg) => `${pre}<a class="cm-tagl" data-tag="${tg}"><bdi>#${tg}</bdi></a>`);
const cmTitle = (t0) => tagLinks(esc(t0));
// "0:12" / "1:05:30" in a comment: a link that jumps the clip to that moment
const tsLinks = (html) => html.replace(/(^|[^\d:])((?:(\d{1,2}):)?(\d{1,2}):([0-5]\d))(?![\d:])/g, (all, pre, txt, h, mi, se) => `${pre}<a class="cm-ts" data-ts="${(Number(h) || 0) * 3600 + Number(mi) * 60 + Number(se)}" dir="ltr">${txt}</a>`);
const cmBody = (t0) => tsLinks(tagLinks(esc(t0).replace(/@([\p{L}\p{N}_.]{1,30})/gu, (all, h) => `<a class="cm-men" data-mention="${h}">@${h}</a>`)));
function cmThread(list) {
  const kids = {}; for (const c of list) if (c.replyTo) (kids[c.replyTo] = kids[c.replyTo] || []).push(c);
  const tops = list.filter((c) => !c.replyTo || !list.some((x) => x.id === c.replyTo)).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)); // the pinned comment first
  return tops.map((c) => cmCommentHtml(c) + (kids[c.id] ? `<div class="cm-replies">${kids[c.id].map((r) => cmCommentHtml(r, true)).join('')}</div>` : '')).join('');
}
const cmCommentHtml = (c, isReply) => `<div class="cm-c ${isReply ? 'rp' : ''} ${c.pinned ? 'pin' : ''}" data-cid="${c.id}">${avatarHtml(c.user, isReply ? 26 : 32)}<div class="cm-cb">${c.pinned ? `<em class="cm-pinl">${ICO.pin}${cmT('c_pinned')}</em>` : ''}<div><b>${nameHtml(c.user)}</b> <span><bdi dir="ltr">@${esc(c.user.handle)}</bdi> · ${ago(c.created)}</span></div><p dir="auto">${cmBody(c.body)}</p><button class="cm-rb" data-creply="${isReply ? c.replyTo || c.id : c.id}" data-h="${esc(c.user.handle)}">${cmT('reply')}</button>${!isReply && CM.canPin ? `<button class="cm-rb" data-cpin="${c.id}">${cmT(c.pinned ? 'c_unpin' : 'c_pin')}</button>` : ''}</div>${c.canDelete || c.mine ? `<button class="cm-x ${c.byStaff ? 'mod' : ''}" data-cdel="${c.id}" title="${cmT(c.byStaff ? 'c_del_mod' : 'delete')}">${icon('i-trash')}</button>` : ''}${CM.me && !c.mine ? `<button class="cm-x" data-crep="${c.id}" title="${cmT('report')}">${FLAG}</button>` : ''}</div>`;

// ---------- profile ----------
// ---------- trophies: earned by the number of clips posted (kept once earned) ----------
const TROPHY = { 1: ['أول لقطة', 'First clip', '#d08a4e'], 5: ['بداية الحكاية', 'Getting started', '#c3ccd8'], 10: ['جامع اللقطات', 'Clip collector', '#ffc93c'], 25: ['عين الكاميرا', 'Camera eye', '#2fd6b5'],
  50: ['صانع لحظات', 'Moment maker', '#38c8ff'], 100: ['أسطورة الترجيع', 'Rewind legend', '#b06bff'], 250: ['ماستر Qumrh', 'Qumrh master', '#ff4fb8'], 500: ['خالد في الأرشيف', 'Hall of fame', '#ff5b3a'] };
const trophyName = (lv) => (TROPHY[lv] ? TROPHY[lv][S.settings.language === 'en' ? 1 : 0] : String(lv));
// a lens: a metal ring in the trophy's colour with the shutter blades, and how many clips it took in the middle
let TRN = 0;
function trophyIcon(lv, size = 44, locked) {
  const c = locked ? '#5a5a64' : (TROPHY[lv] || TROPHY[1])[2], id = 'trg' + ++TRN, n = String(lv), fs = n.length === 1 ? 19 : n.length === 2 ? 17 : 14;
  const blades = Array.from({ length: 6 }, (_, i) => `<path d="M32 8.5 32 13.5" transform="rotate(${i * 60 + 15} 32 32)" />`).join('');
  return `<svg class="tr-ic ${locked ? 'lk' : ''}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${locked ? 0.35 : 0.85}"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".5"/></linearGradient></defs>
    <circle cx="32" cy="32" r="28" fill="url(#${id})"/><circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="1.2"/>
    <g stroke="rgba(10,10,14,.45)" stroke-width="2.2" stroke-linecap="round">${blades}</g>
    <circle cx="32" cy="32" r="18.5" fill="#121216"/><circle cx="32" cy="32" r="18.5" fill="none" stroke="${c}" stroke-opacity=".55" stroke-width="1.4"/>
    <text x="32" y="32.5" text-anchor="middle" dominant-baseline="central" font-size="${fs}" font-weight="800" fill="${locked ? '#8a8a94' : '#fff'}" style="font-family:inherit">${n}</text></svg>`;
}
const trophyNote = (lv) => (S.settings.language === 'en' ? `You earned the <b>${trophyName(lv)}</b> trophy — ${lv} clip${lv > 1 ? 's' : ''} posted!` : `حصلت على تروفي <b>«${trophyName(lv)}»</b> — نشرت ${lv} ${lv === 1 ? 'لقطة' : lv <= 10 ? 'لقطات' : 'لقطة'}!`);
// the badge next to the name: the highest trophy earned (on your own profile, the first one still locked, so you can open the list)
function trophyBadge(u) {
  const t = u.trophies; if (!t || !t.list) return '';
  const got = t.list.filter((x) => x.got), top = got[got.length - 1];
  if (!top && !u.isMe) return '';
  const lv = top ? top.level : t.list[0].level, en = S.settings.language === 'en';
  return `<button class="pf-trb ${top ? '' : 'none'}" id="pf-trb" title="${esc(top ? trophyName(lv) : en ? 'Trophies' : 'التروفيهات')}">${trophyIcon(lv, 26, !top)}</button>`;
}
// every trophy, what is earned and how far the next ones are
function trophyList(u) {
  const t = u.trophies, en = S.settings.language === 'en', got = t.list.filter((x) => x.got), next = t.list.find((x) => !x.got);
  const prev = got.length ? got[got.length - 1].level : 0, pct = next ? Math.max(3, Math.round(((t.clips - prev) / (next.level - prev)) * 100)) : 100;
  const left = next ? next.level - t.clips : 0;
  const clipsW = (n) => (en ? `${n} clip${n === 1 ? '' : 's'}` : `${n} ${n === 1 ? 'لقطة' : n === 2 ? 'لقطتين' : n <= 10 ? 'لقطات' : 'لقطة'}`);
  const when = (at) => new Date(at).toLocaleDateString(en ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' });
  const top = got[got.length - 1];
  const m = modal(`<div class="trm">
    <div class="trm-hero">${trophyIcon(top ? top.level : t.list[0].level, 84, !top)}<div>
      <b>${top ? esc(trophyName(top.level)) : en ? 'No trophy yet' : 'لا يوجد تروفي بعد'}</b>
      <span>${u.isMe ? (en ? `You posted ${clipsW(t.clips)}` : `نشرت ${clipsW(t.clips)}`) : (en ? `${clipsW(t.clips)} posted` : `نشر ${clipsW(t.clips)}`)} · ${got.length}/${t.list.length}</span></div></div>
    ${next ? `<div class="trm-next"><div class="trm-bar"><i style="width:${pct}%"></i></div><span>${en ? `${clipsW(left)} left for <b>${esc(trophyName(next.level))}</b>` : `بقي ${clipsW(left)} على <b>«${esc(trophyName(next.level))}»</b>`}</span></div>`
      : `<div class="trm-next"><span>${en ? 'Every trophy earned!' : 'جمعت كل التروفيهات!'}</span></div>`}
    <div class="trm-list">${t.list.map((x) => `<div class="trm-row ${x.got ? 'got' : ''}">${trophyIcon(x.level, 40, !x.got)}<div class="trm-tx"><b>${esc(trophyName(x.level))}</b><span>${en ? `Post ${clipsW(x.level)}` : `انشر ${clipsW(x.level)}`}</span></div>
      <em>${x.got ? `<i class="trm-ok">✓</i>${x.at ? when(x.at) : ''}` : en ? `${clipsW(x.level - t.clips)} left` : `بقي ${clipsW(x.level - t.clips)}`}</em></div>`).join('')}</div>
    </div>`);
  m.el.classList.add('trm-modal');
}
// a level: its badge, how far to the next one, the looks still to come and how points are earned
function cmLevel(u) {
  const L = u.level || { level: u.lv || 1, xp: 0, from: 0, to: 100 }, pct = Math.max(3, Math.min(100, Math.round(((L.xp - L.from) / Math.max(1, L.to - L.from)) * 100)));
  const en = S.settings.language === 'en', row = (k, n) => `<div class="lvm-r"><span>${cmT('xp_' + k)}</span><b class="num">+${n} ${cmT('pts')}</b></div>`;
  // the next new looks: every ten levels a new colour, every hundred a new shape
  const ups = []; for (let l = (Math.floor(L.level / 10) + 1) * 10; l <= 999 && ups.length < 5; l += l < (Math.floor(L.level / 100) + 1) * 100 ? 10 : 100) ups.push(l);
  if (L.level < 999 && ups[ups.length - 1] !== 999 && ups.length < 6 && L.level >= 900) ups.push(999);
  const m = modal(`<div class="lvm"><div class="lvm-h">${lvBadge(L.level, 76, 'big')}<div><b>${cmT('lv_h').replace('{n}', L.level)}</b><span class="num">${nfmt(L.xp)} ${cmT('pts')}</span></div></div>
    ${L.level < 999 ? `<div class="trm-next"><div class="trm-bar" style="--bc:${lvCol(L.level)}"><i style="width:${pct}%"></i></div><span>${cmT('lv_left').replace('{n}', `<b class="num">${nfmt(Math.max(0, L.to - L.xp))}</b>`).replace('{l}', L.level + 1)}</span></div>` : `<div class="trm-next"><span>${en ? 'The highest level!' : 'أعلى مستوى!'}</span></div>`}
    ${ups.length ? `<h4>${en ? 'Looks still to come' : 'الأشكال القادمة'}</h4><div class="lvm-up">${ups.map((l) => `<span>${lvBadge(l, 40)}<em class="num">${en ? 'Lv' : 'مستوى'} ${l}</em></span>`).join('')}</div>` : ''}
    <h4>${cmT('lv_how')}</h4><div class="lvm-l">${row('post', 20)}${row('like', 2)}${row('comment', 3)}${row('react', 1)}${row('out', 1)}</div>
    <p class="hint">${cmT('lv_frames')}</p>${CM.me && CM.me.owner && typeof adBadges === 'function' ? `<button class="btn sm ghost lvm-own" id="lvm-own">${en ? 'Edit level & achievements' : 'عدّل المستوى والإنجازات'}</button>` : ''}</div>`);
  m.el.classList.add('lvm-modal');
  if ($('#lvm-own', m.el)) $('#lvm-own', m.el).onclick = () => { m.close(); adBadges(u); };
}
// ⋯ on someone's profile: mute / block
function cmUserMenu(btn, u) {
  const old = $('#pf-um'); if (old) { old.remove(); return; }
  const mnu = document.createElement('div'); mnu.id = 'pf-um'; mnu.className = 'pf-um';
  mnu.innerHTML = `<button data-um="mute">${u.mutedByMe ? cmT('unmute') : cmT('mute')}</button><button class="red" data-um="block">${cmT('block')}</button>`;
  document.body.appendChild(mnu);
  const r = btn.getBoundingClientRect(); mnu.style.top = r.bottom + 6 + 'px'; mnu.style.left = Math.max(8, Math.min(innerWidth - 200, r.left + r.width / 2 - 95)) + 'px';
  const close = (e) => { if (!mnu.contains(e.target) && e.target !== btn) { mnu.remove(); document.removeEventListener('pointerdown', close, true); } };
  setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
  $('[data-um="mute"]', mnu).onclick = async () => { mnu.remove(); const on = !u.mutedByMe; try { await call('cm:api', on ? 'POST' : 'DELETE', `/api/s/users/${u.id}/mute`); flash(cmT(on ? 'muted_ok' : 'unmuted_ok'), 2200); cmProfile(u.handle); } catch (e) { flash(friendly(e.message)); } };
  $('[data-um="block"]', mnu).onclick = async () => {
    mnu.remove();
    const ok = await new Promise((res) => { const m = modal(`<div class="cm-confirm"><p><b>${cmT('block_q').replace('{h}', `<bdi>${esc(u.handle)}</bdi>`)}</b></p><p class="hint">${cmT('block_d')}</p><div class="row"><span class="grow"></span><button class="btn ghost" data-n>${t('cancel')}</button><button class="btn red" data-y>${cmT('block')}</button></div></div>`, { small: true, onClose: () => res(false) }); $('[data-n]', m.el).onclick = () => m.close(); $('[data-y]', m.el).onclick = () => { res(true); m.close(); }; });
    if (!ok) return;
    try { await call('cm:api', 'POST', `/api/s/users/${u.id}/block`); flash(cmT('blocked_ok'), 2200); CM.feed = CM.feed.filter((x) => x.user.id !== u.id); cmProfile(u.handle); } catch (e) { flash(friendly(e.message)); }
  };
}
function cmBlockedProfile(root, u) {
  root.innerHTML = `<div class="pf"><div class="pf-ban" style="${cmBanStyle(u)}"><button class="pf-back" id="cm-back" title="${cmT('back')}">${icon('i-arrow')}</button></div>
    <section class="pf-card"><div class="pf-top"><div class="pf-av">${avatarHtml(u, 118)}</div></div>
      <div class="pf-id"><h1>${nameHtml(u)}</h1><div class="pf-sub"><bdi dir="ltr" class="pf-h">@${esc(u.handle)}</bdi></div></div>
      <div class="pf-blk">${ICO.dots}<div><b>${cmT('blocked_h')}</b><span>${cmT('blocked_s')}</span></div><button class="btn" id="pf-unblock">${cmT('unblock')}</button></div></section></div>`;
  $('#cm-back').onclick = () => { CM.view = 'feed'; renderCommunity(); };
  $('#pf-unblock').onclick = async () => { try { await call('cm:api', 'DELETE', `/api/s/users/${u.id}/block`); flash(cmT('unblocked_ok'), 2200); cmProfile(u.handle); } catch (e) { flash(friendly(e.message)); } };
}
// clips this person reposted (each keeps its own owner, with the line they added)
async function cmRepostsInto(grid, u) {
  if (!grid) return; grid.innerHTML = `<div class="cm-load sm"><div class="spin"></div></div>`;
  let r; try { r = await call('cm:api', 'GET', `/api/s/u/${encodeURIComponent(u.handle)}/reposts`); } catch (e) { grid.innerHTML = `<div class="cm-empty wide"><h3>${esc(friendly(e.message))}</h3></div>`; return; }
  CM.savedList = r.posts;
  grid.innerHTML = r.posts.length ? r.posts.map((p) => `<button class="cm-tile rpt" data-open="${p.id}">${p.thumb ? `<img src="${esc(p.thumb)}" loading="lazy" alt="">` : ''}<span class="rp-tag">${ICO.repost}</span><span class="cm-tile-o">${p.repost.body ? `<q dir="auto">${esc(p.repost.body)}</q>` : ''}<b dir="auto">${esc(p.title || '')}</b><i>${avatarHtml(p.user, 18)} <bdi>@${esc(p.user.handle)}</bdi></i></span>${p.dur ? `<span class="cm-dur num">${fmtTime(p.dur)}</span>` : ''}</button>`).join('')
    : `<div class="cm-empty wide"><div class="cm-empty-ic">${ICO.repost}</div><h3>${cmT('rp_none')}</h3></div>`;
  $$('[data-open]', grid).forEach((b) => (b.onclick = () => cmOpenPost(b.dataset.open)));
}
// your saved clips (only you see them)
async function cmSavedInto(grid) {
  if (!grid) return; grid.innerHTML = `<div class="cm-load sm"><div class="spin"></div></div>`;
  let r; try { r = await call('cm:api', 'GET', '/api/s/me/saved'); } catch (e) { grid.innerHTML = `<div class="cm-empty wide"><h3>${esc(friendly(e.message))}</h3></div>`; return; }
  CM.savedList = r.posts;
  grid.innerHTML = r.posts.length ? r.posts.map((p) => `<button class="cm-tile" data-open="${p.id}">${p.thumb ? `<img src="${esc(p.thumb)}" loading="lazy" alt="">` : ''}<span class="cm-pinb on" data-save="${p.id}" title="${cmT('saved')}">${ICO.save}</span><span class="cm-tile-o"><b dir="auto">${esc(p.title || '')}</b><i>${avatarHtml(p.user, 18)} <bdi>@${esc(p.user.handle)}</bdi></i></span>${p.dur ? `<span class="cm-dur num">${fmtTime(p.dur)}</span>` : ''}</button>`).join('')
    : `<div class="cm-empty wide"><div class="cm-empty-ic">${ICO.save}</div><h3>${cmT('no_saved')}</h3><p>${cmT('no_saved_d')}</p></div>`;
  $$('[data-open]', grid).forEach((b) => (b.onclick = (e) => { if (e.target.closest('[data-save]')) return; cmOpenPost(b.dataset.open); }));
  $$('[data-save]', grid).forEach((b) => (b.onclick = async (e) => { e.stopPropagation(); try { await call('cm:api', 'DELETE', `/api/s/posts/${b.dataset.save}/save`); b.closest('.cm-tile').remove(); flash(cmT('unsaved'), 1800); if (!$('.cm-tile', grid)) cmSavedInto(grid); } catch (er) { flash(friendly(er.message)); } }));
}
async function cmProfile(handle) {
  CM.view = 'profile'; CM.profileHandle = handle;
  if (S.view !== 'home' || !$('#view-community')) return go('home');
  const root = $('#view-community'); $('#view-home').classList.add('prof'); $('#main').scrollTop = 0;
  root.innerHTML = `<div class="cm-load"><div class="spin"></div></div>`;
  let r; try { r = await call('cm:api', 'GET', `/api/s/u/${encodeURIComponent(handle)}`); } catch (e) { root.innerHTML = `<div class="cm-empty"><h3>${cmT('no_user')}</h3><button class="btn" id="cm-back">${cmT('back')}</button></div>`; $('#cm-back').onclick = () => { CM.view = 'feed'; renderCommunity(); }; return; }
  CM.profile = r; const u = r.user;
  if (u.blockedByMe) return cmBlockedProfile(root, u);
  const since = fmtSince(u.created, S.settings.language === 'en');
  const posts = u.pinned ? [...r.posts].sort((a, b) => (b.id === u.pinned) - (a.id === u.pinned)) : r.posts;
  const stat = (k, v, list) => `<button class="pf2-st ${list ? 'clk' : ''}" ${list ? `data-flist="${list}"` : 'tabindex="-1"'}><b class="num" data-num>${nfmt(v)}</b><span>${cmT('st_' + k)}</span></button>`;
  root.innerHTML = `
    <div class="pf pf2 pf3" style="${paVars(PA(u))}">
      <div class="pf2-ban" style="${cmBanStyle(u)}"><div class="pf2-shade"></div>
        <button class="pf2-back" id="cm-back" title="${cmT('back')}">${icon('i-arrow')}</button>
</div>
      <section class="pf3-card">
        <div class="pf3-top">
          <div class="pf2-av">${avatarHtml(u, 112)}${u.isMe ? `<button class="pf2-av-ed" id="cm-av" title="${cmT('avatar')}">${icon('i-cam')}</button>` : ''}</div>
          <div class="pf3-who">
            <h1><bdi dir="auto" class="pf-nm ${u.role === 'dev' && u.nfx === 'dev' ? 'nm-dev' : ''} ${/^(glow|gradient|rainbow)$/.test(u.nfx || '') ? 'nfx-' + u.nfx : ''}">${esc(u.name)}</bdi><span class="pf-bdg">${VB(u)}${ROLE_B(u)}${PRO_B(u)}${trophyBadge(u)}${u.level ? `<button class="pf-lv" id="pf-lv" title="${cmT('lv')} ${u.level.level}">${lvBadge(u.level.level, 28)}</button>` : ''}</span></h1>
            <div class="pf2-sub"><bdi dir="ltr">@${esc(u.handle)}</bdi>${u.private ? `<span class="pv-tag" title="${PVL('حساب خاص', 'Private account')}">${PV_LOCK}${PVL('خاص', 'Private')}</span>` : ''}<i></i><span>${cmT('since')} ${since}</span>${u.mutedByMe ? `<span class="pf-muted">${cmT('muted_tag')}</span>` : ''}</div>
          </div>
          <div class="pf2-acts">${u.isMe ? `${achShowcaseEmpty(u) ? `<button class="btn ic" id="pf-scedit" title="${AL('اعرض أفضل إنجازاتك ولقطة مميزة', 'Show off your best achievements and a featured clip')}">${icon('i-spark')}</button>` : ''}<button class="btn" id="cm-edit">${icon('i-edit')} ${cmT('edit')}</button><button class="btn ic" id="cm-acct" title="${t('s_account')}">${icon('i-gear')}</button>`
            : `<button class="btn ${pvFollowOn(u) ? 'on' : 'brass'} cm-follow" data-follow="${u.id}" data-pf="1">${pvFollowText(u)}</button>${CM.me ? `<button class="btn ic" id="pf-dm" title="${S.settings.language === 'en' ? 'Message' : 'مراسلة'}">${typeof DMI !== 'undefined' ? DMI.chat : ''}</button><button class="btn ic" id="cm-repu" title="${cmT('report_user')}">${FLAG}</button><button class="btn ic" id="cm-umore" title="${cmT('more')}">${ICO.dots}</button>` : ''}`}</div>
        </div>
        ${u.bio ? `<p class="pf2-bio" dir="auto">${esc(u.bio)}</p>` : ''}
        <div class="pf2-chips">${Object.entries(u.gids || {}).map(([k, v]) => GIDS[k] ? `<button class="pf-gid gid-${k}" data-gid="${esc(v)}" title="${esc(GIDS[k][0])} · ${t('copy')}">${GIDS[k][1]}<span dir="ltr">${esc(v)}</span><i>${icon('i-copy')}</i></button>` : '').join('')}${Object.entries(u.links || {}).map(([k, v]) => LINKS[k] ? `<button class="pf-lk lk-${k}" data-link="${esc(v)}" title="${LINKS[k][0]}">${LINKS[k][1]}<span>${LINKS[k][0]}</span></button>` : '').join('')}</div>
        <div class="pf3-stats">${u.locked ? '' : stat('posts', u.posts)}${u.followersLabel && !u.isMe ? `<div class="pf2-st"><b dir="auto">${esc(u.followersLabel)}</b><span>${cmT('st_followers')}</span></div>` : u.followers === null ? '' : stat('followers', u.followers, u.locked ? '' : 'followers')}${u.following === null ? '' : stat('following_n', u.following, u.locked ? '' : 'following')}${u.locked ? '' : stat('likes', u.likes) + stat('views', u.views)}</div>
      </section>
      ${achShowcaseHtml(u)}
      ${u.locked ? pvLocked(u) : ''}<div class="pf-tabs" role="tablist" ${u.locked ? 'hidden' : ''}><button class="on" data-ptab="clips">${cmT('tab_clips')}<span class="num">${nfmt(u.posts)}</span></button><button data-ptab="ach">${icon('i-spark')}${AL('الإنجازات', 'Achievements')}<span class="num">${(u.ach ? u.ach.list.length + (u.ach.seasons || []).length : 0) || ''}</span></button><button data-ptab="reposts">${ICO.repost}${cmT('tab_reposts')}</button>${u.isMe ? `<button data-ptab="saved">${ICO.save}${cmT('tab_saved')}</button><span class="pf-tabs-n" id="pf-tn" hidden>${cmT('saved_only')}</span>` : ''}</div>
      <div class="cm-grid pf-grid" ${u.locked ? 'hidden' : ''}>${posts.length ? posts.map((p) => `<button class="cm-tile ${p.id === u.pinned ? 'pinned' : ''}" data-open="${p.id}">${p.thumb ? `<img src="${esc(p.thumb)}" loading="lazy" alt="">` : ''}${p.id === u.pinned ? `<span class="cm-pin">${PIN}${cmT('pinned')}</span>` : ''}${u.isMe ? `<span class="cm-pinb" data-pin="${p.id}" title="${cmT(p.id === u.pinned ? 'unpin' : 'pin')}">${PIN}</span>` : ''}<span class="cm-tile-o"><b dir="auto">${esc(p.title || '')}</b><i>${ICO.heart}${nfmt(p.likes)} ${ICO.eye}${nfmt(p.views)}</i></span>${p.dur ? `<span class="cm-dur num">${fmtTime(p.dur)}</span>` : ''}</button>`).join('')
        : `<div class="cm-empty wide"><div class="cm-empty-ic">${ICO.play}</div><h3>${cmT(u.isMe ? 'no_posts_me' : 'no_posts')}</h3>${u.isMe ? `<button class="btn brass" id="cm-new3">${ICO.plus} ${cmT('post_first')}</button>` : ''}</div>`}</div>
    </div>`;
  FX.count(root);
  $('#cm-back').onclick = () => { CM.view = 'feed'; renderCommunity(); };
  $$('[data-open]', root).forEach((b) => (b.onclick = (e) => { if (e.target.closest('[data-pin]')) return; cmOpenPost(b.dataset.open); }));
  $$('[data-pin]', root).forEach((b) => (b.onclick = async (e) => { e.stopPropagation(); try { const r2 = await call('cm:api', 'PATCH', '/api/s/me', { pinned: u.pinned === b.dataset.pin ? '' : b.dataset.pin }); CM.me = r2.me; cmProfile(u.handle); } catch (er) { flash(friendly(er.message), 3500, { kind: 'err' }); } }));
  $$('[data-link]', root).forEach((b) => (b.onclick = () => call('sys:open', b.dataset.link).catch(() => {})));
  if ($('#cm-repu')) $('#cm-repu').onclick = () => cmReport('user', u.id);
  $$('[data-flist]', root).forEach((b) => (b.onclick = () => cmFollowList(u, b.dataset.flist)));
  if ($('#pf-trb')) $('#pf-trb').onclick = () => trophyList(u);
  if ($('#pf-lv')) $('#pf-lv').onclick = () => cmLevel(u);
  $$('[data-gid]', root).forEach((b) => (b.onclick = () => { call('share:copyText', b.dataset.gid); flash(cmT('gid_copied').replace('{n}', b.dataset.gid), 2200); }));
  if ($('#cm-umore')) $('#cm-umore').onclick = (e) => cmUserMenu(e.currentTarget, u);
  if ($('#pf-dm')) $('#pf-dm').onclick = () => dmTo(u.handle); // 1.4.4
  $$('[data-ptab]', root).forEach((b) => (b.onclick = () => { $$('[data-ptab]', root).forEach((x) => x.classList.toggle('on', x === b)); if ($('#pf-tn')) $('#pf-tn').hidden = b.dataset.ptab !== 'saved'; $('.pf-grid', root).classList.remove('ach-grid-host'); if (b.dataset.ptab === 'ach') achInto($('.pf-grid', root), u); else if (b.dataset.ptab === 'saved') cmSavedInto($('.pf-grid', root)); else if (b.dataset.ptab === 'reposts') cmRepostsInto($('.pf-grid', root), u); else cmProfile(u.handle); }));
  cmBindFollow(root); achBindProfile(root, u);
  if ($('#cm-new3')) $('#cm-new3').onclick = () => cmPickClip();
  if (u.isMe) {
    $('#cm-edit').onclick = () => cmEditProfile(u);
    $('#cm-acct').onclick = () => openAccountSettings();
    const img = async (kind) => { try { const me = await call('cm:image', kind); if (me) { CM.me = me; cmTb(); cmProfile(me.handle); } } catch (e) { if (/pro only gif/.test(e.message)) return proOpen('gif'); flash(friendly(e.message), 3500, { kind: 'err' }); } };
    $('#cm-av').onclick = () => cmPickSource('avatar', () => img('avatar'), (me) => { if (me) { CM.me = me; cmTb(); cmProfile(me.handle); } });
  }
}

// ---------- edit profile: only how the profile looks (name, bio, colour, pictures) ----------
// the frames you can wear (and what opens the locked ones)
function cmFrameChoices(u) {
  const open = new Set((CM.me && CM.me.framesOpen) || []), cur = (CM.me && CM.me.frame) || '', who = { ...u, frame: '' };
  const why = (k) => { const f = FRAMES[k]; return f.lv ? cmT('frame_lv').replace('{n}', f.lv) : f.tr ? cmT('frame_tr').replace('{n}', trophyName(f.tr)) : f.team ? cmT('frame_team') : cmT('frame_gift'); };
  return `<button type="button" data-fr="" class="pe-fr ${!cur ? 'on' : ''}" title="${cmT('frame_none')}">${avatarHtml(who, 40)}<em>${cmT('frame_none')}</em></button>`
    + Object.keys(FRAMES).filter((k) => open.has(k) || !FRAMES[k].gift).map((k) => { const ok = open.has(k); return `<button type="button" data-fr="${k}" class="pe-fr ${ok ? '' : 'lk'} ${cur === k ? 'on' : ''}" title="${esc(ok ? t('fr_' + k) : why(k))}">${avatarHtml({ ...who, frame: k }, 40)}<em>${t('fr_' + k)}</em>${ok ? '' : `<i class="pe-lk">${why(k)}</i>`}</button>`; }).join('');
}
// any date at all, also before year 1 (day · month · year · AD/BC)
function dateFields(ms, id) {
  const d = new Date(Number(ms) || Date.now()), y = d.getFullYear(), en = S.settings.language === 'en';
  const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(en ? 'en-GB' : 'ar-EG-u-nu-latn', { month: 'long' }));
  return `<div class="dtf" id="${id}"><input type="number" class="num" data-d="d" min="1" max="31" value="${d.getDate()}"><select data-d="m">${months.map((n, i) => `<option value="${i}" ${i === d.getMonth() ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <input type="number" class="num" data-d="y" min="1" value="${y > 0 ? y : 1 - y}"><select data-d="e"><option value="ad">${en ? 'AD' : 'م'}</option><option value="bc" ${y <= 0 ? 'selected' : ''}>${en ? 'BC' : 'ق.م'}</option></select></div>`;
}
function readDateFields(root, id) {
  const b = root.querySelector('#' + id); if (!b) return undefined;
  const v = (k) => b.querySelector(`[data-d="${k}"]`).value, yy = Math.floor(Number(v('y'))), dd = Math.floor(Number(v('d')));
  if (!(yy >= 1) || !(dd >= 1 && dd <= 31)) return null;
  const d = new Date(Date.UTC(2000, Number(v('m')), dd, 12)); d.setUTCFullYear(v('e') === 'bc' ? 1 - yy : yy);
  return Number.isFinite(d.getTime()) ? d.getTime() : null;
}
const fmtSince = (ms, en) => { const d = new Date(ms); return d.toLocaleDateString(en ? 'en-GB' : 'ar-EG-u-nu-latn', d.getFullYear() <= 0 ? { month: 'long', year: 'numeric', era: 'short' } : { month: 'long', year: 'numeric' }); };
// where a new profile picture or cover comes from: a file on this PC, or any GIF from the search (like chat apps)
function cmPickSource(kind, fromFile, picked) {
  const en = S.settings.language === 'en', av = kind === 'avatar';
  const m = modal(`<div class="gp-src"><h3>${av ? (en ? 'Change profile picture' : 'تغيير الصورة الشخصية') : (en ? 'Change cover' : 'تغيير الغلاف')}</h3>
    <div class="gp-opts"><button data-s="file"><i>${icon('i-folder')}</i><b>${en ? 'Upload a picture' : 'رفع صورة'}</b><span>${en ? 'PNG, JPG, WEBP or GIF from your PC' : 'PNG أو JPG أو WEBP أو GIF من جهازك'}</span></button>
      <button data-s="gif"><i class="gp-gi">GIF</i><b>${en ? 'Choose a GIF' : 'اختيار GIF'}</b><span>${en ? 'Search animated GIFs from everywhere' : 'ابحث عن أي GIF متحرك في العالم'}</span></button></div></div>`);
  $('[data-s=file]', m.el).onclick = () => { m.close(); fromFile(); };
  $('[data-s=gif]', m.el).onclick = () => { m.close(); if (!cmPro()) { proOpen('gif'); return; } cmGifPicker(kind, picked); }; // 1.3.11: moving pictures are Pro
  if (!cmPro()) $('[data-s=gif]', m.el).insertAdjacentHTML('beforeend', '<em class="gp-pro">PRO</em>');
}
const GIF_TAGS = [['trending', 'الأكثر رواجًا', 'Trending', ''], ['gaming', 'ألعاب', 'Gaming'], ['anime', 'أنمي', 'Anime'], ['gg', 'GG', 'GG'], ['funny', 'مضحك', 'Funny'], ['cat', 'قطط', 'Cats'],
  ['fire', 'نار', 'Fire'], ['aesthetic', 'جمالي', 'Aesthetic'], ['dance', 'رقص', 'Dance'], ['football', 'كرة قدم', 'Football'], ['cars', 'سيارات', 'Cars'], ['space', 'فضاء', 'Space']];
function cmGifPicker(kind, picked) {
  const en = S.settings.language === 'en', av = kind === 'avatar';
  let q = '', page = 1, more = false, busy = false, seq = 0, taking = false, timer = null;
  const m = modal(`<div class="gp ${av ? 'av' : 'ban'}"><h3>${en ? 'Choose a GIF' : 'اختر GIF'}<span>${av ? (en ? 'for your profile picture' : 'لصورتك الشخصية') : (en ? 'for your cover' : 'لغلافك')}</span></h3>
    <label class="gp-q">${icon('i-search')}<input id="gp-q" type="search" autocomplete="off" placeholder="${en ? 'Search GIFs…' : 'ابحث عن GIF…'}"></label>
    <div class="gp-tags">${GIF_TAGS.map(([k, a, e], i) => `<button class="${i === 0 ? 'on' : ''}" data-tag="${k}">${en ? e : a}</button>`).join('')}</div>
    <div class="gp-scroll" id="gp-scroll"><div class="gp-grid" id="gp-grid"></div><div class="gp-more" id="gp-more"></div></div></div>`);
  const grid = $('#gp-grid', m.el), sc = $('#gp-scroll', m.el), foot = $('#gp-more', m.el), input = $('#gp-q', m.el);
  const msg = (txt) => { grid.innerHTML = ''; foot.innerHTML = `<div class="gp-empty">${txt}</div>`; };
  async function load(reset) {
    if (busy && !reset) return;
    const my = ++seq; busy = true;
    if (reset) { page = 1; grid.innerHTML = Array.from({ length: 12 }, (_, i) => `<div class="gp-sk" style="height:${90 + (i * 37) % 70}px"></div>`).join(''); foot.innerHTML = ''; sc.scrollTop = 0; }
    else foot.innerHTML = '<div class="gp-spin"></div>';
    try {
      const r = await call('cm:gifs', q, page);
      if (my !== seq) return;
      if (reset) grid.innerHTML = '';
      grid.insertAdjacentHTML('beforeend', (r.items || []).map((g) => `<button class="gp-it" data-u="${esc(g.url)}" title="${esc(g.title)}" style="aspect-ratio:${Math.max(.4, Math.min(3, g.w / g.h || 1.3)).toFixed(3)}"><img loading="lazy" src="${esc(g.preview)}" alt=""></button>`).join(''));
      more = !!r.more && (r.items || []).length > 0; page++;
      foot.innerHTML = '';
      if (reset && !(r.items || []).length) msg(en ? 'No GIFs found. Try another word.' : 'لا توجد نتائج، جرّب كلمة أخرى.');
    } catch (e) {
      if (my !== seq) return;
      msg(/gifs off/.test(e.message) ? (en ? 'GIF search is not available right now.' : 'البحث عن GIF غير متاح الآن.') : (en ? 'Could not load GIFs. Check your connection.' : 'تعذّر تحميل الصور، تأكد من الاتصال.'));
    } finally { if (my === seq) busy = false; }
  }
  sc.addEventListener('scroll', () => { if (more && !busy && sc.scrollTop + sc.clientHeight > sc.scrollHeight - 400) load(false); });
  input.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { q = input.value.trim(); $$('[data-tag]', m.el).forEach((b) => b.classList.toggle('on', !q && b.dataset.tag === 'trending')); load(true); }, 350); };
  $$('[data-tag]', m.el).forEach((b) => (b.onclick = () => { q = b.dataset.tag === 'trending' ? '' : b.dataset.tag; input.value = q ? b.textContent : ''; $$('[data-tag]', m.el).forEach((x) => x.classList.toggle('on', x === b)); load(true); }));
  grid.addEventListener('click', async (e) => {
    const it = e.target.closest('.gp-it'); if (!it || taking) return;
    taking = true; it.classList.add('busy'); m.el.classList.add('taking');
    try { const me = await call('cm:imageUrl', kind, it.dataset.u); picked(me); m.close(); flash(en ? 'Saved' : 'تم الحفظ'); }
    catch (err) { if (/pro only gif/.test(err.message)) { m.close(); proOpen('gif'); return; } flash(friendly(err.message), 3500, { kind: 'err' }); it.classList.remove('busy'); m.el.classList.remove('taking'); }
    finally { taking = false; }
  });
  load(true); setTimeout(() => input.focus(), 50);
}
function cmEditProfile(u) {
  const colors = ['#ffc93c', '#ff5b3a', '#3ad678', '#38bdf8', '#7c6cff', '#ff4d8d', '#e2e8f0'];
  let accent = u.accent || '', cur = { ...u }, frame = (CM.me && CM.me.frame) || '', picChanged = false;
  const m = modal(`<div class="pe" style="${paVars(PA(u))}">
      <h3>${cmT('edit')}</h3>
      <div class="pe-prev">
        <button class="pe-ban" id="pe-ban" style="${cmBanStyle(cur)}"><span>${icon('i-cam')} ${cmT('banner')}</span></button>
        <button class="pe-av" id="pe-av" title="${cmT('avatar')}">${avatarHtml(cur, 84)}<i>${icon('i-cam')}</i></button>
      </div>
      <p class="pe-gif">${S.settings.language === 'en' ? 'Use a picture from your PC or pick any GIF from the search.' : 'استخدم صورة من جهازك أو اختر أي GIF من البحث.'}</p>
      <label class="cm-fl"><span>${cmT('f_name')}</span><input id="pe-name" maxlength="40" value="${esc(u.name)}" dir="auto"></label>
      ${CM.me && CM.me.owner ? `<div class="pe-own"><div class="cm-fl"><span>${cmT('joined_on')}</span>${dateFields(u.created, 'pe-jd')}</div>
        <div class="cm-fl"><span>${cmT('fol_show')}</span><div class="pe-fol"><select id="pe-folm"><option value="real">${cmT('fol_real')}</option><option value="hide" ${CM.me.hideFollowers ? 'selected' : ''}>${cmT('fol_hide')}</option><option value="label" ${!CM.me.hideFollowers && CM.me.followersLabel ? 'selected' : ''}>${cmT('fol_label')}</option></select><input id="pe-foll" maxlength="16" dir="auto" placeholder="∞" value="${esc(CM.me.followersLabel || '')}"></div><em class="cm-hint">${cmT('fol_d')}</em></div></div>` : ''}
      <label class="cm-fl"><span>${cmT('f_bio')}<em class="pe-cnt num" id="pe-cnt">${(u.bio || '').length}/160</em></span><textarea id="pe-bio" maxlength="160" rows="3" dir="auto" placeholder="${cmT('bio_empty')}">${esc(u.bio)}</textarea></label>
      <div class="cm-fl"><span>${cmT('f_color')}</span><div class="cm-colors">${colors.map((c) => `<button style="--c:${c}" data-c="${c}" class="${PA(u).toLowerCase() === c ? 'on' : ''}" aria-label="${c}"></button>`).join('')}</div></div>
      <div class="cm-fl"><span>${cmT('frame')}</span><div class="pe-frames">${cmFrameChoices(cur)}</div></div>
      <p class="pe-note">${icon('i-info')}<span>${t('pe_note')}</span><button class="pe-go" id="pe-acct">${t('s_account')}</button></p>
      <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="pe-save">${cmT('save')}</button></div>
    </div>`, { onClose: () => { if (picChanged && CM.view === 'profile' && CM.me && CM.profileHandle === CM.me.handle) cmProfile(CM.me.handle); } });
  const ban = $('#pe-ban', m.el);
  const paint = () => { ban.setAttribute('style', cmBanStyle({ ...cur, accent })); $('.pe', m.el).setAttribute('style', paVars(PA({ accent }))); };
  $$('[data-c]', m.el).forEach((b) => (b.onclick = () => { accent = b.dataset.c; $$('[data-c]', m.el).forEach((x) => x.classList.toggle('on', x === b)); paint(); }));
  $('#pe-bio', m.el).oninput = (e) => { $('#pe-cnt', m.el).textContent = e.target.value.length + '/160'; };
  $$('[data-fr]', m.el).forEach((b) => (b.onclick = () => { if (b.classList.contains('lk')) { flash(b.title, 2600); return; } frame = b.dataset.fr; $$('[data-fr]', m.el).forEach((x) => x.classList.toggle('on', x === b)); $('#pe-av', m.el).innerHTML = `${avatarHtml({ ...cur, frame }, 84)}<i>${icon('i-cam')}</i>`; }));
  $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
  $('#pe-acct', m.el).onclick = () => { m.close(); openAccountSettings(); };
  const img = async (kind) => { try { const me = await call('cm:image', kind); if (me) { CM.me = me; cur = { ...cur, ...me }; cmTb(); if (kind === 'avatar') $('#pe-av', m.el).innerHTML = `${avatarHtml(cur, 84)}<i>${icon('i-cam')}</i>`; paint(); } } catch (e) { if (/pro only gif/.test(e.message)) return proOpen('gif'); flash(friendly(e.message), 3500, { kind: 'err' }); } };
  const took = (kind, me) => { if (!me) return; picChanged = true; CM.me = me; cur = { ...cur, ...me }; cmTb(); if (kind === 'avatar') $('#pe-av', m.el).innerHTML = `${avatarHtml(cur, 84)}<i>${icon('i-cam')}</i>`; paint(); };
  $('#pe-av', m.el).onclick = () => cmPickSource('avatar', () => img('avatar'), (me) => took('avatar', me));
  ban.onclick = () => cmPickSource('banner', () => img('banner'), (me) => took('banner', me));
  const fm = $('#pe-folm', m.el); if (fm) { const sync = () => { $('#pe-foll', m.el).hidden = fm.value !== 'label'; }; fm.onchange = sync; sync(); }
  $('#pe-save', m.el).onclick = async () => {
    try { const r = await call('cm:api', 'PATCH', '/api/s/me', { name: $('#pe-name', m.el).value, bio: $('#pe-bio', m.el).value, accent, frame, ...(CM.me && CM.me.owner && $('#pe-folm', m.el) ? (() => { const fm = $('#pe-folm', m.el).value, d = readDateFields(m.el, 'pe-jd'); if (d === null) throw new Error(cmT('bad_date')); return { created: d, hideFollowers: fm === 'hide', followersLabel: fm === 'label' ? $('#pe-foll', m.el).value.trim() : '' }; })() : {}) }); CM.me = r.me; cmTb(); m.close(); flash(t('saved'), 1800); cmProfile(r.me.handle); }
    catch (e) { flash(friendly(e.message), 4000, { kind: 'err' }); }
  };
}

// ---------- Settings › Account: username, links, sign-in methods, sign out, delete ----------
function openAccountSettings() { goSetting(7, '#acct'); }
// what is wrong with a username, said plainly (empty when it is fine)
function handleProblem(h, own) {
  if (own) return h.trim() ? '' : t('ac_h_empty');
  if (!h) return t('ac_h_empty');
  const bad = [...new Set(h.replace(/[a-z0-9_.]/g, ''))];
  if (bad.length) return t('ac_h_chars').replace('{c}', bad.map((c) => c === ' ' ? t('ac_space') : c).join(' '));
  if (h.length < 3) return t('ac_h_short');
  if (h.length > 20) return t('ac_h_long');
  return '';
}
async function renderAccount() {
  const box = $('#acct'); if (!box) return;
  box.innerHTML = `<div class="ac-load"><div class="spin"></div></div>`;
  const me = await cmLoadMe().catch(() => null);
  if (!box.isConnected) return;
  if (!me) { box.innerHTML = `<div class="setting"><div class="txt"><b>${t('ac_out')}</b><span>${t('ac_out_d')}</span></div><button class="btn brass" id="ac-in">${t('g_go_in')}</button></div>`; $('#ac-in').onclick = () => showGate(); return; }
  const pm = me.perms || [], own = !!me.owner || pm.includes('handle_any'), hc = me.handleChanged || 0, next = hc + 14 * 864e5, lock = !me.owner && !pm.includes('handle_anytime') && hc && Date.now() < next;
  const lockTxt = lock ? cmT('handle_wait').replace('{d}', new Date(next).toLocaleDateString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'long' })) : own ? cmT('handle_free') : t('ac_h_rule');
  box.innerHTML = `
    <div class="ac-me">${avatarHtml(me, 56)}<div class="ac-me-t"><b>${nameHtml(me)}</b><bdi dir="ltr">@${esc(me.handle)}</bdi></div><span class="grow"></span>
      <button class="btn" id="ac-edit">${icon('i-edit')} ${cmT('edit')}</button><button class="btn ghost" id="ac-view">${t('ac_view')}</button></div>
    <div class="setting ac-handle" style="display:block"><div class="txt"><b>${cmT('f_handle')}</b><span>${lockTxt}</span></div>
      <div class="ac-hrow"><div class="cm-at ${lock ? 'locked' : ''}"><b>@</b><input id="ac-h" maxlength="${own ? 30 : 24}" value="${esc(me.handle)}" dir="${own ? 'auto' : 'ltr'}" spellcheck="false" ${lock ? 'disabled' : ''}></div>
        <button class="btn brass" id="ac-h-save" disabled>${t('save')}</button></div>
      <p class="ac-err" id="ac-h-err"></p></div>
    <div class="setting" style="display:block"><div class="txt"><b>${cmT('f_links')}</b><span>${t('ac_links_d')}</span></div>
      <div class="cm-lkf ac-links">${Object.entries(LINKS).map(([k, [nm, ic]]) => `<label class="lk-${k}">${ic}<input data-lk="${k}" placeholder="${nm}" value="${esc((me.links || {})[k] || '')}" dir="ltr" maxlength="200"></label>`).join('')}</div>
      <div class="row" style="margin-top:10px"><span class="grow"></span><button class="btn sm" id="ac-lk-save">${t('save')}</button></div></div>
    <div class="setting" style="display:block"><div class="txt"><b>${cmT('gids_h')}</b><span>${cmT('gids_d')}</span></div>
      <div class="cm-lkf ac-links ac-gids">${Object.entries(GIDS).map(([k, [nm, ic]]) => `<label class="gid-${k}">${ic}<input data-gk="${k}" placeholder="${nm}${k === 'riot' ? ' (Name#TAG)' : ''}" value="${esc((me.gids || {})[k] || '')}" dir="ltr" maxlength="40"></label>`).join('')}</div>
      <div class="row" style="margin-top:10px"><span class="grow"></span><button class="btn sm" id="ac-gid-save">${t('save')}</button></div></div>
    <div class="setting"><div class="txt"><b>${cmT('vr_h')}</b><span id="ac-vr-s">${me.verified ? cmT('vr_done') : cmT('vr_d')}</span></div>${me.verified ? `<span class="vr-ok">${cmT('vr_have')}</span>` : `<button class="btn" id="ac-vr">${cmT('vr_ask')}</button>`}</div>
    <div class="setting" style="display:block"><div class="txt"><b>${cmT('signins')}</b><span>${cmT('link_d')}</span></div><div id="ac-ids">${cmLinksBox(me).replace(/^<div class="cm-fl"><span>[^<]*<\/span>/, '<div class="cm-fl">').replace(/<em class="cm-hint">.*?<\/em><\/div>$/, '</div>')}</div></div>
    ${pvSetting(me)}
    <div class="setting"><div class="txt"><b>${cmT('blocks_h')}</b><span>${cmT('blocks_d')}</span></div><button class="btn" id="ac-blocks">${cmT('blocks_open')}</button></div>
    <div class="setting"><div class="txt"><b>${cmT('signout')}</b><span>${t('ac_out_dsc')}</span></div><button class="btn" id="ac-out">${cmT('signout')}</button></div>
    <div class="setting"><div class="txt"><b>${cmT('del_account')}</b><span>${t('ac_del_d')}</span></div><button class="btn danger" id="ac-del">${cmT('del_account')}</button></div>`;
  $('#ac-edit').onclick = () => { go('home'); setTimeout(() => cmEditProfile(CM.me), 300); };
  $('#ac-view').onclick = () => { CM.view = 'profile'; go('home'); setTimeout(() => cmProfile(CM.me.handle), 200); };
  const hi = $('#ac-h'), hs = $('#ac-h-save'), he = $('#ac-h-err');
  const check = () => { const v = own ? hi.value.trim() : hi.value.trim().toLowerCase(); const p = v === me.handle ? '' : handleProblem(v, own); he.textContent = p; hi.parentElement.classList.toggle('bad', !!p); hs.disabled = !!p || v === me.handle; return v; };
  if (hi && !lock) { hi.oninput = () => { if (!own && hi.value !== hi.value.toLowerCase()) { const pos = hi.selectionStart; hi.value = hi.value.toLowerCase(); hi.setSelectionRange(pos, pos); } check(); }; hi.onkeydown = (e) => { if (e.key === 'Enter' && !hs.disabled) hs.click(); }; }
  hs.onclick = async () => {
    const v = check(); if (hs.disabled) return;
    hs.disabled = true;
    try { const r = await call('cm:api', 'PATCH', '/api/s/me', { handle: v }); CM.me = r.me; cmTb(); flash(t('ac_h_ok').replace('{h}', r.me.handle), 3000); renderAccount(); }
    catch (e) { const m = e.message || ''; he.textContent = /taken/.test(m) ? cmT('handle_taken') : /wait/.test(m) ? cmT('handle_rule') : /handle/.test(m) ? t('ac_h_rule') : friendly(m); hi.parentElement.classList.add('bad'); hs.disabled = false; }
  };
  $('#ac-lk-save').onclick = async () => {
    const links = {}; $$('#acct [data-lk]').forEach((i) => { if (i.value.trim()) links[i.dataset.lk] = i.value.trim(); });
    try { const r = await call('cm:api', 'PATCH', '/api/s/me', { links }); CM.me = r.me; flash(t('saved'), 1800); }
    catch (e) { const k = (/bad link: (\w+)/.exec(e.message) || [])[1]; flash(k ? cmT('bad_link').replace('{n}', LINKS[k] ? LINKS[k][0] : k) : friendly(e.message), 4000, { kind: 'err' }); }
  };
  $('#ac-gid-save').onclick = async () => {
    const gids = {}; $$('#acct [data-gk]').forEach((i) => { if (i.value.trim()) gids[i.dataset.gk] = i.value.trim(); });
    try { const r = await call('cm:api', 'PATCH', '/api/s/me', { gids }); CM.me = r.me; flash(t('saved'), 1800); } catch (e) { flash(friendly(e.message), 4000, { kind: 'err' }); }
  };
  if ($('#ac-vr')) {
    call('cm:api', 'GET', '/api/s/me/verify').then((r) => { if (r.req && r.req.status === 'wait') { $('#ac-vr-s').textContent = cmT('vr_wait'); $('#ac-vr').disabled = true; } else if (r.req && r.req.status === 'no') $('#ac-vr-s').textContent = cmT('vr_no'); }).catch(() => {});
    $('#ac-vr').onclick = () => {
      const m = modal(`<div class="vr"><h3>${cmT('vr_h')}</h3><p class="hint">${cmT('vr_why')}</p><textarea id="vr-n" rows="4" maxlength="500" dir="auto" placeholder="${cmT('vr_ph')}"></textarea>
        <div class="row" style="margin-top:12px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="vr-go">${cmT('vr_send')}</button></div></div>`, { small: true });
      $$('[data-close]', m.el).forEach((x) => (x.onclick = m.close));
      $('#vr-go', m.el).onclick = async () => { try { await call('cm:api', 'POST', '/api/s/me/verify', { note: $('#vr-n', m.el).value }); m.close(); flash(cmT('vr_sent'), 3000); renderAccount(); } catch (e) { flash(/wait a week/.test(e.message) ? cmT('vr_week') : /already/.test(e.message) ? cmT('vr_wait') : friendly(e.message), 3500); } };
    };
  }
  cmBindLinks(box, () => renderAccount());
  $('#ac-out').onclick = async () => { await call('cm:signOut').catch(() => {}); CM.me = null; cmTb(); CM.view = 'feed'; if (typeof GT !== 'undefined') { GT.lit = false; GT.tab = 'in'; } showGate(); };
  $('#ac-del').onclick = () => cmDeleteAccount(CM.me);
  $('#ac-blocks').onclick = () => cmBlockList(); pvBind();
}
async function cmBlockList() {
  const m = modal(`<div class="bk"><h3>${cmT('blocks_h')}</h3><div class="bk-l"><div class="cm-load sm"><div class="spin"></div></div></div></div>`); m.el.classList.add('bk-modal');
  const draw = async () => {
    let r; try { r = await call('cm:api', 'GET', '/api/s/me/blocks'); } catch (e) { $('.bk-l', m.el).innerHTML = `<p class="hint">${esc(friendly(e.message))}</p>`; return; }
    $('.bk-l', m.el).innerHTML = r.list.length ? r.list.map((x) => `<div class="bk-r">${avatarHtml(x.user, 36)}<div><b>${nameHtml(x.user)}</b><bdi dir="ltr">@${esc(x.user.handle)}</bdi></div><span class="bk-k ${x.kind}">${cmT('k_' + x.kind)}</span><button class="btn sm" data-un="${x.user.id}" data-k="${x.kind}">${cmT(x.kind === 'block' ? 'unblock' : 'unmute')}</button></div>`).join('') : `<p class="hint">${cmT('blocks_none')}</p>`;
    $$('[data-un]', m.el).forEach((b) => (b.onclick = async () => { b.disabled = true; try { await call('cm:api', 'DELETE', `/api/s/users/${b.dataset.un}/${b.dataset.k}`); flash(cmT(b.dataset.k === 'block' ? 'unblocked_ok' : 'unmuted_ok'), 1800); draw(); } catch (e) { flash(friendly(e.message)); b.disabled = false; } }));
  };
  draw();
}
function cmDeleteAccount(u) {
  const c = modal(`<h3>${cmT('del_q')}</h3><p class="hint">${cmT('del_d')}</p><label class="cm-fl"><span>${cmT('del_type').replace('{h}', esc(u.handle))}</span><input id="dl-h" dir="ltr"></label>
    <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-n>${t('cancel')}</button><button class="btn red" id="dl-go" disabled>${cmT('del_account')}</button></div>`, { small: true });
  $('[data-n]', c.el).onclick = c.close;
  $('#dl-h', c.el).oninput = (e) => { $('#dl-go', c.el).disabled = e.target.value.trim().toLowerCase() !== String(u.handle).toLowerCase(); };
  $('#dl-go', c.el).onclick = async () => {
    try { await call('cm:api', 'DELETE', '/api/s/me'); await call('cm:signOut').catch(() => {}); CM.me = null; c.close(); cmTb(); CM.view = 'feed'; flash(cmT('deleted_acc'), 4000); showGate(); }
    catch (e) { flash(friendly(e.message), 3500, { kind: 'err' }); }
  };
}

// ---------- sign in ----------
// Google / Discord buttons: drawn at once (so nothing jumps in later); the server's answer only turns one off if it isn't set up
async function cmSsoButtons(box, after) {
  const prov0 = CM.prov || { google: true, discord: true };
  box.innerHTML = `<button class="cm-sso g" data-sso="google" ${prov0.google ? '' : 'disabled'}>${ICO.google}<span>${cmT('with_google')}</span></button>
    <button class="cm-sso d" data-sso="discord" ${prov0.discord ? '' : 'disabled'}>${ICO.discord}<span>${cmT('with_discord')}</span></button>`;
  if (!CM.prov) call('cm:api', 'GET', '/api/s/providers').then((prov) => { CM.prov = prov || {}; if (box.isConnected) $$('[data-sso]', box).forEach((b) => { b.disabled = !CM.prov[b.dataset.sso]; }); }).catch(() => {});
  const st = box.parentElement.querySelector('[data-sso-st]');
  $$('[data-sso]', box).forEach((b) => (b.onclick = async () => {
    if (CM.signing) call('cm:cancelSignIn');
    CM.signing = true; $$('[data-sso]', box).forEach((x) => x.classList.toggle('wait', x === b));
    if (st) st.textContent = cmT('gate_wait'); else flash(cmT('gate_wait'), 4000);
    try { CM.me = await call('cm:signIn', b.dataset.sso); CM.signing = false; await cmLoadMe(); if (!(typeof gateDone === 'function' && after === gateDone)) flash(cmT('welcome').replace('{n}', CM.me.name)); after && after(); if (S.view === 'home') renderCommunity(); }
    catch (e) { CM.signing = false; $$('[data-sso]', box).forEach((x) => x.classList.remove('wait')); if (!/CANCELLED/.test(e.message)) { if (st) st.textContent = cmT('gate_fail'); else flash(cmT('gate_fail'), 4000); } }
  }));
}
function cmSignInModal(then) {
  const m = modal(`<div class="cm-gate-card in-modal">
      <span class="cm-gate-tag">${cmT('gate_tag')}</span>
      <h1>${cmT('gate_h')}</h1><p>${cmT('gate_d')}</p>
      <div class="cm-gate-btns" id="sso-m"></div>
      <p class="cm-gate-fine" data-sso-st>${cmT('gate_fine')}</p><p class="cm-agree">${cmT('agree').replace('{t}', `<a data-url="/terms">${cmT('terms')}</a>`).replace('{p}', `<a data-url="/privacy">${cmT('privacy')}</a>`)}</p></div>`, { small: true, onClose: () => { if (CM.signing) { call('cm:cancelSignIn'); CM.signing = false; } } });
  cmSsoButtons($('#sso-m', m.el), () => { m.close(); then && then(); });
  $$('[data-url]', m.el).forEach((x) => (x.onclick = async () => call('sys:open', (await call('cm:cloud')) + x.dataset.url + '?lang=' + (S.settings && S.settings.language === 'en' ? 'en' : 'ar'))));
}

// ---------- posting a clip ----------
function cmPickClip(reply) {
  const vids = S.clips.filter((c) => c.type === 'video').slice(0, 40);
  const m = modal(`<h3>${reply ? cmT('rclip') : cmT('pick')}</h3><p class="hint">${reply ? cmT('rclip_d') : cmT('pick_d')}</p>
    <div class="cm-pick">${vids.length ? vids.map((c) => `<button class="cm-pk" data-f="${esc(c.file)}">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" loading="lazy">` : '<span></span>'}<b>${esc(c.name.replace(/\.mp4$/i, ''))}</b><i class="num">${c.duration ? fmtTime(c.duration) : ''}</i></button>`).join('') : `<p class="muted">${cmT('no_clips')}</p>`}</div>`);
  $$('[data-f]', m.el).forEach((b) => (b.onclick = () => { m.close(); const c = S.clips.find((x) => x.file === b.dataset.f); if (c) cmPublish(c, reply); }));
}
// ---------- who can see a clip ----------
const VIS_KEYS = ['public', 'unlisted', 'followers', 'private'];
const VIS_LINK = (v) => !v || v === 'public' || v === 'unlisted'; // a link opens it for anyone
const VIS_ICO = {
  public: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 3.8 5.8 3.8 9s-1.2 6.2-3.8 9c-2.6-2.8-3.8-5.8-3.8-9s1.2-6.2 3.8-9z"/></svg>',
  unlisted: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
  followers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.4 3.4 0 0 1 0 6.4M18.5 14.8c1.7.8 2.7 2.5 3 5.2"/></svg>',
  private: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
};
// the owner changes who can see a clip that is already posted
async function cmSetVis(p, v, after) {
  try { const r = await call('cm:api', 'PATCH', `/api/s/posts/${p.id}`, { vis: v }); p.vis = r.vis; flash(r.private ? PVL('حسابك خاص: يراها متابعوك فقط', 'Your account is private: only your followers see it') : t('vis_set') + ' ' + t('vis_' + r.vis)); after && after(r.vis); } catch (e) { flash(friendly(e.message), 4000, { kind: 'err' }); }
}

// ---------- the game picker: every game Qumrh knows, the one being played first ----------
let GP_ALL = null;
// the server's list plus this PC's games (played here, installed through Steam/Epic): no typing a game's full name
function gpMerge(server, local) {
  const k = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9\u0600-\u06ff]+/g, '');
  const have = new Map((server || []).map((g) => [k(g.name), g]));
  const mine = (local || []).map((g) => { const s = have.get(k(g.name)); return s ? { ...s, mine: true, cover: s.cover || g.cover } : { ...g, mine: true }; });
  const mk = new Set(mine.map((g) => k(g.name)));
  return [...mine, ...(server || []).filter((g) => !mk.has(k(g.name)))];
}
let GP_LOCAL = null;
const gpLocal = () => GP_LOCAL || (GP_LOCAL = call('games:local').catch(() => []));
async function gpGames() {
  if (GP_ALL) return GP_ALL;
  const loc = await gpLocal();
  const kept = await call('cm:kept', '/api/s/games/all').catch(() => null);
  if (kept && kept.games && kept.games.length) { GP_ALL = gpMerge(kept.games, loc); call('cm:api', 'GET', '/api/s/games/all').then((r) => { if (r && r.games && r.games.length) GP_ALL = gpMerge(r.games, loc); }).catch(() => {}); return GP_ALL; }
  const r = await call('cm:api', 'GET', '/api/s/games/all').catch(() => null);
  GP_ALL = gpMerge((r && r.games) || [], loc); return GP_ALL;
}
function gamePicker(host, { value = '', detected = '' } = {}) {
  let val = value, all = [], open = false;
  const gkey = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9\u0600-\u06ff]+/g, '');
  const art = (g) => g && g.cover ? `<img src="${esc(g.cover)}" alt="" loading="lazy">` : `<span class="gk-ph">${ICO.pad}</span>`;
  const find = (n) => all.find((g) => gkey(g.name) === gkey(n));
  host.innerHTML = `<button type="button" class="gk-b" aria-haspopup="listbox"></button>
    <div class="gk-pop hidden" role="listbox"><div class="gk-s">${icon('i-search')}<input type="text" maxlength="60" placeholder="${esc(t('gp_search'))}" dir="auto"></div><div class="gk-l"></div></div>`;
  const btn = $('.gk-b', host), pop = $('.gk-pop', host), inp = $('input', pop), list = $('.gk-l', pop);
  const paint = () => {
    const g = find(val);
    btn.innerHTML = val ? `${art(g)}<b dir="auto">${esc(g ? g.name : val)}</b>${detected && gkey(val) === gkey(detected) ? `<em>${t('gp_detected')}</em>` : ''}<i>⌄</i>` : `<span class="gk-ph">${ICO.pad}</span><span class="gk-none">${t('pb_game_ph')}</span><i>⌄</i>`;
  };
  const row = (g, tag) => `<button type="button" role="option" class="gk-o${gkey(g.name) === gkey(val) ? ' on' : ''}" data-n="${esc(g.name)}">${art(g)}<span dir="auto">${esc(g.name)}</span>${tag ? `<em>${tag}</em>` : ''}</button>`;
  const fill = () => {
    const q = gkey(inp.value), out = [];
    if (!q) {
      if (detected) out.push(`<div class="gk-h">${t('gp_detected')}</div>` + row(find(detected) || { name: detected }, ''));
      const mine = all.filter((g) => g.mine), rest = all.filter((g) => !g.mine);
      if (mine.length) out.push(`<div class="gk-h">${t('gp_mine')} <span class="num">${mine.length}</span></div>` + mine.map((g) => row(g)).join(''));
      out.push(`<div class="gk-h">${t('gp_all')} <span class="num">${rest.length}</span></div>`);
      out.push(rest.map((g) => row(g)).join(''));
    } else {
      const words = inp.value.toLowerCase().split(/\s+/).map(gkey).filter(Boolean);
      const score = (g) => { const n = gkey(g.name); return (n.startsWith(q) ? 4 : 0) + (g.mine ? 2 : 0) + (n.includes(q) ? 1 : 0); };
      const hits = all.filter((g) => { const n = gkey(g.name); return n.includes(q) || words.every((w) => n.includes(w)); }).sort((a, b) => score(b) - score(a));
      out.push(hits.slice(0, 80).map((g) => row(g)).join(''));
      if (!all.some((g) => gkey(g.name) === q)) out.push(`<button type="button" class="gk-o gk-use" data-n="${esc(inp.value.trim())}"><span class="gk-ph">+</span><span dir="auto">${t('gp_use')} «${esc(inp.value.trim())}»</span></button>`);
    }
    out.push(`<button type="button" class="gk-o gk-clr" data-n=""><span class="gk-ph">✕</span><span>${t('gp_none')}</span></button>`);
    list.innerHTML = out.join('');
    $$('.gk-o', list).forEach((b) => (b.onclick = () => { val = b.dataset.n; paint(); close(); }));
  };
  const close = () => { open = false; pop.classList.add('hidden'); host.classList.remove('open'); };
  btn.onclick = async (e) => {
    e.stopPropagation(); if (open) return close();
    open = true; host.classList.add('open'); pop.classList.remove('hidden'); inp.value = ''; list.innerHTML = '<div class="gk-h">…</div>';
    // on top of everything (the form scrolls), below the button or above it when there is no room
    const r = btn.getBoundingClientRect(), below = innerHeight - r.bottom - 12, up = below < 240 && r.top > below;
    Object.assign(pop.style, { position: 'fixed', left: r.left + 'px', width: r.width + 'px', top: up ? 'auto' : r.bottom + 6 + 'px', bottom: up ? innerHeight - r.top + 6 + 'px' : 'auto' });
    list.style.maxHeight = Math.max(160, Math.min(300, (up ? r.top : below) - 70)) + 'px';
    all = await gpGames(); if (!open) return; fill(); inp.focus();
    const on = $('.gk-o.on', list); if (on) on.scrollIntoView({ block: 'center' });
  };
  inp.oninput = fill;
  inp.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'Enter') { e.preventDefault(); const f = $('.gk-o', list); if (f) f.click(); } };
  document.addEventListener('click', (e) => { if (open && !host.contains(e.target)) close(); });
  gpGames().then((a) => { all = a; paint(); }).catch(() => {});
  paint();
  return { value: () => val };
}

async function cmPublish(c, reply) {
  if (!CM.me) { await cmLoadMe(); if (!CM.me) return cmSignInModal(() => cmPublish(c, reply)); }
  if (CM.me.activate) { flash(t('ac_need')); return actShow(); }
  const PMAX = (CM.me && (CM.me.perms || []).includes('long_clips')) ? 180 : 60; // the owner can allow longer clips
  const long = (c.duration || 0) > PMAX + 0.5, L = (k) => t(k);
  const notGame = (x) => !x || /^(desktop|screenshots|imported)$/i.test(x);
  let detected = notGame(c.game) ? '' : c.game;
  // 1.4.4: a fresh clip saved without a game: the game running on the PC right now is picked for you
  if (!detected && Date.now() - (c.created || 0) < 3 * 3600e3) { try { const r = await call('games:running'); if (r && r.name) detected = r.name; } catch {} }
  let vis = 'public'; try { vis = VIS_KEYS.includes(localStorage.getItem('pbVis')) ? localStorage.getItem('pbVis') : 'public'; } catch {}
  const m = modal(`<div class="pb2">${reply ? `<div class="pb2-reply">↩ ${cmT('rclip_to').replace('{h}', `<bdi dir="ltr">@${esc(reply.handle)}</bdi>`)}</div>` : ''}
    <header class="pb2-h">${avatarHtml(CM.me, 34)}<b dir="auto">${esc(CM.me.name || CM.me.handle)}</b><span class="grow"></span><button class="pb2-x" data-close aria-label="✕">✕</button></header>
    <div class="pb2-media"><video id="pb-v" src="${esc(c.url)}" muted playsinline preload="metadata" ${long ? '' : 'autoplay loop'}></video><span class="cm-dur num" id="pb-dur">${long ? '0:00 – ' + fmtTime(PMAX) : fmtTime(c.duration || 0)}</span></div>
    <div class="pb2-body">
      <input id="pb-t" class="pb2-title" maxlength="120" placeholder="${esc(L('pb_title_ph'))}" value="${esc(c.name.replace(/\.mp4$/i, '').replace(/ \d{4}-\d\d-\d\d.*$/, ''))}" dir="auto">
      ${long ? `<div class="pb2-min"><span class="pb2-k">${L('pb_min')}</span><input type="range" id="pb-s" min="0" max="${Math.floor(c.duration - PMAX)}" step="1" value="0"><button class="btn sm ghost" id="pb-best">${icon('i-star')} ${cmT('best_min')}</button><button class="btn sm ghost" id="pb-play">${icon('i-play')} ${cmT('preview')}</button></div>` : ''}
      <div class="pb2-row pb2-cv"><span class="pb2-k">${cmT('cover')}</span><input type="range" id="pb-cv" min="0" max="1000" step="1" value="0" title="${esc(cmT('cover_d'))}"><canvas id="pb-cvp" width="96" height="54"></canvas></div>
      <div class="pb2-row"><span class="pb2-k">${L('pb_with')}</span><div class="gk" id="pb-gp"></div></div>
      <div class="pb2-row pb2-when"><span class="pb2-k">${cmT('when')}</span><div class="pb2-wh"><select id="pb-when"><option value="now">${cmT('when_now')}</option><option value="later">${cmT('when_later')}</option></select><input type="datetime-local" id="pb-at" hidden></div></div>
      <div class="pb2-row"><span class="pb2-k">${L('pb_share')}</span><button type="button" class="pb2-dc" id="pb-dc" aria-pressed="false" title="${esc(L('pb_dc_t'))}">${icon('i-discord')}<span>${L('pb_dc')}</span></button></div>
      <div class="pb2-sub">${L('pb_file')}</div>
      <button type="button" class="pb2-file" id="pb-file">${icon('i-folder')}<b>${L('pb_on_pc')}</b><span class="num">(${fmtSize(c.size || 0)} | ${fmtTime(c.duration || 0)})</span><i>›</i></button>
      <details class="pb2-adv"><summary>${L('pb_adv')}</summary><div class="cm-policy">${icon('i-info')}<span>${cmT('policy')}</span></div></details>
    </div>
    <footer class="pb2-f">
      <div class="pb2-vw"><button type="button" class="pb2-chip pb2-vis" id="pb-vis" aria-haspopup="menu"></button><div class="pb2-vm hidden" id="pb-vm" role="menu"></div></div><div class="pb2-vw pb2-qw"><button type="button" class="pb2-chip pb2-q num" id="pb-q" aria-haspopup="menu"></button><div class="pb2-vm pb2-qm hidden" id="pb-qm" role="menu"></div></div><span class="grow"></span>
      <div class="pb2-prog hidden" id="pb-pr"><div class="pb2-pt"><span id="pb-st">${L('pb_compress')}</span><b class="num" id="pb-pct">0%</b></div><div class="bar"><div></div></div></div>
      <button class="btn ghost hidden" id="pb-cancel">✕ ${t('cancel')}</button>
      <button class="btn ghost" id="pb-draft" title="${esc(cmT('draft_d'))}">${cmT('draft_save')}</button>
      <button class="btn brass" id="pb-go">${cmT('publish')}</button>
    </footer></div>`, { paper: false });
  m.el.classList.add('pb2-m');
  let posting = false;
  const dr = c.draft || null; // reopening a saved draft: everything as it was left
  const gp = gamePicker($('#pb-gp', m.el), { value: dr ? dr.game : detected, detected });
  if (dr) { $('#pb-t', m.el).value = dr.title || ''; if (VIS_KEYS.includes(dr.vis)) vis = dr.vis; }
  { const w = $('#pb-when', m.el), a = $('#pb-at', m.el), pad = (n) => String(n).padStart(2, '0');
    const loc = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    a.min = loc(new Date(Date.now() + 5 * 60000)); a.max = loc(new Date(Date.now() + 29 * 864e5));
    a.value = dr && dr.at > Date.now() ? loc(new Date(dr.at)) : loc(new Date(Date.now() + 3600e3));
    if (dr && dr.at > Date.now()) w.value = 'later';
    const sync = () => { a.hidden = w.value !== 'later'; $('#pb-go', m.el).textContent = w.value === 'later' ? cmT('schedule') : cmT('publish'); };
    w.onchange = sync; sync(); }
  const whenAt = () => ($('#pb-when', m.el).value === 'later' ? new Date($('#pb-at', m.el).value).getTime() || 0 : 0);
  // who can see it: everyone / followers / only me (Discord sharing needs a public clip)
  const dcB = $('#pb-dc', m.el), vb = $('#pb-vis', m.el), vm = $('#pb-vm', m.el);
  const setVis = (v) => {
    vis = v; try { localStorage.setItem('pbVis', v); } catch {}
    const vq = CM.me && CM.me.private && VIS_LINK(v) ? 'followers' : v; // a private account: followers at most
    vb.innerHTML = `${VIS_ICO[vq]}<span>${L('vis_' + vq)}</span><i>⌄</i>`;
    vm.innerHTML = VIS_KEYS.filter((k) => !(CM.me && CM.me.private && VIS_LINK(k))).map((k) => `<button type="button" role="menuitemradio" aria-checked="${k === vq}" data-v="${k}">${VIS_ICO[k]}<span><b>${L('vis_' + k)}</b><small>${L('vis_' + k + '_d')}</small></span>${k === vq ? '<em>✓</em>' : ''}</button>`).join('');
    $$('[data-v]', vm).forEach((b) => (b.onclick = () => { setVis(b.dataset.v); vm.classList.add('hidden'); }));
    const pub = VIS_LINK(v) && !(CM.me && CM.me.private); dcB.disabled = !pub; dcB.title = pub ? L('pb_dc_t') : L('pb_dc_pub');
    if (!pub) { dcB.setAttribute('aria-pressed', 'false'); dcB.classList.remove('on'); }
  };
  setVis(vis);
  vb.onclick = (e) => { e.stopPropagation(); vm.classList.toggle('hidden'); $('#pb-qm', m.el).classList.add('hidden'); };
  // 1.3.11 the quality it goes out in: free 720p · 30 fps; Pro picks up to 4K · 60 fps (never more than the clip has)
  let pq = { h: 1080, fps: 60 }; try { const x = JSON.parse(localStorage.getItem('pbQ') || 'null'); if (x && x.h) pq = x; } catch {}
  const qName = (h) => (h === 2160 ? '4K' : h + 'p');
  let srcH = 0; $('#pb-v', m.el).addEventListener('loadedmetadata', (e) => { srcH = e.target.videoHeight || 0; setQ(); }, { once: true });
  const setQ = () => {
    const pro = !!(S.pro && S.pro.active), qb = $('#pb-q', m.el), qm = $('#pb-qm', m.el);
    const lock = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    if (!pro) { qb.innerHTML = `<span>720p · 30</span><i class="pb2-lk">${lock}</i>`; qb.title = cmT('q_free'); return; }
    const h = srcH && pq.h > srcH ? [720, 1080, 1440, 2160].filter((x) => x <= Math.max(720, srcH)).pop() : pq.h;
    qb.innerHTML = `<span>${qName(h)} · ${pq.fps}</span><i>⌄</i>`; qb.title = cmT('q_pro');
    qm.innerHTML = `<div class="pb2-qh">${cmT('q_h')}</div>` + [720, 1080, 1440, 2160].map((x) => { const over = srcH && x > Math.max(720, srcH);
      return `<button type="button" role="menuitemradio" aria-checked="${x === pq.h}" data-qh="${x}" ${over ? 'disabled' : ''}><b class="num">${qName(x)}</b><small>${over ? cmT('q_over') : cmT('q_' + x)}</small>${x === pq.h ? '<em>✓</em>' : ''}</button>`; }).join('')
      + `<div class="pb2-qf">${[30, 60].map((f) => `<button type="button" data-qf="${f}" class="${pq.fps === f ? 'on' : ''}">${f} fps</button>`).join('')}</div><p class="pb2-qn">${cmT('q_note')}</p>`;
    $$('[data-qh]', qm).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); pq.h = Number(b.dataset.qh); try { localStorage.setItem('pbQ', JSON.stringify(pq)); } catch {} setQ(); }));
    $$('[data-qf]', qm).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); pq.fps = Number(b.dataset.qf); try { localStorage.setItem('pbQ', JSON.stringify(pq)); } catch {} setQ(); }));
  };
  setQ();
  $('#pb-q', m.el).onclick = (e) => { e.stopPropagation(); vm.classList.add('hidden'); if (!(S.pro && S.pro.active)) { if (typeof proOpen === 'function') proOpen('post'); return; } $('#pb-qm', m.el).classList.toggle('hidden'); };
  m.el.addEventListener('click', (e) => { if (!e.target.closest('.pb2-vw')) { vm.classList.add('hidden'); $('#pb-qm', m.el).classList.add('hidden'); } });
  const stop = () => { const v = $('#pb-v', m.el); if (v) v.pause(); };
  $$('[data-close]', m.el).forEach((x) => (x.onclick = () => { stop(); if (posting) call('share:cancel').catch(() => {}); off(); m.close(); }));
  $('#pb-file', m.el).onclick = () => call('lib:reveal', c.file);
  $('#pb-dc', m.el).onclick = (e) => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); };
  let from = 0;
  if (long) {
    const v = $('#pb-v', m.el), r = $('#pb-s', m.el), lab = $('#pb-dur', m.el);
    const set = (x) => { from = Math.max(0, Math.min(Math.floor(c.duration - PMAX), Math.round(x))); r.value = from; lab.textContent = fmtTime(from) + ' – ' + fmtTime(from + PMAX); v.currentTime = from + 0.1; r.style.setProperty('--p', (from / Math.max(1, c.duration - 60)) * 100 + '%'); };
    v.addEventListener('loadedmetadata', () => set(0), { once: true });
    r.oninput = () => { v.pause(); set(Number(r.value)); };
    v.ontimeupdate = () => { if (!v.paused && v.currentTime >= from + PMAX) { v.pause(); v.currentTime = from; } };
    $('#pb-play', m.el).onclick = () => { if (v.paused) { if (v.currentTime < from || v.currentTime >= from + 59.5) v.currentTime = from; v.play(); } else v.pause(); };
    $('#pb-best', m.el).onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const hs = await call('lib:highlights', c.file);
        if (!hs || !hs.length) { flash(cmT('no_best')); return; }
        // the minute that holds the most loud moments
        let best = 0, bestN = -1;
        for (const h of hs) { const st = Math.max(0, Math.min(c.duration - PMAX, h - 8)); const n = hs.filter((x) => x >= st && x <= st + PMAX).length; if (n > bestN) { bestN = n; best = st; } }
        set(best); flash(cmT('best_set'));
      } catch (er) { flash(friendly(er.message)); } finally { b.disabled = false; }
    };
  }
  // the cover: a moment of the clip (relative to where the posted part starts)
  let cover = -1;
  { const v = $('#pb-v', m.el), cv = $('#pb-cv', m.el), cvp = $('#pb-cvp', m.el), span = () => (long ? PMAX : c.duration || 0);
    const drawCv = () => { try { cvp.getContext('2d').drawImage(v, 0, 0, cvp.width, cvp.height); } catch {} };
    v.addEventListener('loadeddata', () => { if (cover < 0) drawCv(); }, { once: true });
    cv.oninput = () => { v.pause(); cover = (Number(cv.value) / 1000) * Math.max(0, span() - 0.2); v.currentTime = (long ? from : 0) + cover; cv.style.setProperty('--p', cv.value / 10 + '%'); };
    v.addEventListener('seeked', () => { if (cover >= 0) drawCv(); }); }
  const prog = (p) => { const pr = $('#pb-pr', m.el); if (!pr) return; pr.querySelector('.bar > div').style.width = (p * 100).toFixed(1) + '%'; $('#pb-pct', m.el).textContent = Math.round(p * 100) + '%'; };
  const off = window.smrh.on('progress', ({ kind, p }) => {
    if (!kind.startsWith('publish') || !$('#pb-pr', m.el)) return;
    if (kind === 'publish-compress') $('#pb-st', m.el).textContent = t('pb_compress');
    else if (kind === 'publish-upload') $('#pb-st', m.el).textContent = t('pb_uploading');
    else prog(p);
  });
  // while it posts, the footer becomes the progress (with Cancel), like a download bar
  const busy = (on) => { posting = on; $('#pb-pr', m.el).classList.toggle('hidden', !on); $('#pb-cancel', m.el).classList.toggle('hidden', !on); $('#pb-go', m.el).classList.toggle('hidden', on); $$('.pb2-chip', m.el).forEach((x) => x.classList.toggle('hidden', on)); vm.classList.add('hidden'); };
  $('#pb-cancel', m.el).onclick = () => call('share:cancel').catch(() => {});
  // a draft keeps everything on this PC (the clip stays in your library) to post it later from "Drafts"
  $('#pb-draft', m.el).onclick = () => {
    const d = { id: dr ? dr.id : Date.now().toString(36), file: c.file, name: c.name, title: $('#pb-t', m.el).value.trim(), game: gp.value(), vis, at: whenAt() || 0, saved: Date.now() };
    cmDrafts.put(d); stop(); off(); m.close(); flash(cmT('draft_ok'), 3000, { action: { label: cmT('drafts'), run: () => cmDraftList() } });
  };
  $('#pb-go', m.el).onclick = async () => {
    const title = $('#pb-t', m.el).value.trim();
    if (!title) { $('#pb-t', m.el).focus(); return; }
    const at = whenAt(); if ($('#pb-when', m.el).value === 'later' && !(at > Date.now() + 60000)) { flash(cmT('when_bad'), 3000); return; }
    stop(); busy(true); prog(0); $('#pb-st', m.el).textContent = t('pb_compress');
    try {
      const r = await call('cm:publish', c.file, { title, game: gp.value(), vis, max: PMAX, start: long ? from : 0, end: long ? from + PMAX : undefined, cover: cover >= 0 ? cover : undefined, at: at || undefined, quality: pq, reply: reply ? reply.id : undefined });
      if (dr) cmDrafts.del(dr.id);
      const dc = $('#pb-dc', m.el).getAttribute('aria-pressed') === 'true';
      off(); m.close(); if (window.rwSpin) rwSpin();
      if (dc && r && r.id) cmShareDiscord(r.id);
      else if (r && r.at) flash(cmT('scheduled_ok').replace('{t}', new Date(r.at).toLocaleString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { weekday: 'short', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' })), 5000);
      else flash(cmT('posted'), 4000, { action: { label: cmT('view'), run: () => { if (r && r.id) return cmOpenPost(r.id); CM.view = 'feed'; CM.tab = 'all'; CM.game = ''; go('home'); } } }); // 1.4.6: opens the post itself
      if (r && r.removedOld) flash(cmT('pruned'), 5000);
      if (typeof achPoll === 'function') setTimeout(achPoll, 2500);
      if (S.view === 'home' && CM.view !== 'profile') renderCommunity();
    } catch (e) {
      busy(false);
      if (/CANCELLED/.test(e.message)) return;
      flash(/daily/.test(e.message) ? cmT('daily') : /401|sign in/.test(e.message) ? cmT('need_signin') : friendly(e.message), 5000, { kind: 'err' });
    }
  };
}

// ---------- drafts: kept on this PC ----------
const cmDrafts = {
  all() { try { return JSON.parse(localStorage.getItem('cmDrafts') || '[]').filter((d) => d && d.file); } catch { return []; } },
  save(l) { try { localStorage.setItem('cmDrafts', JSON.stringify(l.slice(0, 50))); } catch {} cmDraftBadge(); },
  put(d) { this.save([d, ...this.all().filter((x) => x.id !== d.id)]); },
  del(id) { this.save(this.all().filter((x) => x.id !== id)); },
};
function cmDraftBadge() { const n = cmDrafts.all().length; $$('.cm-drafts-n').forEach((x) => { x.textContent = n; x.hidden = !n; }); const b = $('#cm-drafts'); if (b) b.hidden = !n; }
function cmDraftList() {
  const l = cmDrafts.all();
  const m = modal(`<div class="dfl"><h3>${cmT('drafts')}</h3>${l.length ? l.map((d) => { const c = (S.clips || []).find((x) => x.file === d.file); return `<div class="dfl-r ${c ? '' : 'gone'}" data-df="${esc(d.id)}">${c && c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" alt="">` : '<span class="dfl-ph"></span>'}<div><b dir="auto">${esc(d.title || d.name || '—')}</b><span>${c ? (d.at > Date.now() ? cmT('draft_at').replace('{t}', new Date(d.at).toLocaleString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { weekday: 'short', hour: 'numeric', minute: '2-digit' })) : ago(d.saved)) : cmT('draft_gone')}</span></div><button class="btn sm brass" data-dfo ${c ? '' : 'disabled'}>${cmT('draft_open')}</button><button class="btn sm ghost ic" data-dfx title="${cmT('delete')}">${icon('i-trash')}</button></div>`; }).join('') : `<p class="hint">${cmT('drafts_none')}</p>`}</div>`, { small: true });
  m.el.classList.add('dfl-modal');
  $$('[data-df]', m.el).forEach((r) => {
    const d = l.find((x) => x.id === r.dataset.df);
    $('[data-dfo]', r).onclick = () => { const c = (S.clips || []).find((x) => x.file === d.file); if (!c) return; m.close(); cmPublish({ ...c, draft: d }); };
    $('[data-dfx]', r).onclick = () => { cmDrafts.del(d.id); r.remove(); };
  });
}

// ---------- people who follow / are followed ----------
async function cmFollowList(u, kind) {
  const m = modal(`<h3>${cmT(kind === 'followers' ? 'st_followers' : 'st_following_n')} · <bdi>${esc(u.name)}</bdi></h3><div class="cm-fl-list" id="fl-l"><div class="cm-load sm"><div class="spin"></div></div></div>`, { small: true });
  m.el.classList.add('cm-flm');
  let r; try { r = await call('cm:api', 'GET', `/api/s/u/${encodeURIComponent(u.handle)}/${kind}`); } catch (e) { $('#fl-l', m.el).innerHTML = `<p class="nt-empty">${esc(friendly(e.message))}</p>`; return; }
  const el = $('#fl-l', m.el);
  el.innerHTML = r.users.map((x) => `<div class="cm-sg" data-prof="${esc(x.handle)}">${avatarHtml(x, 40)}<div><b>${nameHtml(x)}</b><span><bdi dir="ltr">@${esc(x.handle)}</bdi></span></div>${CM.me && !x.isMe ? `<button class="btn sm ${pvFollowOn(x) ? 'on' : 'brass'} cm-follow" data-follow="${esc(x.id)}">${pvFollowText(x)}</button>${kind === 'followers' && CM.me.id === u.id ? `<button type="button" class="btn sm ic pv-rm" data-rm="${esc(x.id)}" title="${PVL('إزالة من متابعيك', 'Remove from your followers')}" aria-label="${PVL('إزالة من متابعيك', 'Remove from your followers')}">✕</button>` : ''}` : ''}</div>`).join('') || `<p class="nt-empty">${cmT(kind === 'followers' ? 'no_followers' : 'no_following')}</p>`;
  $$('[data-prof]', el).forEach((x) => (x.onclick = (e) => { if (e.target.closest('button')) return; m.close(); cmProfile(x.dataset.prof); }));
  $$('[data-rm]', el).forEach((b) => (b.onclick = async (e) => { e.stopPropagation(); b.disabled = true; try { await call('cm:api', 'DELETE', `/api/s/me/followers/${b.dataset.rm}`); b.closest('.cm-sg').remove(); flash(PVL('لم يعد يتابعك', 'They no longer follow you'), 2200); } catch (er) { b.disabled = false; flash(friendly(er.message), 3500, { kind: 'err' }); } }));
  cmBindFollow(el);
}

// ---------- share to Discord: the link shows the clip playing right inside the chat ----------
async function cmShareDiscord(id) {
  call('share:copyText', `${await call('cm:cloud')}/p/${id}`);
  flash(cmT('dc_copied'), 3500);
}

// ---------- sign-in accounts linked to this profile (Google + Discord) ----------
function cmLinksBox(me) {
  const ids = (me.identities || []);
  return `<div class="cm-fl"><span>${cmT('signins')}</span><div class="cm-idl">${['google', 'discord'].map((pv) => { const x = ids.find((i) => i.provider === pv);
    return `<div class="cm-id ${pv}">${ICO[pv]}<div><b>${pv === 'google' ? 'Google' : 'Discord'}</b><span>${x ? (x.email ? `<bdi dir="ltr">${esc(x.email)}</bdi>` : cmT('linked')) : cmT('not_linked')}</span></div>
      ${x ? (ids.length > 1 ? `<button class="btn sm ghost" data-unlink="${pv}">${cmT('unlink')}</button>` : `<span class="cm-id-ok">✓</span>`) : `<button class="btn sm" data-link="${pv}">${cmT('link')}</button>`}</div>`; }).join('')}
    ${(() => { const has = ids.some((i) => i.provider === 'local'); return `<div class="cm-id local"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg><div><b>${t('g_pw_row')}</b><span>${has ? `<bdi dir="ltr">@${esc(me.handle)}</bdi>` : cmT('not_linked')}</span></div>
      ${me.activate ? `<button class="btn sm brass" data-actnow>${t('g_v_go')}</button>` : ''}<button class="btn sm ${has ? 'ghost' : ''}" data-setpw="${has ? 1 : ''}">${t(has ? 'g_pw_change' : 'g_pw_set')}</button>${has ? `<button class="btn sm ghost" data-newrc>${t('g_r_new')}</button>` : ''}</div>`; })()}</div><em class="cm-hint">${cmT('link_d')}</em></div>`;
}
function cmBindLinks(el, reopen) {
  $$('[data-actnow]', el).forEach((b) => (b.onclick = () => actShow()));
  $$('[data-link]', el).forEach((b) => (b.onclick = async () => {
    b.disabled = true; b.textContent = cmT('gate_wait');
    try { CM.me = await call('cm:link', b.dataset.link); flash(cmT('linked_ok'), 3500); reopen(); }
    catch (e) { b.disabled = false; b.textContent = cmT('link'); if (!/CANCELLED/.test(e.message)) flash(/already linked/.test(e.message) ? cmT('linked') : friendly(e.message), 4000); }
  }));
  $$('[data-setpw]', el).forEach((b) => (b.onclick = () => {
    const has = !!b.dataset.setpw;
    const m = modal(`<h3>${t(has ? 'g_pw_change' : 'g_pw_set')}</h3><p class="hint">${t('g_pw_d').replace('{h}', esc(CM.me ? CM.me.handle : ''))}</p>
      ${has ? `<label class="cm-fl"><span>${t('g_pw_old')}</span><input id="pw-o" type="password" dir="ltr"></label><em class="cm-hint">${t('g_pw_skip')}</em>` : ''}
      <label class="cm-fl"><span>${t('g_pw_new')}</span><input id="pw-n" type="password" dir="ltr"></label><em class="cm-hint">${t('g_pass_d')}</em>
      <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-n>${t('cancel')}</button><button class="btn brass" id="pw-go">${t('save')}</button></div>`, { small: true });
    $('[data-n]', m.el).onclick = m.close;
    $('#pw-go', m.el).onclick = async () => {
      const n = $('#pw-n', m.el).value; if (n.length < 8) { flash(t('g_e_pass'), 3000, { kind: 'err' }); return; }
      try { const r = await call('cm:api', 'POST', '/api/s/password', { password: n, old: has ? $('#pw-o', m.el).value : undefined }); m.close(); if (r.recovery) setTimeout(() => recoveryShow(r.recovery), 400); await cmLoadMe(); flash(t('g_pw_ok'), 3500); reopen(); }
      catch (e) { flash(/wrong/.test(e.message) ? t('g_pw_wrong') : friendly(e.message), 3500, { kind: 'err' }); }
    };
  }));
  $$('[data-newrc]', el).forEach((b) => (b.onclick = () => {
    const m = modal(`<h3>${t('g_r_new')}</h3><p class="hint">${t('g_r_new_d')}</p><label class="cm-fl"><span>${t('g_pw_old')}</span><input id="rc-p" type="password" dir="ltr"></label>
      <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-n>${t('cancel')}</button><button class="btn brass" id="rc-go">${t('g_r_new')}</button></div>`, { small: true });
    $('[data-n]', m.el).onclick = m.close;
    $('#rc-go', m.el).onclick = async () => { try { const r = await call('cm:api', 'POST', '/api/s/recovery', { password: $('#rc-p', m.el).value }); m.close(); setTimeout(() => recoveryShow(r.code), 300); } catch (e) { flash(/wrong/.test(e.message) ? t('g_pw_wrong') : friendly(e.message), 3500, { kind: 'err' }); } };
  }));
  $$('[data-unlink]', el).forEach((b) => (b.onclick = async () => {
    try { await call('cm:api', 'DELETE', `/api/s/link/${b.dataset.unlink}`); await cmLoadMe(); reopen(); } catch (e) { flash(friendly(e.message)); }
  }));
}

// ---------- announcement from the Qumrh team: a strip at the top until closed ----------
async function cmAnnounce() {
  let a = null; try { a = (await call('cm:api', 'GET', '/api/s/announce')).announce; } catch { return; }
  const old = $('#ann'); if (old && (!a || old.dataset.id !== a.id)) old.remove();
  if (!a || S.settings.annSeen === a.id || $('#ann')) return;
  const ICN = { info: '<path d="M12 8v.5M12 11v5"/><circle cx="12" cy="12" r="9"/>', update: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>', event: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>', warn: '<path d="M12 9v4M12 16.5v.5M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>' };
  const b = document.createElement('div'); b.id = 'ann'; b.className = 'ann k-' + a.kind; b.dataset.id = a.id;
  b.innerHTML = `<span class="ann-ic"><svg viewBox="0 0 24 24">${ICN[a.kind] || ICN.info}</svg></span><p dir="auto">${esc(a.text)}</p>${a.link ? `<button class="btn sm" id="ann-go">${cmT('ann_open')}</button>` : ''}<button class="ann-x" id="ann-x" title="${t('cancel')}">✕</button>`;
  $('#main').prepend(b);
  if ($('#ann-go', b)) $('#ann-go', b).onclick = () => call('sys:open', a.link);
  $('#ann-x', b).onclick = () => { b.classList.add('out'); setTimeout(() => b.remove(), 200); saveSettings({ annSeen: a.id }); };
}
setTimeout(() => { cmAnnounce(); setInterval(cmAnnounce, 30 * 60e3); }, 4000);
// a Windows notification was clicked
window.smrh.on('open-note', (n) => { if (!n) return; if (n.post) cmOpenPost(n.post); else if (n.handle) cmProfile(n.handle); });

// ---- a support-ticket conversation, the same in "My tickets" and in the control panel ----
// the other side's messages on one side, yours on the other; messages close together are grouped; a line for each day
const TT_LOGO = '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill-rule="evenodd"/></svg>';
function ttAvatar(u, staff, size) { return staff && !(u && u.avatar) ? `<span class="tt-logo" style="--sz:${size}px">${TT_LOGO}</span>` : avatarHtml(u, size); }
function ttThread(msgs, o) {
  const loc = S.settings.language === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', today = new Date().toDateString();
  let lastDay = '';
  return msgs.map((x, i) => {
    const d = new Date(x.created), day = d.toDateString();
    const sep = day !== lastDay ? `<div class="tt-day"><span>${day === today ? esc(o.today) : esc(d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' }))}</span></div>` : '';
    lastDay = day;
    const own = o.mine(x), prev = msgs[i - 1];
    const grp = !sep && prev && !!prev.staff === !!x.staff && (prev.user.handle || '') === (x.user.handle || '') && x.created - prev.created < 5 * 60e3;
    const name = own && o.you ? o.you : x.staff ? (x.user.name || 'Qumrh') : (x.user.name || x.user.handle || '');
    const time = d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' });
    return sep + `<div class="tt-m ${own ? 'me' : 'them'}${x.staff ? ' staff' : ''}${grp ? ' grp' : ''}">${grp ? '<i class="tt-sp"></i>' : ttAvatar(x.user, x.staff, 34)}
      <div class="tt-bw">${grp ? '' : `<div class="tt-meta"><b dir="auto">${esc(name)}</b>${x.staff ? `<span class="tt-team">${esc(o.team)}</span>` : ''}<time>${esc(time)}</time></div>`}${x.img ? `<button type="button" class="tt-pic" data-ttpic="${esc(x.img)}"><img src="${esc(x.img)}" alt="" loading="lazy"></button>` : ''}${x.body ? `<div class="tt-bub" dir="auto">${esc(x.body)}</div>` : ''}</div></div>`;
  }).join('');
}
// the reply box: grows with the text; Enter sends, Ctrl+Enter (or Shift+Enter) starts a new line;
// a picture can be attached with the button, pasted or dropped — pictures only, never other files
const TT_LINK = /(https?:\/\/|www\.|discord\.gg|\b[a-z0-9-]{2,}\.(com|net|org|io|gg|me|co|xyz|ly|ru|tk|app|dev|link|site|online|store|info|biz|tv|cc|us|uk|de|eg|sa)\b)/i;
function ttErr(msg) {
  const ar = S.settings.language !== 'en', L = (a, b) => (ar ? a : b);
  msg = String(msg || '');
  if (/no links/.test(msg)) return L('الروابط غير مسموحة في التذاكر.', 'Links are not allowed in tickets.');
  if (/slow down/.test(msg)) return L('أرسلت رسائل كثيرة بسرعة. انتظر قليلًا ثم أرسل.', 'Too many messages too fast. Wait a moment, then send.');
  if (/wait reply/.test(msg)) return L('أرسلت عدة رسائل. انتظر رد الفريق قبل أن ترسل المزيد.', 'You sent several messages. Wait for the team to reply before sending more.');
  if (/duplicate/.test(msg)) return L('أرسلت هذه الرسالة بالفعل.', 'You already sent this message.');
  if (/one open/.test(msg)) return L('لديك تذكرة مفتوحة بالفعل. أكمل فيها، أو أغلقها قبل أن تفتح تذكرة جديدة.', 'You already have an open ticket. Carry on in it, or close it before opening a new one.');
  if (/pictures only/.test(msg)) return L('يمكنك إرسال الصور فقط (JPG أو PNG أو WebP).', 'Only pictures can be sent (JPG, PNG or WebP).');
  if (/too big/.test(msg)) return L('الصورة كبيرة جدًا.', 'The picture is too big.');
  if (/closed/.test(msg)) return L('هذه التذكرة مغلقة.', 'This ticket is closed.');
  return friendly(msg);
}
async function ttShrink(file) {
  if (!file || !/^image\/(png|jpe?g|webp|gif|bmp)$/i.test(file.type)) throw new Error('pictures only');
  if (file.size > 25 * 1024 * 1024) throw new Error('too big');
  const src = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(new Error('pictures only')); fr.readAsDataURL(file); });
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('pictures only')); i.src = src; });
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, 'image/webp', 0.86));
  if (!blob || blob.size > 5 * 1024 * 1024) throw new Error('too big');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: 'image/webp', preview: c.toDataURL('image/webp', 0.5) };
}
function ttComposer(f, o) {
  const ta = $('textarea', f), btn = $('.tt-send', f), att = $('.tt-att', f), prev = $('.tt-prev', f), inp = $('input[type=file]', f);
  let pic = null;
  const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(200, ta.scrollHeight + 2) + 'px'; };
  ta.addEventListener('input', fit); fit();
  ta.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); const a = ta.selectionStart, b = ta.selectionEnd; ta.setRangeText('\n', a, b, 'end'); fit(); return; }
    if (e.shiftKey) return;
    e.preventDefault(); f.requestSubmit();
  });
  const show = () => { prev.hidden = !pic; prev.innerHTML = pic ? `<img src="${pic.preview}" alt=""><button type="button" class="tt-prev-x" aria-label="x">✕</button>` : ''; if (pic) $('.tt-prev-x', prev).onclick = () => { pic = null; show(); }; };
  const take = async (file) => { try { pic = await ttShrink(file); show(); ta.focus(); } catch (er) { flash(ttErr(er.message), 3500, { kind: 'err' }); } };
  if (att) att.onclick = () => inp.click();
  if (inp) inp.onchange = () => { const x = inp.files && inp.files[0]; inp.value = ''; if (x) take(x); };
  ta.addEventListener('paste', (e) => {
    const items = [...(e.clipboardData ? e.clipboardData.items : [])], img = items.find((x) => x.kind === 'file' && /^image\//.test(x.type));
    if (img) { e.preventDefault(); take(img.getAsFile()); } else if (items.some((x) => x.kind === 'file')) { e.preventDefault(); flash(ttErr('pictures only'), 3000, { kind: 'err' }); }
  });
  f.addEventListener('dragover', (e) => { e.preventDefault(); f.classList.add('drop'); });
  f.addEventListener('dragleave', () => f.classList.remove('drop'));
  f.addEventListener('drop', (e) => { e.preventDefault(); f.classList.remove('drop'); const x = e.dataTransfer && e.dataTransfer.files[0]; if (x) take(x); });
  f.onsubmit = async (e) => {
    e.preventDefault(); const body = ta.value.trim(); if (!body && !pic) return;
    if (o.noLinks && TT_LINK.test(body)) { flash(ttErr('no links'), 3500, { kind: 'err' }); return; }
    // shown at once in the conversation (no reload); taken back if the server refuses it
    const p0 = pic, undo = o.local ? o.local({ body, img: p0 ? p0.preview : '' }) : null;
    ta.value = ''; fit(); pic = null; show();
    try {
      if (p0) await call('cm:putBytes', o.picPath, p0.type, p0.bytes);
      if (body) await o.send(body);
      o.after && o.after();
    } catch (er) {
      flash(ttErr(er.message), 4000, { kind: 'err' }); if (undo) undo();
      if (!ta.value) { ta.value = body; fit(); } if (!pic && p0) { pic = p0; show(); }
    }
  };
}
// a picture in a conversation opens big
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-ttpic]'); if (!b) return;
  const m = modal(`<div class="tt-lb"><img src="${esc(b.dataset.ttpic)}" alt=""></div>`, { paper: false }); m.el.classList.add('tt-lbm');
  m.el.addEventListener('click', () => m.close());
});
// the composer's markup (the same for the player and the team)
function ttCompHtml(o) {
  const ar = S.settings.language !== 'en', L = (a, b) => (ar ? a : b);
  return `<form class="tt-comp" id="${o.id}">${o.top || ''}
    <div class="tt-prev" hidden></div>
    <div class="tt-in"><button type="button" class="tt-att" title="${L('إرفاق صورة', 'Attach a picture')}"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg></button><input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" hidden>
      <textarea id="${o.taId}" rows="1" maxlength="4000" dir="auto" placeholder="${esc(o.ph)}"></textarea>
      <button class="btn brass tt-send" type="submit">${L('إرسال', 'Send')}</button></div>
    <div class="tt-opts">${o.left || ''}<span class="grow"></span><span class="tt-keys">${L('Enter للإرسال · Ctrl+Enter لسطر جديد', 'Enter to send · Ctrl+Enter for a new line')}</span></div></form>`;
}
// the tickets pages fill the window exactly (no scrolling the page to see the reply box)
function ttFit() {
  const mn = $('#main');
  for (const el of $$('.tk-page')) {
    if (!el.isConnected || !el.offsetParent) continue;
    const r = el.getBoundingClientRect(); let h = Math.max(440, Math.floor(innerHeight - r.top - 18)); el.style.height = h + 'px';
    const over = mn ? mn.scrollHeight - mn.clientHeight : 0; if (over > 0) el.style.height = Math.max(440, h - over) + 'px';
  }
}
addEventListener('resize', () => requestAnimationFrame(ttFit));

// put new messages in a conversation without rebuilding the page; stays at the bottom if you were at the bottom
function ttPaint(el, html, force) {
  if (!el) return;
  const atEnd = force || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  if (el.innerHTML !== html) el.innerHTML = html;
  if (atEnd) el.scrollTop = el.scrollHeight;
}

// The window draws its first screen while the files are still loading, so the first home screen can come before this
// file exists — then the account (top right) and the community were never drawn until another page was opened
// (opening Settings "fixed" it). Start them here as soon as this file has loaded.
// (start-up notes go to the engine log, so a slow or broken start can be seen afterwards)
const CM_T0 = performance.now();
const cmNote = (m) => call('sys:log', `start +${Math.round(performance.now() - CM_T0)}ms ${m}`).catch(() => {});
addEventListener('error', (e) => cmNote('error ' + (e.error && e.error.stack || e.message)));
addEventListener('unhandledrejection', (e) => cmNote('rejection ' + (e.reason && e.reason.stack || e.reason)));
(function cmStart() {
  if (!S.settings) { setTimeout(cmStart, 30); return; }
  cmNote(`view=${S.view} me=${!!CM.me}`);
  cmLoadMe().catch(() => {});
  const vc = $('#view-community'); // (not there yet: the home screen draws it and starts it itself)
  if (S.view === 'home' && vc && !vc.childElementCount) renderCommunity();
})();

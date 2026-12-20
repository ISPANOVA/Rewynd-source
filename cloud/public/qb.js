/* Qumrh badges for qumrh.com — made by tools/sync-badges.py from the app (do not edit here) */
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

const TROPHY = { 1: ['أول لقطة', 'First clip', '#d08a4e'], 5: ['بداية الحكاية', 'Getting started', '#c3ccd8'], 10: ['جامع اللقطات', 'Clip collector', '#ffc93c'], 25: ['عين الكاميرا', 'Camera eye', '#2fd6b5'],
  50: ['صانع لحظات', 'Moment maker', '#38c8ff'], 100: ['أسطورة الترجيع', 'Rewind legend', '#b06bff'], 250: ['ماستر Qumrh', 'Qumrh master', '#ff4fb8'], 500: ['خالد في الأرشيف', 'Hall of fame', '#ff5b3a'] };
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

const PRO_TIERS = [['rec', 0], ['clip', 2], ['replay', 4], ['spotlight', 8], ['montage', 12], ['director', 18], ['legend', 30], ['timeless', 48]];
const proMonths = (since) => (since > 0 ? Math.max(0, (Date.now() - since) / (30.44 * 864e5)) : 0);
const proTierOf = (u) => (u && u.proTier && PRO_TIERS.some((x) => x[0] === u.proTier) ? u.proTier : PRO_TIERS.filter((x) => proMonths(u && u.proSince) >= x[1]).pop()[0]);
const PRO_COL = { rec: ['#ffd4c8', '#ff5b3a', '#a3220a'], clip: ['#fff4c4', '#ffc93c', '#a86e00'], replay: ['#eaffc9', '#8fe04a', '#2f8a12'],
  spotlight: ['#dcf6ff', '#38c8ff', '#0a6fb0'], montage: ['#efe6ff', '#9a6bff', '#4b23c4'], director: ['#ffe0f3', '#ff4fb8', '#a3106a'],
  legend: ['#fff2c2', '#e0aa2a', '#2b2210'], timeless: ['#ffe1f7', '#b07bff', '#2fd8ff'] };
const proLogo = (cx, cy, r, fill) => { const k = r / 104, X = (v) => (cx + v * k).toFixed(2), Y = (v) => (cy + v * k).toFixed(2);
  return `<path fill="${fill}" fill-rule="evenodd" d="M${X(104)} ${Y(0)}V${Y(104)}H${X(0)}A${(104 * k).toFixed(2)} ${(104 * k).toFixed(2)} 0 1 1 ${X(104)} ${Y(0)}ZM${X(-52)} ${Y(0)}L${X(-2)} ${Y(-33)}L${X(-2)} ${Y(33)}ZM${X(-2)} ${Y(0)}L${X(48)} ${Y(-33)}L${X(48)} ${Y(33)}Z"/>`; };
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

const TIER_N = { rec: ['تسجيل', 'Rec'], clip: ['لقطة', 'Clip'], replay: ['إعادة', 'Replay'], spotlight: ['سبوتلايت', 'Spotlight'], montage: ['مونتاج', 'Montage'], director: ['المخرج', 'Director'], legend: ['أسطورة', 'Legend'], timeless: ['خالد', 'Timeless'] };
const ACH_TIER = { bronze: ['#d08a4e', 'برونزي', 'Bronze'], silver: ['#c3ccd8', 'فضي', 'Silver'], gold: ['#ffc93c', 'ذهبي', 'Gold'], legend: ['#b06bff', 'أسطوري', 'Legend'] };
const ACH_META = {
  first_post: ['أول منشور', 'First post', 'انشر أول لقطة لك', 'Post your first clip', 'film'],
  posts_10: ['صانع محتوى', 'Creator', 'انشر {n} لقطات', 'Post {n} clips', 'film'],
  posts_50: ['آلة اللقطات', 'Clip machine', 'انشر {n} لقطة', 'Post {n} clips', 'film'],
  posts_200: ['أسطورة الأرشيف', 'Archive legend', 'انشر {n} لقطة', 'Post {n} clips', 'crown'],
  likes_100: ['محبوب', 'Loved', 'اجمع {n} إعجاب على لقطاتك', 'Get {n} likes on your clips', 'heart'],
  likes_1000: ['نجم المجتمع', 'Community star', 'اجمع {n} إعجاب على لقطاتك', 'Get {n} likes on your clips', 'heart'],
  views_1000: ['مشاهَد', 'Getting seen', '{n} مشاهدة على لقطاتك', '{n} views on your clips', 'eye'],
  views_10000: ['رائج', 'Trending', '{n} مشاهدة على لقطاتك', '{n} views on your clips', 'eye'],
  games_5: ['متعدد المواهب', 'All-rounder', 'لقطات من {n} ألعاب مختلفة', 'Clips from {n} different games', 'pad'],
  fans_10: ['أول جمهور', 'First fans', '{n} متابعين', '{n} followers', 'people'],
  fans_100: ['مؤثر', 'Influencer', '{n} متابع', '{n} followers', 'people'],
  talk_25: ['اجتماعي', 'Social', 'اكتب {n} تعليق', 'Write {n} comments', 'chat'],
  montage: ['المخرج', 'Director', 'أنشئ أول مونتاج', 'Make your first montage', 'stack'],
  vertical: ['تيك توكر', 'Shorts maker', 'أنشئ أول فيديو طولي', 'Make your first vertical video', 'phone'],
  editor: ['المونتير', 'Editor', 'عدّل لقطة واحفظها', 'Edit and save a clip', 'cut'],
  streak_7: ['أسبوع ناري', 'Week on fire', 'العب {n} أيام متتالية', 'Play {n} days in a row', 'flame'],
  streak_30: ['مثابر', 'No days off', 'العب {n} يومًا متتاليًا', 'Play {n} days in a row', 'flame'],
  invite_1: ['أحضر صديقه', 'Brought a friend', 'ادعُ صديقًا ينشئ حسابًا بكودك', 'Invite a friend who signs up with your code', 'gift'],
  invite_10: ['قائد المجموعة', 'Squad leader', 'ادعُ {n} أصدقاء', 'Invite {n} friends', 'gift'],
  invited: ['انضم بدعوة', 'Invited', 'انضم بكود دعوة من صديقك', 'Join with a friend’s invite code', 'gift'],
};
const GLYPH = {
  film: '<rect x="22" y="23" width="20" height="17" rx="2.5" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M29 28v7l6-3.5z" fill="#fff"/>',
  crown: '<path d="M21 39h22l2-14-7 5-6-8-6 8-7-5z" fill="#fff"/>',
  heart: '<path d="M32 41s-10-6-10-12.3A5.2 5.2 0 0 1 32 26a5.2 5.2 0 0 1 10 2.7C42 35 32 41 32 41z" fill="#fff"/>',
  eye: '<path d="M20 32s4.5-8 12-8 12 8 12 8-4.5 8-12 8-12-8-12-8z" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="32" cy="32" r="3.6" fill="#fff"/>',
  pad: '<path d="M25 26h14a6 6 0 0 1 6 6v1.5a4 4 0 0 1-7.2 2.4L36 34h-8l-1.8 1.9A4 4 0 0 1 19 33.5V32a6 6 0 0 1 6-6z" fill="#fff"/>',
  people: '<circle cx="28" cy="28" r="4.2" fill="#fff"/><path d="M20.5 41c.8-4.3 3.8-7 7.5-7s6.7 2.7 7.5 7z" fill="#fff"/><circle cx="37.5" cy="27" r="3.4" fill="#fff" opacity=".75"/><path d="M36 33.3c3.6.2 6.4 2.9 7.2 6.7h-5.3" fill="#fff" opacity=".75"/>',
  chat: '<path d="M21 25h22v13H30l-5.5 4.5V38H21z" fill="#fff"/>',
  stack: '<rect x="21" y="29" width="18" height="12" rx="2" fill="#fff"/><path d="M24 25.5h18v12" fill="none" stroke="#fff" stroke-width="2.4" opacity=".8"/>',
  phone: '<rect x="26" y="21" width="12" height="22" rx="2.8" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M30.5 39h3" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
  cut: '<circle cx="25" cy="25" r="3.6" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="25" cy="39" r="3.6" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M42 23 28 34M34.5 33.5 42 41" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
  flame: '<path d="M32 20c1 5 7 7.5 7 14a7 7 0 0 1-14 0c0-3 1.4-5 3-6.4.3 2.4 1.4 3.7 2.8 4.1C30.4 28 31 24.5 32 20z" fill="#fff"/>',
  gift: '<rect x="21" y="29" width="22" height="13" rx="2" fill="#fff"/><rect x="19.5" y="24.5" width="25" height="5.5" rx="1.5" fill="#fff"/><path d="M32 24.5V42" stroke="rgba(0,0,0,.35)" stroke-width="2.6"/><path d="M32 24.5c-2-4.5-8-5-8-1.5 0 2 4 1.5 8 1.5zm0 0c2-4.5 8-5 8-1.5 0 2-4 1.5-8 1.5z" fill="#fff"/>',
  star: '<path d="m32 21 3.2 6.6 7.2 1-5.2 5.1 1.2 7.2L32 37.5l-6.4 3.4 1.2-7.2-5.2-5.1 7.2-1z" fill="#fff"/>',
};
const achIsSeason = (id) => /^s\d{4}q\d$/.test(id);
const achSeasonN = (id) => (Number(id.slice(1, 5)) - 2026) * 4 + Number(id.slice(6)) - 3;
const ACH_TIERS = { first_post: 'bronze', posts_10: 'silver', posts_50: 'gold', posts_200: 'legend', likes_100: 'silver', likes_1000: 'gold', views_1000: 'silver', views_10000: 'gold', games_5: 'silver', fans_10: 'bronze', fans_100: 'gold', talk_25: 'bronze', montage: 'bronze', vertical: 'bronze', editor: 'bronze', streak_7: 'gold', streak_30: 'legend', invite_1: 'silver', invite_10: 'legend', invited: 'bronze' };
const achTier = (id, tier) => (achIsSeason(id) ? 'legend' : tier || ACH_TIERS[id] || 'bronze');
let AGN = 0;
function achMedal(id, tier, size = 56, locked = false) {
  tier = achTier(id, tier); const c = locked ? '#4a4a54' : ACH_TIER[tier][0], g = 'ag' + ++AGN;
  const glyph = GLYPH[achIsSeason(id) ? 'star' : (ACH_META[id] || [])[4] || 'star'].replace(/#fff/g, locked ? '#77777f' : `url(#${g}f)`);
  return `<svg class="ach-md t-${tier} ${locked ? 'lk' : ''}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><defs>
    <linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${locked ? 0.25 : 0.9}"/><stop offset=".4" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".45"/></linearGradient>
    <linearGradient id="${g}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <circle cx="32" cy="32" r="28.5" fill="url(#${g})"/>${tier === 'legend' && !locked ? '<circle class="ach-orb" cx="32" cy="32" r="28.5" fill="none" stroke="#38c8ff" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="3 5"/>' : ''}
    <circle cx="32" cy="32" r="22" fill="#131317"/><circle cx="32" cy="32" r="22" fill="none" stroke="${c}" stroke-opacity=".35" stroke-width="1.2"/>
    <g transform="translate(32 32) scale(1.08) translate(-32 -32)">${glyph}</g></svg>`;
}


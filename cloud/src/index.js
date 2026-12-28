import { HOME } from './home-text.js';
import { pcCleanup } from './pc.js';
export { Hub } from './hub.js';
import { wellKnown, phoneCleanup, pushNotes } from './phone.js';
import { social, socialPage, isOwnerReq, warmGames, inboundEmail, storeLive, subRecheck, acctSweep } from './social.js';
// Qumrh cloud — one free Cloudflare Worker:
//   • website (static files in /public)          • share pages  /v/<id>  (Discord / WhatsApp show the video)
//   • video files  /f/<id>.mp4 (R2, range ok)    • update feed  /api/update  (read by the app)
//   • owner-only admin panel API  /api/admin/*   (password = ADMIN_KEY secret)
// Free-tier safety: clips expire automatically (default 7 days), per-IP daily upload limit and a total storage cap,
// so usage can never leave the free plan. When storage is full the app falls back to a free external host.

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...extra } });
const now = () => Date.now();
const rid = (n = 8) => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map((x) => a[x % a.length]).join(''); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function getSetting(env, key, def) {
  const r = await env.DB.prepare('SELECT value FROM kv WHERE key = ?').bind(key).first();
  if (!r) return def;
  try { return JSON.parse(r.value); } catch { return def; }
}
const putSetting = (env, key, value) => env.DB.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(key, JSON.stringify(value)).run();

async function limits(env) {
  const s = await getSetting(env, 'limits', {});
  return {
    uploads: s.uploads ?? true,
    ttlDays: Number(s.ttlDays ?? env.TTL_DAYS ?? 7),
    maxMB: Math.min(95, Number(s.maxMB ?? env.MAX_MB ?? 95)),
    capGB: Math.min(9.5, Number(s.capGB ?? env.STORAGE_CAP_GB ?? 9)),
    perIpDay: Number(s.perIpDay ?? 40)
  };
}

function timingSafeEqual(a, b) {
  const x = new TextEncoder().encode(String(a)), y = new TextEncoder().encode(String(b));
  if (x.length !== y.length) return false;
  let r = 0; for (let i = 0; i < x.length; i++) r |= x[i] ^ y[i];
  return r === 0;
}
const isAdmin = (req, env) => env.ADMIN_KEY && timingSafeEqual(req.headers.get('x-admin-key') || '', env.ADMIN_KEY);

async function ipAllowed(env, ip, perDay) {
  const day = new Date().toISOString().slice(0, 10);
  const r = await env.DB.prepare('INSERT INTO ip_uploads (ip, day, n) VALUES (?, ?, 1) ON CONFLICT(ip, day) DO UPDATE SET n = n + 1 RETURNING n').bind(ip, day).first();
  return (r ? r.n : 1) <= perDay;
}

async function usedBytes(env) {
  // the free share links' space (the Pro cloud has its own quota per account)
  const r = await env.DB.prepare("SELECT COALESCE(SUM(size), 0) AS s FROM clips WHERE r2key IS NOT NULL AND COALESCE(uid, '') = ''").first();
  return Number(r ? r.s : 0);
}

async function cleanup(env) {
  const t = now();
  // 1.3.8 Pro cloud: when Pro ends (3 days after its date) the clips stay 30 more days, then go like any link;
  // an upload left unfinished for a day is dropped
  await env.DB.prepare("UPDATE clips SET keep = 0, expires = ? WHERE keep = 1 AND COALESCE(pend, '') = '' AND uid IN (SELECT id FROM users WHERE COALESCE(pro_until, 0) < ?)").bind(t + 30 * 864e5, t - 3 * 864e5).run().catch(() => {});
  // 1.3.11: full-quality posts of an account whose Pro ended over a month ago join the shared space (may make room like any post)
  await env.DB.prepare('UPDATE posts SET hq = 0 WHERE hq = 1 AND uid IN (SELECT id FROM users WHERE COALESCE(pro_until, 0) < ?)').bind(t - 33 * 864e5).run().catch(() => {});
  const stale = await env.DB.prepare("SELECT id, r2key, pend FROM clips WHERE COALESCE(pend, '') != '' AND created < ? LIMIT 100").bind(t - 864e5).all().catch(() => ({ results: [] }));
  for (const c of stale.results || []) { if (env.CLIPS) await env.CLIPS.resumeMultipartUpload(c.r2key, c.pend).abort().catch(() => {}); await env.DB.prepare('DELETE FROM clips WHERE id = ?').bind(c.id).run(); }
  const { results } = await env.DB.prepare('SELECT id, r2key FROM clips WHERE expires < ? LIMIT 500').bind(t).all();
  for (const c of results || []) {
    if (c.r2key && env.CLIPS) await env.CLIPS.delete(c.r2key).catch(() => {});
    if (env.CLIPS) await env.CLIPS.delete(`thumbs/${c.id}.jpg`).catch(() => {});
    await env.DB.prepare('DELETE FROM clips WHERE id = ?').bind(c.id).run();
  }
  await env.DB.prepare('DELETE FROM ip_uploads WHERE day < ?').bind(new Date(t - 3 * 864e5).toISOString().slice(0, 10)).run();
  return (results || []).length;
}

// ---------------- share page ----------------
function sharePage(c, origin) {
  const src = c.r2key ? `${origin}/f/${c.id}.mp4` : c.src;
  const title = c.title || 'Qumrh clip';
  const w = c.w || 1920, h = c.h || 1080;
  const exp = new Date(c.expires).toISOString().slice(0, 10);
  const mm = c.dur ? Math.floor(c.dur / 60) + ':' + String(c.dur % 60).padStart(2, '0') : '';
  const logo = `<svg viewBox="0 0 256 256" aria-hidden="true"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></svg>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} — Qumrh</title>
<meta property="og:site_name" content="Qumrh"><meta property="og:title" content="${esc(title)}"><meta property="og:type" content="video.other">
<meta property="og:url" content="${origin}/v/${c.id}"><meta property="og:video" content="${esc(src)}"><meta property="og:video:secure_url" content="${esc(src)}">
<meta property="og:video:type" content="video/mp4"><meta property="og:video:width" content="${w}"><meta property="og:video:height" content="${h}">
<meta property="og:image" content="${c.thumb ? `${origin}/t/${c.id}.jpg` : `${origin}/og-8.png`}">${c.thumb ? `<meta property="og:image:width" content="${w}"><meta property="og:image:height" content="${h}"><meta name="twitter:image" content="${origin}/t/${c.id}.jpg">` : ''}<meta name="twitter:card" content="player"><meta name="twitter:player" content="${origin}/v/${c.id}">
<meta name="twitter:player:width" content="${w}"><meta name="twitter:player:height" content="${h}"><meta name="twitter:player:stream" content="${esc(src)}">
<meta name="theme-color" content="#09090b"><link rel="icon" href="/icon.png?v=6">
<style>${PAGE_CSS}
.frame{border-radius:20px;overflow:hidden;background:#000;border:1px solid var(--ln2);box-shadow:0 40px 90px -40px rgba(0,0,0,.9)}
video{display:block;width:100%;max-height:76vh;background:#000}
h1{font:800 clamp(22px,2.6vw,32px)/1.25 'Rw',sans-serif;margin:22px 0 10px;letter-spacing:-.015em;word-break:break-word}
html[lang=ar] h1{letter-spacing:0}
.meta{display:flex;flex-wrap:wrap;gap:8px;color:var(--t2);font-size:13px}
.meta span{padding:4px 12px;border-radius:99px;box-shadow:inset 0 0 0 1.5px var(--ln2)}
.meta .tcx{box-shadow:none}
</style></head><body>
<header class="top"><a href="/" class="brand">${logo}<span>Qumrh</span></a><span class="grow"></span><a class="ghost ex" href="/explore" data-t="ex">Explore</a><button class="ghost" id="lang" type="button">العربية</button><a class="cta hd" href="/#download" data-t="get">Get Qumrh — free</a></header>
<main><div class="frame"><video src="${esc(src)}"${c.thumb ? ` poster="${origin}/t/${c.id}.jpg"` : ''} controls autoplay playsinline preload="metadata"></video></div>
<h1 dir="auto">${esc(title)}</h1><div class="meta">${mm ? `<span class="tcx">${mm}</span>` : ''}<span><b>${c.views || 0}</b> <i data-t="views">views</i></span>${c.keep ? '' : `<span><i data-t="exp">Link expires</i> <bdi>${exp}</bdi></span>`}</div>
${promoHtml(logo)}
</main>${LANG_JS}</body></html>`;
}

const PAGE_CSS = `@font-face{font-family:'Rw';src:url('/fonts/alexandria.woff') format('woff');font-weight:100 900;font-display:swap}
:root{--bg:#09090b;--s1:#15161a;--tx:#e8e9eb;--t2:#a9abb1;--ln:rgba(255,255,255,.06);--ln2:rgba(255,255,255,.1);--gold:linear-gradient(180deg,#ffd76a 0%,#e0a823 55%,#a8780f 100%);--ease:cubic-bezier(.22,1,.36,1)}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.65 'Rw','Segoe UI',system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit;text-decoration:none}button{font:inherit;color:inherit}i{font-style:normal}.grow{flex:1}
body::before{content:'';position:fixed;inset:-50%;z-index:60;pointer-events:none;opacity:.06;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");animation:grain 1s steps(4) infinite}
@keyframes grain{25%{transform:translate(-3%,2%)}50%{transform:translate(2%,-3%)}75%{transform:translate(-2%,-1%)}}
body::after{content:'';position:fixed;inset:0;pointer-events:none;background:radial-gradient(70% 50% at 50% -10%,rgba(255,201,60,.08),transparent 70%),radial-gradient(130% 100% at 50% 40%,transparent 55%,rgba(0,0,0,.5) 100%)}
.top,main{position:relative;z-index:1}
.top{display:flex;align-items:center;gap:10px;height:70px;padding:0 max(22px,calc((100vw - 1120px)/2));background:rgba(9,9,11,.78);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--ln)}
.brand{display:flex;align-items:center;gap:10px;font:800 20px 'Rw',sans-serif}.brand svg{width:30px;height:30px;color:#ffc93c}
.cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 20px;border-radius:999px;background:linear-gradient(180deg,#ffd257,#e9b02a);color:#17120a;font:700 14px 'Rw',sans-serif;white-space:nowrap;border:0;cursor:pointer;transition:transform .2s var(--ease),box-shadow .2s}
.cta:hover{transform:translateY(-1px);box-shadow:0 12px 30px -14px rgba(255,201,60,.45)}
.ghost{display:inline-flex;align-items:center;height:40px;padding:0 16px;border-radius:999px;border:0;background:transparent;box-shadow:inset 0 0 0 1.5px var(--ln2);color:var(--t2);font:600 13.5px 'Rw',sans-serif;cursor:pointer;white-space:nowrap}
.ghost:hover{color:var(--tx);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.28)}.ghost.ex{color:#ffc93c;box-shadow:inset 0 0 0 1.5px rgba(255,201,60,.3)}
main{max-width:1120px;margin:0 auto;padding:26px 22px 70px}
.tcx{font:600 12px ui-monospace,'Cascadia Mono',Consolas,monospace;color:#ffc93c;padding:4px 9px;border-radius:7px;background:rgba(255,201,60,.1);border:1px solid rgba(255,201,60,.25);direction:ltr}
.promo{position:relative;overflow:hidden;display:flex;align-items:center;gap:22px;margin-top:48px;padding:28px 30px;border-radius:22px;background:linear-gradient(180deg,rgba(255,255,255,.025),transparent),var(--s1);border:1px solid var(--ln2)}
.promo::after{content:'';position:absolute;inset:auto -10% -80% auto;width:60%;height:200%;background:radial-gradient(closest-side,rgba(255,201,60,.14),transparent);pointer-events:none}
.promo>svg{width:44px;height:44px;color:#ffc93c;flex:none}.promo b{display:block;font:800 clamp(19px,2vw,24px)/1.25 'Rw',sans-serif}.promo p{margin:4px 0 0;color:var(--t2);font-size:14.5px}
.promo .cta{flex:none;height:48px;padding:0 26px;font-size:15px;margin-inline-start:auto;position:relative;z-index:1}
@media(max-width:700px){.top{height:62px;padding:0 16px}.top .hd,.top #lang{display:none}main{padding:16px 16px 50px}.promo{flex-wrap:wrap;padding:24px 20px}.promo .cta{width:100%}}
@media(prefers-reduced-motion:reduce){body::before{animation:none}}`;

const promoHtml = (logo) => `<div class="promo">${logo}<div><b data-t="pb">Recorded with Qumrh</b><p data-t="pp">Free game clipping for Windows. Save the last minutes with a shortcut or a word.</p></div><a class="cta" href="/#download" data-t="dl">Download free</a></div>`;

// the page speaks the visitor's language (the same choice the rest of the site remembers)
const LANG_JS = `<script>(function(){var T={ar:{ex:'استكشف',get:'حمّل Qumrh مجانًا',views:'مشاهدة',exp:'ينتهي الرابط',pb:'مسجّل بـ Qumrh',pp:'تسجيل لقطات الألعاب مجانًا على ويندوز. احفظ آخر الدقائق باختصار أو بكلمة.',dl:'حمّل مجانًا',gone:'انتهت صلاحية هذا الرابط',gone_p:'روابط المشاركة مؤقتة وتنتهي بعد أيام. المقطع ما زال على جهاز صاحبه.',home:'الصفحة الرئيسية'},en:{ex:'Explore',get:'Get Qumrh — free',views:'views',exp:'Link expires',pb:'Recorded with Qumrh',pp:'Free game clipping for Windows. Save the last minutes with a shortcut or a word.',dl:'Download free',gone:'This clip link has expired',gone_p:'Share links are temporary and expire after a few days. The clip still lives on its owner\u2019s PC.',home:'Home page'}};
var l;try{l=localStorage.getItem('lang')}catch(e){}if(l!=='ar'&&l!=='en')l=/^ar/i.test(navigator.language||'')?'ar':'en';
function paint(){var d=T[l];document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';[].forEach.call(document.querySelectorAll('[data-t]'),function(e){if(d[e.dataset.t])e.textContent=d[e.dataset.t]});var b=document.getElementById('lang');if(b)b.textContent=l==='ar'?'English':'العربية'}
var b=document.getElementById('lang');if(b)b.onclick=function(){l=l==='ar'?'en':'ar';try{localStorage.setItem('lang',l)}catch(e){}paint()};paint()})()</script>`;


// ---------------- router ----------------
// every answer leaves with safety headers: HTTPS only, no sniffing, no framing (except a clip's own small player),
// and on pages a content policy that only allows this site's own scripts and styles
function secure(res, url) {
  if (!res || res.status === 101) return res;
  const r = new Response(res.body, res), h = r.headers, p = url.pathname;
  const set = (k, v) => { if (!h.has(k)) h.set(k, v); };
  set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  set('x-content-type-options', 'nosniff');
  set('referrer-policy', 'strict-origin-when-cross-origin');
  set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  set('cross-origin-opener-policy', p.startsWith('/e/') ? 'unsafe-none' : 'same-origin-allow-popups');
  if (/text\/html/.test(h.get('content-type') || '')) {
    const frame = p.startsWith('/e/') ? '*' : "'none'";
    if (!p.startsWith('/e/')) set('x-frame-options', 'DENY');
    set('content-security-policy', `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; media-src 'self' blob: https:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https://discord.com https://accounts.google.com; frame-ancestors ${frame}`);
  }
  return r;
}
export default {
  async fetch(req, env, ctx) { return secure(await handle(req, env, ctx), new URL(req.url)); },
  // mail to support@qumrh.com (Email Routing sends it to this worker): it becomes a ticket in the control panel
  async email(message, env, ctx) { try { await inboundEmail(message, env); } catch (e) { console.log('mail in failed', e && e.message); } },
  // every quarter of an hour the quick look at accounts; the big clean-up every six hours
  async scheduled(ev, env, ctx) {
    const at = new Date((ev && ev.scheduledTime) || Date.now()), big = !ev || !ev.cron || (at.getUTCHours() % 6 === 0 && at.getUTCMinutes() < 15);
    ctx.waitUntil((async () => { await acctSweep(env).catch((e) => console.log('sweep', e && e.message)); if (!big) await pushNotes(env).catch(() => {}); })());
    if (!big) return;
    ctx.waitUntil((async () => { await subRecheck(env).catch(() => {}); await cleanup(env); await pcCleanup(env).catch(() => {}); await phoneCleanup(env).catch(() => {}); })()); ctx.waitUntil(warmGames(env, 40).catch(() => {}));
  },
};

// ---- 1.4.2 search engines: one address per language (/ar, /en), what each page is about, a sitemap ----
const SEO = {
  ar: { title: 'Qumrh — برنامج تصوير الألعاب وتسجيل الشاشة مجانًا للكمبيوتر',
    desc: 'Qumrh برنامج مجاني لتصوير الألعاب وتسجيل الشاشة على ويندوز: يحفظ آخر لحظات لعبك بزر واحد، مع محرر سريع ومشاركة برابط. بالعربية وبلا إعلانات.' },
  en: { title: 'Qumrh — Free Game Clipping & Screen Recorder for Windows PC',
    desc: 'Free game clipping and screen recorder for Windows: press a key to save the last moments of your game, trim it and share it with one link. No ads.' },
};
// The home has two addresses for search engines: / (English, and the default for everyone else) and /ar (Arabic). /en shows the same page
// as /, so it names / as the original: two addresses with the same words are one page to Google, and it had already picked /.
const HOME_URL = { ar: '/ar', en: '/' };
const siteOf = (env, url) => String(env.SITE_URL || url.origin).replace(/\/+$/, '');
function seoHead(site, l, url) {
  const s = SEO[l];
  const ld = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Qumrh', url, image: `${site}/og-8.png`, description: s.desc,
    applicationCategory: 'MultimediaApplication', applicationSubCategory: l === 'ar' ? 'تصوير الألعاب وتسجيل الشاشة' : 'Game clipping and screen recording',
    operatingSystem: 'Windows 10, Windows 11', inLanguage: ['ar', 'en'], offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    downloadUrl: 'https://apps.microsoft.com/detail/9PMR8SSR3MMV', publisher: { '@type': 'Organization', name: 'SMRH', url: site } };
  return `<link rel="canonical" href="${url}"><link rel="alternate" hreflang="ar" href="${site}/ar"><link rel="alternate" hreflang="en" href="${site}/"><link rel="alternate" hreflang="x-default" href="${site}/">`
    + `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
}
// which language / opens in: the one asked for, the visitor's own, and English when none is given (Googlebot gives none).
// Link previews in chats (Discord, WhatsApp...) keep the Arabic card they always had.
function homeLang(req, url) {
  const q = url.searchParams.get('lang'); if (q === 'ar' || q === 'en') return q;
  if (/facebookexternalhit|whatsapp|telegrambot|discordbot|twitterbot|slackbot/i.test(req.headers.get('user-agent') || '')) return 'ar';
  return /^\s*ar\b/i.test(req.headers.get('accept-language') || '') ? 'ar' : 'en';
}
// the home, written in its language on the server; own = the address itself decides the language (/ar, /en)
async function homePage(req, env, url, l, own) {
  const page = await env.ASSETS.fetch(new Request(new URL('/', url.origin)));
  const s = SEO[l], t = HOME[l], site = siteOf(env, url), addr = site + (own ? HOME_URL[l] : '/'), set = (a) => ({ element(e) { e.setAttribute('content', a); } });
  const faq = (t.faq || []).map(([q, a]) => `<details class="q"><summary><span>${esc(q)}</span><i class="pl"></i></summary><div class="ans"><div>${esc(a)}</div></div></details>`).join('');
  return new HTMLRewriter()
    .on('html', { element(e) { e.setAttribute('lang', l); e.setAttribute('dir', l === 'ar' ? 'rtl' : 'ltr'); if (own) e.setAttribute('data-l', l); } })
    .on('title', { element(e) { e.setInnerContent(s.title); } })
    .on('meta[name="description"]', set(s.desc))
    .on('meta[property="og:title"]', set(s.title))
    .on('meta[property="og:description"]', set(s.desc))
    .on('meta[property="og:url"]', set(addr))
    .on('head', { element(e) { e.append(seoHead(site, l, addr), { html: true }); } })
    .on('[data-t]', { element(e) { const v = t[e.getAttribute('data-t')]; if (v) e.setInnerContent(v); } })
    .on('[data-th]', { element(e) { const v = t[e.getAttribute('data-th')]; if (v) e.setInnerContent(v, { html: true }); } })
    .on('[data-shot]', { element(e) { e.setAttribute('src', `/shots/${e.getAttribute('data-shot')}-${l}.webp?v=7`); e.setAttribute('alt', t.shot_alt || ''); } })
    .on('#lang, #lang2', { element(e) { e.setInnerContent(l === 'ar' ? 'English' : 'العربية'); } })
    .on('#faqs', { element(e) { if (faq) e.setInnerContent(faq, { html: true }); } })
    .transform(new Response(page.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': own ? 'public, max-age=300' : 'private, max-age=300', 'content-language': l, ...(own ? {} : { vary: 'accept-language' }) } }));
}
// what Qumrh is, for AI assistants and answer engines (llms.txt)
const LLMS = (o) => `# Qumrh

> Qumrh is a free game clipping and screen recording app for Windows 10 and 11 (Arabic and English). It keeps the last minutes of your game in the background; press a hotkey (Alt+F10 by default) or say "Rewind" and the moment is saved. No ads.

## What it does
- Instant replay: keeps the last 1 to 20 minutes (up to an hour with Qumrh Pro) and saves the last 1, 5 or 10 minutes with one key
- Voice command: say "Rewind" (Arabic or English, works offline)
- Records the whole screen, one window or just the game; up to 240 fps, H.264 / HEVC / AV1 on the graphics card
- Game sound, microphone and voice chat on separate audio tracks
- Long recordings and screenshots too
- Quick editor: trim, cut, join, slow motion, vertical 9:16 with a movable frame, automatic subtitles made on the PC
- Share with one link that plays in any chat; post to the Qumrh community
- Library sorted by game, with collections, tags and search

## Price
Free. Qumrh Pro is optional (no watermark, own cloud, up to the last hour, up to 100 Mbps), paid monthly or yearly through the Microsoft Store.

## Links
- English: ${o}/
- Arabic: ${o}/ar
- Get it on the Microsoft Store: https://apps.microsoft.com/detail/9PMR8SSR3MMV
- Community: ${o}/explore
- Privacy: ${o}/privacy
`;
// only addresses that answer by themselves (no redirects, no second names of the same page), with the day each one last changed
function sitemap(o) {
  const alt = `<xhtml:link rel="alternate" hreflang="ar" href="${o}/ar"/><xhtml:link rel="alternate" hreflang="en" href="${o}/"/><xhtml:link rel="alternate" hreflang="x-default" href="${o}/"/>`;
  const u = (p, day, a = '') => `<url><loc>${o}${p}</loc><lastmod>${day}</lastmod>${a}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`
    + u('/', '2026-12-28', alt) + u('/ar', '2026-12-28', alt) + u('/explore', '2026-12-28') + u('/privacy', '2026-12-28') + u('/terms', '2026-12-28') + u('/delete', '2026-12-28') + '</urlset>';
}
// second names of a page, sent to the real one for good
const MOVED = { '/index.html': '/', '/privacy.html': '/privacy', '/terms.html': '/terms', '/delete.html': '/delete', '/community': '/explore', '/community.html': '/explore' };
async function handle(req, env, ctx) {
  {
    const url = new URL(req.url);
    const p = url.pathname;
    const origin = url.origin;
    // qumrh.com is the home now: www and the old workers.dev address send people there (pages only — older apps
    // keep talking to the old address, and Google/Discord sign-in keeps coming back to it, so /api and /auth stay)
    const SITE = env.SITE_URL || '';
    if (SITE && req.method === 'GET' && url.host !== new URL(SITE).host) {
      const www = url.host === 'www.' + new URL(SITE).host;
      const page = !/^\/(api|auth|e|m|media|clip|thumb|r2|f)\//.test(p) && /text\/html/.test(req.headers.get('accept') || '');
      if (www || page) return Response.redirect(SITE + p + url.search, 301);
    }
    // http:// opened as a second copy of every page: pages go to https (the app's own calls are left alone)
    if (SITE.startsWith('https:') && url.protocol === 'http:' && url.host === new URL(SITE).host && (req.method === 'GET' || req.method === 'HEAD') && !/^\/(api|auth)\//.test(p)) return Response.redirect(SITE + (MOVED[p] || p) + url.search, 301);
    if (MOVED[p] && (req.method === 'GET' || req.method === 'HEAD')) return Response.redirect(url.origin + MOVED[p] + url.search, 301);
    if (req.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PUT,DELETE', 'access-control-allow-headers': '*' } });

    try {
      { const w = wellKnown(env, p); if (w) return w; }
      const sres = await social(req, env, url, ctx); if (sres) return sres;
      const spage = await socialPage(req, env, url); if (spage) return spage;
      // ---- public app API ----
      if (p === '/api/config') {
        const l = await limits(env);
        const full = env.CLIPS ? (await usedBytes(env)) > l.capGB * 1073741824 : true;
        return json({ uploads: l.uploads && !!env.CLIPS && !full, storage: env.CLIPS ? 'r2' : 'external', maxMB: l.maxMB, ttlDays: l.ttlDays });
      }

      if (p === '/api/update') {
        const u = await getSetting(env, 'update', null);
        // only the setup is uploaded: the small update is read out of it by /api/patch (the app falls back to the full setup)
        const out = u ? { ...u } : {};
        if (out.url && !out.patch && out.version) out.patch = `${origin}/api/patch/${encodeURIComponent(out.version)}.zip`;
        return json(out, 200, { 'cache-control': 'no-store' });
      }

      // the small update inside the published setup: [setup window][installer][zip][installer length][zip length][QUMRHPK2]
      const pm = /^\/api\/patch\/([0-9.]{1,20})\.zip$/.exec(p);
      if (pm && (req.method === 'GET' || req.method === 'HEAD')) {
        const u = await getSetting(env, 'update', null);
        if (!u || !u.url || u.version !== pm[1]) return json({ error: 'not found' }, 404);
        const loc = await patchIn(u.url, env);
        if (!loc) return json({ error: 'no small update in this setup' }, 404);
        // one byte range of the zip at a time, like a normal file (the app downloads in parts)
        let a = 0, b = loc.len - 1, part = false;
        const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
        if (r && (r[1] || r[2])) {
          if (r[1]) { a = Number(r[1]); if (r[2]) b = Math.min(b, Number(r[2])); } else { a = Math.max(0, loc.len - Number(r[2])); }
          if (a > b || a >= loc.len) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${loc.len}` } });
          part = true;
        }
        const h = { 'content-type': 'application/zip', 'accept-ranges': 'bytes', 'content-length': String(b - a + 1), 'cache-control': 'public, max-age=300' };
        if (part) h['content-range'] = `bytes ${a}-${b}/${loc.len}`;
        if (req.method === 'HEAD') return new Response(null, { status: part ? 206 : 200, headers: h });
        const up = loc.r2 ? await env.CLIPS.get(loc.r2, { range: { offset: loc.start + a, length: b - a + 1 } }).then((o) => (o ? { status: 206, body: o.body } : {}))
          : await fetch(loc.url, { headers: { range: `bytes=${loc.start + a}-${loc.start + b}`, 'user-agent': 'Qumrh' } });
        if (up.status !== 206 || !up.body) return json({ error: 'setup not reachable' }, 502);
        const fl = new FixedLengthStream(b - a + 1);
        ctx.waitUntil(up.body.pipeTo(fl.writable).catch(() => {}));
        return new Response(fl.readable, { status: part ? 206 : 200, headers: h });
      }

      // 1.3.9 the Store package and pictures, handed to the Partner Center page for upload (PUSH-STORE.bat puts them in R2
      // under a random folder; only that page may read them from a browser)
      if (p.startsWith('/pkg/') && env.CLIPS) {
        const key = 'pkg/' + p.slice(5).replace(/\.\.+/g, '');
        const cors = { 'access-control-allow-origin': 'https://partner.microsoft.com', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET' } });
        if (!/^pkg\/[A-Za-z0-9]{16,}\/[A-Za-z0-9._-]+$/.test(key)) return new Response('not found', { status: 404 });
        const o = await env.CLIPS.get(key); if (!o) return new Response('not found', { status: 404, headers: cors });
        return new Response(o.body, { headers: { ...cors, 'content-type': 'application/octet-stream', 'content-length': String(o.size) } });
      }
      // 1.3.9 the setup kept on our own storage (PUSH-UPDATE.bat): qumrh.com/dl/Qumrh-Setup-x.exe, in parts like any file
      const dm = /^\/dl\/(Qumrh-Setup-[0-9.]{1,20}\.exe)$/.exec(p);
      if (dm && env.CLIPS && (req.method === 'GET' || req.method === 'HEAD')) {
        const key = 'dl/' + dm[1];
        const head = await env.CLIPS.head(key); if (!head) return new Response('not found', { status: 404 });
        const len = head.size; let a = 0, b = len - 1, part = false;
        const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
        if (r && (r[1] || r[2])) {
          if (r[1]) { a = Number(r[1]); if (r[2]) b = Math.min(b, Number(r[2])); } else { a = Math.max(0, len - Number(r[2])); }
          if (a > b || a >= len) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${len}` } });
          part = true;
        }
        const h = { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename="${dm[1]}"`, 'accept-ranges': 'bytes', 'content-length': String(b - a + 1), 'cache-control': 'public, max-age=3600', etag: head.httpEtag };
        if (part) h['content-range'] = `bytes ${a}-${b}/${len}`;
        if (req.method === 'HEAD') return new Response(null, { status: part ? 206 : 200, headers: h });
        const o = await env.CLIPS.get(key, part ? { range: { offset: a, length: b - a + 1 } } : {});
        if (!o) return new Response('not found', { status: 404 });
        return new Response(o.body, { status: part ? 206 : 200, headers: h });
      }
      if (p === '/api/latest') {
        const u = await getSetting(env, 'update', null);
        const site = await getSetting(env, 'site', {});
        const live = await storeLive(env).catch(() => false);
        return json({ version: u?.version || '', url: site.downloadUrl || u?.url || '', notes: u?.notes || null, date: u?.date || null, store: live ? { id: env.MS_STORE_ID, url: `https://apps.microsoft.com/detail/${env.MS_STORE_ID}?mode=direct` } : null });
      }

      if (p === '/api/upload' && req.method === 'PUT') {
        if (!env.CLIPS) return json({ error: 'storage not configured' }, 503);
        const l = await limits(env);
        if (!l.uploads) return json({ error: 'uploads disabled' }, 503);
        const size = Number(req.headers.get('content-length') || 0);
        if (!size || size > l.maxMB * 1048576) return json({ error: `max ${l.maxMB} MB` }, 413);
        if ((await usedBytes(env)) + size > l.capGB * 1073741824) return json({ error: 'storage full' }, 507);
        const ip = req.headers.get('cf-connecting-ip') || '0';
        if (!(await ipAllowed(env, ip, l.perIpDay))) return json({ error: 'daily limit reached' }, 429);
        const id = rid(8), key = `clips/${id}.mp4`, del = rid(24);
        await env.CLIPS.put(key, req.body, { httpMetadata: { contentType: 'video/mp4', cacheControl: 'public, max-age=86400' } });
        const expires = now() + l.ttlDays * 864e5;
        await env.DB.prepare('INSERT INTO clips (id, title, src, r2key, size, w, h, dur, created, expires, del_token, views) VALUES (?,?,?,?,?,?,?,?,?,?,?,0)')
          .bind(id, (url.searchParams.get('title') || '').slice(0, 120), null, key, size, Number(url.searchParams.get('w')) || 0, Number(url.searchParams.get('h')) || 0,
            Number(url.searchParams.get('dur')) || 0, now(), expires, del).run();
        return json({ id, url: `${origin}/v/${id}`, file: `${origin}/f/${id}.mp4`, deleteToken: del, expires });
      }

      if (p === '/api/link' && req.method === 'POST') {
        const b = await req.json();
        if (!/^https:\/\/[^\s]+$/.test(b.src || '')) return json({ error: 'bad src' }, 400);
        const ip = req.headers.get('cf-connecting-ip') || '0';
        const l = await limits(env);
        if (!(await ipAllowed(env, ip, l.perIpDay * 2))) return json({ error: 'daily limit reached' }, 429);
        const id = rid(8), del = rid(24);
        const expires = Math.min(Number(b.expires) || now() + 72 * 3600e3, now() + 30 * 864e5);
        await env.DB.prepare('INSERT INTO clips (id, title, src, r2key, size, w, h, dur, created, expires, del_token, views) VALUES (?,?,?,?,?,?,?,?,?,?,?,0)')
          .bind(id, String(b.title || '').slice(0, 120), b.src, null, 0, Number(b.w) || 0, Number(b.h) || 0, Number(b.dur) || 0, now(), expires, del).run();
        return json({ id, url: `${origin}/v/${id}`, deleteToken: del, expires });
      }

      // the picture Discord / X / WhatsApp show for a shared clip: a frame of the clip itself (sent by the app with the clip's own key)
      let m = p.match(/^\/api\/clip\/([A-Za-z0-9]+)\/thumb$/);
      if (m && req.method === 'PUT') {
        if (!env.CLIPS) return json({ error: 'storage not configured' }, 503);
        const c = await env.DB.prepare('SELECT id, del_token, expires FROM clips WHERE id = ?').bind(m[1]).first();
        if (!c || c.expires < now()) return json({ error: 'not found' }, 404);
        if (!timingSafeEqual(req.headers.get('x-delete-token') || '', c.del_token)) return json({ error: 'forbidden' }, 403);
        if (!/^image\/jpeg$/.test(req.headers.get('content-type') || '')) return json({ error: 'jpeg only' }, 415);
        const buf = await req.arrayBuffer();
        if (!buf.byteLength || buf.byteLength > 900 * 1024) return json({ error: 'too big' }, 413);
        const b = new Uint8Array(buf); if (b[0] !== 0xff || b[1] !== 0xd8) return json({ error: 'jpeg only' }, 415);
        await env.CLIPS.put(`thumbs/${c.id}.jpg`, buf, { httpMetadata: { contentType: 'image/jpeg', cacheControl: 'public, max-age=86400' } });
        return json({ ok: true, url: `${origin}/t/${c.id}.jpg` });
      }
      m = p.match(/^\/t\/([A-Za-z0-9]+)\.jpg$/);
      if (m && env.CLIPS) {
        const obj = await env.CLIPS.get(`thumbs/${m[1]}.jpg`);
        if (!obj) return Response.redirect(`${origin}/og-8.png`, 302);
        return new Response(obj.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
      }

      m = p.match(/^\/api\/clip\/([A-Za-z0-9]+)$/);
      if (m && req.method === 'DELETE') {
        const c = await env.DB.prepare('SELECT * FROM clips WHERE id = ?').bind(m[1]).first();
        if (!c) return json({ ok: true });
        if (!timingSafeEqual(req.headers.get('x-delete-token') || '', c.del_token) && !isAdmin(req, env)) return json({ error: 'forbidden' }, 403);
        if (c.r2key && env.CLIPS) await env.CLIPS.delete(c.r2key);
        if (env.CLIPS) await env.CLIPS.delete(`thumbs/${c.id}.jpg`).catch(() => {});
        await env.DB.prepare('DELETE FROM clips WHERE id = ?').bind(c.id).run();
        return json({ ok: true });
      }

      m = p.match(/^\/v\/([A-Za-z0-9]+)$/);
      if (m) {
        const c = await env.DB.prepare('SELECT * FROM clips WHERE id = ?').bind(m[1]).first();
        if (!c || c.expires < now()) return new Response(await notFound(env, req), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
        ctx.waitUntil(env.DB.prepare('UPDATE clips SET views = views + 1 WHERE id = ?').bind(c.id).run());
        const thumb = env.CLIPS ? !!(await env.CLIPS.head(`thumbs/${c.id}.jpg`).catch(() => null)) : false;
        return new Response(sharePage({ ...c, thumb }, origin), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-robots-tag': 'noindex' } }); // the link expires: not for search engines
      }

      m = p.match(/^\/f\/([A-Za-z0-9]+)\.mp4$/);
      if (m && env.CLIPS) {
        const c = await env.DB.prepare('SELECT r2key, expires FROM clips WHERE id = ?').bind(m[1]).first();
        if (!c || !c.r2key || c.expires < now()) return new Response('Not found', { status: 404 });
        const range = req.headers.get('range');
        const obj = await env.CLIPS.get(c.r2key, range ? { range: req.headers } : {});
        if (!obj) return new Response('Not found', { status: 404 });
        const h = new Headers({ 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400', etag: obj.httpEtag });
        if (range && obj.range) {
          const start = obj.range.offset ?? 0, len = obj.range.length ?? (obj.size - start);
          h.set('content-range', `bytes ${start}-${start + len - 1}/${obj.size}`); h.set('content-length', String(len));
          return new Response(obj.body, { status: 206, headers: h });
        }
        h.set('content-length', String(obj.size));
        return new Response(obj.body, { headers: h });
      }

      // ---- owner-only admin API ----
      if (p.startsWith('/api/admin/')) {
        if (!isAdmin(req, env) && !(await isOwnerReq(env, req))) return json({ error: 'wrong password' }, 401);
        const a = p.slice('/api/admin/'.length);
        if (a === 'login') return json({ ok: true });
        if (a === 'stats') {
          const c = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(size),0) AS bytes, COALESCE(SUM(views),0) AS views FROM clips').first();
          return json({ clips: c.n, bytes: c.bytes, views: c.views, r2: !!env.CLIPS, limits: await limits(env), update: await getSetting(env, 'update', null), site: await getSetting(env, 'site', {}) });
        }
        if (a === 'update' && req.method === 'POST') {
          const b = await req.json();
          if (!/^\d+\.\d+\.\d+$/.test(b.version || '')) return json({ error: 'version must look like 1.2.3' }, 400);
          if (!/^https:\/\//.test(b.url || '')) return json({ error: 'download link must start with https://' }, 400);
          if (b.patch && !/^https:\/\//.test(b.patch)) return json({ error: 'small update link must start with https://' }, 400);
          const u = { version: b.version, url: b.url, patch: b.patch || '', mandatory: !!b.mandatory, notes: { ar: String(b.notes_ar || ''), en: String(b.notes_en || '') }, date: new Date().toISOString() };
          await putSetting(env, 'update', u);
          const hist = await getSetting(env, 'history', []); hist.unshift(u); await putSetting(env, 'history', hist.slice(0, 30));
          return json({ ok: true, update: u });
        }
        if (a === 'update' && req.method === 'DELETE') { await putSetting(env, 'update', null); return json({ ok: true }); }
        if (a === 'history') return json(await getSetting(env, 'history', []));
        if (a === 'limits' && req.method === 'POST') { const b = await req.json(); await putSetting(env, 'limits', { ...(await getSetting(env, 'limits', {})), ...b }); return json({ ok: true, limits: await limits(env) }); }
        if (a === 'site' && req.method === 'POST') { const b = await req.json(); await putSetting(env, 'site', { ...(await getSetting(env, 'site', {})), ...b }); return json({ ok: true }); }
        if (a === 'clips') {
          const { results } = await env.DB.prepare('SELECT id, title, size, views, created, expires, r2key IS NOT NULL AS hosted FROM clips ORDER BY created DESC LIMIT 200').all();
          return json(results || []);
        }
        m = a.match(/^clip\/([A-Za-z0-9]+)$/);
        if (m && req.method === 'DELETE') {
          const c = await env.DB.prepare('SELECT r2key FROM clips WHERE id = ?').bind(m[1]).first();
          if (c && c.r2key && env.CLIPS) await env.CLIPS.delete(c.r2key);
          await env.DB.prepare('DELETE FROM clips WHERE id = ?').bind(m[1]).run();
          return json({ ok: true });
        }
        if (a === 'cleanup' && req.method === 'POST') return json({ removed: await cleanup(env) });
        return json({ error: 'unknown' }, 404);
      }

      if (p.startsWith('/api/')) return json({ error: 'not found' }, 404);
      if ((p === '/ar' || p === '/en') && req.method === 'GET') return homePage(req, env, url, p.slice(1), true);
      // search engine ownership proofs (Google Search Console)
      if (p === '/google6512407e48302d59.html') return new Response('google-site-verification: google6512407e48302d59.html', { headers: { 'content-type': 'text/html; charset=utf-8' } });
      if (p === '/93983179e1350edbaca864f8b515aa35.txt') return new Response('93983179e1350edbaca864f8b515aa35', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      if (p === '/llms.txt') return new Response(LLMS(siteOf(env, url)), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
      if (p === '/sitemap.xml') return new Response(sitemap(siteOf(env, url)), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
      if (p === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /auth/\n\nSitemap: ${url.origin}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
      if (p === '/' && req.method === 'GET') return homePage(req, env, url, homeLang(req, url), false);
      // everything else = static website
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(e);
      return json({ error: 'server error' }, 500); // the inside of an error never leaves the server
    }
  }
}

// where the small update sits inside a published setup (GitHub sends the file from another host: follow it once)
const patchMemo = new Map();
async function patchIn(setupUrl, env) {
  const hit = patchMemo.get(setupUrl);
  if (hit && Date.now() - hit.at < 10 * 60e3) return hit.loc;
  let loc = null;
  // our own copy (qumrh.com/dl/...) is read straight from storage: a worker can't fetch its own address
  const own = /^https:\/\/(?:www\.)?qumrh\.com\/dl\/(Qumrh-Setup-[0-9.]{1,20}\.exe)$/.exec(setupUrl || '');
  if (own && env?.CLIPS) {
    try {
      const key = 'dl/' + own[1]; const head = await env.CLIPS.head(key);
      if (head && head.size > 24) {
        const o = await env.CLIPS.get(key, { range: { offset: head.size - 24, length: 24 } });
        const v = new DataView(await o.arrayBuffer());
        const magic = new TextDecoder().decode(new Uint8Array(v.buffer, v.byteLength - 8, 8));
        const plen = Number(v.getBigInt64(v.byteLength - 16, true));
        if (magic === 'QUMRHPK2' && plen > 0 && plen < head.size) loc = { r2: key, start: head.size - 24 - plen, len: plen };
      }
    } catch { loc = null; }
    patchMemo.set(setupUrl, { at: Date.now(), loc });
    return loc;
  }
  try {
    const t = await fetch(setupUrl, { headers: { range: 'bytes=-24', 'user-agent': 'Qumrh' } });
    const total = Number((/\/(\d+)$/.exec(t.headers.get('content-range') || '') || [])[1] || 0);
    if (t.status === 206 && total > 24) {
      const v = new DataView(await t.arrayBuffer());
      const magic = new TextDecoder().decode(new Uint8Array(v.buffer, v.byteLength - 8, 8));
      const plen = Number(v.getBigInt64(v.byteLength - 16, true));
      if (magic === 'QUMRHPK2' && plen > 0 && plen < total) loc = { url: t.url || setupUrl, start: total - 24 - plen, len: plen };
    } else { try { await t.body?.cancel(); } catch {} }
  } catch { loc = null; }
  patchMemo.set(setupUrl, { at: Date.now(), loc });
  return loc;
}

async function notFound(env, req) {
  const logo = `<svg viewBox="0 0 256 256" aria-hidden="true"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></svg>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Qumrh</title><meta name="theme-color" content="#09090b"><link rel="icon" href="/icon.png?v=6">
<style>${PAGE_CSS}
.gone{display:grid;justify-items:center;text-align:center;gap:6px;padding:12vh 0 0}
.gone .tcx{font-size:14px;padding:6px 12px;margin-bottom:14px}
.gone h1{margin:0;font:800 clamp(30px,4.6vw,56px)/1.15 'Rw',sans-serif;letter-spacing:-.02em}html[lang=ar] .gone h1{letter-spacing:0}
.gone p{margin:8px 0 22px;color:var(--t2);max-width:460px}
</style></head><body>
<header class="top"><a href="/" class="brand">${logo}<span>Qumrh</span></a><span class="grow"></span><a class="ghost ex" href="/explore" data-t="ex">Explore</a><button class="ghost" id="lang" type="button">العربية</button></header>
<main><div class="gone"><span class="tcx">◀◀ 00:00</span><h1 data-t="gone">This clip link has expired</h1><p data-t="gone_p">Share links are temporary and expire after a few days. The clip still lives on its owner’s PC.</p><a class="cta" href="/" data-t="home">Home page</a></div>
${promoHtml(logo)}</main>${LANG_JS}</body></html>`;
}


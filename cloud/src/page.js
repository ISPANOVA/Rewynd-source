// The small pages the server writes itself: an invitation, an account's activation, signed in, the support conversation.
// They wear the home page's night as a still picture: one big line, one button, in the visitor's own language.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const js = (x) => JSON.stringify(x).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');
export const LOGO = '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></svg>';
/** the words of a language into every empty [data-t] */
const fill = (html, d) => html.replace(/(<[a-z0-9]+\b[^>]*\sdata-t="([a-z0-9_]+)"[^>]*>)(?=<\/)/g, (m, tag, k) => (d[k] == null ? m : tag + esc(d[k])));
// the header and the foot of the pages that look like the rest of the site, and their words
export const SITE_T = {
  ar: { app: 'البرنامج', pro: 'الأسعار', ex: 'استكشف', get: 'حمّل Qumrh مجانًا', priv: 'الخصوصية', terms: 'الشروط', del: 'حذف الحساب' },
  en: { app: 'The app', pro: 'Pricing', ex: 'Explore', get: 'Get Qumrh — free', priv: 'Privacy', terms: 'Terms', del: 'Delete account' },
};
export const topHtml = (logo = LOGO) => `<header class="nav"><a href="/" class="brand" aria-label="Qumrh">${logo}<span>Qumrh</span></a><nav class="nav-l"><a href="/#save" data-t="app">The app</a><a href="/#pro" data-t="pro">Pricing</a><a href="/explore" data-t="ex">Explore</a></nav><div class="nav-e"><button class="lsw" id="lang" type="button">العربية</button><a class="btn" href="/#download" data-t="get">Get Qumrh — free</a></div></header>`;
export const footHtml = (logo = LOGO) => `<footer class="foot"><a class="brand" href="/">${logo}<span>Qumrh</span></a><a href="/explore" data-t="ex">Explore</a><a href="/privacy" data-t="priv">Privacy</a><a href="/terms" data-t="terms">Terms</a><a href="/delete" data-t="del">Delete account</a><a href="mailto:support@qumrh.com" dir="ltr">support@qumrh.com</a></footer>`;
const CSS = `@font-face{font-family:Rw;src:url(/fonts/alexandria.woff) format('woff');font-weight:100 900;font-display:swap}*{box-sizing:border-box}html{color-scheme:dark;background:#000;-webkit-text-size-adjust:100%}
body{margin:0;background:#000;color:#f5f5f7;font:400 17px/1.7 Rw,'Segoe UI',system-ui,sans-serif;-webkit-font-smoothing:antialiased}html[lang=ar] body{line-height:1.85}
a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}svg,img{display:block}[hidden]{display:none!important}:focus-visible{outline:2.5px solid #ffc93c;outline-offset:4px;border-radius:10px}::selection{background:#ffc93c;color:#17120a}
.top{position:absolute;z-index:2;inset:0 0 auto;display:flex;align-items:center;justify-content:space-between;height:80px;padding:0 max(20px,5vw)}.brand{display:flex;align-items:center;gap:11px;font-weight:800;font-size:21px}.brand svg{width:30px;height:30px;color:#ffc93c}
.top button{height:44px;padding:0 17px;border-radius:15px 15px 5px 15px;background:#131317;font-weight:600;font-size:15px;transition:background .15s ease}.top button:hover{background:#28282f}
.n{position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:100vh;min-height:100svh;padding:46svh max(18px,5vw) clamp(34px,7svh,72px);text-align:center}
.sky{position:absolute;z-index:-2;top:0;left:50%;width:max(100vw,240svh);aspect-ratio:2400/1000;transform:translateX(-50%)}.sky img{width:100%;height:100%}.n::before{content:'';position:absolute;z-index:-1;inset:45svh 0 0;background:linear-gradient(#0000,#000000c7 20svh,#000 42svh)}
.sky .face{position:absolute;left:41.72%;top:18.2%;width:16.5%;height:auto;aspect-ratio:1;object-fit:cover;border-radius:50% 50% 4% 50%;mix-blend-mode:multiply;filter:grayscale(1) contrast(1.12) brightness(1.12);animation:face .9s .15s cubic-bezier(.23,1,.32,1) backwards}@keyframes face{from{opacity:0;scale:.86}}
h1{margin:0;max-width:17ch;font:900 clamp(40px,7.2vw,112px)/1.02 Rw,sans-serif;letter-spacing:-.05em;text-wrap:balance;overflow-wrap:anywhere}html[lang=ar] h1{letter-spacing:0;line-height:1.28}
.n p{margin:clamp(12px,1.3vw,20px) 0 24px;max-width:600px;color:#bdbec5;font-size:clamp(16.5px,1.35vw,20px);text-wrap:balance}.row{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
.b{display:inline-flex;align-items:center;justify-content:center;min-width:230px;height:62px;padding:0 30px;border-radius:20px 20px 7px 20px;background:#ffc93c;color:#17120a;font-weight:700;font-size:18px;transition:background .15s ease,transform .16s cubic-bezier(.23,1,.32,1)}.b:hover{background:#ffd765}.b:active{transform:scale(.97)}.b:disabled{opacity:.55;cursor:default}
.up .sky{animation:up 1s cubic-bezier(.23,1,.32,1)}@keyframes up{from{filter:brightness(2.6)}}
@media(max-aspect-ratio:1/1){.n::before{inset:40svh 0 0;background:linear-gradient(#0000,#000000d1 14svh,#000 33svh)}.sky{top:-5svh;width:max(100vw,46.22svh);aspect-ratio:1080/2337}.sky .face{left:20.4%;top:27.5%;width:61.4%}.n{padding-top:45svh}}
@media(max-width:700px){.top{height:66px}.n .row,.n .b{width:100%}.n .row{max-width:440px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
/**
 * T: { ar: {…}, en: {…} }: every [data-t] is painted from it; `title` names the tab.
 * lang: when the page was opened for somebody whose language is known. face: a picture that becomes the moon.
 */
export function nightPage({ T, main, lang = '', face = '', css = '', head = '', script = '', status = 200, headers = {} }) {
  const P = face ? 'moon' : 'night', L = lang || 'ar';
  main = fill(main, T[L]);
  return new Response(`<!DOCTYPE html><html lang="${L}" dir="${L === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(T[L].title || 'Qumrh')}</title><meta name="robots" content="noindex"><meta name="theme-color" content="#000000"><link rel="icon" href="/icon.png?v=6">${head}
<link rel="preload" as="image" href="/m/${P}-wide.webp" media="(min-aspect-ratio: 1/1)"><link rel="preload" as="image" href="/m/${P}-tall.webp" media="(max-aspect-ratio: 1/1)"><style>${CSS}${css}</style></head>
<body><header class="top"><a class="brand" href="/">${LOGO}<span translate="no">Qumrh</span></a><button id="lg" type="button"></button></header>
<main class="n"><div class="sky" aria-hidden="true"><picture><source media="(max-aspect-ratio: 1/1)" srcset="/m/${P}-tall.webp"><img src="/m/${P}-wide.webp" alt=""></picture>${face ? `<img class="face" src="${esc(face)}" alt="" referrerpolicy="no-referrer" onerror="var p=this.previousSibling;p.firstChild.srcset='/m/night-tall.webp';p.lastChild.src='/m/night-wide.webp';this.remove()">` : ''}</div>${main}</main>
<script>(function(){var T=${js(T)},L=${js(lang)},$=function(i){return document.getElementById(i)};if(!L){try{L=localStorage.getItem('lang')}catch(e){}if(L!=='ar'&&L!=='en')L=/^ar/i.test(navigator.language||'')?'ar':'en'}
function paint(){var d=T[L],r=document.documentElement;r.lang=L;r.dir=L==='ar'?'rtl':'ltr';[].forEach.call(document.querySelectorAll('[data-t]'),function(e){if(d[e.dataset.t]!=null)e.textContent=d[e.dataset.t]});document.title=(d.title||'Qumrh')+(d.title?' — Qumrh':'');$('lg').textContent=L==='ar'?'English':'العربية'}
$('lg').onclick=function(){L=L==='ar'?'en':'ar';try{localStorage.setItem('lang',L)}catch(e){}paint()};
${script}
paint()})();</script></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', ...headers } });
}

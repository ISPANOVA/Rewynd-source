// Fills index.html with the Arabic text from home.js so the page reads fine without JavaScript.
import fs from 'fs';
const dir = process.argv[2];
const js = fs.readFileSync(dir + '/home.js', 'utf8');
const head = js.slice(0, js.indexOf('const $ ='));
const { T, ICONS } = new Function(head + '; return { T, ICONS };')();
const L = T.ar, way = 0;
let h = fs.readFileSync(dir + '/index.html', 'utf8');
const escT = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// text and rich text: replace whatever is inside (empty or an older bake)
h = h.replace(/(<(\w+)([^>]*?)\sdata-t="(\w+)"([^>]*)>)([^<]*)(<\/\2>)/g, (m, open, tag, a, k, b, inner, close) => L[k] != null ? open + escT(L[k]) + close : m);
h = h.replace(/(<(\w+)[^>]*?\sdata-h="(\w+)"[^>]*>)([\s\S]*?)(<\/\2>)/g, (m, open, tag, k, inner, close) => L[k] != null && !/<(h\d|p|div)\b/.test(inner) ? open + L[k] + close : m);
h = h.replace(/<img data-shot="(\w+)" alt="[^"]*"/g, (m, s) => `<img data-shot="${s}" src="/shots/${s}-ar.webp" alt="${(s === 'lanes' ? L.f_cap : L.o_title.replace(/<[^>]+>/g, '')).replace(/"/g, '&quot;')}"`);
const fill = (id, html) => { // replaces everything inside the element (nested tags counted), so baking twice is safe
  const m = new RegExp(`<(\\w+)[^>]*\\sid="${id}"[^>]*>`).exec(h); if (!m) return;
  const tag = m[1], start = m.index + m[0].length; let depth = 1, i = start; const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g'); re.lastIndex = start; let x;
  while ((x = re.exec(h))) { depth += x[1] ? -1 : 1; if (depth === 0) { h = h.slice(0, start) + html + h.slice(x.index); return; } }
};
fill('ways-tabs', L.ways.map(([k, b, s], i) => `<button class="tab ${i === way ? 'on' : ''}" role="tab" id="tab-${i}" aria-controls="ways-stage" aria-selected="${i === way}" tabindex="${i === way ? 0 : -1}" data-w="${i}"><b>${b}</b><span>${s}</span></button>`).join(''));
fill('bento', L.feats.map(([k, hh, p, wide]) => `<div class="cell rv ${wide ? 'wide' : ''}"><div class="ic"><svg viewBox="0 0 24 24">${ICONS[k]}</svg></div><h3>${hh}</h3><p>${p}</p></div>`).join(''));
fill('over-list', L.over.map(([b, p]) => `<li class="rv"><span><b>${b}</b> — ${p}</span></li>`).join(''));
fill('faqs', L.faq.map(([q, a]) => `<details class="rv"><summary>${q}</summary><div class="ans"><p>${a}</p></div></details>`).join(''));
h = h.replace(/(<ol class="rail" id="steps">)[\s\S]*?(<\/ol>)/, (m, o, c) => o + '<i class="rail-line"><b></b></i>' + L.steps.map(([hh, p]) => `<li class="rv"><h3>${hh}</h3><p>${p}</p></li>`).join('') + c);
fs.writeFileSync(dir + '/index.html', h);
console.log('baked', (h.match(/data-t=/g) || []).length, 'texts');

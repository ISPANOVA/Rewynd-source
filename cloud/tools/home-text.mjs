// The home page's words live in public/h.js. This copies them for the server, so /, /ar and /en leave it already written in their own
// language (search engines read the page before its script runs). Run after changing any text in h.js:  node cloud/tools/home-text.mjs
import fs from 'node:fs';
const dir = new URL('..', import.meta.url), js = fs.readFileSync(new URL('public/h.js', dir), 'utf8');
const from = js.indexOf('const T = {'), to = js.indexOf('\n};', from) + 3;
if (from < 0 || to < 3) throw new Error('T not found in h.js');
const T = new Function(js.slice(from, to) + ';return T')();
const html = fs.readFileSync(new URL('public/index.html', dir), 'utf8'), used = new Set(['shot_alt', 'faq']);
for (const m of html.matchAll(/data-th?="([^"]+)"/g)) used.add(m[1]);
const out = {};
for (const l of ['ar', 'en']) { out[l] = {}; for (const k of used) { const v = T[l][k] ?? T.en[k]; if (v != null) out[l][k] = v; } }
fs.writeFileSync(new URL('src/home-text.js', dir), `// made by tools/home-text.mjs from public/h.js: do not edit here\nexport const HOME = ${JSON.stringify(out, null, 1)};\n`);
console.log('ok', used.size, 'texts');

// Pick a part of the screen: drag a box -> saved + copied. Enter / double-click = whole screen. Esc = cancel.
const q = new URLSearchParams(location.search);
const ar = q.get('lang') !== 'en';
document.documentElement.dir = ar ? 'rtl' : 'ltr';
document.getElementById('img').src = q.get('img');
document.getElementById('tip').textContent = ar ? 'اسحب لتحديد جزء من الشاشة · Enter للشاشة كاملة · Esc للإلغاء' : 'Drag to pick an area · Enter for the whole screen · Esc to cancel';
const sel = document.getElementById('sel'), dim = document.getElementById('dim'), size = document.getElementById('size');
let a = null, done = false;
const finish = (r) => { if (done) return; done = true; window.smrh.call(r ? 'snip:done' : 'snip:cancel', r).catch(() => {}); };
addEventListener('mousedown', (e) => { if (e.button !== 0) return finish(null); a = { x: e.clientX, y: e.clientY }; dim.style.display = 'none'; sel.style.display = 'block'; size.style.display = 'block'; draw(e); document.getElementById('tip').style.display = 'none'; });
function box(e) { return { x: Math.min(a.x, e.clientX), y: Math.min(a.y, e.clientY), w: Math.abs(e.clientX - a.x), h: Math.abs(e.clientY - a.y) }; }
function draw(e) {
  const b = box(e);
  sel.style.left = b.x + 'px'; sel.style.top = b.y + 'px'; sel.style.width = b.w + 'px'; sel.style.height = b.h + 'px';
  size.textContent = `${Math.round(b.w * devicePixelRatio)} × ${Math.round(b.h * devicePixelRatio)}`;
  size.style.left = b.x + 'px'; size.style.top = Math.max(0, b.y - 24) + 'px';
}
addEventListener('mousemove', (e) => { if (a) draw(e); });
addEventListener('mouseup', (e) => {
  if (!a) return; const b = box(e); a = null;
  if (b.w < 6 || b.h < 6) { sel.style.display = 'none'; size.style.display = 'none'; dim.style.display = 'block'; return; } // a plain click: try again
  finish({ x: b.x / innerWidth, y: b.y / innerHeight, w: b.w / innerWidth, h: b.h / innerHeight });
});
addEventListener('dblclick', () => finish({ x: 0, y: 0, w: 1, h: 1 }));
addEventListener('keydown', (e) => { if (e.key === 'Escape') finish(null); else if (e.key === 'Enter') finish({ x: 0, y: 0, w: 1, h: 1 }); });
addEventListener('contextmenu', (e) => { e.preventDefault(); finish(null); });

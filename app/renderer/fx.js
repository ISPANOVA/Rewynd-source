/* global S, $, $$, renderLibrary */
// Qumrh 1.5.2 — how things move. One set of curves and lengths, used by every page; only transform, opacity and clip are animated,
// nothing runs while the window is not in front (html.idle), and with motion off (html.rm) everything simply is where it should be.
const FX = (() => {
  const E = {
    out: 'cubic-bezier(.22,1,.36,1)',        // things that arrive
    move: 'cubic-bezier(.65,0,.2,1)',        // things that go from one place to another
    snap: 'cubic-bezier(.25,1,.5,1)',        // answers to the hand
    // a spring with one soft pass over its end (stiffness 260, damping 24)
    spring: 'linear(0,.009,.035,.141 4.5%,.281 7.5%,.723 15.2%,.861,.96 21.5%,1.02 25.8%,1.036 28.3%,1.045 31.1%,1.044 35.2%,1.013 47.1%,1.002 54.6%,.998 63%,1)',
    // digits: long and calm at the end
    digit: 'linear(0,.019,.066,.129,.202,.278,.354,.426,.494,.557,.614,.665,.711,.751,.786,.817,.844,.887,.919,.942,.959,.971,.983,.99,1)',
  };
  const T = { tap: 120, fast: 180, base: 280, slow: 460, digit: 620 };
  const off = () => document.documentElement.classList.contains('rm') || document.hidden;
  const run = (el, kf, o) => { try { return el.animate(kf, { fill: 'backwards', ...o, duration: off() ? 0 : o.duration }); } catch { return null; } };

  // ---------- numbers: each digit turns to its new value, signs and letters stay where they are ----------
  const RE = /\d/;
  function num(el, text, from) {
    if (!el) return; text = String(text);
    if (el._n === text && el.firstChild) return;
    const was = el._n != null ? el._n : from != null ? String(from) : null; el._n = text;
    if (!RE.test(text) || (was == null)) { el.textContent = text; el.classList.remove('nf'); if (was == null) { el._plain = true; } return; }
    if (off()) { el.textContent = text; el.classList.remove('nf'); return; }
    // matched from the last character, so 99 → 100 turns the ones and tens and only the new hundred comes in
    const a = [...text], b = [...was], out = document.createDocumentFragment(), anim = [];
    const up = parseFloat(text.replace(/[^\d.]/g, '')) >= parseFloat(was.replace(/[^\d.]/g, ''));
    a.forEach((c, i) => {
      const o = b[b.length - a.length + i];
      if (!RE.test(c)) { const s = document.createElement('span'); s.textContent = c; s.className = 'nf-s'; out.appendChild(s); if (o !== c) anim.push([s, [{ opacity: 0 }, { opacity: 1 }], T.base]); return; }
      const d = document.createElement('span'); d.className = 'nf-d'; const k = document.createElement('span'); k.textContent = c; d.appendChild(k); out.appendChild(d);
      if (o === c) return;
      if (o != null && RE.test(o)) {
        // the digits between the old and the new one pass by
        const list = []; let x = Number(o), n = Number(c); while (x !== n) { list.push(x); x = (x + (up ? 1 : 9)) % 10; } list.push(n);
        k.textContent = ''; k.className = 'nf-r'; (up ? list : list.reverse()).forEach((v) => { const y = document.createElement('i'); y.textContent = v; k.appendChild(y); });
        const L = list.length - 1; anim.push([k, up ? [{ transform: 'none' }, { transform: `translateY(-${L}em)` }] : [{ transform: `translateY(-${L}em)` }, { transform: 'none' }], T.digit, up ? `translateY(-${L}em)` : 'none']);
      } else anim.push([k, [{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], T.digit]);
    });
    el.classList.add('nf'); el.setAttribute('aria-label', text); el.replaceChildren(out);
    let end = null; for (const [n, kf, ms, last] of anim) { if (last) n.style.transform = last; end = run(n, kf, { duration: ms, easing: E.digit }) || end; }
    // when it is still again it is plain text: nothing extra is left in the page
    if (end) end.onfinish = () => { if (el._n === text) { el.classList.remove('nf'); el.textContent = text; } };
  }
  /** count from nothing when a page opens (a profile's numbers) */
  const count = (root) => $$('[data-num]', root).forEach((el, i) => { const v = el.textContent; if (!RE.test(v)) return; el._n = v.replace(/\d/g, '0'); setTimeout(() => el.isConnected && num(el, v), 60 + i * 45); });

  // ---------- one mark that slides from the old choice to the new one ----------
  const INK = { '#rail': '.nav-item.active', '.seg': '.on', '.cm-tabs': '.on', '.pf-tabs': '.on', '#sub': '.it.on', '.lib-chips': '.chip.active' };
  const key = (box, sel) => (box.id ? '#' + box.id : '.' + String(box.className).trim().split(/\s+/).join('.')) + sel;
  function inkBefore(target) {
    for (const [b, on] of Object.entries(INK)) {
      const box = target.closest(b); if (!box) continue;
      const cur = $(on, box); if (!cur) return null;
      return { b, on, k: key(box, on), r: cur.getBoundingClientRect(), cur };
    }
    return null;
  }
  function inkAfter(h) {
    if (!h) return;
    const box = $$(h.b).find((x) => key(x, h.on) === h.k) || $(h.b), nu = box && $(h.on, box); if (!nu || nu === h.cur) return;
    const r = nu.getBoundingClientRect(); if (!r.width || !h.r.width || Math.abs(r.top - h.r.top) > 600) return;
    run(nu, [{ transform: `translate(${h.r.left - r.left}px, ${h.r.top - r.top}px) scale(${h.r.width / r.width}, ${h.r.height / r.height})` }, { transform: 'none' }], { duration: T.slow, easing: E.spring, pseudoElement: '::before' });
  }
  document.addEventListener('click', (e) => { const t = e.target; if (!(t instanceof Element)) return; const h = inkBefore(t); if (h) requestAnimationFrame(() => inkAfter(h)); }, true);

  // ---------- things that change place glide there (only what can be seen) ----------
  function flip(root, sel, id, change) {
    const see = (r) => r.bottom > -80 && r.top < innerHeight + 80 && r.width;
    const was = new Map(); if (!off()) for (const x of $$(sel, root).slice(0, 90)) { const r = x.getBoundingClientRect(); if (see(r)) was.set(id(x), r); }
    change();
    if (off() || !was.size) return;
    let n = 0;
    for (const x of $$(sel, root).slice(0, 90)) {
      const r = x.getBoundingClientRect(); if (!see(r)) continue; const o = was.get(id(x));
      if (o) { const dx = o.left - r.left, dy = o.top - r.top; if (Math.abs(dx) + Math.abs(dy) < 2) continue; run(x, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: T.slow, easing: E.out }); }
      else run(x, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: T.base, easing: E.out, delay: Math.min(n++, 10) * 24 });
    }
  }

  // ---------- drag to put in order: the others make room, what was dropped settles ----------
  function sortable(box, sel, { handle, onEnd, axis = 'y' }) {
    const items = () => $$(sel, box).filter((x) => x.parentElement === box);
    const done = (from, to) => { if (from !== to) onEnd(from, to); };
    box.addEventListener('pointerdown', (e) => {
      const it = e.target.closest(sel); if (!it || it.parentElement !== box || e.button) return;
      if (handle ? !e.target.closest(handle) : e.target.closest('button, input, select')) return;
      const list = items(), from = list.indexOf(it), R = list.map((x) => x.getBoundingClientRect()), sx = e.clientX, sy = e.clientY; let on = false, to = from;
      const gap = list.length > 1 ? Math.abs(axis === 'y' ? R[1].top - R[0].bottom : Math.min(Math.abs(R[1].left - R[0].right), Math.abs(R[0].left - R[1].right))) : 0;
      const move = (ev) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!on) { if (Math.hypot(dx, dy) < 5) return; on = true; it.setPointerCapture(e.pointerId); box.classList.add('sorting'); it.classList.add('lifted'); }
        it.style.transform = axis === 'y' ? `translateY(${dy}px) scale(1.015)` : `translate(${dx}px, ${dy}px) scale(1.05)`;
        const c = axis === 'y' ? R[from].top + R[from].height / 2 + dy : R[from].left + R[from].width / 2 + dx, cy = R[from].top + R[from].height / 2 + dy;
        to = from; let best = 1e9; R.forEach((r, i) => { const d = axis === 'y' ? Math.abs(r.top + r.height / 2 - c) : Math.hypot(r.left + r.width / 2 - c, (r.top + r.height / 2 - cy) * 2); if (d < best) { best = d; to = i; } });
        list.forEach((x, i) => { if (x === it) return; const sh = from < to && i > from && i <= to ? -1 : to < from && i >= to && i < from ? 1 : 0;
          if (axis === 'y') x.style.transform = sh ? `translateY(${sh * (R[from].height + gap)}px)` : ''; else { const go = sh ? R[i + sh] : R[i]; x.style.transform = sh ? `translate(${go.left - R[i].left}px, ${go.top - R[i].top}px)` : ''; } });
      };
      const up = () => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        if (!on) return;
        const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; it.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => it.removeEventListener('click', stop, true), 60);
        const a = it.style.transform; let dy = 0, dx = 0; if (to !== from) { dy = to > from ? R[to].bottom - R[from].bottom : R[to].top - R[from].top; dx = R[to].left - R[from].left; }
        const an = run(it, [{ transform: a }, { transform: `translate(${axis === 'y' ? 0 : dx}px, ${dy}px)` }], { duration: T.base, easing: E.spring, fill: 'forwards' });
        const end = () => { an && an.cancel(); list.forEach((x) => (x.style.transform = '')); it.classList.remove('lifted'); box.classList.remove('sorting'); done(from, to); };
        if (an) an.onfinish = end; else end();
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    // the same by keyboard: on the handle, the arrows move the row
    box.addEventListener('keydown', (e) => {
      const h = handle && e.target.closest && e.target.closest(handle); if (!h || !/^Arrow(Up|Down)$/.test(e.key)) return;
      e.preventDefault(); const list = items(), from = list.indexOf(h.closest(sel)), to = from + (e.key === 'ArrowUp' ? -1 : 1); if (to >= 0 && to < list.length) done(from, to);
    });
  }

  /** drag a card onto something that takes it: a small copy follows the hand, places that can take it light up */
  function carry(e, el, { ghost, targets, onDrop }) {
    if (e.button || off()) return; const sx = e.clientX, sy = e.clientY; let g = null, over = null, list = [];
    const move = (ev) => {
      if (!g) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 9) return; list = targets(); if (!list.length) return stop(); g = document.createElement('div'); g.className = 'fx-ghost'; g.innerHTML = ghost(); document.body.appendChild(g); document.body.classList.add('carrying'); list.forEach((x) => x.classList.add('can-take')); run(g, [{ opacity: 0, scale: .8 }, { opacity: 1, scale: 1 }], { duration: T.fast, easing: E.out }); }
      g.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
      const t = list.find((x) => { const r = x.getBoundingClientRect(); return ev.clientX > r.left - 6 && ev.clientX < r.right + 6 && ev.clientY > r.top - 8 && ev.clientY < r.bottom + 8; }) || null;
      if (t !== over) { over && over.classList.remove('taking'); t && t.classList.add('taking'); over = t; }
    };
    const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); if (!g) return;
      document.body.classList.remove('carrying'); list.forEach((x) => x.classList.remove('can-take', 'taking')); const x = g; g = null; const a = run(x, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .6 }], { duration: T.fast, easing: E.move }); if (a) a.onfinish = () => x.remove(); else x.remove(); };
    const up = () => { const t = over, was = !!g; stop(); if (was) { const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; el.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', eat, true), 60); } if (t) onDrop(t); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', stop);
  }

  // ---------- a heading comes in word by word (Arabic letters are joined, so a word is never cut) ----------
  function title(h) {
    if (!h || off() || h.children.length || h._said === h.textContent) return; h._said = h.textContent;
    const w = h.textContent.split(/(\s+)/); h.setAttribute('aria-label', h.textContent); h.replaceChildren(...w.map((x) => { if (!x.trim()) return document.createTextNode(x); const s = document.createElement('span'); s.className = 'tw'; s.textContent = x; return s; }));
    $$('.tw', h).forEach((s, i, l) => { const a = run(s, [{ opacity: 0, filter: 'blur(8px)', transform: 'translateY(.35em)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: T.slow, easing: E.out, delay: i * 70 }); if (i === l.length - 1 && a) a.onfinish = () => { h.textContent = h._said; h.removeAttribute('aria-label'); }; });
  }

  // ---------- "copied": the sign turns into a tick on the button itself ----------
  document.addEventListener('click', (e) => {
    const b = e.target instanceof Element && e.target.closest('[data-copy], [data-gid], [data-cp]'); if (!b || b._ok) return; const v = $('svg:last-of-type', b); if (!v) return;
    b._ok = true; const old = v.outerHTML; v.outerHTML = '<svg class="fx-tick" viewBox="0 0 24 24"><path pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/></svg>'; b.classList.add('did');
    setTimeout(() => { const n = $('.fx-tick', b); if (n) n.outerHTML = old; b.classList.remove('did'); b._ok = false; }, 1500);
  });

  // ---------- liquid glass: what is behind bends at the edges (small floating pieces only; weak PCs keep a plain surface) ----------
  function glass() {
    if (document.documentElement.classList.contains('lite') || $('#fx-glass')) return;
    const W = 128, H = 64, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), d = x.createImageData(W, H), rad = 26;
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      const px = Math.abs(j + .5 - W / 2) - (W / 2 - rad), py = Math.abs(i + .5 - H / 2) - (H / 2 - rad), ax = Math.max(px, 0), ay = Math.max(py, 0), dist = rad - (Math.hypot(ax, ay) + Math.min(Math.max(px, py), 0));
      const k = Math.pow(Math.max(0, 1 - dist / 15), 2.2), l = Math.hypot(ax, ay) || 1, nx = (ax / l) * Math.sign(j - W / 2) || 0, ny = (ay / l) * Math.sign(i - H / 2) || 0, o = (i * W + j) * 4;
      d.data[o] = 128 - nx * k * 127; d.data[o + 1] = 128 - ny * k * 127; d.data[o + 2] = 128; d.data[o + 3] = 255;
    }
    x.putImageData(d, 0, 0); const s = document.createElement('div'); s.id = 'fx-glass'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = `<svg width="0" height="0" style="position:absolute"><filter id="lg" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale=".09" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
    document.body.appendChild(s); document.documentElement.classList.add('glass');
  }
  (document.readyState === 'complete' ? glass : () => addEventListener('load', glass, { once: true }))();

  return { E, T, num, count, flip, sortable, carry, title, run };
})();

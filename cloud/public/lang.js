// Changing the language: the new one is drawn over the old one like a tape being wound, with its yellow head in front.
// It works on every page: the page's own button does the change, this only shows it.
(function () {
  var busy = false, d = document, de = d.documentElement, EASE = 'cubic-bezier(.65,0,.2,1)', MS = 820;
  addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#lang, #lang2, #lg'); if (!b || busy) return;
    if (de.classList.contains('lite')) return; // drawn on the processor: the words just change
    e.stopImmediatePropagation(); e.preventDefault(); busy = true;
    var change = function () { try { b.click(); } catch (x) {} return Promise.race([Promise.resolve(window.__langDone), new Promise(function (r) { setTimeout(r, 900); })]); };
    var end = function () { busy = false; };
    if (!d.startViewTransition || d.hidden) { // an older browser: the old words fade, the new ones come in
      var a = d.body.animate ? d.body.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }) : null;
      if (!a) { change(); return end(); }
      a.onfinish = function () { change().then(function () { a.cancel(); d.body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' }); end(); }); }; return;
    }
    var toAr = de.lang !== 'ar', head = d.createElement('i'); head.className = 'lang-head'; de.classList.add('langing');
    var vt = d.startViewTransition(function () { return change().then(function () { d.body.appendChild(head); }); });
    vt.ready.then(function () {
      setTimeout(function () { head.style.clipPath = 'inset(0 0 0 100%)'; }, MS - 40); // gone before the page itself is back
      var from = toAr ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', o = { duration: MS, easing: EASE, fill: 'both' };
      de.animate({ clipPath: [from, 'inset(0)'] }, Object.assign({ pseudoElement: '::view-transition-new(root)' }, o));
      // the head is cut out of a full yellow sheet by the same kind of cut, so the two edges can never part
      var A = 'inset(0 -8px 0 100%)', B = 'inset(0 100% 0 -8px)'; de.animate({ clipPath: toAr ? [A, B] : [B, A] }, Object.assign({ pseudoElement: '::view-transition-new(lang-head)' }, o));
      de.animate({ transform: ['none', 'translateX(' + (toAr ? '-6%' : '6%') + ')'], opacity: [1, 0.35] }, Object.assign({ pseudoElement: '::view-transition-old(root)' }, o));
    }).catch(function () {});
    vt.finished.then(done, done); function done() { head.remove(); de.classList.remove('langing'); end(); }
  }, true);
})();

// The phone's menu, the same on every page: a card that opens out of its button and goes back into it.
(function () {
  var d = document, b = d.getElementById('burger'), s = d.getElementById('sheet'), v = d.getElementById('veil'), y = 0; if (!b || !s || !v) return;
  var set = function (on) { if (on === s.classList.contains('open')) return; d.documentElement.classList.toggle('sheet-on', on); s.classList.toggle('open', on); v.classList.toggle('on', on); s.inert = !on; b.setAttribute('aria-expanded', String(on)); y = scrollY; };
  s.inert = true; window.siteMenu = set;
  b.onclick = function () { set(!s.classList.contains('open')); }; v.onclick = function () { set(false); };
  s.addEventListener('click', function (e) { if (e.target.closest('a, button')) set(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && s.classList.contains('open')) { set(false); b.focus(); } });
  addEventListener('scroll', function () { if (s.classList.contains('open') && Math.abs(scrollY - y) > 60) set(false); }, { passive: true });
})();

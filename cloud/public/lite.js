// A browser with hardware acceleration turned off draws everything on the processor, and few people know theirs is off. Such a page must
// not play, blur or slide anything by itself. Decided here before the first drawing, once for the whole visit; html.lite does the rest.
(function () {
  var de = document.documentElement, KEY = 'lite2', was = null;
  // Motion turned off in the system (many players do it on Windows to gain speed): the page stays alive but calm, and one button turns all of it on.
  try { var mo = localStorage.getItem('motion'); if (mo === 'calm' || (mo !== 'full' && matchMedia('(prefers-reduced-motion:reduce)').matches)) de.classList.add('calm'); } catch (e) {}
  function go(v) { try { sessionStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} if (v && !de.classList.contains('lite')) { de.classList.add('lite'); var s = document.createElement('style'); s.textContent = '@view-transition{navigation:none}'; document.head.appendChild(s); try { dispatchEvent(new Event('lite')); } catch (e) {} } }
  window.goLite = function () { go(true); };
  // going from one page to the next: when one of the two does not fade, that is no error
  ['pageswap', 'pagereveal'].forEach(function (k) { addEventListener(k, function (e) { var t = e.viewTransition; if (t) ['ready', 'finished'].forEach(function (p) { if (t[p]) t[p].catch(function () {}); }); }); });
  try { var q = /[?&]lite=([01])/.exec(location.search); was = q ? q[1] : sessionStorage.getItem(KEY); } catch (e) {}
  if (was !== null) return go(was === '1');
  var soft = true;
  try {
    var c = document.createElement('canvas'), gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (gl) { var d = gl.getExtension('WEBGL_debug_renderer_info'), r = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(r); var l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); }
  } catch (e) {}
  go(soft); if (soft) return;
  // a card that is there but cannot keep up: the frames are counted once, after the page has settled
  addEventListener('load', function () { setTimeout(function () {
    if (window.ownMeter) return; // the home page draws a live night and watches its own speed
    var n = 0, t0 = 0; requestAnimationFrame(function f(t) { if (document.hidden) return; if (!t0) t0 = t; n++; if (t - t0 < 1600) requestAnimationFrame(f); else if (n / ((t - t0) / 1000) < 28) go(true); });
  }, 1800); });
})();

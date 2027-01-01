// The reading pages: the list of headings beside the text, for the language being read.
(function () {
  var d = document, de = d.documentElement, w = d.querySelector('.wrap'), nav = d.createElement('nav'), hs = [], top = d.querySelector('.nav'); nav.className = 'toc'; w.prepend(nav);
  function draw() { nav.innerHTML = ''; hs = [].slice.call(w.querySelectorAll('[data-l="' + de.lang + '"] h2')); hs.forEach(function (h, i) { h.id = h.id || 's-' + de.lang + i; var a = d.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent; a.onclick = function (e) { e.preventDefault(); h.scrollIntoView({ behavior: 'smooth' }); }; nav.appendChild(a); }); mark(); }
  function mark() { var k = 0; hs.forEach(function (h, i) { if (h.getBoundingClientRect().top < 180) k = i; }); [].forEach.call(nav.children, function (a, i) { a.classList.toggle('on', i === k); }); top.classList.toggle('on', scrollY > 12); }
  new MutationObserver(draw).observe(de, { attributes: true, attributeFilter: ['lang'] }); addEventListener('scroll', mark, { passive: true }); draw();
})();

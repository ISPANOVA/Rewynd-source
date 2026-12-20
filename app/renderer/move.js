/* global S, call, modal, flash, $, CM */
// Qumrh 1.3.9 — Qumrh moves to the Microsoft Store. The version from the website shows the way there (once the listing is
// live, and whenever an update is out); when the Store version is installed it finishes the move by itself.
const ML = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
const MS_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z" fill="currentColor"/></svg>';
let movePoll = null;

/** why: 'live' (the Store listing is out), 'update' (an update is waiting there), 'pro' (to buy Pro), 'arrived' (the Store version was opened) */
async function moveOpen(why) {
  if (document.querySelector('.move-w')) return;
  const head = why === 'update' ? ML('يتوفر تحديث جديد لـ Qumrh', 'A new Qumrh update is out')
    : why === 'arrived' ? ML('نسخة المتجر جاهزة', 'The Store version is ready') : ML('Qumrh أصبح على Microsoft Store', 'Qumrh is now on the Microsoft Store');
  const m = modal(`<div class="move-w"><div class="move-hd"><span class="move-ic">${MS_IC}</span><div><h3>${head}</h3>
      <p>${ML('من الآن تصل التحديثات من متجر مايكروسوفت: البرنامج موقّع من مايكروسوفت ويتحدّث تلقائيًا.', 'From now on updates come from the Microsoft Store: Qumrh is signed by Microsoft and updates by itself.')}</p></div></div>
    <ol class="move-steps">
      <li data-s="1"><b>${ML('حمّل Qumrh من المتجر', 'Get Qumrh from the Store')}</b><span>${ML('تُفتح صفحة Qumrh في Microsoft Store، اضغط «تثبيت» أو «Get».', "Opens Qumrh's page in the Microsoft Store — press Install (Get).")}</span></li>
      <li data-s="2"><b>${ML('أكمل النقل', 'Finish the move')}</b><span>${ML('تُغلق هذه النسخة وتُزال، وتُفتح نسخة المتجر مكانها. تبقى لقطاتك وإعداداتك وحسابك كما هي.', 'This copy closes and removes itself, and the Store version opens in its place. Your clips, settings and account stay as they are.')}</span></li>
    </ol>
    <div class="hint" id="mv-msg"></div>
    <div class="row end"><button class="btn sm" id="mv-later">${ML('لاحقًا', 'Later')}</button><button class="btn sm brass" id="mv-go">${MS_IC}<span>${ML('افتح Microsoft Store', 'Open Microsoft Store')}</span></button></div></div>`, { small: true });
  const el = m.el;
  const step = (n) => el.querySelectorAll('.move-steps li').forEach((li) => { li.classList.toggle('on', Number(li.dataset.s) === n); li.classList.toggle('done', Number(li.dataset.s) < n); });
  const stop = () => { clearInterval(movePoll); movePoll = null; };
  const ready = () => {
    stop(); step(2);
    $('#mv-msg', el).textContent = ML('نسخة المتجر مثبّتة ✓', 'The Store version is installed ✓');
    const b = $('#mv-go', el); b.innerHTML = `<span>${ML('أكمل النقل وافتحها', 'Finish and open it')}</span>`;
    b.onclick = async () => { b.disabled = true; $('#mv-msg', el).textContent = ML('جاري الإغلاق وفتح نسخة المتجر…', 'Closing and opening the Store version…'); const r = await call('move:finish').catch(() => null); if (!r || !r.ok) { b.disabled = false; $('#mv-msg', el).textContent = ML('تعذّر إكمال النقل هنا. افتح Qumrh من قائمة ابدأ (نسخة المتجر).', "Couldn't finish here — open Qumrh (the Store version) from the Start menu."); } };
  };
  $('#mv-later', el).onclick = () => { stop(); try { localStorage.setItem('moveLater', String(Date.now())); } catch (e) {} m.close(); };
  step(1);
  if (why === 'arrived' || await call('move:installed').catch(() => false)) return ready();
  $('#mv-go', el).onclick = async () => {
    const ok = await call('move:open').catch(() => false);
    if (!ok) { $('#mv-msg', el).textContent = ML('المتجر غير متاح الآن، حاول مرة أخرى بعد قليل.', "The Store isn't reachable right now — try again in a bit."); return; }
    $('#mv-msg', el).textContent = ML('في انتظار اكتمال التثبيت… (اترك هذه النافذة مفتوحة)', 'Waiting for the install to finish… (keep this open)');
    stop(); let n = 0;
    movePoll = setInterval(async () => { if (!document.body.contains(el)) return stop(); if (++n > 240) return stop(); if (await call('move:installed').catch(() => false)) ready(); }, 5000);
  };
}

// 1.3.12: the website version is locked — the owner switched «move everyone to the Store» on. A full page that cannot be
// closed: recording and the shortcuts stop, and the only way on is the Store version (the move finishes by itself).
const OWNER_ID = 'X6t3gn9eXyfw';
async function moveLock() {
  if (document.querySelector('.move-lock')) return;
  document.querySelectorAll('.modal-bg, .modal').forEach((x) => x.remove());
  call('move:lock').catch(() => {});
  const w = document.createElement('div'); w.className = 'move-lock'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  w.innerHTML = `<div class="ml-card"><div class="ml-logo">${MS_IC}</div>
    <h2>${ML('Qumrh أصبح على Microsoft Store', 'Qumrh now lives on the Microsoft Store')}</h2>
    <p>${ML('أُغلقت هذه النسخة التي من الموقع. حمّل Qumrh من متجر مايكروسوفت لتكمل، مجانًا، موقّعًا من مايكروسوفت ويتحدّث تلقائيًا.', 'This copy from the website is closed. Get Qumrh from the Microsoft Store to carry on — free, signed by Microsoft and updated by Windows.')}</p>
    <ol class="move-steps"><li data-s="1"><b>${ML('حمّل Qumrh من المتجر', 'Get Qumrh from the Store')}</b><span>${ML('اضغط الزر، ثم اضغط «تثبيت» أو «Get» في المتجر.', 'Press the button, then Install (Get) in the Store.')}</span></li>
      <li data-s="2"><b>${ML('أكمل النقل', 'Finish the move')}</b><span>${ML('تُزال هذه النسخة تلقائيًا وتُفتح نسخة المتجر. تبقى لقطاتك وإعداداتك وحسابك كما هي.', 'This copy removes itself and the Store version opens. Your clips, settings and account stay.')}</span></li></ol>
    <div class="ml-msg" id="ml-msg"></div>
    <button class="btn brass ml-go" id="ml-go">${MS_IC}<span>${ML('افتح Microsoft Store', 'Open Microsoft Store')}</span></button></div>`;
  document.body.appendChild(w);
  const step = (n) => w.querySelectorAll('.move-steps li').forEach((li) => { li.classList.toggle('on', Number(li.dataset.s) === n); li.classList.toggle('done', Number(li.dataset.s) < n); });
  const msg = (t) => { $('#ml-msg', w).textContent = t; };
  let poll = null;
  const ready = () => {
    clearInterval(poll); step(2); msg(ML('نسخة المتجر مثبّتة ✓', 'The Store version is installed ✓'));
    const b = $('#ml-go', w); b.innerHTML = `<span>${ML('أكمل النقل وافتحها', 'Finish and open it')}</span>`;
    b.onclick = async () => { b.disabled = true; msg(ML('جاري الإغلاق وفتح نسخة المتجر…', 'Closing and opening the Store version…')); const r = await call('move:finish').catch(() => null); if (!r || !r.ok) { b.disabled = false; msg(ML('افتح Qumrh (نسخة المتجر) من قائمة ابدأ.', 'Open Qumrh (the Store version) from the Start menu.')); } };
  };
  step(1);
  if (await call('move:installed').catch(() => false)) return ready();
  const watch = () => { clearInterval(poll); poll = setInterval(async () => { if (await call('move:installed').catch(() => false)) ready(); }, 5000); };
  $('#ml-go', w).onclick = async () => {
    const ok = await call('move:open').catch(() => false);
    msg(ok ? ML('في انتظار اكتمال التثبيت…', 'Waiting for the install to finish…') : ML('المتجر غير متاح الآن، حاول مرة أخرى بعد قليل.', "The Store isn't reachable right now — try again in a bit."));
    if (ok) watch();
  };
  watch();
  // the lock also holds against keys: nothing behind it can be reached
  document.addEventListener('keydown', (e) => { if (document.querySelector('.move-lock') && !e.target.closest('.move-lock')) { e.stopPropagation(); e.preventDefault(); } }, true);
}

// at start: the website version offers the move once a day after the listing is live; the Store version points at a
// left-over website copy (Windows' Installed apps removes it)
async function moveCheck() {
  let st = null; try { st = await call('move:state'); } catch (e) { return; }
  if (st && !st.store && st.force) {
    // the owner's own copy (his test builds) is never locked
    for (let i = 0; i < 8 && S.settings && S.settings.signedIn && !(typeof CM !== 'undefined' && CM.me); i++) await new Promise((r) => setTimeout(r, 1500));
    if (!(typeof CM !== 'undefined' && CM.me && (CM.me.owner || CM.me.id === OWNER_ID))) { moveLock(); return; }
  }
  if (!st || !S.settings || S.settings.firstRun || !S.settings.signedIn) return;
  if (!st.store) {
    if (!st.live) return;
    let last = 0; try { last = Number(localStorage.getItem('moveLater')) || 0; } catch (e) {}
    if (Date.now() - last > 20 * 3600e3) moveOpen('live');
    return;
  }
  let told = false; try { told = localStorage.getItem('oldCopyTold') === '1'; } catch (e) {}
  if (told || !(await call('move:old').catch(() => false))) return;
  try { localStorage.setItem('oldCopyTold', '1'); } catch (e) {}
  const m = modal(`<div class="move-w"><div class="move-hd"><span class="move-ic">${MS_IC}</span><div><h3>${ML('أهلًا في نسخة المتجر', 'Welcome to the Store version')}</h3>
    <p>${ML('النسخة القديمة من الموقع ما زالت مثبّتة. أزلها من «التطبيقات المثبتة» في ويندوز حتى لا يكون لديك نسختان من Qumrh. لن تُحذف لقطاتك وإعداداتك.', 'The old copy from the website is still installed. Remove it from Windows "Installed apps" so there are not two Qumrh. Your clips and settings are not touched.')}</p></div></div>
    <div class="row end"><button class="btn sm" id="mo-x">${ML('حسنًا', 'OK')}</button><button class="btn sm brass" id="mo-go">${ML('افتح التطبيقات المثبتة', 'Open Installed apps')}</button></div></div>`, { small: true });
  $('#mo-x', m.el).onclick = () => m.close();
  $('#mo-go', m.el).onclick = () => { call('move:apps'); m.close(); };
}
window.smrh.on('store-move', () => moveOpen('arrived'));
setTimeout(moveCheck, 9000);
// the lock is checked again every hour, so a copy left open learns it too
setInterval(() => { if (!document.querySelector('.move-lock')) call('move:state').then((st) => { if (st && !st.store && st.force && !(typeof CM !== 'undefined' && CM.me && (CM.me.owner || CM.me.id === OWNER_ID))) moveLock(); }).catch(() => {}); }, 3600e3);

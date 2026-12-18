/* global S, call, modal, flash, $ */
// Qumrh 1.3.9 — Qumrh moves to the Microsoft Store. The version from the website shows the way there (once the listing is
// live, and whenever an update is out); when the Store version is installed it finishes the move by itself.
const ML = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
const MS_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z" fill="currentColor"/></svg>';
let movePoll = null;

/** why: 'live' (the Store listing is out), 'update' (an update is waiting there), 'pro' (to buy Pro), 'arrived' (the Store version was opened) */
async function moveOpen(why) {
  if (document.querySelector('.move-w')) return;
  const head = why === 'update' ? ML('فيه تحديث جديد لـ Qumrh', 'A new Qumrh update is out')
    : why === 'arrived' ? ML('نسخة المتجر جاهزة', 'The Store version is ready') : ML('Qumrh بقى على Microsoft Store', 'Qumrh is now on the Microsoft Store');
  const m = modal(`<div class="move-w"><div class="move-hd"><span class="move-ic">${MS_IC}</span><div><h3>${head}</h3>
      <p>${ML('من دلوقتي التحديثات بتنزل من متجر مايكروسوفت: البرنامج موقّع من مايكروسوفت وبيتحدّث لوحده.', 'From now on updates come from the Microsoft Store: Qumrh is signed by Microsoft and updates by itself.')}</p></div></div>
    <ol class="move-steps">
      <li data-s="1"><b>${ML('نزّل Qumrh من المتجر', 'Get Qumrh from the Store')}</b><span>${ML('بيفتح صفحة Qumrh في Microsoft Store، دوس «تثبيت» أو «Get».', "Opens Qumrh's page in the Microsoft Store — press Install (Get).")}</span></li>
      <li data-s="2"><b>${ML('خلّص النقل', 'Finish the move')}</b><span>${ML('النسخة دي بتقفل وتتشال، ونسخة المتجر تفتح مكانها. لقطاتك وإعداداتك وحسابك زي ما هم.', 'This copy closes and removes itself, and the Store version opens in its place. Your clips, settings and account stay as they are.')}</span></li>
    </ol>
    <div class="hint" id="mv-msg"></div>
    <div class="row end"><button class="btn sm" id="mv-later">${ML('بعدين', 'Later')}</button><button class="btn sm brass" id="mv-go">${MS_IC}<span>${ML('افتح Microsoft Store', 'Open Microsoft Store')}</span></button></div></div>`, { small: true });
  const el = m.el;
  const step = (n) => el.querySelectorAll('.move-steps li').forEach((li) => { li.classList.toggle('on', Number(li.dataset.s) === n); li.classList.toggle('done', Number(li.dataset.s) < n); });
  const stop = () => { clearInterval(movePoll); movePoll = null; };
  const ready = () => {
    stop(); step(2);
    $('#mv-msg', el).textContent = ML('نسخة المتجر متثبتة ✓', 'The Store version is installed ✓');
    const b = $('#mv-go', el); b.innerHTML = `<span>${ML('خلّص النقل وافتحها', 'Finish and open it')}</span>`;
    b.onclick = async () => { b.disabled = true; $('#mv-msg', el).textContent = ML('بيقفل ويفتح نسخة المتجر…', 'Closing and opening the Store version…'); const r = await call('move:finish').catch(() => null); if (!r || !r.ok) { b.disabled = false; $('#mv-msg', el).textContent = ML('ماقدرتش أخلّص النقل هنا. افتح Qumrh من قايمة ابدأ (نسخة المتجر).', "Couldn't finish here — open Qumrh (the Store version) from the Start menu."); } };
  };
  $('#mv-later', el).onclick = () => { stop(); try { localStorage.setItem('moveLater', String(Date.now())); } catch (e) {} m.close(); };
  step(1);
  if (why === 'arrived' || await call('move:installed').catch(() => false)) return ready();
  $('#mv-go', el).onclick = async () => {
    const ok = await call('move:open').catch(() => false);
    if (!ok) { $('#mv-msg', el).textContent = ML('المتجر مش متاح دلوقتي، جرّب تاني بعد شوية.', "The Store isn't reachable right now — try again in a bit."); return; }
    $('#mv-msg', el).textContent = ML('مستني التثبيت يخلص… (سيب الشباك ده مفتوح)', 'Waiting for the install to finish… (keep this open)');
    stop(); let n = 0;
    movePoll = setInterval(async () => { if (!document.body.contains(el)) return stop(); if (++n > 240) return stop(); if (await call('move:installed').catch(() => false)) ready(); }, 5000);
  };
}

// at start: the website version offers the move once a day after the listing is live; the Store version points at a
// left-over website copy (Windows' Installed apps removes it)
async function moveCheck() {
  let st = null; try { st = await call('move:state'); } catch (e) { return; }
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
    <p>${ML('النسخة القديمة اللي من الموقع لسه متثبتة. شيلها من «التطبيقات المثبتة» في ويندوز عشان مايبقاش فيه اتنين Qumrh. لقطاتك وإعداداتك مش هتتمسح.', 'The old copy from the website is still installed. Remove it from Windows "Installed apps" so there are not two Qumrh. Your clips and settings are not touched.')}</p></div></div>
    <div class="row end"><button class="btn sm" id="mo-x">${ML('تمام', 'OK')}</button><button class="btn sm brass" id="mo-go">${ML('افتح التطبيقات المثبتة', 'Open Installed apps')}</button></div></div>`, { small: true });
  $('#mo-x', m.el).onclick = () => m.close();
  $('#mo-go', m.el).onclick = () => { call('move:apps'); m.close(); };
}
window.smrh.on('store-move', () => moveOpen('arrived'));
setTimeout(moveCheck, 9000);

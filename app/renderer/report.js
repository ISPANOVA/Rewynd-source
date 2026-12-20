/* global S, call, modal, flash, esc, $ */
// Qumrh 1.3.7 — when something goes wrong: show the player exactly what would be sent, and send it only if they agree
(() => {
  const AL = (ar, en) => (S.settings && S.settings.language === 'en' ? en : ar);
  const KIND = { crash: ['توقف البرنامج فجأة', 'The app stopped unexpectedly'], engine: ['توقف التسجيل في الخلفية أكثر من مرة', 'Background recording stopped several times'], save: ['لم تُحفظ لقطة', 'A clip could not be saved'], export: ['فشل تصدير فيديو', 'A video export failed'], renderer: ['توقفت شاشة البرنامج', 'The app window stopped'], other: ['مشكلة', 'A problem'] };
  let open = false;
  async function ask() {
    if (open || (S.settings && S.settings.crashReports && S.settings.crashReports !== 'ask')) return;
    let l; try { l = await call('crash:pending'); } catch { return; }
    if (!l || !l.length) return;
    open = true;
    const body = l.map((r) => [`${(KIND[r.kind] || KIND.other)[1]} — Qumrh ${r.version} — ${new Date(r.at).toLocaleString()}`, r.msg, `Windows ${r.info.windows} · ${r.info.cpu} ×${r.info.cores} · ${r.info.ram} GB${r.info.encoder ? ' · ' + r.info.encoder : ''}`, '--- log ---', r.log].join('\n')).join('\n\n========\n\n');
    const m = modal(`<div class="crp"><div class="crp-ic">!</div><h3>${AL('حدثت مشكلة', 'Something went wrong')}</h3>
      <ul class="crp-l">${l.map((r) => `<li><b>${esc(AL(...(KIND[r.kind] || KIND.other)))}</b><span dir="ltr">${esc(r.msg.split('\n')[0].slice(0, 140))}</span></li>`).join('')}</ul>
      <p class="hint">${AL('هل تريد إرسال تقرير لنا لنصلحها؟ يحتوي التقرير على رقم النسخة ومواصفات الجهاز وآخر سطور سجل البرنامج فقط، بدون لقطات ولا اسمك ولا أي كلمة مرور.', 'Want to send us a report so we can fix it? It has the version, your PC specs and the last lines of the app log only — no clips, no name, no passwords.')}</p>
      <details class="crp-d"><summary>${AL('اعرض ما سيُرسل بالضبط', 'See exactly what will be sent')}</summary><pre dir="ltr">${esc(body)}</pre></details>
      <label class="crp-al"><input type="checkbox" id="crp-al"> ${AL('أرسل التقارير تلقائيًا من الآن دون سؤالي', 'Send reports automatically from now on')}</label>
      <div class="row" style="margin-top:14px"><button class="btn ghost" id="crp-never">${AL('لا تسألني مرة أخرى', 'Don’t ask again')}</button><span class="grow"></span><button class="btn ghost" id="crp-no">${AL('لا', 'No')}</button><button class="btn brass" id="crp-yes">${AL('أرسل التقرير', 'Send report')}</button></div></div>`, { onClose: () => { open = false; } });
    m.el.classList.add('crp-modal');
    const done = () => { open = false; m.close(); };
    $('#crp-yes', m.el).onclick = async () => {
      const always = $('#crp-al', m.el).checked;
      $('#crp-yes', m.el).disabled = true;
      try { const n = await call('crash:send', always); if (always && S.settings) S.settings.crashReports = 'always'; flash(n ? AL('أُرسل، شكرًا 🙏', 'Sent — thank you 🙏') : AL('تعذّر إرساله الآن، سنحاول لاحقًا', 'Could not send it now — we’ll try later'), 2500, n ? {} : { kind: 'err' }); } catch { flash(AL('تعذّر إرساله الآن', 'Could not send it now'), 2500, { kind: 'err' }); }
      done();
    };
    $('#crp-no', m.el).onclick = async () => { await call('crash:drop', false).catch(() => {}); done(); };
    $('#crp-never', m.el).onclick = async () => { await call('crash:drop', true).catch(() => {}); if (S.settings) S.settings.crashReports = 'never'; flash(AL('حسنًا، لن نسألك مرة أخرى. يمكنك تغيير ذلك من الإعدادات', 'OK, we won’t ask again. You can change this in Settings'), 3000); done(); };
  }
  window.smrh.on('crash-pending', () => ask());
  setTimeout(ask, 6000); // problems from last time (e.g. the app stopped)
  // a broken script in the window itself (only real errors, at most a few per run)
  let sent = 0;
  window.addEventListener('error', (e) => { if (!e.error || sent >= 3 || /ResizeObserver|Script error/i.test(e.message || '')) return; sent++; call('crash:ui', `${e.message} @ ${String(e.filename || '').split('/').pop()}:${e.lineno}\n${String(e.error.stack || '').slice(0, 1200)}`).catch(() => {}); });
  window.crashAsk = ask;
})();

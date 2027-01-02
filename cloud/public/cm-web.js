// Qumrh on the web: a clip page and a profile page, with sign-in using the same account as the app
'use strict';
const T = {
  en: { gid_copied: 'Copied:', explore: 'Explore', ex_h: 'The best clips <b>this week</b>', ex_none: 'No clips were posted this week yet. Check back soon.', ex_sub: 'The most watched and liked Qumrh clips, and what players tag them with.', ex_tags: 'Popular hashtags', ex_games: 'Games', pinned_c: 'Pinned', hashtag: 'Hashtag', tag_n: '{n} clips', tag_none: 'No clips with this hashtag yet', save: 'Save', saved: 'Saved', saved_ok: 'Saved', unsaved: 'Removed from Saved', t_clips: 'Clips', t_saved: 'Saved', no_saved: 'No saved clips yet', block: 'Block', unblock: 'Unblock', mute: 'Mute', unmute: 'Unmute', more: 'More',
    pv_h: 'This account is private', pv_s: 'Follow to see their clips once they accept.', pv_s2: 'Your request was sent. You’ll see the clips once they accept.', pv_ask: 'Requested', pv_sent: 'Follow request sent', pv_tag: 'Private',
    block_q: 'Block this account? They won’t see your profile or clips, and can’t comment, react or follow you.', blocked_h: 'You blocked this account', muted: 'Muted', lv: 'Level', lv_left: '{n} points to level {l}',
    get: 'Get Qumrh free', privacy: 'Privacy', terms: 'Terms', signin: 'Sign in', signout: 'Sign out', myprof: 'My profile',
    si_h: 'Sign in to Qumrh', si_s: 'Use the same account you use in the Qumrh app.', with_dc: 'Continue with Discord', with_g: 'Continue with Google', or: 'or',
    user: 'Username', pass: 'Password', go: 'Sign in', code_h: 'Check your e-mail', code_s: 'Enter the 6-digit code we sent to', code: 'Code', confirm: 'Confirm', resend: 'Send a new code',
    no_acc: 'No account yet? Sign in with Discord or Google, or', get_app: 'get the free app', waiting: 'Finish signing in, in the window that opened…',
    e_wrong: 'Wrong username or password.', e_many: 'Too many tries. Wait a few minutes.', e_banned: 'This account is banned.', e_code: 'That code is not right.', e_exp: 'The code expired. Send a new one.', e_net: 'Could not connect. Try again.', e_popup: 'Allow pop-ups for this site, then try again.',
    like: 'Like', share: 'Copy link', copied: 'Link copied', follow: 'Follow', following: 'Following', comments: 'Comments', c_ph: 'Add a comment…', send: 'Send', reply: 'Reply', del: 'Delete', replying: 'Replying to', signin_c: 'Sign in to comment and like',
    no_c: 'No comments yet. Be the first!', views: 'views', likes: 'likes', clips: 'Clips', followers: 'Followers', following2: 'Following', likes2: 'Likes', views2: 'Views', more: 'More from', no_clips: 'No clips yet',
    link_only: 'Only people with the link can see this clip', only_fol: 'Followers only', only_me: 'Only you can see this clip',
    nf_h: 'This clip is not available', nf_u: 'This player was not found', nf_s: 'It may have been removed, or it is private.', nf_s2: 'If it is for followers only, sign in to see it.',
    promo_b: 'Clip your games with Qumrh', promo_p: 'Free for Windows. Save the last minutes with a shortcut or a word, then post them here.', dl: 'Download free',
    slow: 'Slow down a little.', dup: 'You already said that.', ago_s: 'now', ago_m: 'm', ago_h: 'h', ago_d: 'd' },
  ar: { gid_copied: 'تم نسخ:', explore: 'استكشف', ex_h: 'أفضل لقطات <b>الأسبوع</b>', ex_none: 'لا توجد لقطات هذا الأسبوع. ارجع لنا قريبًا.', ex_sub: 'أكثر لقطات Qumrh مشاهدة وإعجابًا، وأشهر الهاشتاجات.', ex_tags: 'هاشتاجات منتشرة', ex_games: 'الألعاب', pinned_c: 'مثبّت', hashtag: 'هاشتاج', tag_n: '{n} لقطة', tag_none: 'لا توجد لقطات بهذا الهاشتاج', save: 'حفظ', saved: 'محفوظ', saved_ok: 'تم الحفظ', unsaved: 'تمت الإزالة من المحفوظات', t_clips: 'اللقطات', t_saved: 'المحفوظات', no_saved: 'ما حفظت أي لقطة إلى الآن', block: 'حظر', unblock: 'إلغاء الحظر', mute: 'كتم', unmute: 'إلغاء الكتم', more: 'المزيد',
    pv_h: 'هذا الحساب خاص', pv_s: 'تابعه، وتظهر لك لقطاته بعد الموافقة.', pv_s2: 'أرسلت طلب متابعة، وتظهر لك اللقطات بعد الموافقة.', pv_ask: 'تم إرسال الطلب', pv_sent: 'تم إرسال طلب المتابعة', pv_tag: 'خاص',
    block_q: 'تحظر هذا الحساب؟ لن يقدر على مشاهدة ملفك أو لقطاتك، ولا التعليق ولا متابعتك.', blocked_h: 'أنت حظرت هذا الحساب', muted: 'مكتوم', lv: 'المستوى', lv_left: 'باقي {n} نقطة للمستوى {l}',
    get: 'حمّل Qumrh مجانًا', privacy: 'الخصوصية', terms: 'الشروط', signin: 'تسجيل الدخول', signout: 'تسجيل الخروج', myprof: 'ملفي الشخصي',
    si_h: 'سجّل الدخول إلى Qumrh', si_s: 'ادخل بنفس حسابك في برنامج Qumrh.', with_dc: 'الدخول بحساب Discord', with_g: 'الدخول بحساب Google', or: 'أو',
    user: 'اسم المستخدم', pass: 'كلمة المرور', go: 'دخول', code_h: 'افتح بريدك', code_s: 'اكتب الرمز المكوّن من 6 أرقام المرسل إلى', code: 'الرمز', confirm: 'تأكيد', resend: 'إرسال رمز جديد',
    no_acc: 'ما عندك حساب؟ ادخل بـ Discord أو Google، أو', get_app: 'حمّل البرنامج المجاني', waiting: 'أكمل تسجيل الدخول في النافذة المفتوحة…',
    e_wrong: 'اسم المستخدم أو كلمة المرور غير صحيحة.', e_many: 'محاولات كثيرة. انتظر دقائق وحاول مرة ثانية.', e_banned: 'هذا الحساب محظور.', e_code: 'الرمز غير صحيح.', e_exp: 'انتهى وقت الرمز. اطلب رمزًا جديدًا.', e_net: 'لا يوجد اتصال. حاول مرة ثانية.', e_popup: 'اسمح بالنوافذ المنبثقة لهذا الموقع وحاول مرة ثانية.',
    like: 'إعجاب', share: 'نسخ الرابط', copied: 'تم نسخ الرابط', follow: 'متابعة', following: 'تتابعه', comments: 'التعليقات', c_ph: 'اكتب تعليقًا…', send: 'إرسال', reply: 'رد', del: 'حذف', replying: 'رد على', signin_c: 'سجّل الدخول للتعليق والإعجاب',
    no_c: 'لا توجد تعليقات. اكتب أول تعليق!', views: 'مشاهدة', likes: 'إعجاب', clips: 'اللقطات', followers: 'المتابعين', following2: 'يتابع', likes2: 'الإعجابات', views2: 'المشاهدات', more: 'المزيد من', no_clips: 'لا توجد لقطات إلى الآن',
    link_only: 'هذه اللقطة تظهر لمن معه الرابط فقط', only_fol: 'للمتابعين فقط', only_me: 'هذه اللقطة تظهر لك أنت فقط',
    nf_h: 'ما وجدنا هذه اللقطة', nf_u: 'ما وجدنا هذا اللاعب', nf_s: 'ممكن تكون محذوفة أو خاصة.', nf_s2: 'لو كانت للمتابعين فقط، سجّل الدخول وتظهر لك.',
    promo_b: 'سجّل لقطاتك مع Qumrh', promo_p: 'مجاني على ويندوز. احفظ آخر دقائق من لعبك بزر أو بصوتك، وانشرها هنا.', dl: 'حمّل مجانًا',
    slow: 'انتظر قليلًا وحاول مرة ثانية.', dup: 'كتبت نفس التعليق من قبل.', ago_s: 'الآن', ago_m: 'د', ago_h: 'س', ago_d: 'ي' },
};
// 1.3.11: Explore (every clip, reels or a grid, by game), the level badge, the Pro mark
Object.assign(T.en, { m_home: 'Home', m_ex: 'Explore clips', ex_all: 'Every clip', ex_allg: 'All', ex_reels: 'Reels', ex_grid: 'Grid', ex_none2: 'No clips here yet.', ex_sound: 'Sound', ex_open: 'Open', ex_keys: 'Scroll, or use ↑ ↓', ex_tip: 'Pick a game, or scroll the reels',
  lv_h: 'Level {n}', lv_how: 'How to earn points', lv_up: 'Looks still to come', lv_top: 'The highest level!', pts: 'pts', xp_post: 'Posting a clip', xp_like: 'A like on your clip', xp_comment: 'A comment on your clip', xp_react: 'A reaction on your clip', xp_out: 'Writing a comment',
  pro_since: 'Pro since {d} · {m}', pro_next: '{m} to {t}', pro_top: 'This is the highest mark', pro_day1: 'From day one', pro_after: 'After {m}', pro_left: '{m} left', pro_get: 'Get Qumrh free', mo_lt: 'under a month' });
Object.assign(T.ar, { m_home: 'الرئيسية', m_ex: 'استكشف اللقطات', ex_all: 'كل اللقطات', ex_allg: 'الكل', ex_reels: 'ريلز', ex_grid: 'قائمة', ex_none2: 'لا توجد لقطات هنا.', ex_sound: 'الصوت', ex_open: 'افتح', ex_keys: 'انزل بالماوس أو ↑ ↓', ex_tip: 'اختر لعبة أو تصفّح الريلز',
  lv_h: 'مستوى {n}', lv_how: 'طريقة جمع النقاط', lv_up: 'الأشكال القادمة', lv_top: 'أعلى مستوى!', pts: 'نقطة', xp_post: 'نشر لقطة', xp_like: 'إعجاب على لقطتك', xp_comment: 'تعليق على لقطتك', xp_react: 'تفاعل على لقطتك', xp_out: 'كتابة تعليق',
  pro_since: 'مشترك من {d} · {m}', pro_next: 'باقي {m} على {t}', pro_top: 'هذا أعلى شكل للعلامة', pro_day1: 'من أول يوم', pro_after: 'بعد {m}', pro_left: 'باقي {m}', pro_get: 'حمّل Qumrh مجانًا', mo_lt: 'أقل من شهر' });
// Explore: the best of the week, the newest, or reels; any game
Object.assign(T.en, { n_app: 'The app', n_pro: 'Pricing', f_del: 'Delete account', d_top: 'Top', d_new: 'New', xp_tip: 'Spin it, and press any screen', xp_few: 'Every clip you post lights up a screen', xp_0: 'The first clip here could be yours', xp_0p: 'No clips yet. Save a moment from your game and light up the first screen.' });
Object.assign(T.ar, { n_app: 'البرنامج', n_pro: 'الأسعار', f_del: 'حذف الحساب', d_top: 'الأفضل', d_new: 'الجديد', xp_tip: 'حرّكها بيدك، واضغط أي شاشة', xp_few: 'كل لقطة تنشرها تضيء شاشة', xp_0: 'أول لقطة هنا ممكن تكون لك', xp_0p: 'لا توجد لقطات إلى الآن. احفظ لحظة من لعبك، وأضئ أول شاشة.' });
// 1.5.2: activating an account
Object.assign(T.en, { ac_h: 'Activate your account', ac_s: 'One step, then you can post, comment and follow.', ac_mail: 'Your e-mail', ac_send: 'Send the code', ac_or: 'or activate right away with', ac_g: 'Link Google', ac_d: 'Link Discord', ac_self: 'Activate from your own e-mail', ac_c: 'We sent a 6-digit code to', ac_go: 'Activate', ac_wait: 'New code in {n}s', ac_other: 'Change e-mail', ac_spam: 'Can’t find it? Look in Spam.',
  ac_sh: 'Activate by e-mail', ac_ss: 'Open the ready message and press send. Your account is active within a minute.', ac_full: 'Codes are used up for today. Activate from your own e-mail now: open the ready message and press send.', ac_app: 'Another e-mail app', ac_w8: 'Waiting for your message…', ac_back: 'Back', ac_ok: 'Your account is active', ac_bar: 'Your account is not activated yet', ac_b: 'Activate account', e_mail: 'Type a valid e-mail.', e_taken: 'This e-mail is used by another account.', e_send: 'The code could not be sent. Try again, or activate from your own e-mail.', e_link: 'That did not work. Try again.' });
Object.assign(T.ar, { ac_h: 'فعّل حسابك', ac_s: 'خطوة واحدة، وبعدها تقدر تنشر وتعلّق وتتابع.', ac_mail: 'بريدك الإلكتروني', ac_send: 'إرسال الرمز', ac_or: 'أو فعّله مباشرة عن طريق', ac_g: 'ربط Google', ac_d: 'ربط Discord', ac_self: 'التفعيل من بريدك بدون رمز', ac_c: 'أرسلنا رمزًا من 6 أرقام إلى', ac_go: 'تفعيل', ac_wait: 'رمز جديد بعد {n} ث', ac_other: 'تغيير البريد', ac_spam: 'ما وصل؟ افتح مجلد الرسائل غير المرغوبة (Spam).',
  ac_sh: 'التفعيل من بريدك', ac_ss: 'افتح الرسالة الجاهزة واضغط إرسال، ويتفعّل حسابك خلال دقيقة.', ac_full: 'انتهت رموز اليوم. فعّل حسابك الآن من بريدك: افتح الرسالة الجاهزة واضغط إرسال.', ac_app: 'تطبيق بريد آخر', ac_w8: 'في انتظار رسالتك…', ac_back: 'رجوع', ac_ok: 'تم تفعيل حسابك', ac_bar: 'حسابك غير مفعّل إلى الآن', ac_b: 'تفعيل الحساب', e_mail: 'اكتب بريدًا صحيحًا.', e_taken: 'هذا البريد مستخدم في حساب آخر.', e_send: 'ما قدرنا نرسل الرمز. حاول مرة ثانية أو فعّل من بريدك.', e_link: 'ما اكتمل الربط. حاول مرة ثانية.' });
let lang = (() => { try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'ar' || q === 'en') return q; const s = localStorage.getItem('lang'); if (s === 'ar' || s === 'en') return s; } catch (e) {} return /^ar/i.test(navigator.language || '') ? 'ar' : 'en'; })();
const L = (k) => T[lang][k] || T.en[k] || k;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x) => x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : String(x || 0);
const dur = (s) => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const ago = (t) => { const s = (Date.now() - t) / 1000; if (s < 60) return L('ago_s'); if (s < 3600) return Math.floor(s / 60) + L('ago_m'); if (s < 86400) return Math.floor(s / 3600) + L('ago_h'); if (s < 86400 * 30) return Math.floor(s / 86400) + L('ago_d'); return new Date(t).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }); };
const LOGO = '<svg viewBox="0 0 256 256"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></svg>';
const I = {
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8 3 4 6.9 4c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3C21 4 23.1 8 21.6 11.6 19.5 16.4 12 21 12 21z"/></svg>',
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v15.6a.6.6 0 0 1-1 .5L12 16.8l-5.5 3.8a.6.6 0 0 1-1-.5V4.5a1 1 0 0 1 1-1z"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  pad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9h4M8 7v4M15 10h.01M18 8h.01"/><path d="M17.3 5H6.7A4 4 0 0 0 2.7 8.6L2 15a3 3 0 0 0 5.3 2l1.6-2h6.2l1.6 2A3 3 0 0 0 22 15l-.7-6.4A4 4 0 0 0 17.3 5z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.4 3.4 0 0 1 0 6.4M18.5 14.8c1.7.8 2.7 2.5 3 5.2"/></svg>',
  dc: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.3 4.4A19.7 19.7 0 0 0 15.4 3l-.6 1.3a18.3 18.3 0 0 0-5.5 0L8.6 3a19.6 19.6 0 0 0-4.9 1.5C.6 9.1-.3 13.7.1 18.2a19.8 19.8 0 0 0 6 3l1.3-2a12.8 12.8 0 0 1-2-1l.5-.4a14.1 14.1 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.7 19.7 0 0 0 6-3c.5-5.2-.8-9.8-3.6-13.8zM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/></svg>',
  g: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/></svg>',
};
const vb = (u) => u && u.verified ? '<svg class="vb" viewBox="0 0 24 24" width="17" height="17"><path fill="#1d9bf0" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z"/><path fill="#fff" d="M10.54 16.2 6.8 12.46l1.41-1.41 2.33 2.33 5.25-5.25 1.41 1.41z"/></svg>' : '';
const rb = (u) => u && u.role === 'dev' ? '<span class="rb dev" title="Qumrh developer"><svg viewBox="0 0 24 24" width="11" height="11"><path d="m9 8-4 4 4 4M15 8l4 4-4 4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' : u && u.role === 'team' ? '<span class="rb team">Qumrh team</span>' : '';
const nm = (u) => `<bdi dir="auto" class="${u.role === 'dev' && u.nfx === 'dev' ? 'nm-dev' : ''} ${/^(glow|gradient|rainbow)$/.test(u.nfx || '') ? 'nfx-' + u.nfx : ''}">${e(u.name)}</bdi>${vb(u)}${rb(u)}${pmark(u)}`;
// the Pro mark: its step follows the time on Pro; a click shows every step
const tierN = (k) => (TIER_N[k] || TIER_N.rec)[lang === 'ar' ? 0 : 1];
const pmark = (u) => { if (!u || !u.pro) return ''; const t = proTierOf(u); return `<span class="pgem t-${t}" role="button" tabindex="0" data-pmk="${t}" data-ps="${Number(u.proSince) || 0}" title="Qumrh Pro · ${e(tierN(t))}">${proMark(t)}</span>`; };
const FR = ['ember', 'gold', 'neon', 'rewind', 'aurora', 'royal', 'inferno', 'legend', 'staff', 'founder', 'og'];
const av = (u) => (u && FR.includes(u.frame) ? `<span class="avf fr-${u.frame}">${av0(u)}</span>` : av0(u));
const RX = { fire: '🔥', lol: '😂', wow: '😮', skull: '💀' };
// the first letter of a name (an emoji is not a letter); it also stands in for a picture that is gone from where it was
const ini = (u) => { const w = ((u && u.name) || '?').trim(); return ((w.match(/[\p{L}\p{N}]/u) || [])[0] || [...w][0] || '?').toUpperCase(); };
const av0 = (u) => `<div class="av">${u && u.avatar ? `<img data-n="${e(ini(u))}" src="${e(u.avatar)}" alt="" referrerpolicy="no-referrer">` : e(ini(u))}</div>`;
document.addEventListener('error', (ev) => { const i = ev.target; if (i && i.tagName === 'IMG' && i.dataset.n) i.replaceWith(i.dataset.n); }, true);
const LK = { youtube: 'YouTube', twitch: 'Twitch', tiktok: 'TikTok', x: 'X', instagram: 'Instagram', kick: 'Kick', discord: 'Discord' };

// ---------- the account (the same one the app uses) ----------
let token = ''; try { token = localStorage.getItem('qtok') || ''; } catch (x) {}
let me = null, after = null;
async function api(method, path, body) {
  const h = { 'x-qumrh': 'web' }; if (token) h.authorization = 'Bearer ' + token; if (body) h['content-type'] = 'application/json';
  const r = await fetch(path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && token && path !== '/api/s/login') { setToken(''); me = null; drawAcct(); if (j.error === 'banned') toast((lang === 'ar' ? 'هذا الحساب محظور.' : 'This account is banned.') + (j.reason ? ' ' + j.reason : '')); }
  if (r.status === 403 && j.error === 'activate') { toast.off = Date.now() + 600; if (me) me.activate = true; activate(); }
  if (!r.ok) { const er = new Error(j.error || 'HTTP ' + r.status); er.status = r.status; er.body = j; throw er; }
  return j;
}
function setToken(t) { token = t || ''; try { if (token) localStorage.setItem('qtok', token); else localStorage.removeItem('qtok'); } catch (x) {} }
const toast = (msg) => { if (Date.now() < toast.off) return; const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.tm); toast.tm = setTimeout(() => (t.hidden = true), 2600); };
// the phone's menu: where you can go from here (never the page you are on), then your account
function drawSheet() {
  const s = $('#sheet'); if (!s) return; const ic = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
  s.innerHTML = `<a href="/">${ic('<path d="M4 11.500 12 4.500l8 7M6.500 10v9h11v-9"/>')}<span>${L('m_home')}</span></a>${kind === 'explore' ? '' : `<a href="/explore">${ic('<circle cx="12" cy="12" r="8.500"/><path d="m15.300 8.700-1.900 4.700-4.700 1.900 1.900-4.700z"/>')}<span>${L('m_ex')}</span></a>`}
    ${me ? `<a href="/u/${encodeURIComponent(me.handle)}">${ic('<circle cx="12" cy="8.200" r="3.700"/><path d="M4.800 20a7.200 7.200 0 0 1 14.400 0"/>')}<span>${L('myprof')}</span></a><button type="button" id="ms-o">${ic('<path d="M14.500 4.500h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M10 16.500 5.500 12 10 7.500M6 12h9"/>')}<span>${L('signout')}</span></button>` : `<button type="button" id="ms-i">${ic('<circle cx="12" cy="8.200" r="3.700"/><path d="M4.800 20a7.200 7.200 0 0 1 14.400 0"/>')}<span>${L('signin')}</span></button>`}
    <a class="go" href="/#download">${L('get')}</a>`;
  if ($('#ms-i')) $('#ms-i').onclick = () => signIn(); if ($('#ms-o')) $('#ms-o').onclick = () => $('#so').click();
}
function drawAcct() {
  drawSheet(); document.body.classList.toggle('in-ex', kind === 'explore');
  const a = $('#acct');
  if (!me) { a.innerHTML = `<button class="ghost" id="si-b" type="button">${L('signin')}</button>`; $('#si-b').onclick = () => signIn(); return; }
  a.innerHTML = `<button class="me-b" id="me-b" type="button">${av(me)}<b dir="auto">${e(me.name || me.handle)}</b></button><div class="menu" id="me-m" hidden><a href="/u/${encodeURIComponent(me.handle)}">${L('myprof')}</a>${me.activate ? `<button class="act-now" id="ac-now" type="button">${L('ac_b')}</button>` : ''}<button class="red" id="so" type="button">${L('signout')}</button></div>`;
  if ($('#ac-now')) $('#ac-now').onclick = () => { $('#me-m').hidden = true; activate(); };
  $('#me-b').onclick = (ev) => { ev.stopPropagation(); $('#me-m').hidden = !$('#me-m').hidden; };
  $('#so').onclick = async () => { try { await api('POST', '/api/s/signout'); } catch (x) {} setToken(''); me = null; drawAcct(); route(); };
}
document.addEventListener('click', (ev) => { const m = $('#me-m'); if (m && !ev.target.closest('#acct')) m.hidden = true; });
async function loadMe() { if (!token) return; try { me = (await api('GET', '/api/s/me')).me; } catch (x) { if (x.status === 401) { setToken(''); me = null; } } }
// signed in: run what the person was trying to do (like / follow / comment)
const needMe = (fn) => (me ? fn() : signIn(fn));

function signIn(then) {
  after = then || null;
  const d = document.createElement('div'); d.className = 'dlg';
  d.innerHTML = `<div role="dialog" aria-modal="true"><button class="x" type="button" aria-label="✕">✕</button><span class="lg">${LOGO}</span><h2>${L('si_h')}</h2><p class="sub">${L('si_s')}</p><div id="si-body"></div></div>`;
  document.body.appendChild(d);
  let poll = null, popup = null;
  const close = () => { clearInterval(poll); d.remove(); };
  $('.x', d).onclick = close; d.onclick = (ev) => { if (ev.target === d) close(); };
  document.addEventListener('keydown', function k(ev) { if (ev.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
  const done = async (j) => { setToken(j.token); me = null; await loadMe(); close(); drawAcct(); const f = after; after = null; await route(); if (me && me.activate) return activate(); if (f) f(); };
  const err = (x) => { const m = { wrong: 'e_wrong', 'too many': 'e_many', banned: 'e_banned', code: 'e_code', 'code expired': 'e_exp' }; $('#si-err', d).textContent = L(m[x && x.message] || 'e_net'); };
  const form = async () => {
    const pv = await api('GET', '/api/s/providers').catch(() => ({}));
    $('#si-body', d).innerHTML = `${pv.discord ? `<button class="prov dc" data-p="discord" type="button">${I.dc}${L('with_dc')}</button>` : ''}${pv.google ? `<button class="prov" data-p="google" type="button">${I.g}${L('with_g')}</button>` : ''}
      ${pv.discord || pv.google ? `<div class="or">${L('or')}</div>` : ''}
      <form id="si-f"><label class="fld"><span>${L('user')}</span><input name="h" autocomplete="username" maxlength="30" required dir="ltr"></label><label class="fld"><span>${L('pass')}</span><input name="p" type="password" autocomplete="current-password" maxlength="200" required dir="ltr"></label><button class="cta" type="submit">${L('go')}</button><p class="err" id="si-err"></p></form>
      <p class="note">${L('no_acc')} <a href="/#download">${L('get_app')}</a></p>`;
    $$('[data-p]', d).forEach((b) => (b.onclick = () => {
      const s = Array.from(crypto.getRandomValues(new Uint8Array(24)), (x) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[x % 62]).join('') + Date.now().toString(36).replace(/[^a-z0-9]/g, '');
      popup = window.open(`/auth/${b.dataset.p}/start?s=${s}`, 'qsignin', 'width=520,height=720');
      if (!popup) { $('#si-err', d).textContent = L('e_popup'); return; }
      $('#si-err', d).textContent = ''; $('.note', d).textContent = L('waiting');
      clearInterval(poll); const t0 = Date.now();
      poll = setInterval(async () => {
        if (Date.now() - t0 > 15 * 60e3) return clearInterval(poll);
        try { const r = await fetch('/auth/poll?s=' + s).then((x) => x.json()); if (r.token) { clearInterval(poll); try { popup.close(); } catch (x) {} done(r); } else if (r.error && r.error !== 'expired') clearInterval(poll); } catch (x) {}
      }, 1500);
    }));
    $('#si-f', d).onsubmit = async (ev) => {
      ev.preventDefault(); const f = ev.target, btn = $('button', f); btn.disabled = true;
      try { const j = await api('POST', '/api/s/login', { handle: f.h.value.trim(), password: f.p.value }); if (j.verify) codeStep(j); else await done(j); }
      catch (x) { err(x.body && x.body.error === 'banned' ? { message: 'banned' } : x); } finally { btn.disabled = false; }
    };
    setTimeout(() => { const i = $('#si-f input', d); if (i) i.focus(); }, 30);
  };
  const codeStep = (j) => {
    $('h2', d).textContent = L('code_h'); $('.sub', d).textContent = `${L('code_s')} ${j.email || ''}`;
    $('#si-body', d).innerHTML = `<form id="cd-f"><label class="fld"><span>${L('code')}</span><input name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required dir="ltr"></label><button class="cta" type="submit">${L('confirm')}</button><p class="err" id="si-err"></p></form><p class="note"><a href="#" id="rs">${L('resend')}</a></p>`;
    $('#cd-f', d).onsubmit = async (ev) => { ev.preventDefault(); try { await done(await api('POST', '/api/s/verify', { handle: j.handle, code: ev.target.c.value })); } catch (x) { err(x); } };
    $('#rs', d).onclick = async (ev) => { ev.preventDefault(); try { await api('POST', '/api/s/verify/resend', { handle: j.handle }); } catch (x) { err(x); } };
    $('#cd-f input', d).focus();
  };
  form();
}

/** The activation page: a code by e-mail, or link Google / Discord, or a ready message sent from one's own e-mail. */
let actOn = null;
async function activate() {
  if (actOn || !me) return; const d = actOn = document.createElement('div'); d.className = 'dlg act-d';
  d.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${e(L('ac_h'))}"><button class="x" type="button" aria-label="✕">✕</button><span class="lg">${LOGO}</span><h2></h2><p class="sub"></p><div id="ac-b"></div></div>`;
  document.body.appendChild(d);
  let tick = 0, poll = 0, st = {};
  const stop = () => { clearInterval(tick); clearInterval(poll); };
  const key = (ev) => { if (ev.key === 'Escape') close(); };
  const close = () => { stop(); document.removeEventListener('keydown', key); d.remove(); actOn = null; };
  document.addEventListener('keydown', key); $('.x', d).onclick = close; d.onclick = (ev) => { if (ev.target === d) close(); };
  const done = async (m) => { close(); toast.off = 0; if (m) me = m; else await loadMe(); drawAcct(); toast(L('ac_ok')); };
  const say = (x) => { const m = { email: 'e_mail', 'email taken': 'e_taken', code: 'e_code', 'code expired': 'e_exp', 'too many': 'e_many', mail: 'e_send' }; $('#ac-e', d).textContent = L(m[x && x.message] || 'e_net'); };
  const head = (h, s) => { stop(); $('h2', d).textContent = h; $('.sub', d).innerHTML = s; };
  const watch = (ms) => { poll = setInterval(async () => { if (document.hidden) return; try { const r = await api('GET', '/api/s/me/mail'); if (!r.need) done(); } catch (x) {} }, ms); };
  const first = () => {
    if (!st.codes) return self(false, true);
    head(L('ac_h'), e(L('ac_s')));
    $('#ac-b', d).innerHTML = `<form id="ac-f" novalidate><label class="fld"><span>${L('ac_mail')}</span><input name="m" type="email" autocomplete="email" maxlength="254" dir="ltr" placeholder="name@example.com" value="${e(st.mail || st.email || '')}"></label><button class="cta" type="submit">${L('ac_send')}</button><p class="err" id="ac-e" role="alert"></p></form>
      <div class="or">${L('ac_or')}</div><div class="ac-l">${links()}</div><p class="note"><a href="#" id="ac-s">${L('ac_self')}</a></p>`;
    $('#ac-f', d).onsubmit = async (ev) => {
      ev.preventDefault(); const m = ev.target.m.value.trim(), b = $('.cta', d); st.mail = m; $('#ac-e', d).textContent = ''; b.disabled = true;
      try { const r = await api('POST', '/api/s/me/mail', { email: m, lang }); if (r.already) return done(r.me); st.sentTo = m; code(r.wait); }
      catch (x) { if (x.message === 'mail full') return self(true); say(x); } finally { b.disabled = false; }
    };
    $('#ac-s', d).onclick = (ev) => { ev.preventDefault(); self(false); }; bindLinks(); if (matchMedia('(hover:hover)').matches) $('#ac-f input', d).focus();
  };
  const links = () => `${st.pv.google ? `<button class="prov" data-l="google" type="button">${I.g}${L('ac_g')}</button>` : ''}${st.pv.discord ? `<button class="prov dc" data-l="discord" type="button">${I.dc}${L('ac_d')}</button>` : ''}`;
  const bindLinks = () => $$('[data-l]', d).forEach((b) => (b.onclick = async () => {
    const w = window.open('', 'qlink', 'width=520,height=720'); if (!w) { $('#ac-e', d).textContent = L('e_popup'); return; }
    try {
      const r = await api('POST', '/api/s/link', { provider: b.dataset.l }); w.location = r.url; $('#ac-e', d).textContent = L('waiting'); clearInterval(poll);
      poll = setInterval(async () => { try { const j = await fetch('/auth/poll?s=' + r.state).then((x) => x.json()); if (j.linked) { clearInterval(poll); try { w.close(); } catch (x) {} done(); } else if (w.closed || j.error) { clearInterval(poll); const r2 = await api('GET', '/api/s/me/mail'); if (!r2.need) done(); else $('#ac-e', d).textContent = L('e_link'); } } catch (x) {} }, 1500);
    } catch (x) { w.close(); $('#ac-e', d).textContent = L('e_link'); }
  }));
  const code = (wait) => {
    head(L('ac_h'), `${e(L('ac_c'))} <bdi dir="ltr">${e(st.sentTo || '')}</bdi>`);
    $('#ac-b', d).innerHTML = `<form id="ac-c"><input class="ac-code" name="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr" aria-label="${L('code')}" placeholder="••••••"><button class="cta" type="submit">${L('ac_go')}</button><p class="err" id="ac-e" role="alert"></p></form>
      <div class="ac-r"><button type="button" id="ac-re"></button><button type="button" id="ac-o">${L('ac_other')}</button></div><p class="note">${L('ac_spam')}<br><a href="#" id="ac-s">${L('ac_self')}</a></p>`;
    const f = $('#ac-c', d), re = $('#ac-re', d); let busy = false;
    const count = (n) => { clearInterval(tick); const end = Date.now() + n * 1000, draw = () => { const k = Math.ceil((end - Date.now()) / 1000); re.disabled = k > 0; re.textContent = k > 0 ? L('ac_wait').replace('{n}', k) : L('resend'); if (k <= 0) clearInterval(tick); }; draw(); tick = setInterval(draw, 1000); };
    count(wait || 0); watch(6000);
    f.c.oninput = () => { f.c.value = f.c.value.replace(/[٠-٩]/g, (x) => x.charCodeAt(0) - 1632).replace(/\D/g, '').slice(0, 6); if (f.c.value.length === 6) f.requestSubmit(); };
    f.onsubmit = async (ev) => { ev.preventDefault(); if (busy || f.c.value.length !== 6) return; busy = true; $('#ac-e', d).textContent = ''; try { const r = await api('POST', '/api/s/me/mail/confirm', { code: f.c.value }); done(r.me); } catch (x) { say(x); f.c.value = ''; f.c.focus(); } finally { busy = false; } };
    re.onclick = async () => { if (!st.mail) return first(); re.disabled = true; try { const r = await api('POST', '/api/s/me/mail', { email: st.mail, lang }); $('#ac-e', d).textContent = ''; count(r.wait || 55); } catch (x) { if (x.message === 'mail full') return self(true); say(x); re.disabled = false; } };
    $('#ac-o', d).onclick = first; $('#ac-s', d).onclick = (ev) => { ev.preventDefault(); self(false); }; f.c.focus();
  };
  const self = async (full, only) => {
    head(L('ac_sh'), e(L(full ? 'ac_full' : 'ac_ss')));
    $('#ac-b', d).innerHTML = `<div class="ac-l col"><a class="cta" id="ac-gm" target="_blank" rel="noopener">Gmail</a><a class="prov" id="ac-ol" target="_blank" rel="noopener">Outlook</a><a class="prov" id="ac-mt">${L('ac_app')}</a></div><p class="ac-w"><i></i>${L('ac_w8')}</p><p class="err" id="ac-e" role="alert"></p>${only ? `<div class="or">${L('ac_or')}</div><div class="ac-l">${links()}</div>` : `<p class="note"><a href="#" id="ac-k">${L('ac_back')}</a></p>`}`;
    if (only) bindLinks(); else $('#ac-k', d).onclick = (ev) => { ev.preventDefault(); first(); };
    try {
      const m = await api('POST', '/api/s/me/mail/self', { lang }); if (m.already) return done(m.me); const q = encodeURIComponent; if (!$('#ac-gm', d)) return;
      $('#ac-gm', d).href = `https://mail.google.com/mail/?view=cm&fs=1&to=${q(m.to)}&su=${q(m.subject)}&body=${q(m.body)}`; $('#ac-ol', d).href = `https://outlook.live.com/mail/0/deeplink/compose?to=${q(m.to)}&subject=${q(m.subject)}&body=${q(m.body)}`; $('#ac-mt', d).href = `mailto:${m.to}?subject=${q(m.subject)}&body=${q(m.body)}`;
      if (!poll) watch(5000);
    } catch (x) { say(x); }
  };
  try { const [a, pv] = await Promise.all([api('GET', '/api/s/me/mail'), api('GET', '/api/s/providers').catch(() => ({}))]); if (actOn !== d) return; if (!a.need) return done(); st = { ...a, pv }; } catch (x) { return close(); }
  if (st.codes && st.sentTo) code(st.wait); else first();
}

// ---------- pages ----------
const $m = $('#m');
const promo = () => `<div class="promo"><span class="lg" style="width:40px;height:40px;color:var(--a);flex:none">${LOGO}</span><div><b>${L('promo_b')}</b><p>${L('promo_p')}</p></div><a class="cta" href="/#download">${L('dl')}</a></div>`;
// "0:12" in a comment jumps the clip there
const tsL = (h) => h.replace(/(^|[^\d:])((?:(\d{1,2}):)?(\d{1,2}):([0-5]\d))(?![\d:])/g, (a, pre, txt, hh, mi, se) => `${pre}<a class="ts" data-ts="${(Number(hh) || 0) * 3600 + Number(mi) * 60 + Number(se)}" dir="ltr">${txt}</a>`);
const GID = { riot: 'Riot ID', steam: 'Steam', epic: 'Epic Games', psn: 'PlayStation', xbox: 'Xbox' };
// #hashtags in titles and comments open the hashtag's page
const tagL = (h) => h.replace(/(^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]{2,30})/gu, (a, pre, t) => `${pre}<a class="tagl" href="/t/${encodeURIComponent(t)}"><bdi>#${t}</bdi></a>`);
const tile = (p) => `<a class="tile" href="/p/${e(p.id)}" data-vid="${e(p.video || '')}"><div class="th">${p.thumb ? `<img src="${e(p.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ''}${p.dur ? `<span class="d">${dur(p.dur)}</span>` : ''}${p.vis && p.vis !== 'public' ? `<span class="lk">${p.vis === 'unlisted' ? I.link : p.vis === 'followers' ? I.users : I.lock}</span>` : ''}</div><div class="tt">${p.user && p.user.name && kind !== 'u' ? av(p.user) : ''}<div><b dir="auto">${e(p.title || p.game || '—')}</b><span class="m">${p.user && p.user.name && kind !== 'u' ? `<bdi>${e(p.user.name)}</bdi> · ` : ''}${n(p.views)} ${L('views')} · ${ago(p.created)}</span></div></div></a>`;
// a clip starts, without sound, when the pointer rests on it
{ let on = null, tm = 0; const save = navigator.connection && navigator.connection.saveData, end = () => { clearTimeout(tm); if (on) { const v = on.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } on = null; } };
  document.addEventListener('pointerover', (ev) => { if (ev.pointerType !== 'mouse' || save || document.documentElement.classList.contains('lite')) return; const t = ev.target.closest && ev.target.closest('.tile[data-vid]'); if (t === on) return; end(); if (!t || !t.dataset.vid || t.querySelector('video')) return; on = t;
    tm = setTimeout(() => { if (on !== t) return; const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.src = t.dataset.vid; v.onplaying = () => v.classList.add('go'); t.querySelector('.th').insertBefore(v, t.querySelector('.d')); v.play().catch(() => {}); }, 320); }); }
// qumrh.com/@handle is the same page as /u/handle (the short link players put in their bio)
let [, kind, rawId] = location.pathname.split('/');
if (kind && kind[0] === '@') { rawId = kind.slice(1); kind = 'u'; }
const id = (() => { try { return decodeURIComponent(rawId || ''); } catch (x) { return rawId || ''; } })();

function followBtn(uid, on, onChange, asked) {
  return { html: `<button class="fol ${on || asked ? 'on' : ''}" data-fol="${e(uid)}" type="button">${L(on ? 'following' : asked ? 'pv_ask' : 'follow')}</button>`,
    bind(root) { const b = $(`[data-fol="${CSS.escape(uid)}"]`, root); if (!b) return; b.onclick = () => needMe(async () => {
      const now = !b.classList.contains('on');
      try { const r = await api(now ? 'POST' : 'DELETE', '/api/s/follow/' + uid); b.classList.toggle('on', !!(r.followed || r.requested)); b.textContent = L(r.followed ? 'following' : r.requested ? 'pv_ask' : 'follow'); if (r.requested) toast(L('pv_sent')); onChange && onChange(r); } catch (x) { toast(L('e_net')); }
    }); } };
}

const rxBar = (p) => { const mine = new Set(p.myRx || []); return Object.entries(RX).map(([k, em]) => `<button type="button" class="rx ${mine.has(k) ? 'on' : ''}" data-rx="${k}"><i>${em}</i>${(p.rx || {})[k] ? `<span>${n(p.rx[k])}</span>` : ''}</button>`).join(''); };
// one comment (also used by the comments panel beside the reels)
const cHtml = (c, rp) => `<div class="c ${rp ? 'rp' : ''} ${c.pinned ? 'pin' : ''}" data-cid="${e(c.id)}">${av(c.user)}<div class="cb">${c.pinned ? `<em class="pinl">📌 ${L('pinned_c')}</em>` : ''}<div><b>${nm(c.user)}</b> <span>· ${ago(c.created)}</span></div><p dir="auto">${tsL(tagL(e(c.body)))}</p><div class="cl">${me ? `<button type="button" data-rp="${e(rp ? c.replyTo || c.id : c.id)}" data-h="${e(c.user.handle)}">${L('reply')}</button>` : ''}${c.canDelete || c.mine ? `<button type="button" data-del="${e(c.id)}">${L('del')}</button>` : ''}</div></div></div>`;
async function pagePost() {
  let r;
  try { r = await api('GET', '/api/s/posts/' + encodeURIComponent(id)); } catch (x) {
    $m.innerHTML = `<div class="empty"><h1>${L('nf_h')}</h1><p>${L('nf_s')}${me ? '' : ' ' + L('nf_s2')}</p>${me ? '' : `<p><button class="cta" id="nf-si" type="button">${L('signin')}</button></p>`}</div>${promo()}`;
    const b = $('#nf-si'); if (b) b.onclick = () => signIn(); return;
  }
  const p = r.post, u = p.user, mine = me && me.id === u.id;
  const visChip = p.vis === 'unlisted' ? `<span class="chip gold">${I.link}${L('link_only')}</span>` : p.vis === 'followers' ? `<span class="chip gold">${I.users}${L('only_fol')}</span>` : p.vis === 'private' ? `<span class="chip gold">${I.lock}${L('only_me')}</span>` : '';
  const fb = followBtn(u.id, r.following);
  $m.innerHTML = `<div class="pg"><section>
      <div class="frame" style="--ar:${p.w && p.h ? `${Number(p.w)}/${Number(p.h)}` : '16/9'}"><video src="${e(p.video)}" poster="${e(p.thumb)}" controls autoplay playsinline></video></div>
      <div class="ttl"><h1 dir="auto">${tagL(e(p.title || 'Clip'))}</h1></div>
      <div class="meta">${p.game ? `<a class="chip" href="/explore?g=${encodeURIComponent(p.game)}">${I.pad}<bdi>${e(p.game)}</bdi></a>` : ''}<span class="chip">${I.eye}${n(p.views)} ${L('views')}</span><span>${ago(p.created)}</span>${visChip}</div>
      <div class="by"><div class="who"><a href="/u/${encodeURIComponent(u.handle)}">${av(u)}</a><a class="grow" href="/u/${encodeURIComponent(u.handle)}"><b>${nm(u)}</b><span dir="ltr">@${e(u.handle)}</span></a>${mine ? '' : fb.html}</div><div class="acts"><button class="act like ${p.liked ? 'on' : ''}" id="lk" type="button">${I.heart}<span id="lk-n">${n(p.likes)}</span></button><span class="rxb" id="rxb">${rxBar(p)}</span><button class="act sv ${p.saved ? 'on' : ''}" id="svb" type="button">${I.save}<span>${L(p.saved ? 'saved' : 'save')}</span></button><button class="act" id="cp" type="button">${I.link}${L('share')}</button></div></div>
    </section>
    <aside class="side">
      <div class="card"><div class="cmh">${L('comments')} <span id="c-n">${n(r.comments.length)}</span></div>
        ${me ? `<div class="rto" id="rto" hidden><span></span><button type="button" id="rto-x">✕</button></div><form class="cf" id="cf">${av(me)}<input maxlength="500" placeholder="${e(L('c_ph'))}" dir="auto"><button type="submit">${L('send')}</button></form>` : `<button class="signin-c" id="si-c" type="button">${L('signin_c')}</button>`}
        <div class="cs" id="cs"></div></div>
    </aside></div>
    <div class="more" id="more"></div>${promo()}`;
  fb.bind($m);
  api('POST', `/api/s/posts/${p.id}/view`).catch(() => {});
  // like
  $('#lk').onclick = () => needMe(async () => {
    const b = $('#lk'), on = !b.classList.contains('on'); b.classList.toggle('on', on); b.classList.remove('pop'); void b.offsetWidth; if (on) b.classList.add('pop');
    try { const x = await api(on ? 'POST' : 'DELETE', `/api/s/posts/${p.id}/like`); $('#lk-n').textContent = n(x.likes); } catch (x) { b.classList.toggle('on', !on); toast(L('e_net')); }
  });
  $('#rxb').onclick = (ev) => { const b = ev.target.closest('[data-rx]'); if (!b) return; needMe(async () => { b.disabled = true; try { const x = await api('POST', `/api/s/posts/${p.id}/react`, { e: b.dataset.rx }); p.rx = x.rx; p.myRx = x.myRx; $('#rxb').innerHTML = rxBar(p); } catch (y) { toast(L('e_net')); b.disabled = false; } }); };
  $('#svb').onclick = () => needMe(async () => { const b = $('#svb'), on = !b.classList.contains('on'); b.classList.toggle('on', on); $('span', b).textContent = L(on ? 'saved' : 'save'); try { await api(on ? 'POST' : 'DELETE', `/api/s/posts/${p.id}/save`); toast(L(on ? 'saved_ok' : 'unsaved')); } catch (y) { b.classList.toggle('on', !on); toast(L('e_net')); } });
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(location.origin + '/p/' + p.id); toast(L('copied')); } catch (x) { prompt('', location.origin + '/p/' + p.id); } };
  // comments (replies hang under the first comment of their thread)
  let comments = r.comments.slice(), replyTo = null;
  const drawC = () => {
    const tops = comments.filter((c) => !c.replyTo).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    $('#cs').innerHTML = tops.length ? tops.map((c) => cHtml(c) + comments.filter((x) => x.replyTo === c.id).map((x) => cHtml(x, true)).join('')).join('') : `<p class="nocs">${L('no_c')}</p>`;
    $('#c-n').textContent = n(comments.length);
    $$('[data-rp]', $m).forEach((b) => (b.onclick = () => { replyTo = b.dataset.rp; const t = $('#rto'); t.hidden = false; $('span', t).textContent = `${L('replying')} @${b.dataset.h}`; $('#cf input').focus(); }));
    $$('[data-del]', $m).forEach((b) => (b.onclick = async () => { try { await api('DELETE', '/api/s/comments/' + b.dataset.del); const gone = b.dataset.del; comments = comments.filter((c) => c.id !== gone && c.replyTo !== gone); drawC(); } catch (x) { toast(L('e_net')); } }));
  };
  drawC();
  if ($('#si-c')) $('#si-c').onclick = () => signIn();
  if ($('#rto-x')) $('#rto-x').onclick = () => { replyTo = null; $('#rto').hidden = true; };
  if ($('#cf')) $('#cf').onsubmit = async (ev) => {
    ev.preventDefault(); const i = $('#cf input'), body = i.value.trim(); if (!body) return;
    const b = $('#cf button'); b.disabled = true;
    try { const x = await api('POST', `/api/s/posts/${p.id}/comments`, { body, replyTo }); if (x.comment) comments.push({ ...x.comment, mine: true, canDelete: true }); i.value = ''; replyTo = null; $('#rto').hidden = true; drawC(); const cs = $('#cs'); cs.scrollTop = cs.scrollHeight; }
    catch (x) { toast(x.message === 'slow down' ? L('slow') : x.message === 'duplicate' ? L('dup') : L('e_net')); } finally { b.disabled = false; }
  };
  // more clips from this player
  api('GET', '/api/s/u/' + encodeURIComponent(u.handle)).then((x) => {
    const more = (x.posts || []).filter((q) => q.id !== p.id).slice(0, 8);
    if (more.length) $('#more').innerHTML = `<h3>${L('more')} <bdi dir="auto">${e(u.name)}</bdi></h3><div class="grid">${more.map(tile).join('')}</div>`;
  }).catch(() => {});
}

// trophies: earned by the number of clips posted
const TR = { 1: ['أول لقطة', 'First clip', '#c98a52'], 5: ['بداية الحكاية', 'Getting started', '#b9bfc8'], 10: ['جامع اللقطات', 'Clip collector', '#ffc93c'], 25: ['عين الكاميرا', 'Camera eye', '#6fd6c8'], 50: ['صانع لحظات', 'Moment maker', '#7fa8ff'], 100: ['أسطورة الترجيع', 'Rewind legend', '#b98aff'], 250: ['ماستر Qumrh', 'Qumrh master', '#ff7a8a'], 500: ['خالد في الأرشيف', 'Hall of fame', '#ffe7a3'] };
const trN = (lv) => (TR[lv] ? TR[lv][lang === 'ar' ? 0 : 1] : String(lv));
const trIc = (lv, lk, sz = 40) => trophyIcon(lv, sz, lk); // the lens (same as the app)
const trW = (k) => (lang === 'ar' ? `${k} ${k === 1 ? 'لقطة' : k === 2 ? 'لقطتين' : k <= 10 ? 'لقطات' : 'لقطة'}` : `${k} clip${k === 1 ? '' : 's'}`);
// the badge next to the name: the highest trophy (on your own page, a greyed one so you can open the list)
const trBadge = (u) => { const t = u.trophies; if (!t || !t.list) return ''; const got = t.list.filter((x) => x.got), top = got[got.length - 1]; if (!top && !u.isMe) return ''; const lv = top ? top.level : t.list[0].level; return `<button class="trb" id="trb" type="button" title="${e(top ? trN(lv) : lang === 'ar' ? 'الجوائز' : 'Trophies')}">${trIc(lv, !top, 24)}</button>`; };
function trList(u) {
  const t = u.trophies, ar = lang === 'ar', got = t.list.filter((x) => x.got), next = t.list.find((x) => !x.got), top = got[got.length - 1];
  const prev = top ? top.level : 0, pct = next ? Math.max(3, Math.round(((t.clips - prev) / (next.level - prev)) * 100)) : 100;
  const d = document.createElement('div'); d.className = 'dlg';
  d.innerHTML = `<div role="dialog" aria-modal="true" class="trm"><button class="x" type="button" aria-label="✕">✕</button>
    <div class="trm-h">${trIc(top ? top.level : t.list[0].level, !top, 72)}<div><b>${top ? e(trN(top.level)) : ar ? 'لا توجد جوائز' : 'No trophy yet'}</b><span>${ar ? `نشر ${trW(t.clips)}` : `${trW(t.clips)} posted`} · ${got.length}/${t.list.length}</span></div></div>
    ${next ? `<div class="trm-n"><div class="trm-b"><i style="width:${pct}%"></i></div><span>${ar ? `باقي ${trW(next.level - t.clips)} على <b>«${e(trN(next.level))}»</b>` : `${trW(next.level - t.clips)} left for <b>${e(trN(next.level))}</b>`}</span></div>` : `<div class="trm-n"><span>${ar ? 'جمع كل الجوائز!' : 'Every trophy earned!'}</span></div>`}
    <div class="trm-l">${t.list.map((x) => `<div class="trm-r ${x.got ? 'got' : ''}">${trIc(x.level, !x.got, 38)}<div><b>${e(trN(x.level))}</b><span>${ar ? `انشر ${trW(x.level)}` : `Post ${trW(x.level)}`}</span></div><em>${x.got ? '<i>✓</i>' : ar ? `باقي ${trW(x.level - t.clips)}` : `${trW(x.level - t.clips)} left`}</em></div>`).join('')}</div></div>`;
  document.body.appendChild(d);
  const close = () => d.remove(); $('.x', d).onclick = close; d.onclick = (ev) => { if (ev.target === d) close(); };
  document.addEventListener('keydown', function k(ev) { if (ev.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
}
// ---------- achievements on the profile (the same medals as in the app) ----------
const ACHN = Object.fromEntries(Object.entries(typeof ACH_META !== 'undefined' ? ACH_META : {}).map(([k, v]) => [k, [v[0], v[1]]])); // names from qb.js (generated from the app)
const TIERC = { bronze: '#d08a4e', silver: '#c3ccd8', gold: '#ffc93c', legend: '#b98aff' };
const achNm = (id) => (/^s\d{4}q\d$/.test(id) ? (lang === 'ar' ? 'الموسم ' : 'Season ') + ((Number(id.slice(1, 5)) - 2026) * 4 + Number(id.slice(6)) - 3) : (ACHN[id] || [id, id])[lang === 'ar' ? 0 : 1]);
const medal = (id, tier) => achMedal(id, tier, 44); // the round medal (same as the app)
function showcase(u) {
  const a = u.ach; if (!a) return '';
  const all = [...(a.list || []), ...(a.seasons || [])];
  const pick = ((a.showcase && a.showcase.ach) || []).map((id) => all.find((x) => x.id === id) || { id });
  const post = a.showcase && a.showcase.post;
  const rest = all.filter((x) => !pick.some((y) => y.id === x.id)).slice(0, 12);
  if (!pick.length && !post && !all.length) return '';
  return `<div class="shc">${pick.length || post ? `<div class="shc-top">${pick.map((x) => `<div class="shc-m">${medal(x.id, x.tier)}<b>${e(achNm(x.id))}</b></div>`).join('')}${post ? `<a class="shc-f" href="/p/${e(post.id)}">${post.thumb ? `<img src="${e(post.thumb)}" alt="" loading="lazy">` : ''}<span>★ ${lang === 'ar' ? 'لقطة مميزة' : 'Featured clip'}</span><b dir="auto">${e(post.title || '')}</b></a>` : ''}</div>` : ''}
    ${rest.length ? `<div class="shc-all"><em>${lang === 'ar' ? 'الإنجازات' : 'Achievements'} <i>${n(all.length)}</i></em>${rest.map((x) => `<span title="${e(achNm(x.id))}">${medal(x.id, x.tier)}</span>`).join('')}</div>` : ''}</div>`;
}
async function pageUser() {
  let r; try { r = await api('GET', '/api/s/u/' + encodeURIComponent(id)); } catch (x) { $m.innerHTML = `<div class="empty"><h1>${L('nf_u')}</h1></div>${promo()}`; return; }
  const u = r.user;
  if (u.blockedByMe) { $m.innerHTML = `<div class="ban"></div><div class="pi">${av(u)}<div class="nm"><h1>${nm(u)}</h1><span dir="ltr">@${e(u.handle)}</span></div></div><div class="blk"><b>${L('blocked_h')}</b><button class="cta" id="unb" type="button">${L('unblock')}</button></div>${promo()}`; $('#unb').onclick = async () => { await api('DELETE', `/api/s/users/${u.id}/block`).catch(() => {}); route(); }; return; }
  // no cover of their own: the site's night, and the moon over it is their picture
  const ban = !u.banner && u.avatar ? `<div class="ban face"><i><img src="${e(u.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.className='no'"></i></div>` : `<div class="ban" style="background-image:url('${u.banner ? e(u.banner) : '/m/night-wide.webp'}')"></div>`;
  const fb = followBtn(u.id, u.followed, (x) => { const f = $('#st-f'); if (f) f.textContent = n(x.followers); if (u.private) route(); }, u.requested);
  { const c = /^#[0-9a-f]{6}$/i.test(u.accent || '') ? u.accent : '#ffc93c', [r1, g1, b1] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); $m.style.setProperty('--pa', c); $m.style.setProperty('--pa-on', (r1 * 299 + g1 * 587 + b1 * 114) / 1000 > 120 ? '#120d02' : '#fff'); $m.classList.add('is-prof'); } // the player's colour marks their page
  $m.innerHTML = `${ban}<div class="pi">${av(u)}<div class="nm"><h1>${nm(u)}${trBadge(u)}${u.level ? `<button type="button" class="lvbb" id="lvbb" title="${e(L('lv_h').replace('{n}', u.level.level))}">${lvBadge(u.level.level, 30)}</button>` : ''}</h1><span dir="ltr">@${e(u.handle)}</span>${u.private ? `<span class="mtd">${L('pv_tag')}</span>` : ''}${u.mutedByMe ? `<span class="mtd">${L('muted')}</span>` : ''}${u.bio ? `<p dir="auto">${e(u.bio)}</p>` : ''}${Object.keys(u.gids || {}).length ? `<div class="gids">${Object.entries(u.gids).map(([k, v]) => GID[k] ? `<button type="button" class="gid" data-gid="${e(v)}" title="${GID[k]}"><small>${GID[k]}</small><span dir="ltr">${e(v)}</span></button>` : '').join('')}</div>` : ''}${Object.keys(u.links || {}).length ? `<div class="lks">${Object.entries(u.links).map(([k, v]) => (LK[k] ? `<a href="${e(v)}" target="_blank" rel="noopener nofollow">${LK[k]}</a>` : '')).join('')}</div>` : ''}</div>${u.isMe ? '' : fb.html}${me && !u.isMe ? `<span class="umw"><button class="umb" id="umb" type="button" title="${L('more')}">⋯</button><span class="um" id="um" hidden><button type="button" data-um="mute">${L(u.mutedByMe ? 'unmute' : 'mute')}</button><button type="button" class="red" data-um="block">${L('block')}</button></span></span>` : ''}</div>
    <div class="st">${u.locked ? '' : `<div><b>${n(u.posts)}</b><span>${L('clips')}</span></div>`}${u.followersLabel && !u.isMe ? `<div><b class="fl-lab" dir="auto">${e(u.followersLabel)}</b><span>${L('followers')}</span></div>` : u.followers === null ? '' : `<div><b id="st-f">${n(u.followers)}</b><span>${L('followers')}</span></div>`}${u.following === null ? '' : `<div><b>${n(u.following)}</b><span>${L('following2')}</span></div>`}${u.locked ? '' : `<div><b>${n(u.likes)}</b><span>${L('likes2')}</span></div><div><b>${n(u.views)}</b><span>${L('views2')}</span></div>`}</div>
    ${showcase(u)}
    ${u.isMe ? `<div class="ptabs"><button type="button" class="on" data-pt="c">${L('t_clips')}</button><button type="button" data-pt="s">${L('t_saved')}</button></div>` : ''}
    <div class="pgrid"><div class="grid" id="pgrid">${u.locked ? `<div class="empty"><h2>${L('pv_h')}</h2><p>${L(u.requested ? 'pv_s2' : 'pv_s')}</p></div>` : r.posts.map(tile).join('') || `<p class="empty">${L('no_clips')}</p>`}</div></div>${promo()}`;
  fb.bind($m);
  $$('[data-gid]').forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.gid); toast(L('gid_copied') + ' ' + b.dataset.gid); } catch (x) {} }));
  $$('[data-pt]').forEach((b) => (b.onclick = async () => { $$('[data-pt]').forEach((x) => x.classList.toggle('on', x === b)); const g = $('#pgrid'); if (b.dataset.pt === 'c') { g.innerHTML = r.posts.map(tile).join('') || `<p class="empty">${L('no_clips')}</p>`; return; } try { const x = await api('GET', '/api/s/me/saved'); g.innerHTML = x.posts.map(tile).join('') || `<p class="empty">${L('no_saved')}</p>`; } catch (y) { toast(L('e_net')); } }));
  if ($('#umb')) {
    $('#umb').onclick = (ev) => { ev.stopPropagation(); $('#um').hidden = !$('#um').hidden; };
    document.addEventListener('click', () => { const x = $('#um'); if (x) x.hidden = true; });
    $$('[data-um]').forEach((b) => (b.onclick = async () => {
      if (b.dataset.um === 'block' && !confirm(L('block_q'))) return;
      const k = b.dataset.um, on = k === 'block' ? true : !u.mutedByMe;
      try { await api(on ? 'POST' : 'DELETE', `/api/s/users/${u.id}/${k}`); route(); } catch (y) { toast(L('e_net')); }
    }));
  }
  const tb = $('#trb'); if (tb) tb.onclick = () => trList(u);
  const lb = $('#lvbb'); if (lb) lb.onclick = () => lvDlg(u.level);
}

function paintChrome() {
  const root = document.documentElement; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $$('[data-t]').forEach((x) => (x.textContent = L(x.dataset.t)));
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية';
  drawAcct();
}
document.addEventListener('click', (ev) => { const a = ev.target.closest('.ts[data-ts]'); if (!a) return; ev.preventDefault(); const fv = document.querySelector('.frame video'), v = fv || (EX.curR && EX.curR.querySelector('video')); if (v) { v.currentTime = Number(a.dataset.ts); v.play().catch(() => {}); if (EX.curR) EX.curR.classList.remove('paused'); if (fv) v.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
async function route() { if (kind === 'u') await pageUser(); else if (kind === 'p') await pagePost(); else if (kind === 't') await pageTag(); else if (kind === 'explore') await pageExplore(); }
// ---------- small windows: the level and the Pro mark ----------
function dlg(html, cls) {
  const d = document.createElement('div'); d.className = 'dlg';
  d.innerHTML = `<div role="dialog" aria-modal="true" class="trm ${cls || ''}"><button class="x" type="button" aria-label="✕">✕</button>${html}</div>`;
  document.body.appendChild(d);
  const close = () => { d.remove(); document.removeEventListener('keydown', k); }, k = (ev) => { if (ev.key === 'Escape') close(); };
  $('.x', d).onclick = close; d.onclick = (ev) => { if (ev.target === d) close(); }; document.addEventListener('keydown', k);
  return d;
}
const moTxt = (m) => { const k = Math.floor(m); return k < 1 ? L('mo_lt') : lang === 'ar' ? (k === 1 ? 'شهر' : k === 2 ? 'شهرين' : k <= 10 ? `${k} أشهر` : `${k} شهر`) : `${k} month${k > 1 ? 's' : ''}`; };
const moLbl = (m) => (m % 12 ? moTxt(m) : lang === 'ar' ? (m === 12 ? 'سنة' : m === 24 ? 'سنتين' : `${m / 12} سنوات`) : `${m / 12} year${m > 12 ? 's' : ''}`);
const dFmt = (t) => new Date(t).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function lvDlg(Lv) {
  const pct = Math.max(3, Math.min(100, Math.round(((Lv.xp - Lv.from) / Math.max(1, Lv.to - Lv.from)) * 100)));
  const ups = []; for (let l = (Math.floor(Lv.level / 10) + 1) * 10; l <= 999 && ups.length < 5; l += l < (Math.floor(Lv.level / 100) + 1) * 100 ? 10 : 100) ups.push(l);
  const row = (k, v) => `<div class="lvm-r"><span>${L('xp_' + k)}</span><b>+${v} ${L('pts')}</b></div>`;
  dlg(`<div class="trm-h">${lvBadge(Lv.level, 72, 'big')}<div><b>${L('lv_h').replace('{n}', Lv.level)}</b><span>${n(Lv.xp)} ${L('pts')}</span></div></div>
    ${Lv.level < 999 ? `<div class="trm-n"><div class="trm-b" style="--bc:${lvCol(Lv.level)}"><i style="width:${pct}%"></i></div><span>${e(L('lv_left').replace('{n}', n(Math.max(0, Lv.to - Lv.xp))).replace('{l}', Lv.level + 1))}</span></div>` : `<div class="trm-n"><span>${L('lv_top')}</span></div>`}
    ${ups.length ? `<h4>${L('lv_up')}</h4><div class="lvm-up">${ups.map((l) => `<span>${lvBadge(l, 38)}<em>${lang === 'ar' ? 'مستوى' : 'Lv'} ${l}</em></span>`).join('')}</div>` : ''}
    <h4>${L('lv_how')}</h4><div class="lvm-l">${row('post', 20)}${row('like', 2)}${row('comment', 3)}${row('react', 1)}${row('out', 1)}</div>`, 'lvm');
}
function proDlg(tier, since) {
  const i = Math.max(0, PRO_TIERS.findIndex((x) => x[0] === tier)), mo = proMonths(since), next = PRO_TIERS[i + 1];
  const pct = next && since ? Math.max(3, Math.min(100, Math.round(((mo - PRO_TIERS[i][1]) / (next[1] - PRO_TIERS[i][1])) * 100))) : 3;
  const col = (k) => PRO_COL[k][1];
  dlg(`<div class="trm-h"><span class="pgem pm60 t-${tier}">${proMark(tier)}</span><div><b>Qumrh Pro · <em style="color:${col(tier)};font-style:normal">${e(tierN(tier))}</em></b><span>${since ? e(L('pro_since').replace('{d}', dFmt(since)).replace('{m}', moTxt(mo))) : ''}</span></div></div>
    ${next ? `<div class="trm-n"><div class="trm-b" style="--bc:${col(next[0])}"><i style="width:${pct}%"></i></div><span>${since && mo < next[1] ? e(L('pro_next').replace('{m}', moTxt(next[1] - mo + 0.999)).replace('{t}', tierN(next[0]))) : e(tierN(next[0]))}</span></div>` : `<div class="trm-n"><span>${L('pro_top')}</span></div>`}
    <div class="trm-l">${PRO_TIERS.map(([k, m], j) => `<div class="trm-r pro ${j <= i ? 'got' : ''} ${j === i ? 'on' : ''}" style="--tc:${col(k)}"><span class="pgem pm34 t-${k}">${proMark(k)}</span><div><b>${e(tierN(k))}</b><span>${m ? e(L('pro_after').replace('{m}', moLbl(m))) : L('pro_day1')}</span></div><em>${j <= i ? '<i>✓</i>' : since ? e(L('pro_left').replace('{m}', moTxt(m - mo + 0.999))) : ''}</em></div>`).join('')}</div>
    ${me && me.pro ? '' : `<a class="cta pro-get" href="/#download">${L('pro_get')}</a>`}`, 'pmo');
}
document.addEventListener('click', (ev) => { const g = ev.target.closest && ev.target.closest('[data-pmk]'); if (!g) return; ev.preventDefault(); ev.stopPropagation(); proDlg(g.dataset.pmk, Number(g.dataset.ps) || 0); }, true);
document.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter') return; const g = ev.target.closest && ev.target.closest('[data-pmk]'); if (g) proDlg(g.dataset.pmk, Number(g.dataset.ps) || 0); });

// ---------- Explore: every clip as reels (scroll like TikTok, on a phone or a computer), or a grid; any game ----------
const IX = { reels: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="m10.5 9.5 4 2.5-4 2.5z" fill="currentColor"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H10l-4.5 3.5V16H4z"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5m0-5-5 5"/></svg>',
  snd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 14 6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 10 6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/></svg>' };
const EX = { game: '', mode: 'reels', games: null, muted: true, io: null, obs: null, busy: false, end: false, before: 0, posts: [], curR: null, raf: 0 };
async function pageExplore() {
  exStop();
  const qs = new URLSearchParams(location.search);
  EX.game = qs.get('g') || ''; EX.mode = qs.get('v') === 'reels' ? 'reels' : 'grid'; EX.tab = qs.get('v') === 'reels' ? 'reels' : EX.game || qs.get('v') === 'new' ? 'new' : 'top';
  document.title = `${EX.game || L('explore')} — Qumrh`;
  if (EX.mode === 'grid') return discover();
  $m.innerHTML = `<div class="exw m-${EX.mode} ${EX.game ? 'has-g' : ''} ${EX.games && !EX.games.length ? 'no-g' : ''}"><div class="exh2"><div class="exh2-t"><em>${L('explore')}</em><h1 dir="auto">${e(EX.game || L('explore'))}</h1></div>
      <div class="seg2" role="tablist">${EX.game ? '' : `<button type="button" data-v="top">${L('d_top')}</button>`}<button type="button" data-v="new">${L('d_new')}</button><button type="button" class="on" data-v="reels">${L('ex_reels')}</button></div></div>
    <div class="exgr" id="exgr"><span class="exg-l">…</span></div><div id="exb"></div></div>`;
  $$('[data-v]', $m).forEach((b) => (b.onclick = () => exGo(EX.game, b.dataset.v)));
  exGames(); exBody(); scrollTo(0, 0);
}
// one row of controls, then the clips
async function discover() {
  const g = EX.game, m = EX.tab, seg = (k, t) => `<button type="button" role="tab" aria-selected="${m === k}" class="${m === k ? 'on' : ''}" data-m="${k}">${t}</button>`;
  const big = m === 'top' && !g;
  $m.innerHTML = `${big ? `<section class="xp" id="xp"><h1 class="word">${e(L('explore'))}</h1><canvas id="xg" aria-hidden="true"></canvas><div class="xp-b" id="xpb"></div></section>` : ''}<div class="xh ${big ? 'mid' : ''}">${big ? '' : `<h1 class="h1" dir="auto">${e(g || L('explore'))}</h1>`}<div class="seg2" role="tablist">${g ? '' : seg('top', L('d_top'))}${seg('new', L('d_new'))}${seg('reels', L('ex_reels'))}</div></div><div class="gchips" id="gchips"></div><div id="exb"></div>`;
  $$('[data-m]', $m).forEach((b) => (b.onclick = () => exGo(g, b.dataset.m))); scrollTo(0, 0);
  (async () => { if (!EX.games) try { EX.games = (await api('GET', '/api/s/games')).games || []; } catch (x) { EX.games = null; } const c = $('#gchips'); if (!c) return; if (!(EX.games || []).length) return c.remove();
    c.innerHTML = [{ name: '' }, ...EX.games].map((x) => `<button type="button" class="${x.name === g ? 'on' : ''}" aria-pressed="${x.name === g}" data-g="${e(x.name)}"><bdi>${e(x.name || L('ex_allg'))}</bdi></button>`).join(''); $$('[data-g]', c).forEach((b) => (b.onclick = () => exGo(b.dataset.g, '')));
    const on = $('.on', c); if (on && c.scrollWidth > c.clientWidth) { const a = c.getBoundingClientRect(), o = on.getBoundingClientRect(); c.scrollLeft += o.left + o.width / 2 - a.left - a.width / 2; } })();
  if (m === 'top') { let r = {}; try { r = await api('GET', '/api/s/explore'); } catch (x) {} const b = $('#exb'); if (!b) return; const l = (r.posts || []).filter((p) => p.thumb); if (l.length >= 3) { planet(l); b.innerHTML = `<div class="grid lead" id="exg">${l.map(tile).join('')}</div>`; return; } await exBody(); planet(EX.posts.filter((p) => p.thumb)); return; } // a quiet week: the newest instead
  exBody();
}
// the planet: every screen on it is a clip people posted. With none yet it is dark, and one screen is lit: the first one could be yours
async function planet(posts) {
  const cv = $('#xg'), sec = $('#xp'), foot = $('#xpb'); if (!cv) return; const N = posts.length, none = !N, few = N > 0 && N < 24, tip = few ? 'xp_few' : 'xp_tip';
  sec.classList.toggle('none', none); $m.classList.toggle('xp-0', none);
  foot.innerHTML = none ? `<h2>${L('xp_0')}</h2><p>${L('xp_0p')}</p><a class="cta" href="/#download">${L('dl')}</a>` : `<p class="xp-t" id="xpt" dir="auto">${L(tip)}</p>`;
  const cls = document.documentElement.classList, still = () => cls.contains('lite');
  const plain = () => { const i = new Image(); i.src = `/m/planet-${none ? 'one' : 'all'}.webp`; i.alt = ''; i.className = 'xp-i'; cv.replaceWith(i); };
  if (still() || !window.WebGL2RenderingContext) return plain();
  // one sheet with all the pictures; the fewer they are, the larger (and sharper) each one
  const [GX, GY, W] = N === 1 ? [1, 1, 768] : few && N < 5 ? [2, 2, 512] : few && N < 10 ? [3, 3, 352] : [8, 6, 224], H = W * 9 / 16, ALL = GX * GY;
  const A = document.createElement('canvas'); A.width = W * GX; A.height = H * GY; const c = A.getContext('2d');
  const cell = (k) => [(k % GX) * W, Math.floor(k / GX) * H];
  for (let k = 0; k < ALL; k++) { const [x, y] = cell(k); c.fillStyle = '#ffc93c'; c.fillRect(x, y, W, H); c.fillStyle = '#17120a'; c.beginPath(); for (const d of [-26, 0]) { c.moveTo(x + W / 2 + d, y + H / 2); c.lineTo(x + W / 2 + d + 25, y + H / 2 - 17); c.lineTo(x + W / 2 + d + 25, y + H / 2 + 17); c.closePath(); } c.fill(); }
  const use = posts.slice(0, 24);
  await Promise.all(use.map((p, i) => new Promise((ok) => { const im = new Image(); if (/^https?:/.test(p.thumb) && !p.thumb.startsWith(location.origin)) im.crossOrigin = 'anonymous'; im.onload = () => { const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; for (let k = i; k < ALL; k += use.length) { const [x, y] = cell(k); c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.drawImage(im, x + (W - w) / 2, y + (H - h) / 2, w, h); c.restore(); } ok(); }; im.onerror = ok; im.src = p.thumb; setTimeout(ok, 6000); })));
  try {
    const mod = await import('/w/globe.js?v=4'); if (!document.contains(cv)) return;
    const g = await mod.globe(cv, A, { cells: ALL, grid: [GX, GY], still: cls.contains('calm'), pick: none ? null : (k) => { const p = use[k % use.length]; if (p) location.href = '/p/' + encodeURIComponent(p.id); }, over: none ? null : (k) => { const t = $('#xpt'), p = k >= 0 && use[k % use.length]; if (t) t.textContent = p ? p.title || p.game || L(tip) : L(tip); }, lit: few ? N : 0 });
    if (!g) return plain(); g.set(none ? 0 : few ? 0.5 : 1); new IntersectionObserver((es) => es.forEach((x) => g.show(x.isIntersecting && document.contains(cv)))).observe(cv);
  } catch (x) { if (document.contains(cv)) plain(); }
}
function exGo(game, mode) {
  const qs = new URLSearchParams(); if (game) qs.set('g', game); if (mode === 'reels' || (mode === 'new' && !game)) qs.set('v', mode);
  history.pushState(null, '', '/explore' + (qs.toString() ? '?' + qs : '')); exStop(); pageExplore();
}
addEventListener('popstate', () => { if (kind === 'explore') { exStop(); pageExplore(); } });
async function exGames() {
  const box = $('#exgr'); if (!box) return;
  try { if (!EX.games) EX.games = (await api('GET', '/api/s/games')).games || []; } catch (x) { EX.games = EX.games || []; }
  const card = (g) => `<button type="button" class="exg ${EX.game === g.name ? 'on' : ''}" data-g="${e(g.name)}" title="${e(g.name)}"><span class="exg-c ${g.logo ? 'lg' : ''}" style="${g.c1 ? `background:linear-gradient(135deg,${e(g.c1)},${e(g.c2 || g.c1)})` : ''}">${g.cover ? `<img src="${e(g.cover)}" alt="" loading="lazy" onerror="this.remove()">` : `<b>${e(g.text || g.name)}</b>`}</span><span class="exg-n" dir="auto">${e(g.name)}</span><small>${n(g.posts)}</small></button>`;
  box.innerHTML = `<button type="button" class="exg all ${EX.game ? '' : 'on'}" data-g=""><span class="exg-c"><svg viewBox="0 0 256 256"><path d="M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z" fill="currentColor" fill-rule="evenodd"/></svg></span><span class="exg-n">${L('ex_allg')}</span></button>${EX.games.map(card).join('')}`;
  $$('[data-g]', box).forEach((b) => (b.onclick = () => exGo(b.dataset.g, '')));
  const on = $('.exg.on', box); if (on && box.scrollWidth > box.clientWidth) { const b = box.getBoundingClientRect(), o = on.getBoundingClientRect(); box.scrollLeft += o.left + o.width / 2 - b.left - b.width / 2; }
  const w = $('.exw'); if (w) w.classList.toggle('no-g', !EX.games.length);
}
function exStop() { if (EX.io) EX.io.disconnect(); if (EX.obs) EX.obs.disconnect(); EX.io = EX.obs = null; cancelAnimationFrame(EX.raf); EX.raf = 0; EX.curR = null; $$('.reel video').forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); }); }
async function exPage() {
  if (EX.busy || EX.end) return []; EX.busy = true;
  try {
    const q = new URLSearchParams({ tab: 'all' }); if (EX.game) q.set('game', EX.game); if (EX.before) q.set('before', EX.before);
    const r = await api('GET', '/api/s/feed?' + q); const list = (r.posts || []).filter((p) => !EX.posts.some((x) => x.id === p.id));
    if (!(r.posts || []).length) EX.end = true; else EX.before = Math.min(...r.posts.map((p) => p.created));
    EX.posts.push(...list); return list;
  } catch (x) { toast(L('e_net')); return []; } finally { EX.busy = false; }
}
async function exBody() {
  const b = $('#exb'); if (!b) return; EX.posts = []; EX.before = 0; EX.end = false;
  if (EX.mode === 'grid') {
    b.innerHTML = `<div class="pgrid"><div class="grid" id="exg"></div><div class="exsent" id="exsent"><span class="spin"></span></div></div>`;
    const more = async () => { const l = await exPage(); const g = $('#exg'); if (!g) return; g.insertAdjacentHTML('beforeend', l.map(tile).join('')); if (EX.end) { $('#exsent').innerHTML = EX.posts.length ? '' : `<p class="empty">${L('ex_none2')}</p>`; } };
    await more();
    EX.obs = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) more(); }, { rootMargin: '600px' }); EX.obs.observe($('#exsent'));
    return;
  }
  b.innerHTML = `<div class="reels-w" id="reels-w"><div class="reels" id="reels" tabindex="0"></div><aside class="rl-cm" id="rl-cm" hidden aria-label="${e(L('comments'))}"></aside><div class="rl-nav"><button type="button" id="rl-up" aria-label="↑">${IX.up}</button><button type="button" id="rl-dn" aria-label="↓">${IX.down}</button></div></div>`;
  const box = $('#reels'), wrap = $('#reels-w'), pane = $('#rl-cm');
  const reel = (p) => `<section class="reel" data-id="${e(p.id)}"><div class="rl-bg" style="${p.thumb ? `background-image:url('${e(p.thumb)}')` : ''}"></div>
    <video playsinline loop preload="none" poster="${e(p.thumb || '')}" data-src="${e(p.video)}" ${EX.muted ? 'muted' : ''}></video>
    <div class="rl-ov"><a class="rl-who" href="/u/${encodeURIComponent(p.user.handle)}">${av(p.user)}<b>${nm(p.user)}</b></a>${p.title ? `<p dir="auto">${tagL(e(p.title))}</p>` : ''}${p.game ? `<button type="button" class="rl-game" data-rg="${e(p.game)}">${I.pad}<bdi>${e(p.game)}</bdi></button>` : ''}</div>
    <div class="rl-act"><button type="button" class="rl-b rl-like ${p.liked ? 'on' : ''}" data-like="${e(p.id)}">${I.heart}<span>${n(p.likes)}</span></button><button type="button" class="rl-b rl-cmb" data-cm="${e(p.id)}" aria-label="${e(L('comments'))}">${IX.chat}<span>${n(p.comments)}</span></button><button type="button" class="rl-b" data-cp="${e(p.id)}" aria-label="${e(L('share'))}" title="${e(L('share'))}">${I.link}<span>${L('share')}</span></button><button type="button" class="rl-b rl-snd" data-snd aria-label="${e(L('ex_sound'))}" title="${e(L('ex_sound'))}">${EX.muted ? IX.mute : IX.snd}<span>${L('ex_sound')}</span></button></div>
    <div class="rl-pause">${IX.reels}</div>
    <div class="rl-sk" data-sk dir="ltr"><div class="rl-tr"><i></i></div><span class="rl-tm"></span></div></section>`;
  const add = (l) => { box.insertAdjacentHTML('beforeend', l.map(reel).join('')); $$('.reel:not([data-b])', box).forEach((r) => { r.dataset.b = 1; EX.io.observe(r); }); };
  const seen = new Set();
  const play = (r) => {
    const v = $('video', r); if (!v) return; if (!v.src) v.src = v.dataset.src; v.muted = EX.muted;
    EX.curR = r; r.classList.remove('paused'); if (!pane.hidden && CM.id !== r.dataset.id) cmLoad(r.dataset.id);
    v.play().catch(() => { v.muted = true; EX.muted = true; paintSnd(); v.play().catch(() => {}); });
    const nx = r.nextElementSibling; if (nx) { const nv = $('video', nx); if (nv && !nv.src) { nv.preload = 'metadata'; nv.src = nv.dataset.src; } }
    if (!seen.has(r.dataset.id)) { seen.add(r.dataset.id); setTimeout(() => { if (!v.paused) api('POST', `/api/s/posts/${r.dataset.id}/view`).catch(() => {}); }, 2000); }
    if (!nx || !nx.nextElementSibling || !nx.nextElementSibling.nextElementSibling) exPage().then((l) => { if (l.length) add(l); });
  };
  EX.io = new IntersectionObserver((en) => { for (const x of en) { const v = $('video', x.target); if (x.isIntersecting && x.intersectionRatio > 0.6) play(x.target); else if (v) v.pause(); } }, { root: box, threshold: [0, 0.6, 1] });
  const paintSnd = () => $$('[data-snd]', box).forEach((s) => (s.innerHTML = `${EX.muted ? IX.mute : IX.snd}<span>${L('ex_sound')}</span>`));
  box.onclick = (ev) => {
    const t = ev.target;
    const sn = t.closest('[data-snd]'); if (sn) { EX.muted = !EX.muted; $$('video', box).forEach((v) => (v.muted = EX.muted)); paintSnd(); return; }
    const lk = t.closest('[data-like]'); if (lk) { needMe(async () => { const on = !lk.classList.contains('on'); lk.classList.toggle('on', on); try { const x = await api(on ? 'POST' : 'DELETE', `/api/s/posts/${lk.dataset.like}/like`); $('span', lk).textContent = n(x.likes); } catch (y) { lk.classList.toggle('on', !on); toast(L('e_net')); } }); return; }
    if (t.closest('[data-sk]')) return;
    const cb = t.closest('[data-cm]'); if (cb) { if (!pane.hidden && CM.id === cb.dataset.cm) cmClose(); else cmOpen(cb.dataset.cm); return; }
    const cp = t.closest('[data-cp]'); if (cp) { const u = location.origin + '/p/' + cp.dataset.cp; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast(L('copied')), () => prompt('', u)); return; }
    const gm = t.closest('[data-rg]'); if (gm) { exGo(gm.dataset.rg, 'reels'); return; }
    if (t.closest('a,button')) return;
    const r = t.closest('.reel'); const v = r && $('video', r); if (!v) return;
    if (v.paused) { v.play().catch(() => {}); r.classList.remove('paused'); } else { v.pause(); r.classList.add('paused'); }
  };
  const step = (d) => { const h = box.clientHeight; box.scrollBy({ top: d * h, behavior: 'smooth' }); };
  $('#rl-up').onclick = () => step(-1); $('#rl-dn').onclick = () => step(1);
  box.onkeydown = (ev) => { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); const v = EX.curR && $('video', EX.curR); if (v && isFinite(v.duration)) v.currentTime = Math.max(0, Math.min(v.duration - 0.05, v.currentTime + (ev.key === 'ArrowRight' ? 5 : -5))); return; }
    if (ev.key === 'Escape' && !pane.hidden) { cmClose(); return; }
    if (ev.key === 'ArrowDown' || ev.key === 'j' || ev.key === 'PageDown') { ev.preventDefault(); step(1); } else if (ev.key === 'ArrowUp' || ev.key === 'k' || ev.key === 'PageUp') { ev.preventDefault(); step(-1); } else if (ev.key === ' ') { ev.preventDefault(); const r = [...$$('.reel', box)].find((x) => Math.abs(x.offsetTop - box.scrollTop) < 4); const v = r && $('video', r); if (v) { if (v.paused) v.play().catch(() => {}); else v.pause(); r.classList.toggle('paused', v.paused); } } };
  // ---- seek bar: drag or click anywhere on it; the line moves smoothly while the clip plays ----
  const tmTxt = (v) => `${dur(v.currentTime)} / ${dur(v.duration)}`;
  const paintSk = (r) => { const v = $('video', r), sk = $('[data-sk]', r); if (!v || !sk) return; const d = v.duration; $('i', sk).style.transform = `scaleX(${isFinite(d) && d > 0 ? Math.min(1, v.currentTime / d) : 0})`; if (sk.classList.contains('drag') || sk.matches(':hover')) $('.rl-tm', sk).textContent = isFinite(d) ? tmTxt(v) : ''; };
  let lp = 0; const slow = document.documentElement.classList.contains('lite'), tick = (t) => { if (EX.curR && (!slow || t - lp > 400)) { lp = t; paintSk(EX.curR); } EX.raf = slow ? 0 : requestAnimationFrame(tick); };
  if (slow) { const each = setInterval(() => { if (!box.isConnected) return clearInterval(each); tick(performance.now()); }, 500); } // drawn on the processor: twice a second is enough
  cancelAnimationFrame(EX.raf); EX.raf = requestAnimationFrame(tick);
  // mouse/pen use pointer events; a finger uses touch events (so the page never takes the drag for a scroll)
  const skStart = (sk, x0, onMove, onEnd) => {
    const r = sk.closest('.reel'), v = $('video', r); if (!v) return false;
    if (!v.src) v.src = v.dataset.src;
    const at = (x) => { const k = sk.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - k.left) / k.width)); };
    const go = (x) => { const d = v.duration; if (!isFinite(d) || d <= 0) return; v.currentTime = Math.min(d - 0.05, at(x) * d); paintSk(r); };
    sk.classList.add('drag'); go(x0);
    const mv = (x) => go(x);
    const end = () => { sk.classList.remove('drag'); onEnd(); };
    onMove(mv, end); return true;
  };
  box.addEventListener('pointerdown', (ev) => {
    const sk = ev.target.closest('[data-sk]'); if (!sk || ev.button > 0 || ev.pointerType === 'touch') return;
    ev.preventDefault(); ev.stopPropagation();
    try { sk.setPointerCapture(ev.pointerId); } catch (x) {}
    let mvF, upF;
    skStart(sk, ev.clientX, (mv, end) => { mvF = (e2) => mv(e2.clientX); upF = () => { end(); }; sk.addEventListener('pointermove', mvF); sk.addEventListener('pointerup', upF); sk.addEventListener('pointercancel', upF); },
      () => { sk.removeEventListener('pointermove', mvF); sk.removeEventListener('pointerup', upF); sk.removeEventListener('pointercancel', upF); });
  });
  box.addEventListener('touchstart', (ev) => {
    const sk = ev.target.closest('[data-sk]'); if (!sk) return;
    ev.preventDefault(); const t0 = ev.changedTouches[0]; if (!t0) return; const tid = t0.identifier;
    let mvF, upF; const pick = (e2) => [...e2.changedTouches].find((t) => t.identifier === tid);
    skStart(sk, t0.clientX, (mv, end) => { mvF = (e2) => { const t = pick(e2); if (t) { e2.preventDefault(); mv(t.clientX); } }; upF = (e2) => { if (pick(e2)) end(); }; sk.addEventListener('touchmove', mvF, { passive: false }); sk.addEventListener('touchend', upF); sk.addEventListener('touchcancel', upF); },
      () => { sk.removeEventListener('touchmove', mvF); sk.removeEventListener('touchend', upF); sk.removeEventListener('touchcancel', upF); });
  }, { passive: false });
  // ---- comments beside the clip (like TikTok); the clip keeps playing, scrolling moves the panel to the next clip ----
  const CM = { id: '', list: [], replyTo: null, seq: 0 };
  const cntEl = (id) => $(`.reel[data-id="${CSS.escape(id)}"] [data-cm] span`, box);
  const cmPaint = () => {
    const tops = CM.list.filter((c) => !c.replyTo).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    $('#rlc-cs').innerHTML = tops.length ? tops.map((c) => cHtml(c) + CM.list.filter((x) => x.replyTo === c.id).map((x) => cHtml(x, true)).join('')).join('') : `<p class="nocs">${L('no_c')}</p>`;
    $('#rlc-n').textContent = n(CM.list.length); const s = cntEl(CM.id); if (s) s.textContent = n(CM.list.length);
  };
  const cmShell = (id) => {
    pane.innerHTML = `<div class="rlc-h"><b>${L('comments')} <span id="rlc-n"></span></b><a class="rlc-i" href="/p/${e(id)}" title="${e(L('ex_open'))}" aria-label="${e(L('ex_open'))}">${IX.open}</a><button type="button" class="rlc-i" id="rlc-x" aria-label="✕">${IX.x}</button></div>
      <div class="cs" id="rlc-cs"><p class="nocs"><span class="spin"></span></p></div>
      <div class="rlc-f">${me ? `<div class="rto" id="rlc-rto" hidden><span></span><button type="button" id="rlc-rx">✕</button></div><form class="cf" id="rlc-f">${av(me)}<input maxlength="500" placeholder="${e(L('c_ph'))}" dir="auto"><button type="submit">${L('send')}</button></form>` : `<button class="signin-c" id="rlc-si" type="button">${L('signin_c')}</button>`}</div>`;
    $('#rlc-x').onclick = cmClose;
    const si = $('#rlc-si'); if (si) si.onclick = () => signIn(() => { if (!pane.hidden) { const k = CM.id; CM.id = ''; cmLoad(k); } });
    const rx = $('#rlc-rx'); if (rx) rx.onclick = () => { CM.replyTo = null; $('#rlc-rto').hidden = true; };
    const f = $('#rlc-f'); if (f) f.onsubmit = async (ev) => {
      ev.preventDefault(); const i = $('input', f), body = i.value.trim(), pid = CM.id; if (!body || !pid) return;
      const bt = $('button', f); bt.disabled = true;
      try { const x = await api('POST', `/api/s/posts/${pid}/comments`, { body, replyTo: CM.replyTo }); if (CM.id !== pid) return; if (x.comment) CM.list.push({ ...x.comment, mine: true, canDelete: true }); i.value = ''; CM.replyTo = null; $('#rlc-rto').hidden = true; cmPaint(); const cs = $('#rlc-cs'); cs.scrollTop = cs.scrollHeight; }
      catch (x) { toast(x.message === 'slow down' ? L('slow') : x.message === 'duplicate' ? L('dup') : L('e_net')); } finally { bt.disabled = false; }
    };
  };
  pane.onclick = async (ev) => {
    const rp = ev.target.closest('[data-rp]'); if (rp) { CM.replyTo = rp.dataset.rp; const t = $('#rlc-rto'); if (t) { t.hidden = false; $('span', t).textContent = `${L('replying')} @${rp.dataset.h}`; $('#rlc-f input').focus(); } return; }
    const dl = ev.target.closest('[data-del]'); if (dl) { const gone = dl.dataset.del; try { await api('DELETE', '/api/s/comments/' + gone); CM.list = CM.list.filter((c) => c.id !== gone && c.replyTo !== gone); cmPaint(); } catch (x) { toast(L('e_net')); } }
  };
  pane.onkeydown = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); cmClose(); } };
  async function cmLoad(id) {
    CM.id = id; CM.list = []; CM.replyTo = null; const my = ++CM.seq; cmShell(id); $$('[data-cm]', box).forEach((x) => x.classList.toggle('on', x.dataset.cm === id));
    try { const r = await api('GET', '/api/s/posts/' + encodeURIComponent(id)); if (my !== CM.seq) return; CM.list = (r.comments || []).slice(); cmPaint(); }
    catch (x) { if (my === CM.seq) $('#rlc-cs').innerHTML = `<p class="nocs">${L('e_net')}</p>`; }
  }
  function cmOpen(id) {
    const r = $(`.reel[data-id="${CSS.escape(id)}"]`, box);
    pane.hidden = false; wrap.classList.add('cm-on'); $$('[data-cm]', box).forEach((x) => x.classList.toggle('on', x.dataset.cm === id));
    if (CM.id !== id || !$('#rlc-cs', pane)) cmLoad(id);
    if (r && r !== EX.curR) r.scrollIntoView({ block: 'start' });
  }
  function cmClose() { pane.hidden = true; wrap.classList.remove('cm-on'); CM.id = ''; CM.seq++; $$('[data-cm].on', box).forEach((x) => x.classList.remove('on')); box.focus({ preventScroll: true }); }
  const first = await exPage();
  if (!first.length) { b.innerHTML = `<p class="empty">${L('ex_none2')}</p>`; return; }
  add(first); box.focus({ preventScroll: true });
}
async function pageTag() {
  let tag = ''; try { tag = decodeURIComponent(rawId || '').replace(/^#/, ''); } catch (x) {}
  document.title = `#${tag} — Qumrh`;
  $m.innerHTML = `<div class="tgh"><span>#</span><div><em>${L('hashtag')}</em><h1 dir="auto">#${e(tag)}</h1><small id="tgn"></small></div></div><div class="pgrid"><div class="grid" id="tgg"><p class="empty">…</p></div></div>${promo()}`;
  try { const r = await api('GET', '/api/s/tags/' + encodeURIComponent(tag)); if (r.total) $('#tgn').textContent = L('tag_n').replace('{n}', n(r.total)); $('#tgg').innerHTML = r.posts.map(tile).join('') || `<div class="empty"><b>${L('tag_none')}</b><a class="cta" href="/explore">${L('m_ex')}</a></div>`; }
  catch (x) { $('#tgg').innerHTML = `<div class="empty"><b>${L('tag_none')}</b><a class="cta" href="/explore">${L('m_ex')}</a></div>`; }
}
$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('lang', lang); } catch (x) {} paintChrome(); window.__langDone = route(); };
(async () => {
  paintChrome(); await loadMe(); drawAcct(); await route();
  if (me && me.activate) { let k = ''; try { k = sessionStorage.getItem('actq'); sessionStorage.setItem('actq', '1'); } catch (x) {} if (!k) activate(); }
})();

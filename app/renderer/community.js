// Rewynd community: a feed of clips from people you follow and everyone, profiles, likes and comments.
// Sign in with Google or Discord (opens in the browser). All data goes through the main process (cm:* calls).
const CM = { me: null, tab: 'all', feed: [], profile: null, busy: false, ready: false, signing: false, view: 'feed' };
const cmT = (k) => t('cm_' + k);
const ago = (ms) => {
  const s = Math.max(1, Math.round((Date.now() - ms) / 1000)), ar = S.settings.language !== 'en';
  const u = s < 60 ? [s, ar ? 'ث' : 's'] : s < 3600 ? [Math.floor(s / 60), ar ? 'د' : 'm'] : s < 86400 ? [Math.floor(s / 3600), ar ? 'س' : 'h'] : s < 604800 ? [Math.floor(s / 86400), ar ? 'ي' : 'd'] : null;
  return u ? u[0] + u[1] : new Date(ms).toLocaleDateString(ar ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' });
};
const nfmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n || 0));
const initials = (n) => String(n || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
function avatarHtml(u, size = 40) {
  const st = `--sz:${size}px`;
  return u && u.avatar ? `<span class="cm-av" style="${st}"><img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer"></span>`
    : `<span class="cm-av ph" style="${st}"><b>${esc(initials(u && (u.name || u.handle)))}</b></span>`;
}
const ICO = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.5 1.1 4.8 2.8C13.3 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.6 3.8c-.4.3-.9 0-.9-.4V16A2.5 2.5 0 0 1 4 13.5z"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  pad: '<svg viewBox="0 0 24 24"><path d="M7 7h10a5 5 0 0 1 4.9 6l-.7 3.6a2.7 2.7 0 0 1-4.7 1.2L15 16H9l-1.5 1.8a2.7 2.7 0 0 1-4.7-1.2L2.1 13A5 5 0 0 1 7 7z"/><path d="M7.5 10v4M5.5 12h4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.8 3.3-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.7H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.7 14a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7l3.6 2.8C6.6 7.3 9.1 5.4 12 5.4z"/></svg>',
  discord: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.6 5.3A17 17 0 0 0 15.4 4l-.5 1.1a15.6 15.6 0 0 0-5.8 0L8.6 4a17 17 0 0 0-4.2 1.3C1.7 9.3 1 13.2 1.3 17a17 17 0 0 0 5.2 2.6l1.1-1.8c-.6-.2-1.2-.5-1.8-.9l.4-.3a12.1 12.1 0 0 0 11.6 0l.4.3c-.6.4-1.2.7-1.8.9l1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.4-.7-8.3-3.1-11.7zM8.7 14.7c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2zm6.6 0c-1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2z"/></svg>',
};

async function cmLoadMe() {
  if (!(await call('cm:signedIn'))) { CM.me = null; return null; }
  try { const r = await call('cm:api', 'GET', '/api/s/me'); CM.me = r.me; CM.usedGB = r.usedGB; CM.capGB = r.capGB; } catch { CM.me = null; }
  return CM.me;
}

async function renderCommunity() {
  const root = $('#view-community');
  if (!CM.ready) { root.innerHTML = `<div class="cm-load"><div class="spin"></div></div>`; await cmLoadMe(); CM.ready = true; }
  if (!CM.me) return cmSignIn(root);
  if (CM.view === 'profile' && CM.profileHandle) return cmProfile(CM.profileHandle);
  root.innerHTML = `
    <div class="cm">
      <div class="cm-main">
        <div class="cm-head"><h1>${cmT('title')}</h1>
          <div class="cm-tabs" role="tablist">${['all', 'following', 'top'].map((k) => `<button class="${CM.tab === k ? 'on' : ''}" data-cmtab="${k}">${cmT('tab_' + k)}</button>`).join('')}</div>
          <button class="btn brass cm-post" id="cm-new">${ICO.plus}<span>${cmT('post')}</span></button></div>
        <div class="cm-feed" id="cm-feed"><div class="cm-load"><div class="spin"></div></div></div>
      </div>
      <aside class="cm-side">
        <div class="cm-me" data-prof="${esc(CM.me.handle)}">
          <div class="cm-me-ban" style="${cmBanStyle(CM.me)}"></div>
          ${avatarHtml(CM.me, 56)}<div class="cm-me-tx"><b>${esc(CM.me.name)}</b><span><bdi dir="ltr">@${esc(CM.me.handle)}</bdi></span></div>
          <button class="btn sm" data-prof="${esc(CM.me.handle)}">${cmT('my_profile')}</button>
        </div>
        <div class="cm-box"><h3>${cmT('who')}</h3><div id="cm-sugg"><div class="cm-load sm"><div class="spin"></div></div></div></div>
        <div class="cm-note">${cmT('storage_note')}</div>
      </aside>
    </div>`;
  $$('[data-cmtab]', root).forEach((b) => (b.onclick = () => { CM.tab = b.dataset.cmtab; renderCommunity(); }));
  $('#cm-new', root).onclick = () => cmPickClip();
  cmBindProfLinks(root);
  cmLoadFeed();
  call('cm:api', 'GET', '/api/s/suggest').then((r) => {
    const el = $('#cm-sugg'); if (!el) return;
    el.innerHTML = r.users.length ? r.users.map((u) => `<div class="cm-sg" data-prof="${esc(u.handle)}">${avatarHtml(u, 36)}<div><b>${esc(u.name)}</b><span><bdi dir="ltr">@${esc(u.handle)}</bdi></span></div><button class="btn sm cm-follow" data-follow="${esc(u.id)}">${cmT('follow')}</button></div>`).join('') : `<p class="muted sm">${cmT('no_sugg')}</p>`;
    cmBindProfLinks(el); cmBindFollow(el);
  }).catch(() => {});
}

function cmBanStyle(u) {
  if (u.banner) return `background-image:url('${esc(u.banner)}')`;
  const a = /^#[0-9a-f]{6}$/i.test(u.accent || '') ? u.accent : 'var(--gold)';
  return `background:radial-gradient(120% 140% at 0% 0%, ${a} 0%, transparent 55%), radial-gradient(90% 120% at 100% 100%, ${a}55 0%, transparent 60%), var(--surface-3)`;
}

async function cmLoadFeed(more) {
  const el = $('#cm-feed'); if (!el || CM.busy) return; CM.busy = true;
  try {
    const before = more && CM.feed.length ? CM.feed[CM.feed.length - 1].created : '';
    const r = await call('cm:api', 'GET', `/api/s/feed?tab=${CM.tab}${before ? '&before=' + before : ''}`);
    CM.feed = more ? CM.feed.concat(r.posts) : r.posts;
    if (!CM.feed.length) el.innerHTML = `<div class="cm-empty"><div class="cm-empty-ic">${ICO.play}</div><h3>${cmT(CM.tab === 'following' ? 'empty_following' : 'empty_all')}</h3><p>${cmT('empty_d')}</p><button class="btn brass" id="cm-new2">${ICO.plus} ${cmT('post_first')}</button></div>`;
    else el.innerHTML = CM.feed.map(cmPostHtml).join('') + (r.posts.length >= 20 && CM.tab !== 'top' ? `<button class="btn cm-more" id="cm-more">${cmT('more')}</button>` : '');
    if ($('#cm-new2')) $('#cm-new2').onclick = () => cmPickClip();
    if ($('#cm-more')) $('#cm-more').onclick = () => cmLoadFeed(true);
    cmBindPosts(el);
  } catch (e) { el.innerHTML = `<div class="cm-empty"><h3>${cmT('offline')}</h3><p>${esc(friendly(e.message))}</p><button class="btn" id="cm-retry">${t('retry') || 'Retry'}</button></div>`; $('#cm-retry').onclick = () => cmLoadFeed(); }
  CM.busy = false;
}

function cmPostHtml(p) {
  return `<article class="cm-card" data-post="${p.id}">
    <header class="cm-ph"><span data-prof="${esc(p.user.handle)}">${avatarHtml(p.user, 40)}</span>
      <div class="cm-who"><b data-prof="${esc(p.user.handle)}">${esc(p.user.name)}</b><span><i data-prof="${esc(p.user.handle)}"><bdi dir="ltr">@${esc(p.user.handle)}</bdi></i> · ${ago(p.created)}</span></div>
      ${p.game ? `<span class="cm-game">${ICO.pad}${esc(p.game)}</span>` : ''}
      ${CM.me && p.user.id === CM.me.id ? `<button class="cm-x" data-del="${p.id}" title="${cmT('delete')}">${icon('i-trash')}</button>` : ''}</header>
    ${p.title ? `<p class="cm-title" dir="auto">${esc(p.title)}</p>` : ''}
    <div class="cm-vid" data-play="${p.id}" style="aspect-ratio:${p.w || 16}/${p.h || 9}">
      ${p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy">` : ''}<button class="cm-pl" aria-label="play">${ICO.play}</button>${p.dur ? `<span class="cm-dur num">${fmtTime(p.dur)}</span>` : ''}</div>
    <footer class="cm-act">
      <button class="cm-a like ${p.liked ? 'on' : ''}" data-like="${p.id}">${ICO.heart}<span class="num">${nfmt(p.likes)}</span></button>
      <button class="cm-a" data-open="${p.id}">${ICO.chat}<span class="num">${nfmt(p.comments)}</span></button>
      <span class="cm-a ro">${ICO.eye}<span class="num">${nfmt(p.views)}</span></span>
      <span class="grow"></span>
      <button class="cm-a" data-copy="${p.id}" title="${cmT('copy_link')}">${ICO.link}</button>
    </footer></article>`;
}

function cmBindProfLinks(el) { $$('[data-prof]', el).forEach((x) => (x.onclick = (e) => { if (e.target.closest('button') && !e.target.closest('button').dataset.prof) return; e.stopPropagation(); cmProfile(x.dataset.prof); })); }
function cmBindFollow(el) {
  $$('[data-follow]', el).forEach((b) => (b.onclick = async (e) => {
    e.stopPropagation(); const on = !b.classList.contains('on'); b.disabled = true;
    try { await call('cm:api', on ? 'POST' : 'DELETE', `/api/s/follow/${b.dataset.follow}`); b.classList.toggle('on', on); b.textContent = cmT(on ? 'following' : 'follow'); } catch (er) { flash(friendly(er.message)); }
    b.disabled = false;
  }));
}
function cmBindPosts(el) {
  cmBindProfLinks(el);
  $$('[data-play]', el).forEach((v) => (v.onclick = () => {
    const p = CM.feed.find((x) => x.id === v.dataset.play) || (CM.profile && CM.profile.posts.find((x) => x.id === v.dataset.play)); if (!p) return;
    $$('.cm-vid video').forEach((o) => { if (o.parentElement !== v) o.pause(); });
    v.innerHTML = `<video src="${esc(p.video)}" controls autoplay playsinline></video>`; v.classList.add('playing'); v.onclick = null;
    call('cm:api', 'POST', `/api/s/posts/${p.id}/view`).catch(() => {});
  }));
  $$('[data-like]', el).forEach((b) => (b.onclick = () => cmLike(b)));
  $$('[data-open]', el).forEach((b) => (b.onclick = () => cmOpenPost(b.dataset.open)));
  $$('[data-copy]', el).forEach((b) => (b.onclick = async () => { call('share:copyText', `${await call('cm:cloud')}/p/${b.dataset.copy}`); flash(t('copied')); }));
  $$('[data-del]', el).forEach((b) => (b.onclick = async () => {
    if (!(await confirmBox(cmT('delete_q')))) return;
    try { await call('cm:api', 'DELETE', `/api/s/posts/${b.dataset.del}`); b.closest('.cm-card').remove(); flash(cmT('deleted')); } catch (e) { flash(friendly(e.message)); }
  }));
}
async function cmLike(b) {
  const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.classList.remove('pop'); void b.offsetWidth; if (on) b.classList.add('pop');
  const n = $('.num', b); const cur = Number(b.dataset.n || n.textContent.replace(/\D/g, '')) || 0; n.textContent = nfmt(Math.max(0, cur + (on ? 1 : -1)));
  try { const r = await call('cm:api', on ? 'POST' : 'DELETE', `/api/s/posts/${b.dataset.like}/like`); n.textContent = nfmt(r.likes); b.dataset.n = r.likes;
    for (const list of [CM.feed, CM.profile && CM.profile.posts]) { const p = list && list.find((x) => x.id === b.dataset.like); if (p) { p.likes = r.likes; p.liked = on; } }
  } catch (e) { b.classList.toggle('on', !on); flash(friendly(e.message)); }
}
async function confirmBox(q) {
  return new Promise((res) => {
    const m = modal(`<div class="cm-confirm"><p>${esc(q)}</p><div class="row"><span class="grow"></span><button class="btn ghost" data-n>${t('cancel')}</button><button class="btn red" data-y>${cmT('delete')}</button></div></div>`, { small: true, onClose: () => res(false) });
    $('[data-n]', m.el).onclick = () => { m.close(); }; $('[data-y]', m.el).onclick = () => { res(true); m.close(); };
  });
}

// ---------- one post with its comments ----------
async function cmOpenPost(id) {
  const m = modal(`<div class="cm-pv"><div class="cm-load"><div class="spin"></div></div></div>`, { paper: false });
  m.el.classList.add('cm-modal');
  try {
    const r = await call('cm:api', 'GET', `/api/s/posts/${id}`); const p = r.post;
    m.el.querySelector('.cm-pv').innerHTML = `
      <div class="cm-pv-v"><video src="${esc(p.video)}" controls autoplay playsinline poster="${esc(p.thumb)}"></video></div>
      <div class="cm-pv-s">
        <header class="cm-ph" data-prof="${esc(p.user.handle)}">${avatarHtml(p.user, 40)}<div class="cm-who"><b>${esc(p.user.name)}</b><span><bdi dir="ltr">@${esc(p.user.handle)}</bdi> · ${ago(p.created)}</span></div></header>
        ${p.title ? `<p class="cm-title" dir="auto">${esc(p.title)}</p>` : ''}${p.game ? `<span class="cm-game">${ICO.pad}${esc(p.game)}</span>` : ''}
        <div class="cm-act"><button class="cm-a like ${p.liked ? 'on' : ''}" data-like="${p.id}">${ICO.heart}<span class="num">${nfmt(p.likes)}</span></button><span class="cm-a ro">${ICO.eye}<span class="num">${nfmt(p.views)}</span></span><span class="grow"></span><button class="cm-a" data-copy="${p.id}">${ICO.link}</button></div>
        <div class="cm-cs" id="cm-cs">${r.comments.map(cmCommentHtml).join('') || `<p class="cm-nocs">${cmT('no_comments')}</p>`}</div>
        <form class="cm-cf" id="cm-cf">${avatarHtml(CM.me, 32)}<input type="text" maxlength="500" placeholder="${cmT('comment_ph')}" dir="auto"><button class="btn brass sm" type="submit">${cmT('send')}</button></form>
      </div>`;
    call('cm:api', 'POST', `/api/s/posts/${p.id}/view`).catch(() => {});
    const el = m.el;
    $$('[data-like]', el).forEach((b) => (b.onclick = () => cmLike(b)));
    $$('[data-copy]', el).forEach((b) => (b.onclick = async () => { call('share:copyText', `${await call('cm:cloud')}/p/${p.id}`); flash(t('copied')); }));
    $$('[data-prof]', el).forEach((x) => (x.onclick = () => { m.close(); cmProfile(x.dataset.prof); }));
    const bindDel = () => $$('[data-cdel]', el).forEach((b) => (b.onclick = async () => { try { await call('cm:api', 'DELETE', `/api/s/comments/${b.dataset.cdel}`); b.closest('.cm-c').remove(); } catch (e) { flash(friendly(e.message)); } }));
    bindDel();
    $('#cm-cf', el).onsubmit = async (e) => {
      e.preventDefault(); const inp = $('input', e.target); const body = inp.value.trim(); if (!body) return; inp.disabled = true;
      try { const c = (await call('cm:api', 'POST', `/api/s/posts/${p.id}/comments`, { body })).comment; const cs = $('#cm-cs', el); $('.cm-nocs', cs)?.remove(); cs.insertAdjacentHTML('beforeend', cmCommentHtml(c)); cs.scrollTop = cs.scrollHeight; inp.value = ''; bindDel();
        const f = CM.feed.find((x) => x.id === p.id); if (f) f.comments++; } catch (er) { flash(friendly(er.message)); }
      inp.disabled = false; inp.focus();
    };
  } catch (e) { m.el.querySelector('.cm-pv').innerHTML = `<div class="cm-empty"><h3>${cmT('gone')}</h3></div>`; }
}
const cmCommentHtml = (c) => `<div class="cm-c">${avatarHtml(c.user, 32)}<div class="cm-cb"><div><b>${esc(c.user.name)}</b> <span><bdi dir="ltr">@${esc(c.user.handle)}</bdi> · ${ago(c.created)}</span></div><p dir="auto">${esc(c.body)}</p></div>${c.mine ? `<button class="cm-x" data-cdel="${c.id}">${icon('i-trash')}</button>` : ''}</div>`;

// ---------- profile ----------
async function cmProfile(handle) {
  if (S.view !== 'community') { CM.view = 'profile'; CM.profileHandle = handle; return go('community'); }
  CM.view = 'profile'; CM.profileHandle = handle;
  const root = $('#view-community');
  root.innerHTML = `<div class="cm-load"><div class="spin"></div></div>`;
  let r; try { r = await call('cm:api', 'GET', `/api/s/u/${encodeURIComponent(handle)}`); } catch (e) { root.innerHTML = `<div class="cm-empty"><h3>${cmT('no_user')}</h3><button class="btn" id="cm-back">${cmT('back')}</button></div>`; $('#cm-back').onclick = () => { CM.view = 'feed'; renderCommunity(); }; return; }
  CM.profile = r; const u = r.user;
  root.innerHTML = `
    <div class="cm-prof">
      <button class="cm-back btn ghost sm" id="cm-back">${icon('i-arrow')} ${cmT('back')}</button>
      <div class="cm-ban" style="${cmBanStyle(u)}">${u.isMe ? `<button class="cm-ban-ed" id="cm-ban">${icon('i-cam')} ${cmT('banner')}</button>` : ''}</div>
      <div class="cm-pinfo">
        <div class="cm-pav">${avatarHtml(u, 128)}${u.isMe ? `<button class="cm-av-ed" id="cm-av" title="${cmT('avatar')}">${icon('i-cam')}</button>` : ''}</div>
        <div class="cm-pname"><h1 dir="auto">${esc(u.name)}</h1><span><bdi dir="ltr">@${esc(u.handle)}</bdi></span>${u.bio ? `<p dir="auto">${esc(u.bio)}</p>` : u.isMe ? `<p class="muted">${cmT('bio_empty')}</p>` : ''}</div>
        <div class="cm-pbtn">${u.isMe ? `<button class="btn" id="cm-edit">${cmT('edit')}</button><button class="btn ghost" id="cm-out">${cmT('signout')}</button>` : `<button class="btn ${u.followed ? 'on' : 'brass'} cm-follow" data-follow="${u.id}">${cmT(u.followed ? 'following' : 'follow')}</button>`}</div>
      </div>
      <div class="cm-stats">
        ${[['posts', u.posts], ['followers', u.followers], ['following_n', u.following], ['likes', u.likes], ['views', u.views]].map(([k, v]) => `<div><b class="num">${nfmt(v)}</b><span>${cmT('st_' + k)}</span></div>`).join('')}
        <div class="cm-since">${cmT('since')} ${new Date(u.created).toLocaleDateString(S.settings.language === 'en' ? 'en-GB' : 'ar-EG', { month: 'long', year: 'numeric' })}</div>
      </div>
      <div class="cm-grid">${r.posts.length ? r.posts.map((p) => `<button class="cm-tile" data-open="${p.id}">${p.thumb ? `<img src="${esc(p.thumb)}" loading="lazy" alt="">` : ''}<span class="cm-tile-o"><b dir="auto">${esc(p.title || '')}</b><i>${ICO.heart}${nfmt(p.likes)} ${ICO.eye}${nfmt(p.views)}</i></span>${p.dur ? `<span class="cm-dur num">${fmtTime(p.dur)}</span>` : ''}</button>`).join('') : `<div class="cm-empty wide"><div class="cm-empty-ic">${ICO.play}</div><h3>${cmT(u.isMe ? 'no_posts_me' : 'no_posts')}</h3>${u.isMe ? `<button class="btn brass" id="cm-new3">${ICO.plus} ${cmT('post_first')}</button>` : ''}</div>`}</div>
    </div>`;
  $('#cm-back').onclick = () => { CM.view = 'feed'; renderCommunity(); };
  $$('[data-open]', root).forEach((b) => (b.onclick = () => cmOpenPost(b.dataset.open)));
  cmBindFollow(root);
  if ($('#cm-new3')) $('#cm-new3').onclick = () => cmPickClip();
  if (u.isMe) {
    $('#cm-edit').onclick = () => cmEditProfile(u);
    $('#cm-out').onclick = async () => { await call('cm:signOut'); CM.me = null; CM.view = 'feed'; renderCommunity(); };
    const img = async (kind) => { try { const me = await call('cm:image', kind); if (me) { CM.me = me; cmProfile(me.handle); } } catch (e) { flash(friendly(e.message)); } };
    $('#cm-av').onclick = () => img('avatar'); $('#cm-ban').onclick = () => img('banner');
  }
}
function cmEditProfile(u) {
  const colors = ['#ff5b3a', '#f4b740', '#3ad678', '#38bdf8', '#7c6cff', '#ff4d8d', '#e2e8f0'];
  const m = modal(`<h3>${cmT('edit')}</h3>
    <label class="cm-fl"><span>${cmT('f_name')}</span><input id="pe-name" maxlength="40" value="${esc(u.name)}" dir="auto"></label>
    <label class="cm-fl"><span>${cmT('f_handle')}</span><div class="cm-at"><b>@</b><input id="pe-h" maxlength="20" value="${esc(u.handle)}"></div></label>
    <label class="cm-fl"><span>${cmT('f_bio')}</span><textarea id="pe-bio" maxlength="160" rows="3" dir="auto">${esc(u.bio)}</textarea></label>
    <div class="cm-fl"><span>${cmT('f_color')}</span><div class="cm-colors">${colors.map((c) => `<button style="--c:${c}" data-c="${c}" class="${u.accent === c ? 'on' : ''}"></button>`).join('')}</div></div>
    <div class="row" style="margin-top:18px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="pe-save">${cmT('save')}</button></div>`);
  let accent = u.accent || '';
  $$('[data-c]', m.el).forEach((b) => (b.onclick = () => { accent = b.dataset.c; $$('[data-c]', m.el).forEach((x) => x.classList.toggle('on', x === b)); }));
  $('[data-close]', m.el).onclick = m.close;
  $('#pe-save', m.el).onclick = async () => {
    try { const r = await call('cm:api', 'PATCH', '/api/s/me', { name: $('#pe-name', m.el).value, handle: $('#pe-h', m.el).value.toLowerCase(), bio: $('#pe-bio', m.el).value, accent }); CM.me = r.me; m.close(); cmProfile(r.me.handle); }
    catch (e) { flash(/taken/.test(e.message) ? cmT('handle_taken') : /handle/.test(e.message) ? cmT('handle_bad') : friendly(e.message), 4000); }
  };
}

// ---------- sign in ----------
async function cmSignIn(root) {
  let prov = {}; try { prov = await call('cm:api', 'GET', '/api/s/providers'); } catch {}
  root.innerHTML = `
    <div class="cm-gate">
      <div class="cm-gate-art" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((i) => `<i style="--i:${i}"></i>`).join('')}</div>
      <div class="cm-gate-card">
        <span class="cm-gate-tag">${cmT('gate_tag')}</span>
        <h1>${cmT('gate_h')}</h1><p>${cmT('gate_d')}</p>
        <div class="cm-gate-btns">
          <button class="cm-sso g" data-sso="google" ${prov.google ? '' : 'disabled'}>${ICO.google}<span>${cmT('with_google')}</span></button>
          <button class="cm-sso d" data-sso="discord" ${prov.discord ? '' : 'disabled'}>${ICO.discord}<span>${cmT('with_discord')}</span></button>
        </div>
        <p class="cm-gate-fine" id="cm-gate-st">${cmT('gate_fine')}</p>
      </div>
    </div>`;
  $$('[data-sso]', root).forEach((b) => (b.onclick = async () => {
    if (CM.signing) { call('cm:cancelSignIn'); }
    CM.signing = true; $$('[data-sso]', root).forEach((x) => x.classList.toggle('wait', x === b));
    $('#cm-gate-st').textContent = cmT('gate_wait');
    try { CM.me = await call('cm:signIn', b.dataset.sso); CM.signing = false; flash(cmT('welcome').replace('{n}', CM.me.name)); await cmLoadMe(); renderCommunity(); }
    catch (e) { CM.signing = false; $$('[data-sso]', root).forEach((x) => x.classList.remove('wait')); $('#cm-gate-st').textContent = /CANCELLED/.test(e.message) ? cmT('gate_fine') : cmT('gate_fail'); }
  }));
}

// ---------- posting a clip ----------
function cmPickClip() {
  const vids = S.clips.filter((c) => c.type === 'video').slice(0, 40);
  const m = modal(`<h3>${cmT('pick')}</h3><p class="hint">${cmT('pick_d')}</p>
    <div class="cm-pick">${vids.length ? vids.map((c) => `<button class="cm-pk" data-f="${esc(c.file)}">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}" loading="lazy">` : '<span></span>'}<b>${esc(c.name.replace(/\.mp4$/i, ''))}</b><i class="num">${c.duration ? fmtTime(c.duration) : ''}</i></button>`).join('') : `<p class="muted">${cmT('no_clips')}</p>`}</div>`);
  $$('[data-f]', m.el).forEach((b) => (b.onclick = () => { m.close(); const c = S.clips.find((x) => x.file === b.dataset.f); if (c) cmPublish(c); }));
}
async function cmPublish(c) {
  if (!CM.me) { await cmLoadMe(); if (!CM.me) { go('community'); return; } }
  const long = (c.duration || 0) > 60.5;
  const m = modal(`<h3>${cmT('pub_h')}</h3>
    <div class="cm-pub">
      <div class="cm-pub-v">${c.thumbUrl ? `<img src="${esc(c.thumbUrl)}">` : ''}<span class="cm-dur num">${long ? '0:00 – 1:00' : fmtTime(c.duration || 0)}</span></div>
      <div class="cm-pub-f">
        <label class="cm-fl"><span>${cmT('f_title')}</span><input id="pb-t" maxlength="120" value="${esc(c.name.replace(/\.mp4$/i, '').replace(/ \d{4}-\d\d-\d\d.*$/, ''))}" dir="auto"></label>
        <label class="cm-fl"><span>${cmT('f_game')}</span><input id="pb-g" maxlength="60" value="${esc(c.game || '')}" dir="auto"></label>
        ${long ? `<p class="cm-warn">${cmT('pub_long')}</p>` : ''}
      </div>
    </div>
    <div class="cm-policy">${icon('i-info')}<span>${cmT('policy')}</span></div>
    <div class="cm-pub-prog hidden" id="pb-pr"><div class="bar"><div></div></div><span id="pb-st"></span></div>
    <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn brass" id="pb-go">${cmT('publish')}</button></div>`);
  $('[data-close]', m.el).onclick = m.close;
  const off = window.smrh.on('progress', ({ kind, p }) => {
    if (!kind.startsWith('publish')) return; const pr = $('#pb-pr', m.el); if (!pr) return;
    if (kind === 'publish-compress') $('#pb-st', m.el).textContent = cmT('st_compress');
    else if (kind === 'publish-upload') $('#pb-st', m.el).textContent = cmT('st_upload');
    else { pr.firstElementChild.firstElementChild.style.width = (p * 100).toFixed(1) + '%'; }
  });
  $('#pb-go', m.el).onclick = async () => {
    const b = $('#pb-go', m.el); b.disabled = true; $('#pb-pr', m.el).classList.remove('hidden');
    try {
      const r = await call('cm:publish', c.file, { title: $('#pb-t', m.el).value.trim(), game: $('#pb-g', m.el).value.trim(), start: 0, end: long ? 60 : undefined });
      off(); m.close(); flash(cmT('posted'), 4000, { action: { label: cmT('view'), run: () => { CM.view = 'feed'; CM.tab = 'all'; go('community'); } } });
      if (r.removedOld) flash(cmT('pruned'), 5000);
      if (S.view === 'community') { CM.view = 'feed'; renderCommunity(); }
    } catch (e) { b.disabled = false; $('#pb-st', m.el).textContent = /daily/.test(e.message) ? cmT('daily') : /401|sign in/.test(e.message) ? cmT('need_signin') : friendly(e.message); }
  };
}

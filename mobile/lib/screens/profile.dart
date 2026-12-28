import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:video_player/video_player.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/glow.dart';
import '../core/models.dart';
import '../core/share.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/rich.dart';
import '../ui/theme.dart';
import '../ui/video.dart';
import 'achievements.dart';
import 'admin.dart';
import 'auth.dart';
import 'edit_profile.dart';
import 'lists.dart';
import 'messages.dart';
import 'post_screen.dart';
import 'settings.dart';

const linkNames = {'youtube': 'YouTube', 'twitch': 'Twitch', 'tiktok': 'TikTok', 'x': 'X', 'instagram': 'Instagram', 'kick': 'Kick', 'discord': 'Discord'};
const linkIcons = {'youtube': Icons.smart_display_rounded, 'twitch': Icons.live_tv_rounded, 'tiktok': Icons.music_note_rounded, 'x': Icons.alternate_email_rounded, 'instagram': Icons.photo_camera_rounded, 'kick': Icons.sensors_rounded, 'discord': Icons.discord};
const gameIds = {'riot': 'Riot ID', 'steam': 'Steam', 'epic': 'Epic Games', 'psn': 'PlayStation', 'xbox': 'Xbox'};

Color? hexColor(String s) => RegExp(r'^#[0-9a-fA-F]{6}$').hasMatch(s) ? Color(0xFF000000 | int.parse(s.substring(1), radix: 16)) : null;

/// The whole page takes one colour: the one the player chose, else the one of what stands on top (the pinned clip, or the cover).
class Tint {
  Tint(this.main);
  final Color main;
  Color _mix(double dark, double light) => Color.lerp(C.bg, main, C.light ? light : dark)!;

  /// Right under the picture, further down, and the pieces that lie on the page.
  Color get top => _mix(.34, .42);
  Color get page => _mix(.13, .16);
  Color get piece => C.light ? Colors.white.withValues(alpha: .5) : Color.lerp(main, Colors.white, .45)!.withValues(alpha: .13);

  /// For words and signs in the colour itself.
  Color get ink {
    final h = HSLColor.fromColor(main);
    return C.light ? h.withLightness(h.lightness.clamp(0, .33)).toColor() : h.withLightness(h.lightness.clamp(.68, 1)).toColor();
  }

  static String topOf(User u, List<Post> posts) {
    final p = u.hero == 'cover' ? null : posts.where((x) => x.id == u.pinned).firstOrNull;
    return p?.thumb ?? u.banner;
  }

  static Tint of(User u, String top) => Tint(hexColor(u.accent) ?? Glow.now(top)?.color ?? C.sun);
}

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key, required this.handle, this.root = false});
  final String handle;
  final bool root;
  @override
  State<ProfileScreen> createState() => ProfileScreenState();
}

class ProfileScreenState extends State<ProfileScreen> {
  User? _u;
  List<Post> _posts = [];
  List<Post>? _reposts, _saved;
  Object? _err;
  int _tab = 0;
  String _sort = 'new', _game = '', _glow = '';
  final _scroll = ScrollController(), _topShown = ValueNotifier(true);

  String get _handle => widget.root ? (app.me?.handle ?? widget.handle) : widget.handle;

  @override
  void initState() {
    super.initState();
    final c = app.cached('u:$_handle');
    if (c != null) _read(c);
    unawaited(reload());
    _scroll.addListener(() => _topShown.value = _scroll.offset < 200);
    if (widget.root) app.posted.addListener(reload);
    app.changed.addListener(_mine);
  }

  @override
  void dispose() {
    if (widget.root) app.posted.removeListener(reload);
    app.changed.removeListener(_mine);
    _scroll.dispose();
    _topShown.dispose();
    super.dispose();
  }

  /// Something about the signed-in account changed: its own page shows it at once.
  void _mine() {
    if (widget.root || _u?.id == app.me?.id) unawaited(reload());
  }

  void _read(J r) {
    _u = User(Map<String, dynamic>.from(r['user'] as Map));
    _posts = Post.list(r['posts']);
    if (_game.isNotEmpty && !_posts.any((p) => p.game == _game)) _game = '';
    // the page's colour comes from what stands on top, once it is known
    final top = Tint.topOf(_u!, _posts);
    if (top != _glow) {
      _glow = top;
      if (Glow.now(top) == null) {
        unawaited(Glow.of(top).then((g) {
          if (mounted && g != null && top == _glow) setState(() {});
        }));
      }
    }
  }

  Future<void> reload() async {
    try {
      final r = await Api.get('/api/s/u/${Uri.encodeComponent(_handle)}');
      if (!mounted) return;
      if (widget.root) app.cache('u:$_handle', r);
      setState(() {
        _read(r);
        _reposts = _saved = null;
        _err = null;
      });
      unawaited(_side());
    } catch (e) {
      if (mounted) setState(() => _err = e);
    }
  }

  Future<void> _side() async {
    try {
      if (_tab == 1 && _reposts == null) {
        final r = Post.list((await Api.get('/api/s/u/${Uri.encodeComponent(_handle)}/reposts'))['posts']);
        if (mounted) setState(() => _reposts = r);
      }
      if (_tab == 2 && _saved == null) {
        final r = Post.list((await Api.get('/api/s/me/saved'))['posts']);
        if (mounted) setState(() => _saved = r);
      }
    } catch (e) {
      toast(friendly(e), bad: true);
    }
  }

  Future<void> _more() async {
    final u = _u!;
    await menu([
      Act(Icons.ios_share_rounded, L('مشاركة الملف', 'Share this profile'), () => shareText('$kBase/@${u.handle}')),
      Act(Icons.link_rounded, L('نسخ الرابط', 'Copy link'), () => copy('$kBase/@${u.handle}', L('تم نسخ الرابط', 'Link copied'))),
      Act(u.muted ? Icons.volume_up_rounded : Icons.volume_off_rounded, u.muted ? L('إلغاء الكتم', 'Unmute') : L('كتم', 'Mute'), () async {
        if (!needAccount()) return;
        if (await attempt(() => u.muted ? Api.del('/api/s/users/${u.id}/mute') : Api.post('/api/s/users/${u.id}/mute'), ok: L('تم', 'Done'))) await reload();
      }, sub: u.muted ? null : L('لن ترى مقاطعه، ولن يعرف ذلك', 'You won’t see their clips; they are not told')),
      Act(Icons.flag_rounded, L('الإبلاغ عن الحساب', 'Report this account'), () => report('user', u.id), danger: true),
      Act(Icons.block_rounded, u.blocked ? L('إلغاء الحظر', 'Unblock') : L('حظر', 'Block'), () async {
        if (u.blocked) {
          if (await attempt(() => Api.del('/api/s/users/${u.id}/block'))) await reload();
        } else {
          await blockUser(u.id, onDone: reload);
        }
      }, danger: true),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final u = _u;
    if (u == null) {
      return Scaffold(appBar: AppBar(), body: _err == null ? const Rewinding() : Failed(_err!, () {
        setState(() => _err = null);
        unawaited(reload());
      }));
    }
    final me = u.isMe || u.id == app.me?.id;
    final shown = _tab == 1 ? _reposts : _tab == 2 ? _saved : _sorted();
    final tint = Tint.of(u, _glow);
    return Scaffold(
        backgroundColor: tint.page,
        body: Pull(
            onRefresh: reload,
            child: CustomScrollView(controller: _scroll, physics: const AlwaysScrollableScrollPhysics(), slivers: [
              SliverToBoxAdapter(child: _head(u, me, tint)),
              if (u.blocked)
                SliverToBoxAdapter(child: Empty(icon: Icons.block_rounded, title: L('حظرت هذا الحساب', 'You blocked this account'), action: L('إلغاء الحظر', 'Unblock'), onAction: () async {
                  if (await attempt(() => Api.del('/api/s/users/${u.id}/block'))) await reload();
                }))
              else if (u.locked)
                SliverToBoxAdapter(
                    child: Empty(
                        icon: Icons.lock_rounded,
                        title: L('هذا الحساب خاص', 'This account is private'),
                        sub: u.requested ? L('أُرسل طلب المتابعة. سترى المقاطع عندما يوافق.', 'Your request was sent. You’ll see the clips once they accept.') : L('تابعه لترى مقاطعه بعد أن يوافق.', 'Follow to see their clips once they accept.')))
              else ...[
                SliverToBoxAdapter(
                    child: Padding(
                        padding: EdgeInsetsDirectional.fromSTEB(16, 16, _tab == 0 && _posts.length > 3 ? 8 : 16, 10),
                        child: Row(children: [
                          Expanded(
                              child: Seg<int>(
                                  bg: tint.piece,
                                  value: _tab,
                                  onChanged: (v) {
                                    setState(() => _tab = v);
                                    unawaited(_side());
                                  },
                                  items: [(0, L('المقاطع', 'Clips')), if (me || !u.hidesReposts) (1, L('إعادة النشر', 'Reposts')), if (me) (2, L('المحفوظات', 'Saved'))])),
                          if (_tab == 0 && _posts.length > 3)
                            RoundBtn(Icons.swap_vert_rounded,
                                tip: L('الترتيب', 'Sort'),
                                color: C.text2,
                                onTap: () => menu([
                                      for (final s in [('new', L('الأحدث', 'Newest')), ('views', L('الأكثر مشاهدة', 'Most viewed')), ('likes', L('الأكثر إعجابًا', 'Most liked')), ('old', L('الأقدم', 'Oldest'))])
                                        Act(_sort == s.$1 ? Icons.check_circle_rounded : Icons.circle_outlined, s.$2, () => setState(() => _sort = s.$1))
                                    ])),
                        ]))),
                if (_tab == 0 && _games(u).isNotEmpty) SliverToBoxAdapter(child: _gameRow(u, tint)),
                if (shown == null)
                  const SliverToBoxAdapter(child: Padding(padding: EdgeInsets.all(40), child: Rewinding()))
                else if (shown.isEmpty)
                  SliverToBoxAdapter(child: Empty(icon: _tab == 2 ? Icons.bookmark_border_rounded : Icons.movie_rounded, title: _tab == 1 ? L('لا توجد إعادات نشر', 'No reposts yet') : _tab == 2 ? L('لم تحفظ مقاطع بعد', 'No saved clips yet') : L('لا توجد مقاطع بعد', 'No clips yet')))
                else
                  PostGrid(shown, small: true, pinned: _tab == 0 ? u.pinned : '', showUser: _tab != 0, onGone: (_) => reload()),
              ],
              SliverToBoxAdapter(child: SizedBox(height: MediaQuery.paddingOf(context).bottom)),
            ])));
  }

  List<Post> _sorted() {
    final l = [for (final p in _posts) if (_game.isEmpty || p.game == _game) p];
    switch (_sort) {
      case 'views':
        l.sort((a, b) => b.views - a.views);
      case 'likes':
        l.sort((a, b) => b.likes - a.likes);
      case 'old':
        l.sort((a, b) => a.created - b.created);
      default:
        final pin = _u!.pinned;
        l.sort((a, b) => a.id == pin ? -1 : b.id == pin ? 1 : b.created.compareTo(a.created));
    }
    return l;
  }

  /// The games this player posts from the most (an older server does not say: then from the clips that are here).
  List<J> _games(User u) {
    if (u.games.isNotEmpty) return u.games;
    final n = <String, List<Post>>{};
    for (final p in _posts) {
      if (p.game.isNotEmpty) (n[p.game] ??= []).add(p);
    }
    final l = n.entries.toList()..sort((a, b) => b.value.length - a.value.length);
    return [for (final e in l.take(8)) {'name': e.key, 'n': e.value.length, 'cover': '', 'thumb': e.value.first.thumb}];
  }

  Widget _gameRow(User u, Tint tint) => SizedBox(
      height: 92,
      child: ListView.separated(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
          itemCount: _games(u).length,
          separatorBuilder: (_, _) => const SizedBox(width: 9),
          itemBuilder: (_, i) {
            final g = _games(u)[i], name = '${g['name']}', on = _game == name, pic = '${g['thumb']}'.isNotEmpty ? '${g['thumb']}' : '${g['cover']}';
            return Tap(
                label: name,
                onTap: () {
                  if (!on && !_posts.any((p) => p.game == name)) return unawaited(push<void>(GameScreen(name: name)));
                  app.tick();
                  setState(() => _game = on ? '' : name);
                },
                child: AnimatedOpacity(
                    duration: const Duration(milliseconds: 200),
                    opacity: _game.isEmpty || on ? 1 : .45,
                    child: SizedBox(
                        width: 122,
                        child: ClipRRect(
                            borderRadius: BorderRadius.circular(18),
                            child: Stack(fit: StackFit.expand, children: [
                              Pic(pic, cacheW: 360, fallback: ColoredBox(color: tint.top)),
                              DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [tint.main.withValues(alpha: .18), const Color(0xC7000000)]))),
                              PositionedDirectional(start: 11, end: 10, bottom: 8, child: Text(iso(name), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, w: 700, c: Colors.white, h: 1.25))),
                              PositionedDirectional(top: 8, end: 8, child: Container(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3), decoration: BoxDecoration(color: const Color(0x99000000), borderRadius: BorderRadius.circular(9)), child: Text(nf((g['n'] as num?) ?? 0), style: ts(11.5, w: 700, c: Colors.white, h: 1.25)))),
                              if (on) Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(borderRadius: BorderRadius.circular(18), border: Border.all(color: tint.ink, width: 2.5)))),
                            ])))));
          }));

  /// My own page: which clip plays on top.
  Future<void> _pickTop() async {
    final l = _posts.where((p) => p.created <= DateTime.now().millisecondsSinceEpoch).toList();
    if (l.isEmpty) return toast(L('انشر مقطعًا أولًا، ثم ثبّته هنا.', 'Post a clip first, then pin it here.'));
    final id = await sheet<String>((c) => Column(children: [
          Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 12), child: Text(L('المقطع الذي يعمل أعلى ملفك', 'The clip that plays on top of your profile'), style: ts(16, w: 700))),
          Expanded(
              child: GridView.builder(
                  padding: const EdgeInsets.fromLTRB(12, 0, 12, 24),
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 200, mainAxisSpacing: 8, crossAxisSpacing: 8, childAspectRatio: 1.5),
                  itemCount: l.length,
                  itemBuilder: (_, i) => Tap(
                      label: l[i].title,
                      onTap: () => Navigator.pop(c, l[i].id),
                      child: ClipRRect(
                          borderRadius: BorderRadius.circular(14),
                          child: Stack(fit: StackFit.expand, children: [
                            Pic(l[i].thumb, cacheW: 480),
                            if (l[i].id == _u!.pinned) DecoratedBox(decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), border: Border.all(color: C.a, width: 3))),
                          ])))))
        ]), tall: true);
    if (id == null) return;
    if (await attempt(() async => app.setMe(Map<String, dynamic>.from((await Api.patch('/api/s/me', {'pinned': id, 'hero': ''}))['me'] as Map)), ok: L('ثُبّت أعلى ملفك', 'It is on top of your profile'))) await reload();
  }

  Widget _head(User u, bool me, Tint tint) {
    final showcase = Map<String, dynamic>.from((u.ach['showcase'] as Map?) ?? {}), sAch = [for (final x in (showcase['ach'] as List? ?? [])) '$x'];
    final got = jList(u.ach['list']).length + jList(u.ach['seasons']).length, tr = jList(u.trophies['list']).where((x) => x['got'] == true).toList();
    final pin = u.hero == 'cover' ? null : _posts.where((x) => x.id == u.pinned).firstOrNull;
    final tall = (MediaQuery.sizeOf(context).width * .66).clamp(230.0, 380.0) + MediaQuery.viewPaddingOf(context).top * .4;
    return DecoratedBox(
        decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [0, .45, 1], colors: [tint.top, tint.top, tint.page])),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      SizedBox(
          height: tall + 26,
          child: Stack(clipBehavior: Clip.none, children: [
            Positioned.fill(
                bottom: 26,
                child: pin != null
                    ? HeroClip(pin, shown: _topShown, onTap: () => push<void>(ReelsScreen(posts: [pin, for (final x in _sorted()) if (x.id != pin.id) x])))
                    : Pic(u.banner, cacheW: 1080, fallback: CoverPattern(tint.main))),
            const Positioned(top: 0, left: 0, right: 0, height: 110, child: IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x80000000), Colors.transparent]))))),
            // the picture melts into the page
            Positioned(left: 0, right: 0, bottom: 25, height: tall * .62, child: IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [0, .55, 1], colors: [tint.top.withValues(alpha: 0), tint.top.withValues(alpha: .55), tint.top]))))),
            PositionedDirectional(
                top: 0,
                start: widget.root ? 14 : 6,
                child: SafeArea(
                    child: Row(children: [
                  if (!widget.root) BackButton(color: Colors.white, onPressed: () => Navigator.maybePop(context)),
                  if (pin != null || me)
                    Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Tap(
                            onTap: me ? _pickTop : null,
                            child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                decoration: BoxDecoration(color: const Color(0x73000000), borderRadius: BorderRadius.circular(20)),
                                child: Row(mainAxisSize: MainAxisSize.min, children: [
                                  Icon(pin != null ? Icons.play_arrow_rounded : Icons.push_pin_rounded, size: 16, color: Colors.white),
                                  const SizedBox(width: 5),
                                  Text(pin != null ? L('المقطع المفضل', 'Favourite clip') : L('ثبّت مقطعك المفضل', 'Pin your favourite clip'), style: ts(12.5, w: 600, c: Colors.white, h: 1.25)),
                                ]))))
                ]))),
            PositionedDirectional(top: 0, end: 6, child: SafeArea(child: me ? Row(children: [if (app.me?.staff ?? false) RoundBtn(Icons.shield_rounded, size: 46, color: Colors.white, tip: L('لوحة التحكم', 'Control panel'), onTap: () => push<void>(const AdminScreen())), RoundBtn(Icons.settings_rounded, size: 46, color: Colors.white, tip: L('الإعدادات', 'Settings'), onTap: () => push<void>(const SettingsScreen()))]) : RoundBtn(Icons.more_horiz_rounded, size: 46, color: Colors.white, tip: L('المزيد', 'More'), onTap: _more))),
            Positioned(bottom: 0, left: 0, right: 0, child: Center(child: Tap(onTap: me ? _edit : null, child: Stack(clipBehavior: Clip.none, children: [
              Container(
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: tint.ink, width: 3)),
                  child: Avatar(u, size: 92)),
              if (me) PositionedDirectional(bottom: 4, end: 2, child: Container(width: 28, height: 28, decoration: BoxDecoration(color: C.a, shape: BoxShape.circle, border: Border.all(color: tint.top, width: 3)), child: const Icon(Icons.edit_rounded, size: 13, color: C.onA))),
              // the level sits on the picture's edge, like a player card
              PositionedDirectional(
                  bottom: 1,
                  start: me ? 0 : null,
                  end: me ? null : 0,
                  child: Tap(
                      onTap: () => levelSheet(u),
                      label: L('المستوى', 'Level'),
                      child: Container(padding: const EdgeInsets.all(3), decoration: BoxDecoration(color: tint.top, shape: BoxShape.circle), child: LevelBadge((u.level['level'] as num?)?.toInt() ?? u.lv, size: 29)))),
            ])))),
          ])),
      Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
          child: Column(children: [
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              Flexible(child: NameText(u, size: 21, weight: 700)),
              if (u.private) Padding(padding: EdgeInsetsDirectional.only(start: 6), child: Icon(Icons.lock_rounded, size: 16, color: C.mute)),
            ]),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              Flexible(child: Tap(onTap: () => copy('@${u.handle}'), child: Text('@${u.handle}', maxLines: 1, overflow: TextOverflow.ellipsis, textDirection: TextDirection.ltr, style: ts(13.5, c: C.text2)))),
              if (u.role == 'dev' || u.role == 'team') Text('  ·  ${u.role == 'dev' ? L('مطوّر Qumrh', 'Qumrh developer') : L('فريق Qumrh', 'Qumrh team')}', style: ts(13, w: 600, c: C.a)),
            ]),
            const SizedBox(height: 10),
            Row(children: [
              _stat(nf(u.posts > 0 ? u.posts : _posts.length), L('مقاطع', 'Clips'), null),
              _line(tint),
              if (me || u.followers != null || u.followersLabel.isNotEmpty) ...[
                _stat(u.followersLabel.isNotEmpty && !me ? u.followersLabel : nf(u.followers ?? 0), L('متابعون', 'Followers'), u.followers == null ? null : () => push<void>(PeopleScreen(handle: u.handle, followers: true, mine: me)), hidden: me && (u.followersLabel.isNotEmpty || u.j['hideFollowers'] == true)),
                _line(tint),
              ],
              if (!u.hidesFollowing) ...[
                _stat(nf(u.following), L('يتابعهم', 'Following'), () => push<void>(PeopleScreen(handle: u.handle, followers: false)), hidden: me && u.j['hideFollowing'] == true),
                _line(tint),
              ],
              _stat(nf(u.views), L('مشاهدات', 'Views'), null),
            ]),
            if (u.bio.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 10), child: Rich(u.bio, style: ts(14, h: 1.6))),
            const SizedBox(height: 14),
            if (me)
              Row(children: [
                Expanded(child: Btn(L('تعديل الملف', 'Edit profile'), wide: true, bg: tint.piece, kind: 1, onTap: _edit)),
                const SizedBox(width: 10),
                Expanded(child: Btn(L('مشاركة الملف', 'Share profile'), wide: true, bg: tint.piece, kind: 1, onTap: () => shareText('$kBase/@${u.handle}'))),
              ])
            else if (!u.blocked)
              Row(children: [
                Expanded(child: FollowBtn(u, small: false, wide: true, bg: tint.piece, onChange: () => u.followed || u.private ? unawaited(reload()) : setState(() {}))),
                const SizedBox(width: 10),
                Expanded(child: Btn(L('رسالة', 'Message'), wide: true, bg: tint.piece, kind: 1, icon: Icons.chat_bubble_rounded, onTap: () {
                  if (needAccount()) push<void>(ChatScreen(user: u));
                })),
              ]),
            if (u.links.isNotEmpty || u.gids.isNotEmpty)
              SizedBox(
                  height: 58,
                  child: Center(
                      child: ListView(shrinkWrap: true, scrollDirection: Axis.horizontal, padding: const EdgeInsets.only(top: 14), children: [
                    for (final e in u.links.entries)
                      if (linkNames[e.key] != null) _chip(tint, linkIcons[e.key]!, linkNames[e.key]!, () => openUrl('${e.value}')),
                    for (final e in u.gids.entries)
                      if (gameIds[e.key] != null) _chip(tint, Icons.sports_esports_rounded, '${gameIds[e.key]}: ${e.value}', () => copy('${e.value}', L('نُسخ ${e.value}', 'Copied ${e.value}'))),
                  ]))),
            if (got > 0 || tr.isNotEmpty || me)
              Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Material(
                      color: tint.piece,
                      borderRadius: BorderRadius.circular(14),
                      clipBehavior: Clip.antiAlias,
                      child: PressInk(
                          onTap: () => push<void>(AchievementsScreen(user: u, mine: me)),
                          child: Padding(
                              padding: const EdgeInsets.fromLTRB(14, 10, 10, 10),
                              child: Row(children: [
                                for (final a in (sAch.isNotEmpty ? sAch : [for (final x in jList(u.ach['list']).take(3)) '${x['id']}'])) Padding(padding: const EdgeInsetsDirectional.only(end: 6), child: SvgPicture.asset(achAsset(a), width: 34, height: 34)),
                                if (tr.isNotEmpty) TrophyIcon((tr.last['level'] as num).toInt(), size: 34),
                                const SizedBox(width: 8),
                                Expanded(child: Text(L('الإنجازات والتروفيات', 'Achievements and trophies'), style: ts(13.5, w: 600))),
                                Text('${got + tr.length}', style: ts(13, c: C.mute)),
                                Icon(Icons.chevron_right_rounded, color: C.mute),
                              ]))))),
          ])),
    ]));
  }

  Future<void> _edit() async {
    await push<void>(const EditProfileScreen());
    await reload();
  }

  Widget _line(Tint tint) => Container(width: 1, height: 22, color: tint.ink.withValues(alpha: .28));

  Widget _chip(Tint tint, IconData i, String t, VoidCallback f) => Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: Material(
      color: tint.piece,
      borderRadius: BorderRadius.circular(12),
      clipBehavior: Clip.antiAlias,
      child: PressInk(onTap: f, child: Padding(padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8), child: Row(mainAxisSize: MainAxisSize.min, children: [Icon(i, size: 16, color: C.text2), const SizedBox(width: 6), Flexible(child: Text(t, maxLines: 1, overflow: TextOverflow.ellipsis, textDirection: TextDirection.ltr, style: ts(12.5, w: 600)))])))));

  /// [hidden]: only I see this one.
  Widget _stat(String n, String t, VoidCallback? f, {bool hidden = false}) => Expanded(
      child: PressInk(
          borderRadius: BorderRadius.circular(12),
          onTap: f,
          child: Padding(padding: const EdgeInsets.symmetric(vertical: 6), child: Column(children: [Text(n, maxLines: 1, style: ts(17, w: 700, h: 1.2)), Row(mainAxisAlignment: MainAxisAlignment.center, children: [if (hidden) Padding(padding: EdgeInsetsDirectional.only(end: 3), child: Icon(Icons.visibility_off_rounded, size: 12, color: C.mute)), Flexible(child: Text(t, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, c: C.mute)))])]))));
}

/// The pinned clip, playing without sound on top of a profile. It stops when it is scrolled away or another page covers it.
class HeroClip extends StatefulWidget {
  const HeroClip(this.p, {super.key, required this.shown, required this.onTap});
  final Post p;
  final ValueNotifier<bool> shown;
  final VoidCallback onTap;
  @override
  State<HeroClip> createState() => _HeroClipState();
}

class _HeroClipState extends State<HeroClip> {
  VideoPlayerController? _v;
  bool _ready = false, _open = false, _here = true;

  @override
  void initState() {
    super.initState();
    widget.shown.addListener(_turn);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _here = TickerMode.valuesOf(context).enabled; // this page is the one on the screen
    _turn();
  }

  @override
  void didUpdateWidget(HeroClip o) {
    super.didUpdateWidget(o);
    if (o.p.video != widget.p.video) {
      Bin.drop(_v);
      _v = null;
      _ready = false;
      _turn();
    }
  }

  @override
  void dispose() {
    widget.shown.removeListener(_turn);
    Bin.drop(_v);
    super.dispose();
  }

  void _turn() {
    final on = _here && widget.shown.value && app.autoplay && !app.dataSaver;
    if (!on) return unawaited(_v?.pause());
    if (_v == null) {
      unawaited(_start());
    } else if (_ready) {
      unawaited(_v!.play());
    }
  }

  Future<void> _start() async {
    if (_open || widget.p.video.isEmpty) return;
    _open = true;
    final url = widget.p.video;
    try {
      await Future<void>.delayed(const Duration(milliseconds: 350)); // the page slides in first
      if (!mounted || _v != null) return;
      final v = await openVideo(url, (x) {
        if (!mounted || widget.p.video != url) return false;
        _v = x;
        return true;
      });
      if (v == null || _v != v || !mounted) return;
      await v.setLooping(true);
      await v.setVolume(0);
      if (mounted) setState(() => _ready = true);
      _turn();
    } catch (_) {
      if (mounted) _v = null;
    } finally {
      _open = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final v = _v;
    return Tap(
        scale: 1,
        label: widget.p.title,
        onTap: widget.onTap,
        child: Stack(fit: StackFit.expand, children: [
          Pic(widget.p.thumb, cacheW: 1080),
          if (_ready && v != null) RepaintBoundary(child: FittedBox(fit: BoxFit.cover, clipBehavior: Clip.hardEdge, child: SizedBox(width: v.value.size.width, height: v.value.size.height, child: VideoPlayer(v)))),
        ]));
  }
}

/// The default cover: the mark's two arrows, repeated, in the player's colour.
class CoverPattern extends StatelessWidget {
  const CoverPattern(this.c, {super.key});
  final Color c;
  @override
  Widget build(BuildContext context) => RepaintBoundary(child: CustomPaint(painter: _PatternPainter(c), child: const SizedBox.expand()));
}

class _PatternPainter extends CustomPainter {
  _PatternPainter(this.c);
  final Color c;
  @override
  void paint(Canvas k, Size s) {
    k.clipRect(Offset.zero & s);
    k.drawRect(Offset.zero & s, Paint()..color = Color.alphaBlend(c.withValues(alpha: .92), Colors.black));
    final p = Paint()..color = Colors.black.withValues(alpha: .13);
    for (var y = 0; y < s.height / 44 + 1; y++) {
      for (var x = -1; x < s.width / 62 + 1; x++) {
        final o = Offset(x * 62 + (y.isOdd ? 31 : 0), y * 44 + 6), t = Path();
        for (final d in const [0.0, 17.0]) {
          t.addPolygon([o + Offset(d, 14), o + Offset(d + 17, 3), o + Offset(d + 17, 25)], true);
        }
        k.drawPath(t, p);
      }
    }
  }

  @override
  bool shouldRepaint(_PatternPainter o) => o.c != c;
}

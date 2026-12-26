import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../core/share.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/rich.dart';
import '../ui/theme.dart';
import 'achievements.dart';
import 'admin.dart';
import 'auth.dart';
import 'edit_profile.dart';
import 'lists.dart';
import 'messages.dart';
import 'settings.dart';

const linkNames = {'youtube': 'YouTube', 'twitch': 'Twitch', 'tiktok': 'TikTok', 'x': 'X', 'instagram': 'Instagram', 'kick': 'Kick', 'discord': 'Discord'};
const linkIcons = {'youtube': Icons.smart_display_rounded, 'twitch': Icons.live_tv_rounded, 'tiktok': Icons.music_note_rounded, 'x': Icons.alternate_email_rounded, 'instagram': Icons.photo_camera_rounded, 'kick': Icons.sensors_rounded, 'discord': Icons.discord};
const gameIds = {'riot': 'Riot ID', 'steam': 'Steam', 'epic': 'Epic Games', 'psn': 'PlayStation', 'xbox': 'Xbox'};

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
  String _sort = 'new';

  String get _handle => widget.root ? (app.me?.handle ?? widget.handle) : widget.handle;

  @override
  void initState() {
    super.initState();
    final c = app.cached('u:$_handle');
    if (c != null) _read(c);
    unawaited(reload());
    if (widget.root) app.posted.addListener(reload);
    app.changed.addListener(_mine);
  }

  @override
  void dispose() {
    if (widget.root) app.posted.removeListener(reload);
    app.changed.removeListener(_mine);
    super.dispose();
  }

  /// Something about the signed-in account changed: its own page shows it at once.
  void _mine() {
    if (widget.root || _u?.id == app.me?.id) unawaited(reload());
  }

  void _read(J r) {
    _u = User(Map<String, dynamic>.from(r['user'] as Map));
    _posts = Post.list(r['posts']);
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
    return Scaffold(
        body: Pull(
            onRefresh: reload,
            child: CustomScrollView(physics: const AlwaysScrollableScrollPhysics(), slivers: [
              SliverToBoxAdapter(child: _head(u, me)),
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
    final l = [..._posts];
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

  Widget _head(User u, bool me) {
    final acc = RegExp(r'^#[0-9a-fA-F]{6}$').hasMatch(u.accent) ? Color(0xFF000000 | int.parse(u.accent.substring(1), radix: 16)) : C.a;
    final showcase = Map<String, dynamic>.from((u.ach['showcase'] as Map?) ?? {}), sAch = [for (final x in (showcase['ach'] as List? ?? [])) '$x'];
    final got = jList(u.ach['list']).length + jList(u.ach['seasons']).length, tr = jList(u.trophies['list']).where((x) => x['got'] == true).toList();
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      SizedBox(
          height: 186,
          child: Stack(clipBehavior: Clip.none, children: [
            Positioned.fill(bottom: 46, child: Pic(u.banner, cacheW: 1080, fallback: _Pattern(acc))),
            const Positioned(top: 0, left: 0, right: 0, height: 90, child: IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Colors.black54, Colors.transparent]))))),
            if (!widget.root) PositionedDirectional(top: 0, start: 6, child: SafeArea(child: BackButton(color: Colors.white, onPressed: () => Navigator.maybePop(context)))),
            PositionedDirectional(top: 0, end: 6, child: SafeArea(child: me ? Row(children: [if (app.me?.staff ?? false) RoundBtn(Icons.shield_rounded, size: 46, color: Colors.white, tip: L('لوحة التحكم', 'Control panel'), onTap: () => push<void>(const AdminScreen())), RoundBtn(Icons.settings_rounded, size: 46, color: Colors.white, tip: L('الإعدادات', 'Settings'), onTap: () => push<void>(const SettingsScreen()))]) : RoundBtn(Icons.more_horiz_rounded, size: 46, color: Colors.white, tip: L('المزيد', 'More'), onTap: _more))),
            Positioned(bottom: 0, left: 0, right: 0, child: Center(child: Tap(onTap: me ? _edit : null, child: Stack(clipBehavior: Clip.none, children: [
              Container(padding: const EdgeInsets.all(4), decoration: BoxDecoration(color: C.bg, shape: BoxShape.circle), child: Avatar(u, size: 96)),
              if (me) PositionedDirectional(bottom: 4, end: 2, child: Container(width: 28, height: 28, decoration: BoxDecoration(color: C.a, shape: BoxShape.circle, border: Border.all(color: C.bg, width: 3)), child: const Icon(Icons.edit_rounded, size: 13, color: C.onA))),
              // the level sits on the picture's edge, like a player card
              PositionedDirectional(
                  bottom: 1,
                  start: me ? 0 : null,
                  end: me ? null : 0,
                  child: Tap(
                      onTap: () => levelSheet(u),
                      label: L('المستوى', 'Level'),
                      child: Container(padding: const EdgeInsets.all(3), decoration: BoxDecoration(color: C.bg, shape: BoxShape.circle), child: LevelBadge((u.level['level'] as num?)?.toInt() ?? u.lv, size: 29)))),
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
              Flexible(child: Tap(onTap: () => copy('@${u.handle}'), child: Text('@${u.handle}', maxLines: 1, overflow: TextOverflow.ellipsis, textDirection: TextDirection.ltr, style: ts(13.5, c: C.mute)))),
              if (u.role == 'dev' || u.role == 'team') Text('  ·  ${u.role == 'dev' ? L('مطوّر Qumrh', 'Qumrh developer') : L('فريق Qumrh', 'Qumrh team')}', style: ts(13, w: 600, c: C.a)),
            ]),
            const SizedBox(height: 10),
            Row(children: [
              _stat(nf(u.posts > 0 ? u.posts : _posts.length), L('مقاطع', 'Clips'), null),
              _line(),
              if (me || u.followers != null || u.followersLabel.isNotEmpty) ...[
                _stat(u.followersLabel.isNotEmpty && !me ? u.followersLabel : nf(u.followers ?? 0), L('متابعون', 'Followers'), u.followers == null ? null : () => push<void>(PeopleScreen(handle: u.handle, followers: true, mine: me)), hidden: me && (u.followersLabel.isNotEmpty || u.j['hideFollowers'] == true)),
                _line(),
              ],
              if (!u.hidesFollowing) ...[
                _stat(nf(u.following), L('يتابعهم', 'Following'), () => push<void>(PeopleScreen(handle: u.handle, followers: false)), hidden: me && u.j['hideFollowing'] == true),
                _line(),
              ],
              _stat(nf(u.views), L('مشاهدات', 'Views'), null),
            ]),
            if (u.bio.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 10), child: Rich(u.bio, style: ts(14, h: 1.6))),
            const SizedBox(height: 14),
            if (me)
              Row(children: [
                Expanded(child: Btn(L('تعديل الملف', 'Edit profile'), wide: true, kind: 1, onTap: _edit)),
                const SizedBox(width: 10),
                Expanded(child: Btn(L('مشاركة الملف', 'Share profile'), wide: true, kind: 1, onTap: () => shareText('$kBase/@${u.handle}'))),
              ])
            else if (!u.blocked)
              Row(children: [
                Expanded(child: FollowBtn(u, small: false, wide: true, onChange: () => u.followed || u.private ? unawaited(reload()) : setState(() {}))),
                const SizedBox(width: 10),
                Expanded(child: Btn(L('رسالة', 'Message'), wide: true, kind: 1, icon: Icons.chat_bubble_rounded, onTap: () {
                  if (needAccount()) push<void>(ChatScreen(user: u));
                })),
              ]),
            if (u.links.isNotEmpty || u.gids.isNotEmpty)
              SizedBox(
                  height: 58,
                  child: Center(
                      child: ListView(shrinkWrap: true, scrollDirection: Axis.horizontal, padding: const EdgeInsets.only(top: 14), children: [
                    for (final e in u.links.entries)
                      if (linkNames[e.key] != null) _chip(linkIcons[e.key]!, linkNames[e.key]!, () => openUrl('${e.value}')),
                    for (final e in u.gids.entries)
                      if (gameIds[e.key] != null) _chip(Icons.sports_esports_rounded, '${gameIds[e.key]}: ${e.value}', () => copy('${e.value}', L('نُسخ ${e.value}', 'Copied ${e.value}'))),
                  ]))),
            if (got > 0 || tr.isNotEmpty || me)
              Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Material(
                      color: C.card,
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
    ]);
  }

  Future<void> _edit() async {
    await push<void>(const EditProfileScreen());
    await reload();
  }

  Widget _line() => Container(width: 1, height: 22, color: C.line2);

  Widget _chip(IconData i, String t, VoidCallback f) => Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: Material(
      color: C.card2,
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

/// The default cover: the mark's two arrows, repeated, in the player's colour.
class _Pattern extends StatelessWidget {
  const _Pattern(this.c);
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

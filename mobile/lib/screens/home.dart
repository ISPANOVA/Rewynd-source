import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show ScrollCacheExtent;

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/rich.dart';
import '../ui/theme.dart';
import '../ui/video.dart';
import 'auth.dart';
import 'create.dart';
import 'messages.dart';
import 'notifications.dart';
import 'post_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.shown});
  final ValueNotifier<bool> shown;
  @override
  State<HomeScreen> createState() => HomeScreenState();
}

class HomeScreenState extends State<HomeScreen> with AutomaticKeepAliveClientMixin {
  String tab = 'all';
  final feed = FeedPlay();
  final _sc = ScrollController();
  final Map<String, List<Post>> _l = {};
  final Set<String> _end = {};
  Object? _e;
  bool _busy = false;
  J? _announce;
  List<Post> _best = [];

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    tab = app.prefs.getString('homeTab') ?? 'all';
    if (tab == 'following' && !app.signedIn) tab = 'all';
    final c = app.cached('feed:$tab');
    if (c != null) _l[tab] = Post.list(c['posts']);
    widget.shown.addListener(_vis);
    app.posted.addListener(load);
    unawaited(load());
    final w = app.cached('feed:top');
    if (w != null) _best = Post.list(w['posts']);
    unawaited(_top());
    unawaited(Api.get('/api/s/announce').then((r) {
      final a = r['announce'];
      if (a is Map && mounted) setState(() => _announce = Map<String, dynamic>.from(a));
    }, onError: (_) {}));
  }

  void _vis() => widget.shown.value ? feed.resume() : feed.pause();

  @override
  void dispose() {
    widget.shown.removeListener(_vis);
    app.posted.removeListener(load);
    feed.dispose();
    _sc.dispose();
    super.dispose();
  }

  void top() {
    if (_sc.hasClients && _sc.offset > 10) {
      unawaited(_sc.animateTo(0, duration: const Duration(milliseconds: 420), curve: Curves.easeOutCubic));
    } else {
      unawaited(load());
    }
  }

  Future<void> _top() async {
    try {
      final r = await Api.get('/api/s/feed', query: {'tab': 'top'});
      app.cache('feed:top', r);
      if (mounted) setState(() => _best = Post.list(r['posts']));
    } catch (_) {}
  }

  Future<void> load() async {
    final t = tab;
    try {
      final r = await Api.get('/api/s/feed', query: {'tab': t});
      app.cache('feed:$t', r);
      if (!mounted) return;
      setState(() {
        _l[t] = Post.list(r['posts']);
        _end.remove(t);
        if (t == 'top' || _l[t]!.length < 20) _end.add(t);
        _e = null;
      });
      feed.kick();
    } catch (e) {
      if (!mounted) return;
      if (_l[t] == null) {
        setState(() => _e = e);
      } else {
        toast(friendly(e), bad: true);
      }
    }
  }

  Future<List<Post>> _more(Post last) async {
    if (_end.contains(tab)) return [];
    final t = tab, l = _l[t]!, r = await Api.get('/api/s/feed', query: {'tab': t, 'before': l.last.created});
    final have = {for (final p in l) p.id}, n = Post.list(r['posts']).where((p) => !have.contains(p.id)).toList();
    if (n.isEmpty) _end.add(t);
    if (mounted) setState(() => l.addAll(n));
    return n;
  }

  void _pick(String t) {
    if (t == 'following' && !needAccount()) return;
    setState(() {
      tab = t;
      _e = null;
      _l[t] ??= () {
        final c = app.cached('feed:$t');
        return c == null ? null : Post.list(c['posts']);
      }() ??
          const [];
      if (_l[t]!.isEmpty) _l.remove(t);
    });
    unawaited(app.prefs.setString('homeTab', t));
    if (_sc.hasClients) _sc.jumpTo(0);
    unawaited(load());
  }

  Future<void> _open(int i, Duration at, {bool talk = false}) async {
    feed.pause();
    await push<void>(ReelsScreen(posts: _l[tab]!, start: i, at: at, more: _more, openComments: talk));
    if (mounted && widget.shown.value) feed.resume();
  }

  /// The pictures of the next clips are decoded before they come into view.
  void _ahead(int i) {
    final l = _l[tab];
    if (l == null || app.dataSaver) return;
    for (var k = i + 1; k <= i + 2 && k < l.length; k++) {
      if (l[k].thumb.isNotEmpty) unawaited(precacheImage(picOf(l[k].thumb, fullW(context)), context, onError: (_, _) {}));
    }
  }

  Widget _tabs() => SizedBox(
      height: 44,
      child: Row(children: [
        for (final t in [('all', L('الجديد', 'New')), ('following', L('أتابعهم', 'Following')), ('top', L('الأفضل', 'Top'))])
          Expanded(
              child: Semantics(
                  button: true,
                  selected: tab == t.$1,
                  child: PressInk(
                      onTap: () => _pick(t.$1),
                      child: Stack(alignment: Alignment.center, children: [
                        Text(t.$2, style: ts(14.5, w: tab == t.$1 ? 700 : 500, c: tab == t.$1 ? C.text : C.mute)),
                        Positioned(bottom: 0, child: AnimatedContainer(duration: const Duration(milliseconds: 180), curve: Curves.easeOut, width: tab == t.$1 ? 30 : 0, height: 3, decoration: BoxDecoration(color: C.a, borderRadius: BorderRadius.circular(2)))),
                      ])))),
      ]));

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final l = _l[tab];
    return SafeArea(
        bottom: false,
        child: Column(children: [
          ListenableBuilder(
              listenable: app,
              builder: (_, _) => SizedBox(
                  height: 50,
                  width: double.infinity,
                  child: Stack(alignment: Alignment.center, children: [
                    Row(mainAxisSize: MainAxisSize.min, textDirection: TextDirection.ltr, children: [const Logo(size: 26), const SizedBox(width: 8), Text('Qumrh', style: ts(20, w: 800))]),
                    PositionedDirectional(
                        end: 6,
                        child: app.signedIn
                            ? Row(children: [
                                RoundBtn(Icons.chat_bubble_outline_rounded, size: 46, tip: L('الرسائل', 'Messages'), badge: app.unreadDm, onTap: () => _away(const MessagesScreen())),
                                RoundBtn(Icons.notifications_none_rounded, size: 46, tip: L('الإشعارات', 'Notifications'), badge: app.unreadNotes, onTap: () => _away(const NotificationsScreen())),
                              ])
                            : Padding(padding: const EdgeInsetsDirectional.only(end: 8), child: Btn(L('دخول', 'Sign in'), small: true, onTap: needAccount))),
                  ]))),
          _tabs(),
          const Divider(height: 1, color: C.line),
          Expanded(
              child: NotificationListener<ScrollNotification>(
                  onNotification: (n) {
                    feed.heard(n);
                    if (n.metrics.axis == Axis.vertical && n.metrics.extentAfter < 1600 && !_busy && l != null && l.isNotEmpty && !_end.contains(tab)) {
                      _busy = true;
                      unawaited(_more(l.last).then((_) {}, onError: (_) {}).whenComplete(() => _busy = false));
                    }
                    return false;
                  },
                  child: Pull(
                      onRefresh: load,
                      child: ListView.builder(
                          controller: _sc,
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: EdgeInsets.only(top: 12, bottom: 20 + MediaQuery.paddingOf(context).bottom),
                          addAutomaticKeepAlives: false,
                          scrollCacheExtent: const ScrollCacheExtent.pixels(700),
                          itemCount: l == null || l.isEmpty ? 2 : l.length + 2,
                          itemBuilder: (_, i) {
                            if (i == 0) return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [_banner(), if (tab == 'all') _week()]);
                            if (l == null) return _e != null ? Failed(_e!, () => unawaited(load())) : const Padding(padding: EdgeInsets.all(60), child: Rewinding());
                            if (l.isEmpty) {
                              return tab == 'following'
                                  ? Empty(icon: Icons.group_rounded, title: L('تابع لاعبين وألعابًا', 'Follow players and games'), sub: L('تظهر مقاطعهم هنا أولًا بأول.', 'Their clips show up here as they post.'))
                                  : Empty(icon: Icons.movie_rounded, title: L('لا توجد مقاطع بعد', 'No clips yet'), action: L('انشر أول مقطع', 'Post the first one'), onAction: () => createStart());
                            }
                            if (i == l.length + 1) return Padding(padding: const EdgeInsets.all(26), child: _end.contains(tab) ? const Center(child: Opacity(opacity: .35, child: Logo(size: 26, color: Colors.white))) : const Rewinding(size: 26));
                            final p = l[i - 1];
                            _ahead(i - 1);
                            return PostCard(p, feed, key: ValueKey('$tab${p.id}'), onOpen: (at) => _open(i - 1, at), onTalk: () => _open(i - 1, Duration.zero, talk: true), onGone: () => setState(() => l.remove(p)));
                          })))),
        ]));
  }

  /// The week's best, above the newest clips.
  Widget _week() {
    if (_best.length < 3) return const SizedBox.shrink();
    return Padding(
        padding: const EdgeInsets.only(bottom: 20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(14, 0, 4, 4),
              child: Row(children: [
                const Icon(Icons.emoji_events_rounded, color: C.a, size: 20),
                const SizedBox(width: 7),
                Expanded(child: Text(L('أفضل مقاطع الأسبوع', 'Best of the week'), style: ts(15.5, w: 700))),
                TextButton(onPressed: () => _pick('top'), child: Text(L('الكل', 'See all'), style: ts(13, w: 600, c: C.a))),
              ])),
          TopRow(_best),
        ]));
  }

  Future<void> _away(Widget w) async {
    feed.pause();
    await push<void>(w);
    if (mounted && widget.shown.value) feed.resume();
    unawaited(app.counts());
  }

  Widget _banner() {
    final a = _announce;
    if (a == null) return const SizedBox.shrink();
    final t = '${a['text'] ?? ''}', id = '${a['id'] ?? ''}', link = '${a['link'] ?? ''}';
    if (t.isEmpty || app.prefs.getString('annSeen') == id) return const SizedBox.shrink();
    return Container(
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 14),
        padding: const EdgeInsetsDirectional.fromSTEB(14, 6, 4, 6),
        decoration: BoxDecoration(color: C.a.withValues(alpha: .14), borderRadius: BorderRadius.circular(16)),
        child: Row(children: [
          Icon(Icons.campaign_rounded, color: C.a),
          const SizedBox(width: 10),
          Expanded(child: GestureDetector(onTap: link.isEmpty ? null : () => openUrl(link), child: Text(t, style: ts(13.5, h: 1.5)))),
          RoundBtn(Icons.close_rounded, size: 38, color: C.mute, tip: L('إغلاق', 'Close'), onTap: () {
            unawaited(app.prefs.setString('annSeen', id));
            setState(() => _announce = null);
          }),
        ]));
  }
}

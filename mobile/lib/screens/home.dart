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
  static const _names = ['all', 'following', 'top'];
  String tab = 'all';
  /// One for each tab: the same clip can be in two of them, and only the open tab plays.
  final Map<String, FeedPlay> _feeds = {for (final t in _names) t: FeedPlay()..on = false};
  FeedPlay get feed => _feeds[tab]!;
  late final PageController _pages;
  final Map<String, ScrollController> _scs = {for (final t in _names) t: ScrollController()};
  final Map<String, List<Post>> _l = {};
  final Map<String, Object> _err = {};
  final Map<String, DateTime> _at = {};
  final Set<String> _end = {}, _busy = {};
  J? _announce;
  List<Post> _best = [];

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    tab = app.prefs.getString('homeTab') ?? 'all';
    if (tab == 'following' && !app.signedIn) tab = 'all';
    _pages = PageController(initialPage: _names.indexOf(tab).clamp(0, 2));
    _remember(tab);
    feed.on = widget.shown.value;
    widget.shown.addListener(_vis);
    _in = app.signedIn;
    app.addListener(_who);
    app.posted.addListener(_posted);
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
    app.removeListener(_who);
    app.posted.removeListener(_posted);
    for (final f in _feeds.values) {
      f.dispose();
    }
    _pages.dispose();
    for (final c in _scs.values) {
      c.dispose();
    }
    super.dispose();
  }

  /// What this tab showed last time, at once.
  void _remember(String t) {
    if (_l[t] != null) return;
    final c = app.cached('feed:$t'), l = c == null ? const <Post>[] : Post.list(c['posts']);
    if (l.isNotEmpty) _l[t] = l;
  }

  /// Signed in or out: every tab is another person's now.
  bool _in = false;
  void _who() {
    if (_in == app.signedIn) return;
    _in = app.signedIn;
    setState(() {
      _l.remove('following');
      _at.clear();
    });
    unawaited(load());
  }

  /// I posted something: what I am looking at is read again, the others when they are opened.
  void _posted() {
    _at.clear();
    unawaited(load());
  }

  void top() {
    final sc = _scs[tab]!;
    if (sc.hasClients && sc.offset > 10) {
      unawaited(sc.animateTo(0, duration: const Duration(milliseconds: 420), curve: Curves.easeOutCubic));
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

  Future<void> load([String? of]) async {
    final t = of ?? tab;
    if (t == 'following' && !app.signedIn) return;
    try {
      final r = await Api.get('/api/s/feed', query: {'tab': t});
      app.cache('feed:$t', r);
      if (!mounted) return;
      setState(() {
        _at[t] = DateTime.now();
        _l[t] = Post.list(r['posts']);
        _end.remove(t);
        if (t == 'top' || _l[t]!.length < 20) _end.add(t);
        _err.remove(t);
      });
      feed.kick();
    } catch (e) {
      if (!mounted) return;
      if (_l[t] == null) {
        setState(() => _err[t] = e);
      } else {
        toast(friendly(e), bad: true);
      }
    }
  }

  Future<List<Post>> _more(String t) async {
    if (_end.contains(t) || (_l[t]?.isEmpty ?? true)) return [];
    final l = _l[t]!, r = await Api.get('/api/s/feed', query: {'tab': t, 'before': l.last.created});
    final have = {for (final p in l) p.id}, n = Post.list(r['posts']).where((p) => !have.contains(p.id)).toList();
    if (n.isEmpty) _end.add(t);
    if (mounted) setState(() => l.addAll(n));
    return n;
  }

  /// A tab was touched: slide to it; the one already open goes back to its top.
  void _pick(String t) {
    app.tick();
    if (t == tab) return top();
    if (t == 'following' && !needAccount()) return;
    final i = _names.indexOf(t);
    // two tabs away: straight there, so the one in between is not built for nothing
    if ((i - _names.indexOf(tab)).abs() > 1) {
      _pages.jumpToPage(i);
    } else {
      unawaited(_pages.animateToPage(i, duration: const Duration(milliseconds: 300), curve: Curves.easeOutCubic));
    }
  }

  void _turned(int i) {
    final t = _names[i];
    if (t == tab) return;
    feed.pause();
    setState(() {
      tab = t;
      _remember(t);
    });
    unawaited(app.prefs.setString('homeTab', t));
    // read again when it is new here or has been a while, and only from its top (nothing moves under a finger that was reading)
    final at = _at[t], sc = _scs[t]!;
    if (at == null || (DateTime.now().difference(at).inMinutes >= 2 && !(sc.hasClients && sc.offset > 10))) unawaited(load(t));
    if (widget.shown.value) feed.resume();
  }

  Future<void> _open(String t, int i, Duration at, {bool talk = false}) async {
    feed.pause();
    await push<void>(ReelsScreen(posts: _l[t]!, start: i, at: at, more: (_) => _more(t), openComments: talk));
    if (mounted && widget.shown.value) feed.resume();
  }

  /// The pictures of the next clips are decoded before they come into view.
  void _ahead(String t, int i) {
    final l = _l[t];
    if (l == null || app.dataSaver) return;
    for (var k = i + 1; k <= i + 2 && k < l.length; k++) {
      if (l[k].thumb.isNotEmpty) unawaited(precacheImage(picOf(l[k].thumb, fullW(context)), context, onError: (_, _) {}));
    }
  }

  /// The three tabs: the whole height answers to the finger, and the line under them moves with the page.
  Widget _tabs() => SizedBox(
      height: 46,
      child: LayoutBuilder(
          builder: (_, box) => AnimatedBuilder(
              animation: _pages,
              builder: (_, _) {
                final at = _pages.hasClients && _pages.position.haveDimensions ? _pages.page! : _names.indexOf(tab).toDouble(), w = box.maxWidth / 3;
                return Stack(children: [
                  Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    for (final (i, n) in [L('الجديد', 'New'), L('أتابعهم', 'Following'), L('الأفضل', 'Top')].indexed)
                      Expanded(
                          child: Semantics(
                              button: true,
                              selected: tab == _names[i],
                              child: Tap(
                                  onTap: () => _pick(_names[i]),
                                  child: Center(child: Text(n, style: ts(14.5, w: tab == _names[i] ? 700 : 500, c: Color.lerp(C.text, C.mute, (at - i).abs().clamp(0, 1).toDouble()))))))),
                  ]),
                  PositionedDirectional(start: (at + .5) * w - 14, bottom: 0, width: 28, height: 3, child: const DecoratedBox(decoration: BoxDecoration(color: C.a, borderRadius: BorderRadius.vertical(top: Radius.circular(3))))),
                ]);
              })));

  Widget _page(String t) {
    final l = _l[t], e = _err[t];
    if (t == 'following' && !app.signedIn) {
      return Center(child: SingleChildScrollView(child: Empty(icon: Icons.group_rounded, title: L('مقاطع من تتابعهم', 'Clips from people you follow'), sub: L('سجّل الدخول وتابع لاعبين وألعابًا لتظهر مقاطعهم هنا.', 'Sign in and follow players and games to see their clips here.'), action: L('تسجيل الدخول', 'Sign in'), onAction: needAccount)));
    }
    return NotificationListener<ScrollNotification>(
        onNotification: (n) {
          _feeds[t]!.heard(n);
          if (n.metrics.axis == Axis.vertical && n.metrics.extentAfter < 1600 && !_busy.contains(t) && l != null && l.isNotEmpty && !_end.contains(t)) {
            _busy.add(t);
            unawaited(_more(t).then((_) {}, onError: (_) {}).whenComplete(() => _busy.remove(t)));
          }
          return false;
        },
        child: Pull(
            onRefresh: () => load(t),
            child: ListView.builder(
                controller: _scs[t],
                physics: const AlwaysScrollableScrollPhysics(),
                padding: EdgeInsets.only(top: 12, bottom: 20 + MediaQuery.paddingOf(context).bottom),
                addAutomaticKeepAlives: false,
                scrollCacheExtent: const ScrollCacheExtent.pixels(700),
                itemCount: l == null || l.isEmpty ? 2 : l.length + 2,
                itemBuilder: (_, i) {
                  if (i == 0) return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [_banner(), if (t == 'all') _week()]);
                  if (l == null) return e != null ? Failed(e, () => unawaited(load(t))) : const Padding(padding: EdgeInsets.all(60), child: Rewinding());
                  if (l.isEmpty) {
                    return t == 'following'
                        ? Empty(icon: Icons.group_rounded, title: L('تابع لاعبين وألعابًا', 'Follow players and games'), sub: L('تظهر مقاطعهم هنا أولًا بأول.', 'Their clips show up here.'))
                        : Empty(icon: Icons.movie_rounded, title: L('لا توجد مقاطع بعد', 'No clips yet'), action: L('انشر أول مقطع', 'Post the first one'), onAction: () => createStart());
                  }
                  if (i == l.length + 1) return Padding(padding: const EdgeInsets.all(26), child: _end.contains(t) ? const Center(child: Opacity(opacity: .35, child: Logo(size: 26, color: Colors.white))) : const Rewinding(size: 26));
                  final p = l[i - 1];
                  _ahead(t, i - 1);
                  return PostCard(p, _feeds[t]!, key: ValueKey('$t${p.id}'), onOpen: (at) => _open(t, i - 1, at), onTalk: () => _open(t, i - 1, Duration.zero, talk: true), onGone: () => setState(() => l.remove(p)));
                })));
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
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
          Expanded(child: PageView.builder(controller: _pages, itemCount: 3, onPageChanged: _turned, itemBuilder: (_, i) => _Kept(key: ValueKey(i), child: _page(_names[i])))),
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

/// A tab that was opened stays where it was left.
class _Kept extends StatefulWidget {
  const _Kept({super.key, required this.child});
  final Widget child;
  @override
  State<_Kept> createState() => _KeptState();
}

class _KeptState extends State<_Kept> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;
  @override
  Widget build(BuildContext context) {
    super.build(context);
    return widget.child;
  }
}

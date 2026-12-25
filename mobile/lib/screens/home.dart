import 'dart:async';

import 'package:flutter/material.dart';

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

  Future<void> _open(int i, Duration at) async {
    feed.pause();
    await push<void>(ReelsScreen(posts: _l[tab]!, start: i, at: at, more: _more));
    if (mounted && widget.shown.value) feed.resume();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final l = _l[tab];
    return SafeArea(
        bottom: false,
        child: Column(children: [
          ListenableBuilder(
              listenable: app,
              builder: (_, _) => Padding(
                  padding: const EdgeInsets.fromLTRB(16, 6, 8, 4),
                  child: Row(children: [
                    const Logo(size: 28),
                    const SizedBox(width: 9),
                    Text('Qumrh', style: ts(20, w: 800)),
                    const Spacer(),
                    if (app.signedIn) ...[
                      RoundBtn(Icons.chat_bubble_outline_rounded, tip: L('الرسائل', 'Messages'), badge: app.unreadDm, onTap: () => _away(const MessagesScreen())),
                      RoundBtn(Icons.notifications_none_rounded, size: 44, tip: L('الإشعارات', 'Notifications'), badge: app.unreadNotes, onTap: () => _away(const NotificationsScreen())),
                    ] else
                      Padding(padding: const EdgeInsetsDirectional.only(end: 8), child: Btn(L('دخول', 'Sign in'), small: true, onTap: needAccount)),
                  ]))),
          Padding(
              padding: const EdgeInsets.fromLTRB(16, 2, 16, 8),
              child: Seg<String>(value: tab, onChanged: _pick, items: [('all', L('الجديد', 'New')), ('following', L('أتابعهم', 'Following')), ('top', L('الأفضل', 'Top'))])),
          Expanded(
              child: NotificationListener<ScrollNotification>(
                  onNotification: (n) {
                    if (n is ScrollEndNotification || n is ScrollUpdateNotification && (n.dragDetails == null)) feed.kick();
                    if (n.metrics.axis == Axis.vertical && n.metrics.extentAfter < 900 && !_busy && l != null && l.isNotEmpty) {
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
                          padding: const EdgeInsets.only(top: 4, bottom: 20),
                          itemCount: 1 + (l == null || l.isEmpty ? 1 : l.length + 1),
                          itemBuilder: (_, i) {
                            if (i == 0) return _banner();
                            if (l == null) return _e != null ? Failed(_e!, load) : const Padding(padding: EdgeInsets.all(48), child: Rewinding());
                            if (l.isEmpty) {
                              return tab == 'following'
                                  ? Empty(icon: Icons.group_rounded, title: L('تابع لاعبين وألعابًا', 'Follow players and games'), sub: L('تظهر مقاطعهم هنا أولًا بأول.', 'Their clips show up here as they post.'))
                                  : Empty(icon: Icons.movie_rounded, title: L('لا توجد مقاطع بعد', 'No clips yet'), action: L('انشر أول مقطع', 'Post the first one'), onAction: () => createStart());
                            }
                            if (i == l.length + 1) return Padding(padding: const EdgeInsets.all(26), child: _end.contains(tab) ? const Center(child: Opacity(opacity: .35, child: Logo(size: 26, color: Colors.white))) : const Rewinding(size: 26));
                            final p = l[i - 1];
                            return PostCard(p, feed, key: ValueKey('$tab${p.id}'), onOpen: (at) => _open(i - 1, at), onGone: () => setState(() => l.remove(p)));
                          })))),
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

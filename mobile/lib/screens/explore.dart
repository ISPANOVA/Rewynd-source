import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/theme.dart';
import 'lists.dart';
import 'post_screen.dart';

class ExploreScreen extends StatefulWidget {
  const ExploreScreen({super.key});
  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> with AutomaticKeepAliveClientMixin {
  J? _x;
  List<Game> _games = [];
  List<User> _people = [];
  List<Post> _new = []; // an empty week: the newest clips instead
  Object? _e;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    final c = app.cached('ex'), g = app.cached('games');
    if (c != null) _x = c;
    if (g != null) _games = [for (final x in jList(g['games'])) Game(x)];
    unawaited(_load());
  }

  Future<void> _load() async {
    try {
      final r = await Future.wait([Api.get('/api/s/explore'), Api.get('/api/s/games'), Api.get('/api/s/suggest')]);
      app.cache('ex', r[0]);
      app.cache('games', r[1]);
      if (!mounted) return;
      setState(() {
        _x = r[0];
        _games = [for (final x in jList(r[1]['games'])) Game(x)];
        _people = [for (final x in jList(r[2]['users'])) User(x)];
        _e = null;
        _by.clear();
      });
      if (_g.isNotEmpty) unawaited(_game(_g));
      if (jList(r[0]['posts']).isEmpty) {
        final n = Post.list((await Api.get('/api/s/feed'))['posts']);
        if (mounted) setState(() => _new = n);
      }
    } catch (e) {
      if (mounted) setState(() => _e = e);
    }
  }

  // ---- what is hot: this week's clips, or one game's most popular ----
  String _g = '';
  final Map<String, List<Post>> _by = {};
  Future<void> _game(String g) async {
    setState(() => _g = g);
    if (g.isEmpty || _by[g] != null) return;
    await attempt(() async {
      final r = Post.list((await Api.get('/api/s/feed', query: {'game': g, 'sort': 'top'}))['posts']);
      if (mounted) setState(() => _by[g] = r);
    });
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final top = Post.list(_x?['posts']), tags = jList(_x?['tags']), hot = _g.isEmpty ? (top.isNotEmpty ? top : _new) : _by[_g];
    return SafeArea(
        bottom: false,
        child: Column(children: [
          Padding(
              padding: const EdgeInsets.fromLTRB(14, 8, 14, 8),
              child: Semantics(
                  button: true,
                  child: Tap(
                      onTap: () => push<void>(const SearchScreen()),
                      child: Container(
                          height: 48,
                          padding: const EdgeInsets.symmetric(horizontal: 14),
                          decoration: BoxDecoration(color: C.card2, borderRadius: BorderRadius.circular(14)),
                          child: Row(children: [const Icon(Icons.search_rounded, color: C.text2), const SizedBox(width: 10), Expanded(child: Text(L('لاعب، لعبة، #هاشتاج', 'Player, game, #hashtag'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(14.5, c: C.mute)))]))))),
          Expanded(
              child: _x == null
                  ? (_e != null ? Failed(_e!, _load) : const Rewinding())
                  : Pull(
                      onRefresh: _load,
                      child: ListView(padding: EdgeInsets.only(bottom: 28 + MediaQuery.paddingOf(context).bottom), children: [
                        Padding(
                            padding: const EdgeInsetsDirectional.fromSTEB(14, 8, 14, 10),
                            child: Row(children: [
                              Expanded(child: Text(_g.isEmpty && top.isEmpty ? L('أحدث المقاطع', 'New clips') : L('رائج الآن', 'Trending now'), style: ts(19, w: 800))),
                              if (_games.isNotEmpty)
                                Material(
                                    color: C.card2,
                                    borderRadius: BorderRadius.circular(12),
                                    clipBehavior: Clip.antiAlias,
                                    child: PressInk(
                                        onTap: () => menu([
                                              Act(_g.isEmpty ? Icons.check_circle_rounded : Icons.apps_rounded, L('كل الألعاب', 'All games'), () => _game('')),
                                              for (final g in _games.take(12)) Act(_g == g.name ? Icons.check_circle_rounded : Icons.sports_esports_rounded, iso(g.name), () => _game(g.name)),
                                            ], title: L('أي لعبة؟', 'Which game?')),
                                        child: Padding(
                                            padding: const EdgeInsetsDirectional.fromSTEB(12, 10, 8, 10),
                                            child: Row(mainAxisSize: MainAxisSize.min, children: [
                                              ConstrainedBox(constraints: const BoxConstraints(maxWidth: 140), child: Text(_g.isEmpty ? L('كل الألعاب', 'All games') : iso(_g), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, w: 600))),
                                              const Icon(Icons.expand_more_rounded, size: 20, color: C.text2),
                                            ])))),
                            ])),
                        if (hot == null)
                          const Padding(padding: EdgeInsets.all(40), child: Rewinding())
                        else if (hot.isEmpty)
                          Padding(padding: const EdgeInsets.fromLTRB(14, 0, 14, 8), child: Container(padding: const EdgeInsets.all(18), decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(14)), child: Text(L('لا توجد مقاطع هنا بعد.', 'No clips here yet.'), style: ts(14, c: C.text2))))
                        else
                          Padding(padding: const EdgeInsets.symmetric(horizontal: 14), child: _Mosaic(hot)),
                        if (_games.isNotEmpty) ...[
                          Section(L('ألعاب شائعة', 'Popular games'), more: L('كل الألعاب', 'All games'), onMore: () => push<void>(GamesScreen(_games)), pad: 14),
                          SizedBox(
                              height: 196,
                              child: ListView.separated(
                                  scrollDirection: Axis.horizontal,
                                  padding: const EdgeInsets.symmetric(horizontal: 14),
                                  itemCount: _games.length.clamp(0, 14),
                                  separatorBuilder: (_, _) => const SizedBox(width: 10),
                                  itemBuilder: (_, i) => SizedBox(width: 118, child: GameTile(_games[i])))),
                        ],
                        if (tags.isNotEmpty) ...[
                          Section(L('هاشتاجات', 'Hashtags'), pad: 14),
                          Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 14),
                              child: Wrap(spacing: 8, runSpacing: 8, children: [
                                for (final t in tags)
                                  Material(
                                      color: C.card2,
                                      borderRadius: BorderRadius.circular(12),
                                      clipBehavior: Clip.antiAlias,
                                      child: PressInk(
                                          onTap: () => push<void>(TagScreen(tag: '${t['tag']}')),
                                          child: Padding(
                                              padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 12),
                                              child: Row(mainAxisSize: MainAxisSize.min, textDirection: TextDirection.ltr, children: [Text('#${t['tag']}', textDirection: TextDirection.ltr, style: ts(13.5, w: 600)), const SizedBox(width: 7), Text(nf(t['n'] as num), style: ts(12.5, c: C.mute))]))))
                              ])),
                        ],
                        if (_people.isNotEmpty) ...[
                          Section(L('لاعبون قد تعرفهم', 'Players to follow'), pad: 14),
                          for (final u in _people.take(8)) UserRow(u),
                        ],
                      ]))),
        ]));
  }
}

/// Two big pictures, then three, then two: the first ones are the most popular.
class _Mosaic extends StatelessWidget {
  const _Mosaic(this.l);
  final List<Post> l;
  @override
  Widget build(BuildContext context) {
    final rows = <List<int>>[];
    var at = 0;
    for (final n in [2, 3, 2, 3]) {
      if (at >= l.length || (rows.isNotEmpty && l.length - at < n)) break;
      final k = n.clamp(1, l.length - at);
      rows.add([for (var i = 0; i < k; i++) at + i]);
      at += k;
    }
    return LayoutBuilder(
        builder: (_, box) => Column(children: [
              for (final r in rows)
                Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: SizedBox(
                        height: ((box.maxWidth - 8 * (r.length - 1)) / r.length * (r.length == 1 ? .62 : r.length == 2 ? 1.28 : 1.5)).clamp(120, 420),
                        child: Row(children: [
                          for (final i in r) ...[
                            if (i != r.first) const SizedBox(width: 8),
                            Expanded(child: TallTile(l[i], big: r.length < 3, onTap: () => push<void>(ReelsScreen(posts: l, start: i)))),
                          ]
                        ]))),
            ]));
  }
}

class GameTile extends StatelessWidget {
  const GameTile(this.g, {super.key, this.onTap});
  final Game g;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => Tap(
      onTap: onTap ?? () => push<void>(GameScreen(name: g.name)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
            child: ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: SizedBox.expand(
                    child: Pic(g.cover.isNotEmpty ? g.cover : '${g.raw['thumb'] ?? ''}',
                        cacheW: 360, fallback: Container(color: C.card2, alignment: Alignment.center, padding: const EdgeInsets.all(8), child: Text(iso(g.name), textAlign: TextAlign.center, maxLines: 3, style: ts(12.5, w: 700, c: C.text2))))))),
        const SizedBox(height: 6),
        Text(iso(g.name), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, w: 600)),
        if (g.n > 0) Text(clipsN(g.n), style: ts(11.5, c: C.mute)),
      ]));
}

class GamesScreen extends StatefulWidget {
  const GamesScreen(this.games, {super.key});
  final List<Game> games;
  @override
  State<GamesScreen> createState() => _GamesScreenState();
}

class _GamesScreenState extends State<GamesScreen> {
  String _q = '';
  @override
  Widget build(BuildContext context) {
    final l = [for (final g in widget.games) if (_q.isEmpty || g.name.toLowerCase().contains(_q)) g];
    return Scaffold(
        appBar: AppBar(title: Text(L('الألعاب', 'Games'))),
        body: Column(children: [
          Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 10), child: TextField(decoration: InputDecoration(prefixIcon: const Icon(Icons.search_rounded, color: C.mute), hintText: L('ابحث عن لعبة…', 'Find a game…')), onChanged: (v) => setState(() => _q = v.trim().toLowerCase()))),
          Expanded(child: GridView.builder(padding: const EdgeInsets.fromLTRB(16, 0, 16, 24), gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 130, mainAxisExtent: 200, mainAxisSpacing: 14, crossAxisSpacing: 10), itemCount: l.length, itemBuilder: (_, i) => GameTile(l[i]))),
        ]));
  }
}

class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});
  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _t = TextEditingController();
  List<User> _u = [];
  List<Game> _g = [];
  bool _busy = false, _done = false;
  Timer? _w;
  List<User> _people = [];

  @override
  void initState() {
    super.initState();
    unawaited(Api.get('/api/s/suggest').then((r) {
      if (mounted) setState(() => _people = [for (final x in jList(r['users'])) User(x)]);
    }, onError: (_) {}));
  }

  List<String> get _recent => app.prefs.getStringList('recent') ?? [];
  void _remember(String s) {
    if (s.length < 2) return;
    unawaited(app.prefs.setStringList('recent', [s, ..._recent.where((x) => x != s)].take(10).toList()));
  }

  @override
  void dispose() {
    _w?.cancel();
    _t.dispose();
    super.dispose();
  }

  void _type(String v) {
    _w?.cancel();
    setState(() => _done = false);
    if (v.trim().isEmpty) return;
    _w = Timer(const Duration(milliseconds: 300), () => unawaited(_go(v.trim())));
  }

  Future<void> _go(String q) async {
    setState(() => _busy = true);
    try {
      final r = await Api.get('/api/s/search', query: {'q': q.replaceFirst('@', '')});
      if (!mounted || _t.text.trim() != q) return;
      setState(() {
        _u = [for (final x in jList(r['users'])) User(x)];
        _g = [for (final x in jList(r['games'])) Game(x)];
        _done = true;
      });
    } catch (e) {
      toast(friendly(e), bad: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final q = _t.text.trim(), tag = RegExp(r'^#?([\p{L}\p{N}_]{2,30})$', unicode: true).firstMatch(q);
    return Scaffold(
        appBar: AppBar(
            titleSpacing: 0,
            title: Padding(
                padding: const EdgeInsetsDirectional.only(end: 14),
                child: TextField(
                    controller: _t,
                    autofocus: true,
                    onChanged: _type,
                    onSubmitted: _remember,
                    textInputAction: TextInputAction.search,
                    decoration: InputDecoration(
                        hintText: L('لاعب، لعبة، #هاشتاج', 'Player, game, #hashtag'),
                        suffixIcon: _busy
                            ? const SizedBox(width: 20, child: Rewinding(size: 18))
                            : q.isEmpty
                                ? null
                                : IconButton(
                                    tooltip: L('مسح', 'Clear'),
                                    icon: const Icon(Icons.close_rounded, color: C.mute),
                                    onPressed: () {
                                      _t.clear();
                                      _type('');
                                    }))))),
        body: ListView(children: [
          if (q.isEmpty) ...[
            if (_recent.isNotEmpty)
              Section(L('عمليات البحث الأخيرة', 'Recent searches'), more: L('مسح', 'Clear'), onMore: () async {
                await app.prefs.remove('recent');
                setState(() {});
              }),
            for (final r in _recent)
              Tile(Icons.history_rounded, r, trailing: const SizedBox.shrink(), onTap: () {
                _t.text = r;
                _type(r);
              }),
            if (_people.isNotEmpty) Section(L('لاعبون قد يعجبونك', 'Players you may like')),
            for (final u in _people.take(8)) UserRow(u),
          ] else ...[
            if (tag != null)
              Tile(Icons.tag_rounded, '#${tag[1]}', onTap: () {
                _remember(q);
                push<void>(TagScreen(tag: tag[1]!));
              }),
            if (_g.isNotEmpty) ...[
              Section(L('الألعاب', 'Games')),
              SizedBox(height: 180, child: ListView.separated(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 16), itemCount: _g.length, separatorBuilder: (_, _) => const SizedBox(width: 10), itemBuilder: (_, i) => SizedBox(width: 108, child: GameTile(_g[i])))),
            ],
            if (_u.isNotEmpty) Section(L('اللاعبون', 'Players')),
            for (final u in _u)
              Listener(onPointerUp: (_) => _remember(q), child: UserRow(u)),
            if (_done && _u.isEmpty && _g.isEmpty) Empty(icon: Icons.search_off_rounded, title: L('لا توجد نتائج لـ «$q»', 'Nothing found for “$q”')),
          ],
        ]));
  }
}

import 'dart:async';
import 'dart:io';
import 'dart:math' as math;

import 'package:dio/dio.dart' show CancelToken;
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/edit.dart';
import '../core/live.dart';
import '../core/drafts.dart';
import '../core/mine.dart';
import '../core/models.dart';
import '../core/plays.dart';
import '../core/share.dart';
import '../core/upload.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import '../ui/video.dart';
import 'auth.dart';
import 'compose.dart';
import 'create.dart';
import 'editor.dart' show EditorScreen, fileVideo;
import 'pro.dart';
import 'remote.dart';

/// The library: everything recorded on the PC, the cloud, and what was made here.
class LibraryScreen extends StatefulWidget {
  const LibraryScreen({super.key});
  @override
  State<LibraryScreen> createState() => LibraryScreenState();
}

class LibraryScreenState extends State<LibraryScreen> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;
  Future<void> load() => mine.load();

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return SafeArea(bottom: false, child: MyClips(many: true, head: Words(L('مكتبتي', 'My library'), style: ts(29, w: 800, h: 1.3)), onPick: (c) => openClip(c)));
  }
}

/// The grid of my own clips, by day, with the PC it comes from on top. Used by the library and by "New clip".
class MyClips extends StatefulWidget {
  const MyClips({super.key, required this.onPick, this.head, this.top, this.many = false});

  /// Whether several clips can be picked here, to save or delete them together.
  final bool many;
  final void Function(MyClip) onPick;
  final Widget? head;
  final Widget? top;
  @override
  State<MyClips> createState() => _MyClipsState();
}

class _MyClipsState extends State<MyClips> {
  String _f = 'all', _q = '';
  bool _find = false, _on = false;
  List<Object> _rows = [];
  int _cols = 2;
  Object _made = 0;

  @override
  void initState() {
    super.initState();
    unawaited(mine.open());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final on = TickerMode.valuesOf(context).enabled; // only while this page is the one on the screen
    if (on == _on) return;
    _on = on;
    mine.watch(on);
    if (on && mine.known) unawaited(mine.load());
  }

  @override
  void dispose() {
    if (_on) mine.watch(false);
    super.dispose();
  }

  List<MyClip> _list() {
    final l = switch (_f) {
      'cloud' => mine.cloudClips,
      'phone' => mine.phoneClips,
      'draft' => const <MyClip>[],
      'fav' => [for (final c in mine.pcClips) if (c.fav) c],
      final f when f.startsWith('g:') => [for (final c in mine.pcClips) if (c.game == f.substring(2)) c],
      _ => mine.all
    };
    return _q.isEmpty ? l : [for (final c in l) if (c.title.toLowerCase().contains(_q) || c.game.toLowerCase().contains(_q)) c];
  }

  /// Rows of the list (a day, or a line of clips) are worked out once per change, not on every frame.
  void _build(int cols) {
    final key = Object.hash(_f, _q, cols, mine.pcClips, mine.cloudClips, mine.phoneClips, app.lang);
    if (key == _made) return;
    _made = key;
    _cols = cols;
    final l = _list(), rows = <Object>[];
    // everything from the PC stands as it was played: one card for each time a game was open
    if (widget.many && _q.isEmpty && (_f == 'all' || _f == 'fav' || _f.startsWith('g:'))) {
      var day = '';
      for (final p in playsOf(l, mine.plays)) {
        final d = dayWord(p.at);
        if (d != day) rows.add(_Day(p.at, day = d));
        rows.add(p);
      }
      _rows = rows;
      return;
    }
    var last = '';
    List<MyClip>? line;
    for (final c in l) {
      final d = dayWord(c.at);
      if (d != last) {
        last = d;
        rows.add(d);
        line = null;
      }
      if (line == null || line.length == cols) rows.add(line = []);
      line.add(c);
    }
    _rows = rows;
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: Listenable.merge([app, mine, drafts]),
      builder: (context, _) {
        if (_f == 'draft' && drafts.list.isEmpty) _f = 'all';
        _build((MediaQuery.sizeOf(context).width / 260).ceil().clamp(2, 5));
        final games = <String, int>{};
        for (final c in mine.pcClips) {
          if (c.game.isNotEmpty) games[c.game] = (games[c.game] ?? 0) + 1;
        }
        final gs = games.entries.toList()..sort((a, b) => b.value - a.value);
        final any = mine.pcClips.isNotEmpty || mine.cloudClips.isNotEmpty || mine.phoneClips.isNotEmpty || drafts.list.isNotEmpty;
        final pick = widget.many ? mine.picked : null;
        return Column(children: [
          if (pick != null)
            _pickHead(pick)
          else if (widget.head != null)
            Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(18, 8, 8, 2),
                child: SizedBox(
                    height: 52,
                    child: Row(children: [
                      Expanded(
                          child: _find
                              ? TextField(
                                  autofocus: true,
                                  decoration: InputDecoration(isDense: true, prefixIcon: Icon(Icons.search_rounded, color: C.mute, size: 20), hintText: L('ابحث بالاسم أو اللعبة…', 'Search by name or game…')),
                                  onChanged: (v) => setState(() => _q = v.trim().toLowerCase()))
                              : widget.head!),
                      if (any)
                        RoundBtn(_find ? Icons.close_rounded : Icons.search_rounded, size: 46, tip: L('بحث', 'Search'), onTap: () => setState(() {
                              _find = !_find;
                              _q = '';
                            })),
                      if (widget.many && _f != 'draft' && _rows.isNotEmpty) RoundBtn(Icons.checklist_rounded, size: 46, tip: L('تحديد مقاطع', 'Select clips'), onTap: () => mine.pickMode(true)),
                    ]))),
          if (widget.many && pick == null && !_find && mine.all.isNotEmpty) _totals(games.length),
          ?widget.top,
          if (app.signedIn && mine.linked && pick == null) _device(),
          if (any)
            Padding(
                padding: const EdgeInsets.only(top: 6, bottom: 2),
                child: Seg<String>(scroll: true, value: _f, onChanged: (v) => setState(() => _f = v), items: [
                  ('all', L('الكل', 'All')),
                  if (mine.pcClips.any((c) => c.fav)) ('fav', L('المفضلة', 'Favourites')),
                  if (mine.cloudClips.isNotEmpty || (app.me?.proOn ?? false)) ('cloud', L('السحابة', 'Cloud')),
                  if (drafts.list.isNotEmpty && pick == null) ('draft', L('المسودات ${drafts.list.length}', 'Drafts ${drafts.list.length}')),
                  if (mine.phoneClips.isNotEmpty) ('phone', L('على الهاتف', 'On this phone')),
                  for (final g in gs.take(12)) ('g:${g.key}', iso(g.key)),
                ])),
          Expanded(
              child: Pull(
                  onRefresh: mine.load,
                  child: CustomScrollView(physics: const AlwaysScrollableScrollPhysics(), slivers: [
                    if (_f == 'cloud' && app.signedIn) SliverToBoxAdapter(child: _cloudBar()),
                    if (_f == 'draft')
                      SliverToBoxAdapter(child: _drafts())
                    else if (!app.signedIn)
                      SliverToBoxAdapter(child: Empty(icon: Icons.computer_rounded, title: L('مقاطع كمبيوترك هنا', 'Your PC clips, here'), sub: L('سجّل الدخول بالحساب نفسه الذي تستخدمه على الكمبيوتر.', 'Sign in with the same account you use on your PC.'), action: L('تسجيل الدخول', 'Sign in'), onAction: needAccount))
                    else if (!mine.known)
                      SliverToBoxAdapter(child: mine.error != null ? Failed(mine.error!, () => unawaited(mine.load())) : const Padding(padding: EdgeInsets.all(48), child: Rewinding()))
                    else if (!mine.linked)
                      const SliverToBoxAdapter(child: _Connect())
                    else if (mine.pcs.isEmpty)
                      const SliverToBoxAdapter(child: _Waiting()),
                    if (_f != 'draft' && _rows.isEmpty && mine.known && mine.linked && mine.pcs.isNotEmpty)
                      SliverToBoxAdapter(
                          child: _q.isNotEmpty
                              ? Empty(icon: Icons.search_off_rounded, title: L('لا توجد نتائج', 'Nothing found'))
                              : _f == 'cloud'
                                  ? Empty(icon: Icons.cloud_rounded, title: L('السحابة فارغة', 'Your cloud is empty'), sub: L('افتح أي مقطع واختر «حفظ في السحابة» ليبقى متاحًا حتى والكمبيوتر مغلق.', 'Open any clip and pick “Keep in my cloud” to have it even while the PC is off.'))
                                  : Empty(icon: Icons.movie_rounded, title: L('لا توجد مقاطع بعد', 'No clips yet'), sub: L('العب واضغط زر الحفظ على الكمبيوتر، فيظهر المقطع هنا خلال لحظات.', 'Play and press your save key on the PC; the clip shows up here in moments.'))),
                    SliverPadding(
                        padding: EdgeInsets.only(bottom: 28 + MediaQuery.paddingOf(context).bottom),
                        sliver: SliverList.builder(
                            itemCount: _rows.length,
                            itemBuilder: (_, i) {
                              final r = _rows[i];
                              if (r is _Day) return _DayHead(r, first: i == 0);
                              if (r is Play) return _PlayCard(r, key: ValueKey('${r.from}${r.game}'), pick: pick, onPick: widget.onPick);
                              if (r is String) return Padding(padding: const EdgeInsets.fromLTRB(16, 14, 16, 8), child: Text(r, style: ts(14, w: 700, c: C.text2)));
                              final l = r as List<MyClip>;
                              return Padding(
                                  padding: const EdgeInsets.fromLTRB(12, 0, 12, 14),
                                  child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                    for (var k = 0; k < _cols; k++) ...[
                                      if (k > 0) const SizedBox(width: 10),
                                      Expanded(
                                          child: k < l.length
                                              ? ClipTile(l[k],
                                                  picked: pick?.contains(l[k].key),
                                                  onTap: () => pick != null ? mine.pickClip(l[k]) : widget.onPick(l[k]),
                                                  onHold: !widget.many
                                                      ? null
                                                      : () {
                                                          app.bump();
                                                          pick != null ? mine.pickClip(l[k]) : mine.pickMode(true, l[k]);
                                                        })
                                              : const SizedBox.shrink()),
                                    ]
                                  ]));
                            })),
                  ]))),
          if (pick != null) _pickBar([for (final c in mine.all) if (pick.contains(c.key)) c]),
        ]);
      });

  /// How much there is, in one line under the name of the page.
  Widget _totals(int games) {
    final st = ts(14, w: 500, c: C.mute), b = ts(14, w: 700, c: C.text), n = mine.all.length;
    // one and two are words of their own in Arabic
    List<Widget> part(int n, String one, String two, String few, String many, String en, String ens) => app.ar && n < 3
        ? [Text(n == 1 ? one : two, style: b)]
        : [Num('$n', style: b, from: '0'), Text(' ${L(n % 100 >= 3 && n % 100 <= 10 ? few : many, n == 1 ? en : ens)}', style: st)];
    return Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(18, 0, 18, 14),
        child: Row(children: [
          ...part(n, 'مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا', 'clip', 'clips'),
          if (games > 0) ...[Text('   ·   ', style: st), ...part(games, 'لعبة واحدة', 'لعبتان', 'ألعاب', 'لعبة', 'game', 'games')],
        ]));
  }

  Widget _pickHead(Set<String> p) {
    final shown = {for (final r in _rows) for (final c in r is Play ? r.clips : r is List<MyClip> ? r : const <MyClip>[]) c.key}, all = shown.isNotEmpty && p.containsAll(shown);
    return Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(6, 8, 10, 4),
        child: SizedBox(
            height: 48,
            child: Row(children: [
              RoundBtn(Icons.close_rounded, size: 46, tip: L('إلغاء التحديد', 'Stop selecting'), onTap: () => mine.pickMode(false)),
              const SizedBox(width: 4),
              Expanded(child: Text(p.isEmpty ? L('اختر المقاطع', 'Pick clips') : clipsN(p.length), style: ts(18, w: 700))),
              Btn(all ? L('إلغاء الكل', 'Clear all') : L('تحديد الكل', 'Select all'), small: true, kind: 1, onTap: () {
                all ? p.removeAll(shown) : p.addAll(shown);
                setState(() {});
              }),
            ])));
  }

  Widget _pickBar(List<MyClip> l) {
    final one = l.length == 1 && l.first.from != From.cloud;
    Widget b(IconData i, String t, VoidCallback? f, {Color? c}) => Expanded(
        child: Semantics(
            button: true,
            enabled: f != null,
            child: Tap(
                onTap: f,
                child: Opacity(
                    opacity: f == null ? .35 : 1,
                    child: Padding(padding: const EdgeInsets.symmetric(vertical: 10), child: Column(mainAxisSize: MainAxisSize.min, children: [Icon(i, size: 24, color: c ?? C.text), const SizedBox(height: 4), Text(t, maxLines: 1, style: ts(12, w: 600, c: c))]))))));
    return Container(
        margin: EdgeInsets.fromLTRB(14, 0, 14, MediaQuery.paddingOf(context).bottom - 8 > 0 ? MediaQuery.paddingOf(context).bottom - 8 : 0),
        decoration: BoxDecoration(color: C.card2, borderRadius: leaf(26)),
        child: Row(children: [
          b(Icons.download_rounded, L('حفظ في الهاتف', 'Save'), l.any((c) => c.from != From.phone || !kIsWeb) ? () => saveMany(l) : null),
          b(Icons.edit_rounded, L('تغيير الاسم', 'Rename'), one ? () => renameClip(l.first) : null),
          b(Icons.delete_outline_rounded, L('حذف', 'Delete'), l.isEmpty ? null : () => deleteClips(l), c: C.bad),
        ]));
  }

  Widget _device() {
    final p = mine.current;
    if (p == null) return const SizedBox.shrink();
    return Padding(
        padding: const EdgeInsets.fromLTRB(14, 0, 14, 6),
        child: Material(
            color: C.card,
            borderRadius: leaf(24),
            clipBehavior: Clip.antiAlias,
            child: PressInk(
                onTap: pcMenu,
                child: Padding(
                    padding: const EdgeInsetsDirectional.fromSTEB(12, 12, 12, 12),
                    child: Row(children: [
                      Container(width: 44, height: 44, decoration: BoxDecoration(color: mine.online ? C.a : C.card3, borderRadius: leaf(22)), child: Icon(Icons.computer_rounded, size: 21, color: mine.online ? C.onA : C.mute)),
                      const SizedBox(width: 13),
                      Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(iso('${p['name']}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(15.5, w: 700)),
                        Row(children: [
                          Container(width: 7, height: 7, decoration: BoxDecoration(shape: BoxShape.circle, color: mine.online ? C.ok : C.mute)),
                          const SizedBox(width: 6),
                          Flexible(child: Text(mine.online ? L('متصل · ${clipsN(mine.pcClips.length)}', 'Online · ${clipsN(mine.pcClips.length)}') : L('غير متصل، آخر ظهور ${iso(ago((p['seen'] as num).toInt()))}', 'Offline, last seen ${ago((p['seen'] as num).toInt())}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, c: C.mute))),
                        ]),
                      ])),
                      Icon(Icons.expand_more_rounded, color: C.mute, size: 22),
                      const SizedBox(width: 8),
                      if (widget.many) Btn(L('تحكم', 'Remote'), small: true, icon: Icons.settings_remote_rounded, onTap: () => push<void>(const RemoteScreen())),
                    ])))));
  }

  Widget _drafts() => Padding(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 14),
      child: Wrap(spacing: 10, runSpacing: 14, children: [
        for (final d in drafts.list)
          SizedBox(
              width: (MediaQuery.sizeOf(context).width - 24 - 10 * (_cols - 1)) / _cols - .5,
              child: Tap(
                  onTap: () => openDraft(d),
                  onLongPress: () => _dropDraft(d),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    AspectRatio(
                        aspectRatio: 16 / 9.4,
                        child: ClipRRect(
                            borderRadius: leaf(18),
                            child: Stack(fit: StackFit.expand, children: [
                              // the picture changes under the same name, so it is keyed by the time it was saved
                              Image.file(File(d.pic), key: ValueKey(d.at), fit: BoxFit.cover, errorBuilder: (_, _, _) => ColoredBox(color: C.card2, child: Icon(Icons.movie_rounded, color: C.mute))),
                              PositionedDirectional(top: 2, end: 2, child: RoundBtn(Icons.delete_outline_rounded, size: 38, color: Colors.white, tip: L('حذف', 'Delete'), onTap: () => _dropDraft(d))),
                              PositionedDirectional(bottom: 6, end: 6, child: Container(padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3), decoration: BoxDecoration(color: Colors.black.withValues(alpha: .72), borderRadius: BorderRadius.circular(6)), child: Text(clock(d.ms / 1000), style: ts(11.5, w: 600, c: Colors.white, h: 1.15)))),
                            ]))),
                    const SizedBox(height: 7),
                    Text(d.title.isEmpty ? L('مسودة', 'Draft') : iso(d.title), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, w: 600)),
                    Text(iso(ago(d.at)), style: ts(11.5, c: C.mute)),
                  ])))
      ]));

  Future<void> _dropDraft(Draft d) async {
    if (await ask(L('حذف هذه المسودة؟', 'Delete this draft?'), yes: L('حذف', 'Delete'), danger: true)) await drafts.remove(d.id);
  }

  Widget _cloudBar() {
    final pro = mine.cloud['pro'] == true;
    return Padding(
        padding: const EdgeInsets.fromLTRB(12, 8, 12, 2),
        child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: C.card, borderRadius: leaf(22)),
            child: Column(children: [
              Row(children: [
                Icon(Icons.cloud_rounded, color: C.ink, size: 22),
                const SizedBox(width: 10),
                Expanded(child: Text(L('${iso(size(mine.used))} من ${iso(size(mine.quota))}', '${size(mine.used)} of ${size(mine.quota)}'), style: ts(14, w: 600))),
                if (pro) Btn(L('رفع فيديو', 'Upload'), small: true, kind: 1, icon: Icons.upload_rounded, onTap: uploadToCloud),
              ]),
              const SizedBox(height: 10),
              ClipRRect(borderRadius: BorderRadius.circular(4), child: LinearProgressIndicator(minHeight: 6, value: (mine.used / mine.quota).clamp(0, 1).toDouble(), color: C.a, backgroundColor: C.card3)),
            ])));
  }
}

/// A day in the library: its number large, the word for it and the month beside it.
class _Day {
  const _Day(this.at, this.word);
  final int at;
  final String word;
}

class _DayHead extends StatelessWidget {
  const _DayHead(this.d, {required this.first});
  final _Day d;
  final bool first;
  static const _w = [('الاثنين', 'Monday'), ('الثلاثاء', 'Tuesday'), ('الأربعاء', 'Wednesday'), ('الخميس', 'Thursday'), ('الجمعة', 'Friday'), ('السبت', 'Saturday'), ('الأحد', 'Sunday')];
  static const _m = [('يناير', 'January'), ('فبراير', 'February'), ('مارس', 'March'), ('أبريل', 'April'), ('مايو', 'May'), ('يونيو', 'June'), ('يوليو', 'July'), ('أغسطس', 'August'), ('سبتمبر', 'September'), ('أكتوبر', 'October'), ('نوفمبر', 'November'), ('ديسمبر', 'December')];
  @override
  Widget build(BuildContext context) {
    final t = DateTime.fromMillisecondsSinceEpoch(d.at), w = _w[t.weekday - 1], m = _m[t.month - 1], day = L(w.$1, w.$2), near = !d.word.contains(RegExp(r'\d')); // today or yesterday
    return Padding(
        padding: EdgeInsetsDirectional.fromSTEB(18, first ? 12 : 30, 18, 6),
        child: Semantics(
            header: true,
            child: Row(children: [
              Text('${t.day}', style: ts(40, w: 800, h: 1.1)),
              const SizedBox(width: 11),
              Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(near ? d.word : day, style: ts(15, w: 700, c: near ? C.a : C.text, h: 1.35)),
                Text('${L(m.$1, m.$2)}${t.year == DateTime.now().year ? '' : ' ${t.year}'}', style: ts(12.5, c: C.mute, h: 1.35)),
              ])),
            ])));
  }
}

/// How long a game was played, in words.
String playedFor(int s) {
  final m = (s / 60).round(), h = m ~/ 60, r = m % 60;
  String mins(int n) => L(arN(n, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'), '$n min');
  if (h == 0) return mins(math.max(1, m));
  final hs = L(arN(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة'), h == 1 ? '1 hour' : '$h hours');
  return r < 5 ? hs : L('$hs و${mins(r)}', '$hs ${mins(r)}');
}

Widget clipPic(MyClip c, {int w = 480}) {
  final none = ColoredBox(color: C.card2, child: Center(child: Icon(Icons.movie_rounded, color: C.mute)));
  return c.from == From.phone && !kIsWeb ? Image.file(File(c.pic), fit: BoxFit.cover, cacheWidth: w, errorBuilder: (_, _, _) => none) : Pic(c.pic, cacheW: w, fallback: none);
}

/// One time a game was played: a wide picture with its name and how long, and its clips under it.
class _PlayCard extends StatelessWidget {
  const _PlayCard(this.p, {super.key, required this.pick, required this.onPick});
  final Play p;
  final Set<String>? pick;
  final void Function(MyClip) onPick;

  @override
  Widget build(BuildContext context) {
    final l = p.clips, one = l.length == 1, first = l.first, all = pick != null && l.every((c) => pick!.contains(c.key));
    final playing = mine.online && p.game.isNotEmpty && live.pcs[mine.pc]?['game'] == p.game && identical(p.clips.first, mine.pcClips.firstOrNull);
    final name = p.game.isNotEmpty
        ? iso(p.game)
        : one && first.title.isNotEmpty
            ? iso(tidy(first.title))
        : first.from == From.cloud
            ? L('من السحابة', 'From the cloud')
            : first.from == From.phone
                ? L('من الهاتف', 'Made on this phone')
                : L('سطح المكتب', 'Desktop');
    final when = iso(hm(first.at)), full = '${dayWord(first.at)} · $when';
    void open() {
      if (pick != null) {
        app.tick();
        for (final c in l) {
          if (pick!.contains(c.key) == all) mine.pickClip(c);
        }
      } else {
        one ? onPick(first) : unawaited(push<void>(PlayScreen(p, title: name, sub: _sub(full, playing), onPick: onPick)));
      }
    }

    void hold(MyClip c) {
      app.bump();
      pick != null ? mine.pickClip(c) : mine.pickMode(true, c);
    }

    return Padding(
        padding: const EdgeInsets.fromLTRB(14, 8, 14, 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Tap(
              scale: .975,
              label: '$name، ${clipsN(l.length)}',
              onTap: open,
              onLongPress: () => hold(first),
              child: ClipRRect(
                  borderRadius: leaf(28),
                  child: SizedBox(
                      height: one ? 196 : 176,
                      width: double.infinity,
                      child: Stack(fit: StackFit.expand, children: [
                        clipPic(first, w: 900),
                        const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [.2, 1], colors: [Color(0x14000000), Color(0xD1000000)]))),
                        PositionedDirectional(
                            start: 20,
                            end: 20,
                            bottom: 16,
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(24, w: 800, c: Colors.white, h: 1.3)),
                              const SizedBox(height: 1),
                              Text(one && p.game.isNotEmpty && first.title.isNotEmpty ? '${iso(tidy(first.title))} · $when' : _sub(when, playing), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, w: 500, c: Colors.white.withValues(alpha: .85))),
                            ])),
                        PositionedDirectional(
                            top: 12,
                            end: 12,
                            child: pick != null
                                ? _check(all)
                                : Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
                                    decoration: BoxDecoration(color: const Color(0x99000000), borderRadius: BorderRadius.circular(16)),
                                    child: Text(one ? clock(first.dur) : clipsN(l.length), style: ts(12.5, w: 700, c: Colors.white, h: 1.2)))),
                        if (one) PositionedDirectional(top: 12, start: 12, child: _marks(first)),
                      ])))),
          if (!one)
            Padding(
                padding: const EdgeInsets.only(top: 8),
                child: SizedBox(
                    height: 88,
                    child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: l.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 8),
                        itemBuilder: (_, i) => _Mini(l[i], picked: pick?.contains(l[i].key), onTap: () => pick != null ? mine.pickClip(l[i]) : onPick(l[i]), onHold: () => hold(l[i]))))),
        ]));
  }

  String _sub(String when, bool playing) => playing
      ? L('تلعبها الآن', 'You are playing it now')
      : p.known && p.secs >= 60
          ? L('$when · لعبت ${playedFor(p.secs)}', '$when · played ${playedFor(p.secs)}')
          : when;
}

Widget _check(bool on) => Container(
    width: 26,
    height: 26,
    decoration: BoxDecoration(shape: BoxShape.circle, color: on ? C.a : const Color(0x99000000), border: Border.all(color: on ? C.a : Colors.white, width: 2)),
    child: on ? const Icon(Icons.check_rounded, size: 18, color: C.onA) : null);

Widget _marks(MyClip c) => Row(mainAxisSize: MainAxisSize.min, children: [
      for (final (on, i, t) in [(c.cloud.isNotEmpty, Icons.cloud_rounded, L('في السحابة', 'In the cloud')), (c.fav, Icons.star_rounded, L('مفضل', 'Favourite'))])
        if (on) Container(margin: const EdgeInsetsDirectional.only(end: 4), padding: const EdgeInsets.all(5), decoration: BoxDecoration(color: const Color(0x99000000), borderRadius: BorderRadius.circular(8)), child: Icon(i, size: 13, color: i == Icons.star_rounded ? C.sun : Colors.white, semanticLabel: t))
    ]);

/// A clip in the row under its game.
class _Mini extends StatelessWidget {
  const _Mini(this.c, {required this.onTap, required this.onHold, this.picked});
  final MyClip c;
  final VoidCallback onTap, onHold;
  final bool? picked;
  @override
  Widget build(BuildContext context) => Tap(
      label: c.name.isEmpty ? L('مقطع', 'Clip') : c.name,
      onTap: onTap,
      onLongPress: onHold,
      child: SizedBox(
          width: 148,
          child: ClipRRect(
              borderRadius: leaf(18),
              child: Stack(fit: StackFit.expand, children: [
                clipPic(c, w: 380),
                const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.center, end: Alignment.bottomCenter, colors: [Colors.transparent, Color(0xB3000000)]))),
                PositionedDirectional(top: 6, start: 6, child: _marks(c)),
                PositionedDirectional(
                    bottom: 6,
                    start: 9,
                    end: 8,
                    child: Row(children: [
                      Expanded(child: Text(c.title.isEmpty ? hm(c.at) : iso(tidy(c.title)), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11, w: 600, c: Colors.white, h: 1.25))),
                      if (c.dur > 0) ...[const SizedBox(width: 6), Text(clock(c.dur), style: ts(11, w: 700, c: Colors.white, h: 1.25))],
                    ])),
                if (picked != null) ...[
                  if (picked!) Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(borderRadius: leaf(18), border: Border.all(color: C.a, width: 3)))),
                  PositionedDirectional(top: 6, end: 6, child: _check(picked!)),
                ],
              ]))));
}

/// All the clips of one time a game was played.
class PlayScreen extends StatelessWidget {
  const PlayScreen(this.p, {super.key, required this.title, required this.sub, required this.onPick});
  final Play p;
  final String title, sub;
  final void Function(MyClip) onPick;
  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: mine,
      builder: (context, _) {
        final cols = (MediaQuery.sizeOf(context).width / 260).ceil().clamp(2, 5), tall = (MediaQuery.sizeOf(context).width - 24 - 10 * (cols - 1)) / cols * 9.4 / 16 + 50;
        final have = {for (final c in mine.all) c.key: c}, l = [for (final c in p.clips) ?have[c.key]]; // what was deleted meanwhile is gone here too
        return Scaffold(
            body: CustomScrollView(slivers: [
          SliverAppBar(
              pinned: true,
              expandedHeight: 230,
              backgroundColor: C.bg,
              foregroundColor: Colors.white,
              systemOverlayStyle: bars(true),
              flexibleSpace: FlexibleSpaceBar(
                  background: Stack(fit: StackFit.expand, children: [
                clipPic(l.firstOrNull ?? p.clips.first, w: 1080),
                DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [0, .35, 1], colors: [const Color(0x8C000000), const Color(0x26000000), C.light ? const Color(0xCC000000) : C.bg]))),
                PositionedDirectional(
                    start: 16,
                    end: 16,
                    bottom: 14,
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(27, w: 800, c: Colors.white, h: 1.3)),
                      Text('$sub · ${clipsN(l.length)}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, w: 500, c: Colors.white70)),
                    ])),
              ]))),
          if (l.isEmpty) SliverToBoxAdapter(child: Empty(icon: Icons.movie_rounded, title: L('لا توجد مقاطع هنا الآن', 'No clips here any more'))),
          SliverPadding(
              padding: EdgeInsets.fromLTRB(12, 14, 12, 24 + MediaQuery.paddingOf(context).bottom),
              sliver: SliverGrid.builder(
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: cols, mainAxisSpacing: 12, crossAxisSpacing: 10, mainAxisExtent: tall),
                  itemCount: l.length,
                  itemBuilder: (_, i) => ClipTile(l[i], onTap: () => onPick(l[i])))),
        ]));
      });
}

/// Which PC the library shows; also where it is disconnected.
Future<void> pcMenu() => menu([
      for (final p in mine.pcs)
        Act(p['id'] == mine.pc ? Icons.check_circle_rounded : Icons.computer_rounded, '${p['name']}', () => mine.pick('${p['id']}'),
            sub: '${clipsN((p['n'] as num?) ?? 0)} · ${mine.isOn(p['id']) ? L('متصل', 'online') : L('آخر ظهور ${iso(ago((p['seen'] as num).toInt()))}', 'last seen ${ago((p['seen'] as num).toInt())}')}'),
      Act(Icons.add_rounded, L('إضافة كمبيوتر آخر', 'Add another PC'), () => ask(L('أضف كمبيوترًا آخر', 'Add another PC'), sub: L('افتح Qumrh على الكمبيوتر الآخر وسجّل الدخول بالحساب نفسه، فيظهر هنا وحده.', 'Open Qumrh on the other PC and sign in with the same account; it shows up here by itself.'), yes: L('حسنًا', 'OK'), only: true)),
      Act(Icons.link_off_rounded, L('إلغاء الربط', 'Disconnect'), () async {
        if (!await ask(L('إلغاء ربط الكمبيوتر؟', 'Disconnect your PC?'), sub: L('تختفي قائمة مقاطع الكمبيوتر من الهاتف وتُحذف من حسابك. المقاطع نفسها تبقى على الكمبيوتر.', 'The list of PC clips leaves this phone and your account. The clips themselves stay on the PC.'), yes: L('إلغاء الربط', 'Disconnect'), danger: true)) return;
        await attempt(mine.unlink, ok: L('أُلغي الربط', 'Disconnected'));
      }, danger: true),
    ], title: L('كمبيوترك', 'Your PC'));

Future<void> uploadToCloud() async {
  final f = await ImagePicker().pickVideo(source: ImageSource.gallery);
  if (f == null) return;
  final t = await askText(L('اسم المقطع', 'Clip name'), max: 120, yes: L('رفع', 'Upload'));
  if (t == null) return;
  final id = await withProgress<String>(L('جاري الرفع إلى السحابة…', 'Uploading to your cloud…'), (on, c) => cloudUpload(f, t, on: on, cancel: c), sub: L('اترك التطبيق مفتوحًا', 'Keep the app open'));
  if (id != null) {
    toast(L('وصل المقطع إلى سحابتك', 'It’s in your cloud'));
    await mine.load();
  }
}

/// Before the first time: what connecting does, in plain words, and one button.
class _Connect extends StatefulWidget {
  const _Connect();
  @override
  State<_Connect> createState() => _ConnectState();
}

class _ConnectState extends State<_Connect> {
  bool _busy = false;
  @override
  Widget build(BuildContext context) => Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
      child: Container(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 20),
          decoration: BoxDecoration(color: C.card, borderRadius: leaf(30)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [Icon(Icons.computer_rounded, size: 40, color: C.text), SizedBox(width: 10), Icon(Icons.sync_alt_rounded, size: 24, color: C.ink), SizedBox(width: 10), Icon(Icons.smartphone_rounded, size: 36, color: C.text)]),
            const SizedBox(height: 18),
            Text(L('اربط كمبيوترك', 'Connect your PC'), style: ts(21, w: 800)),
            const SizedBox(height: 6),
            Text(L('يظهر هنا كل ما سجّلته على الكمبيوتر، ويصل كل مقطع جديد وحده.', 'Everything you recorded on your PC shows here, and each new clip arrives by itself.'), style: ts(14.5, c: C.text2, h: 1.6)),
            const SizedBox(height: 14),
            for (final x in [
              (Icons.list_alt_rounded, L('يرسل الكمبيوتر قائمة المقاطع وصورًا صغيرة لها إلى حسابك فقط.', 'Your PC sends the list of clips and small pictures of them, to your account only.')),
              (Icons.play_circle_rounded, L('الفيديو نفسه لا يُرسل إلا عندما تفتحه، وتُحذف نسخته بعد يوم.', 'A video itself is sent only when you open it, and that copy is deleted after a day.')),
            ])
              Padding(padding: const EdgeInsets.only(bottom: 10), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Icon(x.$1, size: 20, color: C.mute), const SizedBox(width: 10), Expanded(child: Text(x.$2, style: ts(13, c: C.text2, h: 1.55)))])),
            const SizedBox(height: 8),
            Btn(L('ربط الكمبيوتر', 'Connect my PC'), wide: true, busy: _busy, icon: Icons.link_rounded, onTap: () async {
              setState(() => _busy = true);
              await attempt(mine.link);
              if (mounted) setState(() => _busy = false);
            }),
          ])));
}

class _Waiting extends StatelessWidget {
  const _Waiting();
  @override
  Widget build(BuildContext context) => Empty(
      icon: Icons.computer_rounded,
      title: L('افتح Qumrh على الكمبيوتر', 'Open Qumrh on your PC'),
      sub: L('استخدم الحساب نفسه (@${iso(app.me?.handle ?? '')})، والإصدار 1.4.10 أو أحدث. تظهر مقاطعك هنا خلال نصف دقيقة.', 'Use the same account (@${app.me?.handle ?? ''}) and version 1.4.10 or newer. Your clips show up here within half a minute.'),
      quiet: true,
      action: L('إلغاء الربط', 'Disconnect'),
      onAction: () => attempt(mine.unlink));
}

class ClipTile extends StatelessWidget {
  const ClipTile(this.c, {super.key, required this.onTap, this.onHold, this.picked});
  final MyClip c;
  final VoidCallback onTap;
  final VoidCallback? onHold;

  /// null: not picking; otherwise whether this one is picked.
  final bool? picked;
  @override
  Widget build(BuildContext context) {
    final none = ColoredBox(color: C.card2, child: Center(child: Icon(Icons.movie_rounded, color: C.mute)));
    return Semantics(
        button: true,
        selected: picked,
        child: Tap(
            behavior: HitTestBehavior.opaque,
            onTap: onTap,
            onLongPress: onHold,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              AspectRatio(
                  aspectRatio: 16 / 9.4,
                  child: ClipRRect(
                      borderRadius: leaf(18),
                      child: Stack(fit: StackFit.expand, children: [
                        if (c.from == From.phone && !kIsWeb) Image.file(File(c.pic), fit: BoxFit.cover, cacheWidth: 480, errorBuilder: (_, _, _) => none) else Pic(c.pic, cacheW: 480, fallback: none),
                        PositionedDirectional(
                            top: 6,
                            start: 6,
                            child: Row(children: [
                              if (c.cloud.isNotEmpty) _mark(Icons.cloud_rounded, L('في السحابة', 'In the cloud')),
                              if (c.from == From.phone) _mark(Icons.smartphone_rounded, L('على الهاتف', 'On this phone')),
                              if (c.fav) _mark(Icons.star_rounded, L('مفضل', 'Favourite'), C.a),
                            ])),
                        if (c.dur > 0) PositionedDirectional(bottom: 6, end: 6, child: Container(padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3), decoration: BoxDecoration(color: Colors.black.withValues(alpha: .72), borderRadius: BorderRadius.circular(6)), child: Text(clock(c.dur), style: ts(11.5, w: 600, c: Colors.white, h: 1.15)))),
                        if (picked != null) ...[
                          Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(color: picked! ? const Color(0x40000000) : null, borderRadius: leaf(18), border: picked! ? Border.all(color: C.a, width: 3) : null))),
                          PositionedDirectional(
                              top: 7,
                              end: 7,
                              child: Container(
                                  width: 26,
                                  height: 26,
                                  decoration: BoxDecoration(shape: BoxShape.circle, color: picked! ? C.a : const Color(0x99000000), border: Border.all(color: picked! ? C.a : Colors.white, width: 2)),
                                  child: picked! ? const Icon(Icons.check_rounded, size: 18, color: C.onA) : null)),
                        ],
                      ]))),
              const SizedBox(height: 7),
              Text(c.name.isEmpty ? L('مقطع', 'Clip') : iso(tidy(c.name)), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, w: 600)),
              Text(c.title.isNotEmpty && c.game.isNotEmpty ? '${iso(c.game)} · ${hm(c.at)}' : hm(c.at), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, c: C.mute)),
            ])));
  }

  Widget _mark(IconData i, String t, [Color col = Colors.white]) => Container(margin: const EdgeInsetsDirectional.only(end: 4), padding: const EdgeInsets.all(4), decoration: BoxDecoration(color: Colors.black.withValues(alpha: .66), borderRadius: BorderRadius.circular(6)), child: Icon(i, size: 13, color: col, semanticLabel: t));
}

// ---------------- several clips at once, and their names ----------------
Future<bool> _pcHere() async {
  if (mine.online) return true;
  await mine.load(cloudToo: false);
  if (mine.online) return true;
  toast(L('كمبيوترك غير متصل. شغّله وافتح Qumrh عليه أولًا.', 'Your PC is offline. Turn it on and open Qumrh there first.'), bad: true);
  return false;
}

/// Answers the new name, or null when nothing was changed.
Future<String?> renameClip(MyClip c) async {
  if (c.from == From.pc && !await _pcHere()) return null;
  final n = await askText(L('اسم المقطع', 'Clip name'), initial: c.title, hint: c.game, max: 100, sub: c.from == From.pc ? L('يتغير اسم الملف على الكمبيوتر أيضًا.', 'The file on your PC gets this name too.') : null);
  if (n == null || n == c.title) return null;
  final ok = c.from == From.phone
      ? await attempt(() => mine.renameHere(c, n), ok: L('تغيّر الاسم', 'Renamed'))
      : await withProgress<bool>(L('جاري تغيير الاسم…', 'Renaming…'), (_, _) async {
            await mine.pcOrder('ren', [c], name: n);
            return true;
          }) ??
          false;
  if (!ok) return null;
  if (c.from == From.pc) toast(L('تغيّر الاسم', 'Renamed'));
  mine.pickMode(false);
  return n;
}

Future<bool> deleteClips(List<MyClip> l) async {
  final pc = [for (final c in l) if (c.from == From.pc) c], cl = [for (final c in l) if (c.from == From.cloud) c], ph = [for (final c in l) if (c.from == From.phone) c];
  final kept = pc.any((c) => c.cloud.isNotEmpty);
  final sub = [
    if (pc.isNotEmpty) L('مقاطع الكمبيوتر تنتقل إلى سلة المحذوفات على «${iso(mine.current?['name'] ?? '')}»، وتستطيع استعادتها من هناك.', 'PC clips move to the Recycle Bin on “${mine.current?['name'] ?? ''}”; you can bring them back from there.'),
    if (kept) L('ما حفظته منها في السحابة يبقى فيها.', 'Copies you kept in your cloud stay there.'),
    if (cl.isNotEmpty) L('مقاطع السحابة تُحذف نهائيًا ويتوقف رابطها.', 'Cloud clips are deleted for good and their links stop working.'),
    if (ph.isNotEmpty) L('مقاطع الهاتف تُحذف من التطبيق نهائيًا.', 'Clips on this phone are deleted from the app for good.'),
  ].join('\n');
  if (!await ask(l.length == 1 ? L('حذف هذا المقطع؟', 'Delete this clip?') : L('حذف ${arN(l.length, 'مقطع', 'مقطعين', 'مقاطع', 'مقطعًا')}؟', 'Delete ${clipsN(l.length)}?'), sub: sub, yes: L('حذف', 'Delete'), danger: true)) return false;
  if (pc.isNotEmpty && !await _pcHere()) return false;
  final done = await withProgress<bool>(L('جاري الحذف…', 'Deleting…'), (on, stop) async {
    var n = 0;
    void step(int k) => on((n += k) / l.length);
    for (final c in ph) {
      await mine.removeHere(c);
      step(1);
    }
    for (final c in cl) {
      if (stop.isCancelled) break;
      await Api.del('/api/s/cloud/${c.id}');
      step(1);
    }
    for (var i = 0; i < pc.length && !stop.isCancelled; i += 100) {
      final part = pc.sublist(i, (i + 100).clamp(0, pc.length));
      await mine.pcOrder('del', part);
      step(part.length);
    }
    return true;
  });
  await mine.load();
  if (done != true) return false;
  mine.pickMode(false);
  toast(l.length == 1 ? L('حُذف المقطع', 'Clip deleted') : L('حُذفت المقاطع', 'Clips deleted'));
  return true;
}

/// Each clip in turn: from the PC (a light copy), the cloud, or this phone, into the Qumrh album.
Future<void> saveMany(List<MyClip> l) async {
  if (l.isEmpty || !await galleryOk()) return;
  J? inCloud(MyClip c) => c.from == From.cloud ? c.raw : _inCloud(c);
  if (l.any((c) => c.from == From.pc && inCloud(c) == null) && !await _pcHere()) return;
  final say = ValueNotifier(''), bad = <MyClip>[];
  Object? why;
  final n = await withProgress<int>(L('جاري الحفظ في الهاتف…', 'Saving to the phone…'), say: say, (on, stop) async {
    var ok = 0;
    for (final (i, c) in l.indexed) {
      if (stop.isCancelled) break;
      if (l.length > 1) say.value = L('المقطع ${i + 1} من ${l.length}', 'Clip ${i + 1} of ${l.length}');
      void part(double v) => on((i + v) / l.length);
      part(.02);
      String? tmp;
      try {
        var f = '';
        if (c.from == From.phone) {
          f = mine.fileOf(c);
        } else {
          final x = inCloud(c), url = x != null ? '${x['file']}' : await _askPc(c, 'view', (v) => part(v * .6), stop);
          f = tmp = await tmpFile('qumrh-many-$i.mp4');
          await Api.download(url, f, onProgress: (v) => part(x != null ? v : .6 + v * .4), cancel: stop);
        }
        if (await putInGallery(f)) {
          ok++;
        } else {
          break; // no room or no permission: the rest would end the same way
        }
      } catch (e) {
        if (stop.isCancelled) break;
        bad.add(c);
        why = e;
      } finally {
        if (tmp != null) unawaited(File(tmp).delete().then((_) {}, onError: (_) {}));
      }
    }
    return ok;
  });
  if ((n ?? 0) > 0) toast(n == l.length ? L('حُفظ في ألبوم Qumrh', 'Saved to the Qumrh album') : L('حُفظ ${clipsN(n!)} من ${l.length}', 'Saved $n of ${l.length}'));
  if (bad.isEmpty) {
    if (n == l.length) mine.pickMode(false);
  } else {
    // what did not arrive stays picked, so it can be tried again
    mine.pickOnly(bad);
    if ((n ?? 0) == 0) toast(friendly(why!), bad: true);
  }
}

// ---------------- what happens when a clip is picked ----------------
/// Asks the PC for a clip and waits for it: '' when it can't be had. Answers the address of the video (or, for the cloud, its id).
Future<String?> fromPc(MyClip c, {String kind = 'view'}) async {
  if (!mine.online) {
    await mine.load(cloudToo: false);
    if (!mine.online) {
      await ask(L('كمبيوترك غير متصل', 'Your PC is offline'), sub: L('الفيديو نفسه محفوظ على «${mine.current?['name'] ?? ''}». شغّله وافتح Qumrh عليه، ثم حاول مرة أخرى. لتشاهد مقطعًا والكمبيوتر مغلق، احفظه في السحابة أولًا.', 'The video itself is on “${mine.current?['name'] ?? ''}”. Turn it on, open Qumrh there and try again. To watch a clip while the PC is off, keep it in your cloud first.'), yes: L('حسنًا', 'OK'), only: true);
      return null;
    }
  }
  return withProgress<String>(kind == 'cloud' ? L('الكمبيوتر يرفع المقطع إلى سحابتك…', 'Your PC is sending the clip to your cloud…') : L('جاري إحضار المقطع من الكمبيوتر…', 'Getting the clip from your PC…'), (on, stop) => _askPc(c, kind, on, stop), sub: L('يصل خلال لحظات', 'It takes a moment'));
}

/// The asking itself, without a window.
Future<String> _askPc(MyClip c, String kind, void Function(double) on, CancelToken stop) async {
  var a = await Api.post('/api/s/pc/ask', {'pc': mine.pc, 'clip': c.id, 'kind': kind});
  final id = '${a['id']}', end = DateTime.now().add(Duration(minutes: kind == 'cloud' ? 60 : 12));
  var quiet = DateTime.now();
  var last = '';
  while (true) {
    if ('${a['state']}' == 'done') return kind == 'cloud' ? '${a['cloud']}' : '${a['url']}';
    if ('${a['state']}' == 'fail') throw ApiError('pc ${a['err']}', 400);
    if (stop.isCancelled) {
      unawaited(Api.del('/api/s/pc/ask/$id').then((_) {}, onError: (_) {}));
      throw ApiError('cancelled', -1);
    }
    final now = '${a['state']}${a['pct']}';
    if (now != last) {
      last = now;
      quiet = DateTime.now();
    }
    if (DateTime.now().difference(quiet).inSeconds > (a['state'] == 'wait' ? 50 : 150) || DateTime.now().isAfter(end)) throw ApiError('pc quiet', 408);
    on(((a['pct'] as num?) ?? 0) / 100);
    // over the open line the PC says how far it is as it goes; otherwise it is asked about
    final h = live.up ? await live.next((m) => m['t'] == 'ask' && m['id'] == id, const Duration(seconds: 3)) : await Future<J?>.delayed(const Duration(milliseconds: 1200));
    a = h != null && h['state'] != 'done' ? {...a, 'state': h['state'], 'pct': h['pct'], 'err': h['err']} : await Api.get('/api/s/pc/ask/$id');
  }
}

J? _inCloud(MyClip c) => c.cloud.isEmpty ? null : mine.cloudClips.where((x) => x.id == c.cloud).firstOrNull?.raw;
int get _most => (app.me?.longClips ?? false) ? 185 : 65;

/// Opens one of my clips to watch, post, edit, save or share it.
Future<void> openClip(MyClip c) async {
  final t = c.name;
  if (c.from == From.phone) {
    final f = mine.fileOf(c);
    await push<void>(ClipViewer(file: f, title: t, onPost: () => postFile(f, title: c.title), acts: [
      Act(Icons.content_cut_rounded, L('قص وتعديل', 'Trim and edit'), () => openEditor([f], title: c.title)),
      Act(Icons.download_rounded, L('حفظ في الهاتف', 'Save to the phone'), () async {
        if (await putInGallery(f)) toast(L('حُفظ في ألبوم Qumrh', 'Saved to the Qumrh album'));
      }),
      Act(Icons.ios_share_rounded, L('إرسال إلى تطبيق آخر', 'Send to another app'), () => shareFile(f)),
      ..._own(c),
    ]));
    return;
  }
  final x = c.from == From.cloud ? c.raw : _inCloud(c);
  if (x != null) {
    await push<void>(ClipViewer(url: '${x['file']}', title: t, onPost: () => postClip(c), acts: [
      Act(Icons.content_cut_rounded, L('قص وتعديل', 'Trim and edit'), () async {
        final f = await fetchVideo('${x['file']}', 'cloud-${x['id']}');
        if (f != null) await openEditor([f], title: c.title, game: c.game);
      }),
      Act(Icons.link_rounded, L('نسخ الرابط', 'Copy link'), () => copy('${x['url']}', L('تم نسخ الرابط', 'Link copied'))),
      Act(Icons.ios_share_rounded, L('مشاركة الرابط', 'Share the link'), () => shareText('$t\n${x['url']}')),
      Act(Icons.download_rounded, L('حفظ في الهاتف', 'Save to the phone'), () => saveToGallery('${x['file']}', '${x['id']}')),
      Act(Icons.delete_outline_rounded, L('حذف من السحابة', 'Delete from the cloud'), () async {
        if (!await ask(L('حذف هذا المقطع من السحابة؟', 'Delete this clip from the cloud?'), sub: L('سيتوقف رابطه عن العمل، ولا يمكن استعادته من هنا.', 'Its link stops working and it can’t be brought back from here.'), yes: L('حذف', 'Delete'), danger: true)) return;
        if (await attempt(() => Api.del('/api/s/cloud/${x['id']}'), ok: L('حُذف', 'Deleted'))) {
          navKey.currentState!.pop();
          await mine.load();
        }
      }, danger: true),
    ]));
    return;
  }
  if (!mine.online) {
    await mine.load(cloudToo: false);
    if (!mine.online) {
      await fromPc(c); // it says the PC is off
      return;
    }
  }
  // To post, edit, save or share it the whole clip is fetched, once; to watch it, it starts while the PC is still sending the rest.
  String? got;
  Future<String?> whole() async => got ??= await fromPc(c);
  Future<String?> here() async {
    final u = await whole();
    return u == null || u.isEmpty ? null : fetchVideo(u, 'pc-${c.id}');
  }

  await push<void>(ClipViewer(source: () => _watchPc(c, whole), poster: c.pic, title: t, note: L('يُعرض مباشرة من كمبيوترك', 'Playing straight from your PC'), onPost: () async {
    final u = await whole();
    if (u != null && u.isNotEmpty) await postClip(c, url: u);
  }, acts: [
    Act(Icons.content_cut_rounded, L('قص وتعديل', 'Trim and edit'), () async {
      final f = await here();
      if (f != null) await openEditor([f], title: c.title, game: c.game);
    }),
    Act(Icons.download_rounded, L('حفظ في الهاتف', 'Save to the phone'), () async {
      final u = await whole();
      if (u != null && u.isNotEmpty) await saveToGallery(u, 'pc-${c.id}');
    }),
    Act(Icons.ios_share_rounded, L('إرسال إلى تطبيق آخر', 'Send to another app'), () async {
      final f = await here();
      if (f != null) await shareFile(f, text: c.title);
    }),
    Act(Icons.cloud_upload_rounded, L('حفظ في السحابة بالجودة الكاملة', 'Keep in my cloud, in full quality'), () async {
      if (!(app.me?.proOn ?? false)) return push<void>(const ProScreen());
      if (await fromPc(c, kind: 'cloud') != null) {
        toast(L('وصل المقطع إلى سحابتك', 'It’s in your cloud'));
        await mine.load();
      }
    }, sub: L('يبقى متاحًا حتى والكمبيوتر مغلق', 'Stays available while the PC is off')),
    ..._own(c),
  ]));
}

/// The address to watch a PC clip at: in pieces that arrive as they are made, or (an older Qumrh there) the finished copy.
Future<String> _watchPc(MyClip c, Future<String?> Function() whole) async {
  try {
    final a = await Api.post('/api/s/pc/ask', {'pc': mine.pc, 'clip': c.id, 'kind': 'play'});
    if ('${a['url']}'.isNotEmpty) return '${a['url']}';
  } on ApiError catch (e) {
    if (e.code != 'pc old' && e.status != 404) rethrow;
  }
  return await whole() ?? '';
}

/// Renaming and deleting, on the page of one clip.
List<Act> _own(MyClip c) => [
      Act(Icons.edit_rounded, L('تغيير الاسم', 'Rename'), () async {
        if (await renameClip(c) != null) navKey.currentState!.pop();
      }),
      Act(Icons.delete_outline_rounded, L('حذف', 'Delete'), () async {
        if (await deleteClips([c])) navKey.currentState!.pop();
      }, danger: true, sub: c.from == From.pc ? L('ينتقل إلى سلة المحذوفات على الكمبيوتر', 'Moves to the Recycle Bin on the PC') : null),
    ];

/// Straight to "post": the clip arrives if it has to, then only its words are left. Longer ones are trimmed first.
Future<void> postClip(MyClip c, {String url = '', Post? replyTo}) async {
  if (!needAccount()) return;
  if (c.from == From.phone) return postFile(mine.fileOf(c), title: c.title, replyTo: replyTo);
  final x = c.from == From.cloud ? c.raw : _inCloud(c), long = c.dur > _most;
  if (x != null && !long) {
    await push<void>(ComposeScreen(cloud: x, title: c.title, game: c.game, replyTo: replyTo));
    return;
  }
  String? f;
  if (x != null) {
    f = await fetchVideo('${x['file']}', 'cloud-${x['id']}');
  } else {
    final u = url.isNotEmpty ? url : await fromPc(c);
    if (u != null && u.isNotEmpty) f = await fetchVideo(u, 'pc-${c.id}');
  }
  if (f != null) await postFile(f, title: c.title, game: c.game, replyTo: replyTo, light: x == null);
}

Future<void> postFile(String f, {String title = '', String game = '', Post? replyTo, bool light = false}) => attempt(() async {
      final m = await Media.of(f);
      if (m.ms > _most * 1000 + 999) {
        toast(L('المقطع أطول من $_most ثانية، فاختر الجزء الذي تريده.', 'This clip is over $_most seconds, so pick the part you want.'));
        await push<void>(EditorScreen(project: Project()..parts = [Part(m, from: m.ms - _most * 1000 > 0 ? m.ms - 30000 : 0)], title: title, game: game, replyTo: replyTo));
      } else {
        await push<void>(ComposeScreen(project: Project()..parts = [Part(m)], title: title, game: game, replyTo: replyTo, ready: light));
      }
    });

/// A video on its own page with what you can do with it.
class ClipViewer extends StatefulWidget {
  const ClipViewer({super.key, this.url = '', this.file = '', this.source, this.poster = '', required this.title, required this.acts, this.onPost, this.note = ''});
  final String url, file, title, note, poster;

  /// Asked for the address when the page is already open (a clip on the PC).
  final Future<String> Function()? source;
  final List<Act> acts;
  final FutureOr<void> Function()? onPost;
  @override
  State<ClipViewer> createState() => _ClipViewerState();
}

class _ClipViewerState extends State<ClipViewer> {
  VideoPlayerController? _v;
  Object? _e;

  @override
  void initState() {
    super.initState();
    unawaited(_open());
  }

  Future<void> _open() async {
    setState(() => _e = null);
    try {
      final u = widget.source == null ? widget.url : await widget.source!();
      if (!mounted) return;
      if (widget.file.isEmpty && u.isEmpty) throw ApiError('pc quiet', 408);
      final VideoPlayerController? v;
      if (widget.file.isNotEmpty) {
        v = _v = fileVideo(widget.file);
        await v.initialize();
      } else {
        v = await openVideo(u, (x) {
          if (!mounted) return false;
          _v = x;
          return true;
        });
      }
      if (v == null || !mounted) return;
      await v.setLooping(true);
      await v.play();
    } catch (e) {
      final v = _v;
      _v = null;
      unawaited(v?.dispose());
      _e = e is ApiError ? e : ApiError('pc quiet', 408);
    }
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    unawaited(_v?.dispose());
    super.dispose();
  }

  Widget _picture() {
    final v = _v;
    if (v != null) return Player(controller: v, poster: widget.poster);
    return Stack(fit: StackFit.expand, children: [
      if (widget.poster.isNotEmpty) Opacity(opacity: .55, child: Pic(widget.poster, cacheW: fullW(context), fit: BoxFit.contain, fallback: const SizedBox.shrink())),
      if (_e == null)
        const Center(child: Rewinding(size: 36))
      else
        Center(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
          Padding(padding: const EdgeInsets.symmetric(horizontal: 24), child: Text(friendly(_e!), textAlign: TextAlign.center, style: ts(14, w: 600, c: Colors.white))),
          const SizedBox(height: 10),
          Btn(L('إعادة المحاولة', 'Try again'), small: true, onTap: _open),
        ])),
    ]);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(widget.title.isEmpty ? L('مقطع', 'Clip') : iso(widget.title), maxLines: 1), actions: [
        if (_v != null && _v!.value.isInitialized && _v!.value.aspectRatio > 1) RoundBtn(Icons.screen_rotation_rounded, size: 46, tip: L('ملء الشاشة', 'Full screen'), onTap: () => push<void>(FullscreenClip(_v!, title: widget.title))),
        const SizedBox(width: 6),
      ]),
      body: ListView(children: [
        AspectRatio(aspectRatio: (_v != null && _v!.value.isInitialized ? _v!.value.aspectRatio : 16 / 9).clamp(.75, 2.4), child: ColoredBox(color: Colors.black, child: _picture())),
        if (widget.note.isNotEmpty) Padding(padding: const EdgeInsets.fromLTRB(16, 10, 16, 0), child: Text(widget.note, style: ts(12.5, c: C.mute))),
        if (widget.onPost != null)
          Padding(
              padding: const EdgeInsets.fromLTRB(12, 14, 12, 0),
              child: Btn(L('نشر في Qumrh', 'Post on Qumrh'), wide: true, icon: Icons.publish_rounded, onTap: () {
                unawaited(_v?.pause());
                unawaited(Future.sync(widget.onPost!));
              })),
        const SizedBox(height: 12),
        Group([
          for (final a in widget.acts)
            Tile(a.icon, a.label, sub: a.sub, color: a.danger ? C.bad : null, trailing: const SizedBox.shrink(), onTap: () {
              unawaited(_v?.pause());
              unawaited(Future.sync(a.run));
            })
        ]),
        const SizedBox(height: 24),
      ]));
}

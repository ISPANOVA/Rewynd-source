import 'dart:async';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:cross_file/cross_file.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/edit.dart';
import '../core/mine.dart' show mine;
import '../core/models.dart';
import '../core/share.dart';
import '../core/outbox.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/theme.dart';
import 'activate.dart';
import 'auth.dart';
import 'editor.dart';
import 'post_screen.dart';

/// The last step before a clip goes up: its words, game, cover, who sees it and when.
class ComposeScreen extends StatefulWidget {
  const ComposeScreen({super.key, this.project, this.cloud, this.replyTo, this.title = '', this.game = '', this.ready = false, this.draft = ''});

  /// The draft it comes from: gone once the post is on its way.
  final String draft;
  final bool ready; // already small enough (a copy the PC made): it goes up as it is
  final Project? project;
  final J? cloud; // a full-quality clip already in the account's cloud
  final Post? replyTo;
  final String title, game;
  @override
  State<ComposeScreen> createState() => _ComposeScreenState();
}

class _ComposeScreenState extends State<ComposeScreen> {
  late final _t = TextEditingController(text: widget.title);
  late String _game = widget.game;
  String _vis = app.prefs.getString('postVis') ?? 'public';
  DateTime? _at;
  Uint8List? _cover;
  int _coverMs = 0;
  bool _busy = false;
  List<String> _tags = [];

  int get _ms => widget.project?.ms ?? (((widget.cloud?['dur'] as num?) ?? 0) * 1000).round();
  int get _max => (app.me?.longClips ?? false) ? 185000 : 65999;

  @override
  void initState() {
    super.initState();
    _coverMs = _ms ~/ 3;
    unawaited(_loadCover());
    unawaited(Api.get('/api/s/explore').then((r) {
      if (mounted) setState(() => _tags = [for (final t in jList(r['tags'])) '${t['tag']}']);
    }, onError: (_) {}));
  }

  @override
  void dispose() {
    // back in the editor (and in its draft) the words are still there
    widget.project
      ?..title = _t.text.trim()
      ..game = _game;
    _t.dispose();
    super.dispose();
  }

  /// The picture at a moment of the finished video.
  (String, int) _source(int ms) {
    final p = widget.project!;
    var i = 0, left = ms;
    while (i < p.parts.length - 1 && left >= p.parts[i].out) {
      left -= p.parts[i].out;
      i++;
    }
    final a = p.parts[i];
    return (a.m.path, (a.from + left * a.speed).round().clamp(0, math.max(0, a.m.ms - 50)));
  }

  Future<void> _loadCover() async {
    if (widget.project == null) return;
    try {
      final s = _source(_coverMs), c = await Media.cover(s.$1, s.$2);
      if (mounted) setState(() => _cover = c);
    } catch (_) {}
  }

  Future<void> _pickCover() async {
    if (widget.project == null) return;
    double v = _coverMs.toDouble();
    Uint8List? now = _cover;
    Timer? w;
    final ok = await sheet<bool>((c) => StatefulBuilder(
        builder: (c, set) => Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Text(L('اختر صورة الغلاف', 'Pick the cover'), style: ts(17, w: 700)),
              const SizedBox(height: 12),
              ClipRRect(borderRadius: BorderRadius.circular(14), child: AspectRatio(aspectRatio: 16 / 9, child: now == null ? ColoredBox(color: C.card2) : Image.memory(now!, fit: BoxFit.contain, gaplessPlayback: true))),
              Slider(
                  value: v.clamp(0, math.max(1, _ms.toDouble())),
                  max: math.max(1, _ms.toDouble()),
                  onChanged: (x) {
                    set(() => v = x);
                    w?.cancel();
                    w = Timer(const Duration(milliseconds: 220), () async {
                      final s = _source(v.round());
                      try {
                        final b = await Media.cover(s.$1, s.$2);
                        if (c.mounted) set(() => now = b);
                      } catch (_) {}
                    });
                  }),
              Btn(L('اختيار', 'Use this'), wide: true, onTap: () => Navigator.pop(c, true)),
            ]))));
    w?.cancel();
    if (ok == true && mounted) {
      setState(() {
        _coverMs = v.round();
        _cover = now;
      });
    }
  }

  Future<void> _post() async {
    if (!needAccount() || _busy || !isActive()) return;
    if (_ms > _max) {
      toast(friendly(ApiError('video too long', 400)), bad: true);
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    unawaited(app.prefs.setString('postVis', _vis));
    String? file;
    J? done;
    final q = <String, dynamic>{
      'title': _t.text.trim(),
      'game': _game,
      'vis': _vis,
      'dur': (_ms / 1000).round(),
      if (_at != null) 'at': _at!.millisecondsSinceEpoch,
      if (widget.replyTo != null) 'reply': widget.replyTo!.id,
    };
    final p = widget.project, pro = app.me?.proOn ?? false;
    if (p == null) {
      final c = widget.cloud!;
      q.addAll({'cloud': c['id'], 'w': c['w'], 'h': c['h']});
      await attempt(() async => done = await Api.post('/api/s/posts', null, q));
    } else {
      // Pro keeps full quality (it goes up through the cloud); everyone else gets the best quality that fits in 40 MB
      const most = 38 * 1024 * 1024;
      file = p.plain && p.parts.first.m.bytes < most && p.parts.first.m.path.toLowerCase().endsWith('.mp4') && (widget.ready || app.prefs.getBool('asIs') == true) ? p.parts.first.m.path : await makeVideo(p, maxBytes: pro ? null : most);
      if (file != null) {
        final m = await Media.of(file), x = XFile(file, mimeType: 'video/mp4'), len = await x.length();
        q.addAll({'w': m.w.round(), 'h': m.h.round(), 'dur': (m.ms / 1000).round().clamp(1, _max ~/ 1000)});
        if (_cover == null || p.labels.isNotEmpty || p.shape != 'orig' || p.look != 'none') _cover = await Media.cover(file, _coverMs.clamp(0, math.max(0, m.ms - 80))).catchError((_) => _cover);
        if (!kIsWeb) {
          // from here on the phone does it by itself, even with the app closed
          if (!p.plain) await mine.keepExport(file, _ms, _t.text.trim());
          await outbox.add(file, q, cover: _cover, big: pro && len > most, draft: widget.draft);
          app.bump();
          if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
          return;
        }
        done = await withProgress<J>(L('جاري النشر…', 'Posting…'), (on, c) => postNow(x, q, on));
      }
    }
    if (done != null) {
      app.posted.value++;
      final id = '${done!['id']}';
      if (_cover != null) {
        try {
          await Api.sendBytes('PUT', '/api/s/posts/$id/thumb', _cover!, type: 'image/jpeg');
        } catch (_) {}
      }
      if (file != null && !(p!.plain)) await mine.keepExport(file, _ms, _t.text.trim());
      if (!mounted) return;
      Navigator.of(context).popUntil((r) => r.isFirst);
      await _posted(id, '${done!['vis']}');
      return;
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _posted(String id, String vis) async {
    app.bump();
    final link = '$kBase/p/$id';
    await sheet<void>((c) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (_cover != null) ClipRRect(borderRadius: BorderRadius.circular(16), child: SizedBox(height: 150, child: Image.memory(_cover!, fit: BoxFit.cover))),
          const SizedBox(height: 14),
          Text(_at != null ? L('جُدول المقطع', 'Your clip is scheduled') : L('نُشر مقطعك!', 'Your clip is up!'), style: ts(20, w: 700)),
          if (_at != null) Text(L('يظهر ${day(_at!.millisecondsSinceEpoch)} الساعة ${hm(_at!.millisecondsSinceEpoch)}', 'It shows on ${day(_at!.millisecondsSinceEpoch)} at ${hm(_at!.millisecondsSinceEpoch)}'), style: ts(14, c: C.text2)),
          const SizedBox(height: 16),
          Row(children: [
            Expanded(child: Btn(L('نسخ الرابط', 'Copy link'), kind: 1, wide: true, icon: Icons.link_rounded, onTap: () => copy(link, L('تم نسخ الرابط', 'Link copied')))),
            const SizedBox(width: 10),
            Expanded(child: Btn(L('مشاركة', 'Share'), kind: 1, wide: true, icon: Icons.ios_share_rounded, onTap: () => shareText('${_t.text.trim()}\n$link'))),
          ]),
          const SizedBox(height: 10),
          Btn(L('شاهده', 'Watch it'), wide: true, onTap: () {
            Navigator.pop(c);
            push<void>(PostScreen(id: id));
          }),
        ])));
  }

  Future<void> _when() async {
    final now = DateTime.now();
    final d = await showDatePicker(context: context, firstDate: now, lastDate: now.add(const Duration(days: 29)), initialDate: _at ?? now);
    if (d == null || !mounted) return;
    final t = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(_at ?? now.add(const Duration(hours: 1))));
    if (t == null) return;
    final x = DateTime(d.year, d.month, d.day, t.hour, t.minute);
    if (x.isBefore(now.add(const Duration(minutes: 2)))) {
      toast(L('اختر وقتًا بعد الآن بدقيقتين على الأقل.', 'Pick a time at least two minutes from now.'), bad: true);
      return;
    }
    setState(() => _at = x);
  }

  @override
  Widget build(BuildContext context) {
    final cur = RegExp(r'#([\p{L}\p{N}_]*)$', unicode: true).firstMatch(_t.text)?[1]?.toLowerCase();
    final hints = [for (final t in _tags) if (!_t.text.toLowerCase().contains('#$t') && (cur == null || t.startsWith(cur))) t].take(10);
    return Scaffold(
        appBar: AppBar(title: Text(widget.replyTo == null ? L('نشر مقطع', 'Post a clip') : L('رد بمقطع', 'Clip reply'))),
        body: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 24), children: [
          if (widget.replyTo != null)
            Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Row(children: [Icon(Icons.reply_rounded, color: C.ink, size: 18), const SizedBox(width: 6), Expanded(child: Text(L('ردًّا على @${widget.replyTo!.user.handle}: ${widget.replyTo!.title}', 'Reply to @${widget.replyTo!.user.handle}: ${widget.replyTo!.title}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, c: C.text2)))])),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Tap(
                onTap: _pickCover,
                child: ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: SizedBox(
                        width: 116,
                        height: 150,
                        child: Stack(fit: StackFit.expand, children: [
                          if (_cover != null) Image.memory(_cover!, fit: BoxFit.cover, gaplessPlayback: true) else if (widget.cloud != null) Pic('${widget.cloud!['thumb']}') else ColoredBox(color: C.card2),
                          if (widget.project != null) Align(alignment: Alignment.bottomCenter, child: Container(width: double.infinity, padding: const EdgeInsets.symmetric(vertical: 5), color: Colors.black54, child: Text(L('الغلاف', 'Cover'), textAlign: TextAlign.center, style: ts(12, w: 600, c: Colors.white)))),
                          PositionedDirectional(top: 6, end: 6, child: Container(padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2), decoration: BoxDecoration(color: _ms > _max ? C.bad : Colors.black54, borderRadius: BorderRadius.circular(6)), child: Text(clock(_ms / 1000), style: ts(11, w: 600, c: Colors.white)))),
                        ])))),
            const SizedBox(width: 12),
            Expanded(child: TextField(controller: _t, minLines: 5, maxLines: 5, maxLength: 120, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: L('ماذا حدث في هذا المقطع؟ أضف #هاشتاج', 'What happens in this clip? Add a #hashtag')))),
          ]),
          if (_ms > _max) Padding(padding: const EdgeInsets.only(top: 8), child: Text(L('النشر حتى 65 ثانية. ارجع وقصّ الفيديو.', 'Posts are up to 65 seconds. Go back and trim the video.'), style: ts(13, w: 600, c: C.bad))),
          if (hints.isNotEmpty)
            Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Wrap(spacing: 7, runSpacing: 7, children: [
                  for (final h in hints)
                    Tap(
                        onTap: () {
                          final x = cur != null ? _t.text.replaceFirst(RegExp(r'#[\p{L}\p{N}_]*$', unicode: true), '') : (_t.text.isEmpty || _t.text.endsWith(' ') ? _t.text : '${_t.text} ');
                          if (x.length + h.length > 118) return;
                          _t.text = '$x#$h ';
                          _t.selection = TextSelection.collapsed(offset: _t.text.length);
                          setState(() {});
                        },
                        child: Container(padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6), decoration: BoxDecoration(color: C.card2, borderRadius: BorderRadius.circular(9)), child: Text('#$h', textDirection: TextDirection.ltr, style: ts(12.5, w: 600, c: C.text2))))
                ])),
          const SizedBox(height: 14),
          Transform.translate(
              offset: Offset.zero,
              child: Container(
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(color: C.card, borderRadius: leaf(24)),
                  child: Material(
                      type: MaterialType.transparency,
                      child: Column(children: [
                        Tile(Icons.sports_esports_rounded, L('اللعبة', 'Game'), value: _game.isEmpty ? L('اختر', 'Pick') : iso(_game), onTap: () async {
                          final g = await pickGame();
                          if (g != null) setState(() => _game = g);
                        }),
                        Tile(visIcon(_vis), L('من يراه', 'Who can see it'), value: visName(_vis), onTap: () => menu([for (final v in ['public', 'unlisted', 'followers', 'private']) Act(_vis == v ? Icons.check_circle_rounded : visIcon(v), visName(v), () => setState(() => _vis = v))], title: L('من يراه', 'Who can see it'))),
                        Tile(Icons.schedule_rounded, L('موعد النشر', 'When'), value: _at == null ? L('الآن', 'Now') : '${day(_at!.millisecondsSinceEpoch, year: false)} ${hm(_at!.millisecondsSinceEpoch)}', onTap: () => _at == null ? _when() : menu([Act(Icons.bolt_rounded, L('الآن', 'Now'), () => setState(() => _at = null)), Act(Icons.schedule_rounded, L('تغيير الموعد', 'Change the time'), _when)])),
                      ])))),
          const SizedBox(height: 18),
          Btn(_at == null ? L('نشر', 'Post') : L('جدولة', 'Schedule'), wide: true, busy: _busy, icon: Icons.publish_rounded, onTap: _ms > _max ? null : _post),
          if (widget.cloud == null && !(app.me?.proOn ?? false)) Padding(padding: const EdgeInsets.only(top: 10), child: Text(L('يُنشر بأفضل جودة ضمن 40 ميجابايت.', 'Posts in the best quality that fits in 40 MB.'), textAlign: TextAlign.center, style: ts(12, c: C.mute))),
        ]));
  }
}

/// Every game Qumrh knows; the ones you used last come first.
Future<String?> pickGame() async {
  final g = await sheet<String>((_) => const _Games(), tall: true);
  if (g != null && g.isNotEmpty) unawaited(app.prefs.setStringList('games', [g, ...(app.prefs.getStringList('games') ?? []).where((x) => x != g)].take(8).toList()));
  return g;
}

class _Games extends StatefulWidget {
  const _Games();
  @override
  State<_Games> createState() => _GamesState();
}

class _GamesState extends State<_Games> {
  String _q = '';
  @override
  Widget build(BuildContext context) => Column(children: [
        Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 8), child: TextField(decoration: InputDecoration(prefixIcon: Icon(Icons.search_rounded, color: C.mute), hintText: L('ابحث عن لعبة…', 'Find a game…')), onChanged: (v) => setState(() => _q = v.trim()))),
        Expanded(
            child: Loader<List<J>>(
                initial: app.cached('allgames') == null ? null : jList(app.cached('allgames')!['games']),
                load: () async {
                  final r = await Api.get('/api/s/games/all');
                  app.cache('allgames', r);
                  return jList(r['games']);
                },
                builder: (_, l, _) {
                  final last = app.prefs.getStringList('games') ?? [], q = _q.toLowerCase();
                  final m = [for (final g in l) if (q.isEmpty || '${g['name']}'.toLowerCase().contains(q)) g];
                  if (q.isEmpty) {
                    m.sort((a, b) {
                      final x = last.indexOf('${a['name']}'), y = last.indexOf('${b['name']}');
                      if (x < 0 && y < 0) return ('${b['cover']}'.isEmpty ? 0 : 1) - ('${a['cover']}'.isEmpty ? 0 : 1);
                      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
                    });
                  }
                  return ListView.builder(
                      itemCount: m.length + 1,
                      itemBuilder: (c, i) {
                        if (i == m.length) {
                          return q.isEmpty
                              ? Tile(Icons.block_rounded, L('بلا لعبة', 'No game'), trailing: const SizedBox.shrink(), onTap: () => Navigator.pop(c, ''))
                              : Tile(Icons.add_rounded, L('استخدم «$_q»', 'Use “$_q”'), sub: L('نتحقق من الاسم عند النشر', 'We check the name when you post'), trailing: const SizedBox.shrink(), onTap: () => Navigator.pop(c, _q));
                        }
                        final g = m[i];
                        return PressInk(
                            onTap: () => Navigator.pop(c, '${g['name']}'),
                            child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 7),
                                child: Row(children: [
                                  ClipRRect(borderRadius: BorderRadius.circular(8), child: Pic('${g['cover']}', width: 36, height: 48, cacheW: 110, fallback: Container(width: 36, height: 48, color: C.card2, child: Icon(Icons.sports_esports_rounded, size: 18, color: C.mute)))),
                                  const SizedBox(width: 12),
                                  Expanded(child: Text(iso('${g['name']}'), style: ts(14.5, w: 500))),
                                  if (last.contains('${g['name']}')) Icon(Icons.history_rounded, size: 18, color: C.mute),
                                ])));
                      });
                })),
      ]);
}

bool fileHere(String p) => !kIsWeb && File(p).existsSync();

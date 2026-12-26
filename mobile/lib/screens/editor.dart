import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'dart:io';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/drafts.dart';
import '../core/edit.dart';
import '../core/mine.dart' show mine;
import '../core/models.dart';
import '../core/share.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'compose.dart';

VideoPlayerController fileVideo(String path) =>
    kIsWeb ? VideoPlayerController.networkUrl(Uri.parse(path)) : VideoPlayerController.file(File(path), videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true));

/// Cut, speed, shape, words, colours and music — then post it, save it or send it.
class EditorScreen extends StatefulWidget {
  const EditorScreen({super.key, required this.project, this.replyTo, this.title = '', this.game = '', this.draft = ''});

  /// The draft this edit was opened from, if it was.
  final String draft;
  final Project project;
  final Post? replyTo;
  final String title, game;
  @override
  State<EditorScreen> createState() => _EditorScreenState();
}

class _EditorScreenState extends State<EditorScreen> with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  late Project p = widget.project;
  late final String _id = widget.draft.isEmpty ? Drafts.newId() : widget.draft;
  late final Project _was = widget.project.copy(); // how it was opened
  bool _wrote = false, _leaving = false;
  bool get _changed => _undo.isNotEmpty;
  final List<Project> _undo = [];
  final Map<String, VideoPlayerController> _v = {};
  final Map<String, List<Uint8List>> _strips = {};
  VideoPlayerController? _song;
  int _i = 0, _sel = 0, _label = -1;
  String _tool = '';
  final _pos = ValueNotifier<int>(0); // where we are on the finished video, ms
  bool _playing = false, _ready = false, _seeking = false;
  Timer? _tick;

  VideoPlayerController? get _cur => p.parts.isEmpty ? null : _v[p.parts[_i.clamp(0, p.parts.length - 1)].m.path];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (p.title.isEmpty) p.title = widget.title;
    if (p.game.isEmpty) p.game = widget.game;
    unawaited(_open());
    _tick = Timer.periodic(const Duration(milliseconds: 40), (_) => _step());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _tick?.cancel();
    for (final v in _v.values) {
      unawaited(v.dispose());
    }
    unawaited(_song?.dispose());
    _pos.dispose();
    super.dispose();
  }

  /// The phone may close the app while it is in the background: what was done so far is written down first.
  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.paused && _changed && !_leaving) {
      _wrote = true;
      unawaited(drafts.save(p, id: _id, kept: false, tell: false).then((_) {}, onError: (_) {}));
    }
  }

  /// Out of the editor: keep it for later, or let it go.
  Future<void> _leave(bool keep) async {
    _leaving = true;
    if (_playing) await _play(false);
    if (keep) {
      if (!await attempt(() => drafts.save(p, id: _id), ok: L('حُفظت المسودة في مكتبتك', 'The draft is in your library'))) {
        _leaving = false;
        return;
      }
    } else if (widget.draft.isEmpty) {
      if (_wrote) unawaited(drafts.remove(_id));
    } else if (_wrote) {
      unawaited(drafts.save(_was, id: _id).then((_) {}, onError: (_) {}));
    }
    _undo.clear();
    if (!mounted) return;
    setState(() {});
    WidgetsBinding.instance.addPostFrameCallback((_) => navKey.currentState!.pop());
  }

  final Map<String, Future<void>> _init = {};
  final List<String> _used = [];

  /// A phone can only play a few videos at once, so at most three stay open; the others open when their turn comes.
  Future<VideoPlayerController?> _need(String x) async {
    _used
      ..remove(x)
      ..add(x);
    final v = _v[x] ??= fileVideo(x);
    try {
      await (_init[x] ??= v.initialize());
    } catch (_) {
      if (_used.contains(x)) toast(L('تعذّر فتح هذا الفيديو.', 'This video can’t be opened.'), bad: true);
      return null;
    }
    while (_used.length > 3) {
      final old = _used.removeAt(0), o = _v.remove(old);
      _init.removeWhere((k, _) => k == old);
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(o?.dispose()));
    }
    return mounted ? v : null;
  }

  Future<void> _open() async {
    if (p.parts.isNotEmpty) await _need(p.parts.first.m.path);
    if (!mounted) return;
    setState(() => _ready = true);
    await _seek(0);
    for (final x in {for (final a in p.parts) a.m}) {
      if (_strips[x.path] != null) continue;
      try {
        const n = 10;
        final s = await Media.strip(x.path, [for (var i = 0; i < n; i++) x.ms * i ~/ n + x.ms ~/ (n * 2)], ratio: x.ratio.clamp(.5, 2));
        if (mounted) setState(() => _strips[x.path] = s);
      } catch (_) {}
    }
  }

  // ---- playing the pieces one after another ----
  int _start(int i) => p.parts.take(i).fold(0, (a, x) => a + x.out);

  void _step() {
    if (!_playing || _seeking || !_ready || p.parts.isEmpty) return;
    final part = p.parts[_i], v = _cur;
    if (v == null || !v.value.isInitialized) return;
    final at = v.value.position.inMilliseconds;
    if (at >= part.to - 25 || v.value.isCompleted) {
      if (_i + 1 < p.parts.length) {
        unawaited(_goPart(_i + 1));
      } else {
        unawaited(_seek(0, play: true));
      }
      return;
    }
    if (at >= part.from - 200) _pos.value = (_start(_i) + (at - part.from) / part.speed).round().clamp(0, p.ms);
  }

  Future<void> _goPart(int i) async {
    _seeking = true;
    final old = _cur;
    _i = i;
    final part = p.parts[i];
    if (old != _v[part.m.path]) await old?.pause();
    final v = await _need(part.m.path);
    if (v == null) {
      _seeking = false;
      return;
    }
    await v.setPlaybackSpeed(part.speed);
    await v.setVolume(part.volume.clamp(0, 1));
    await v.seekTo(Duration(milliseconds: part.from));
    if (_playing) await v.play();
    _seeking = false;
    if (mounted) setState(() {});
    if (i + 1 < p.parts.length) unawaited(_need(p.parts[i + 1].m.path));
  }

  Future<void> _seek(int ms, {bool? play}) async {
    if (p.parts.isEmpty) return;
    ms = ms.clamp(0, math.max(0, p.ms - 1));
    var i = 0, left = ms;
    while (i < p.parts.length - 1 && left >= p.parts[i].out) {
      left -= p.parts[i].out;
      i++;
    }
    _seeking = true;
    final old = _cur;
    _i = i;
    final part = p.parts[i];
    _pos.value = ms;
    if (old != _v[part.m.path]) await old?.pause();
    final v = await _need(part.m.path);
    if (v == null || !v.value.isInitialized) {
      _seeking = false;
      return;
    }
    await v.setPlaybackSpeed(part.speed);
    await v.setVolume(part.volume.clamp(0, 1));
    await v.seekTo(Duration(milliseconds: part.from + (left * part.speed).round()));
    if (_song != null && p.music.isNotEmpty) {
      final d = _song!.value.duration.inMilliseconds;
      if (d > 0) await _song!.seekTo(Duration(milliseconds: (p.musicFrom + ms) % d));
    }
    _seeking = false;
    if (play != null) await _play(play);
    if (mounted) setState(() {});
  }

  Future<void> _play(bool on) async {
    _playing = on;
    if (on) {
      await _cur?.play();
      await _song?.play();
    } else {
      await _cur?.pause();
      await _song?.pause();
    }
    if (mounted) setState(() {});
  }

  // ---- changes ----
  void _change(VoidCallback f, {bool keep = false}) {
    if (!keep) {
      _undo.add(p.copy());
      if (_undo.length > 40) _undo.removeAt(0);
    }
    setState(f);
  }

  void _back() {
    if (_undo.isEmpty) return;
    app.tick();
    final song = p.music;
    p = _undo.removeLast();
    _sel = _sel.clamp(0, p.parts.length - 1);
    _label = -1;
    if (p.music != song) unawaited(_loadSong());
    unawaited(_seek(_pos.value));
  }

  void _split() {
    var i = 0, left = _pos.value;
    while (i < p.parts.length - 1 && left >= p.parts[i].out) {
      left -= p.parts[i].out;
      i++;
    }
    final a = p.parts[i], cut = a.from + (left * a.speed).round();
    if (cut - a.from < 200 || a.to - cut < 200) {
      toast(L('حرّك المؤشر إلى المكان الذي تريد القص عنده.', 'Move the marker to where you want to cut.'), bad: true);
      return;
    }
    app.bump();
    _change(() {
      final b = a.copy()..from = cut;
      a.to = cut;
      p.parts.insert(i + 1, b);
      _sel = i + 1;
    });
    unawaited(_seek(_start(_sel)));
  }

  Future<void> _delete() async {
    if (p.parts.length < 2) {
      toast(L('هذا هو الجزء الوحيد.', 'This is the only part.'), bad: true);
      return;
    }
    app.bump();
    _change(() {
      p.parts.removeAt(_sel);
      _sel = _sel.clamp(0, p.parts.length - 1);
      _i = 0;
    });
    await _seek(_start(_sel));
  }

  Future<void> _add() async {
    final l = await ImagePicker().pickMultiVideo(limit: 10);
    if (l.isEmpty) return;
    await _play(false);
    await attempt(() async {
      final ms = [for (final f in l) await Media.of(f.path)];
      _change(() {
        p.parts.addAll([for (final m in ms) Part(m)]);
        _sel = p.parts.length - ms.length;
      });
      await _open();
    });
  }

  Future<void> _pickSong() async {
    final r = await FilePicker.pickFiles(type: FileType.audio);
    final f = r.firstOrNull;
    if (f == null || f.path == null) return;
    _change(() {
      p
        ..music = f.path!
        ..musicName = f.name
        ..musicFrom = 0;
    });
    await _loadSong();
  }

  Future<void> _loadSong() async {
    await _song?.dispose();
    _song = null;
    if (p.music.isEmpty) {
      if (mounted) setState(() {});
      return;
    }
    final s = fileVideo(p.music);
    try {
      await s.initialize();
      await s.setLooping(true);
      await s.setVolume(p.musicVol);
      _song = s;
      await _seek(_pos.value);
      if (_playing) await s.play();
    } catch (_) {
      await s.dispose();
    }
    if (mounted) setState(() {});
  }

  Future<void> _next() async {
    await _play(false);
    if (!mounted) return;
    await menu([
      Act(Icons.public_rounded, L('نشر في Qumrh', 'Post on Qumrh'), () => push<void>(ComposeScreen(project: p, replyTo: widget.replyTo, title: p.title, game: p.game, draft: _id)), sub: L('حتى 65 ثانية', 'Up to 65 seconds')),
      Act(Icons.download_rounded, L('حفظ في الهاتف', 'Save to the phone'), () => _export(save: true)),
      Act(Icons.ios_share_rounded, L('إرسال إلى تطبيق آخر', 'Send to another app'), () => _export(save: false)),
    ], title: L('الفيديو جاهز. ماذا الآن؟', 'Your video is ready. What now?'));
  }

  Future<void> _export({required bool save}) async {
    final q = await sheet<int>((c) => Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 8), child: Text(L('الجودة', 'Quality'), style: ts(17, w: 700))),
          Tile(Icons.hd_rounded, '1080p', sub: L('الأوضح', 'Sharpest'), onTap: () => Navigator.pop(c, 1080)),
          Tile(Icons.sd_rounded, '720p', sub: L('أصغر حجمًا وأسرع', 'Smaller and quicker'), onTap: () => Navigator.pop(c, 720)),
          const SizedBox(height: 8),
        ]));
    if (q == null) return;
    final f = await makeVideo(p, side: q);
    if (f == null) return;
    await mine.keepExport(f, p.ms, p.labels.isEmpty ? widget.title : p.labels.first.text);
    if (save) {
      if (await putInGallery(f)) toast(L('حُفظ في ألبوم Qumrh', 'Saved to the Qumrh album'));
    } else {
      await shareFile(f);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
      canPop: _undo.isEmpty,
      onPopInvokedWithResult: (done, _) async {
        if (done) return;
        await menu([
          if (!kIsWeb) Act(Icons.save_rounded, widget.draft.isEmpty ? L('حفظ كمسودة', 'Save as a draft') : L('حفظ التعديلات', 'Save the changes'), () => _leave(true), sub: L('تكمله وقتما تريد من مكتبتك', 'Finish it any time from your library')),
          Act(Icons.delete_outline_rounded, widget.draft.isEmpty ? L('الخروج دون حفظ', 'Leave without saving') : L('تجاهل التعديلات الجديدة', 'Drop the new changes'), () => _leave(false), danger: true),
        ], title: L('الخروج من المحرر؟', 'Leave the editor?'));
      },
      child: Scaffold(
          backgroundColor: C.bg,
          body: SafeArea(
              child: Column(children: [
            Padding(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                child: Row(children: [
                  RoundBtn(Icons.close_rounded, tip: L('إغلاق', 'Close'), onTap: () => Navigator.maybePop(context)),
                  RoundBtn(Icons.undo_rounded, tip: L('تراجع', 'Undo'), color: _undo.isEmpty ? C.card3 : C.text, onTap: _back),
                  const Spacer(),
                  Btn(L('التالي', 'Next'), small: true, onTap: _ready ? _next : null),
                  const SizedBox(width: 6),
                ])),
            Expanded(child: _ready ? _stage() : const Rewinding()),
            _bar(),
            _timeline(),
            if (_tool.isNotEmpty) _panel(),
            _tools(),
          ]))));

  // ---- the picture ----
  Widget _stage() => LayoutBuilder(builder: (context, box) {
        final r = p.ratio;
        var w = box.maxWidth - 20, h = w / r;
        if (h > box.maxHeight - 8) {
          h = box.maxHeight - 8;
          w = h * r;
        }
        final v = _cur, s = Size(w, h);
        Widget pic = v == null || !v.value.isInitialized
            ? const SizedBox.shrink()
            : FittedBox(
                fit: p.shape == 'fit' || (p.shape == 'orig' && p.many) ? BoxFit.contain : BoxFit.cover,
                clipBehavior: Clip.hardEdge,
                alignment: Alignment(p.pan * 2 - 1, 0),
                child: SizedBox(width: v.value.size.width, height: v.value.size.height, child: VideoPlayer(v)));
        if (p.look != 'none') pic = ColorFiltered(colorFilter: ColorFilter.matrix(lookOf(p.look, p.lookPower)), child: pic);
        final strip = p.parts.isEmpty ? null : _strips[p.parts.first.m.path];
        return Center(
            child: GestureDetector(
                onTap: () {
                  if (_label >= 0) {
                    setState(() => _label = -1);
                  } else {
                    unawaited(_play(!_playing));
                  }
                },
                onHorizontalDragUpdate: p.shape == 'tall' || p.shape == 'square' ? (d) => setState(() => p.pan = (p.pan - d.delta.dx / w * .8).clamp(0, 1)) : null,
                child: ClipRRect(
                    borderRadius: BorderRadius.circular(14),
                    child: SizedBox(
                        width: w,
                        height: h,
                        child: Stack(fit: StackFit.expand, children: [
                          ColoredBox(color: C.card),
                          if (p.shape == 'fit' && strip != null && strip.isNotEmpty) ImageFiltered(imageFilter: ui.ImageFilter.blur(sigmaX: w / 28, sigmaY: w / 28, tileMode: TileMode.clamp), child: ColorFiltered(colorFilter: const ColorFilter.mode(Color(0x73000000), BlendMode.srcATop), child: Image.memory(strip[strip.length ~/ 2], fit: BoxFit.cover, gaplessPlayback: true))),
                          pic,
                          ValueListenableBuilder(
                              valueListenable: _pos,
                              builder: (_, t, _) => Stack(fit: StackFit.expand, children: [
                                    for (var i = 0; i < p.labels.length; i++)
                                      if (i == _label || (t >= p.labels[i].from && (p.labels[i].to < 0 || t < p.labels[i].to))) CustomPaint(painter: _LabelPaint(p.labels[i], p.labels[i].text)),
                                  ])),
                          for (var i = 0; i < p.labels.length; i++)
                            Positioned(
                                left: p.labels[i].x * w - 70,
                                top: p.labels[i].y * h - 32,
                                width: 140,
                                height: 64,
                                child: GestureDetector(
                                    behavior: HitTestBehavior.opaque,
                                    onTap: () => setState(() {
                                          _label = i;
                                          _tool = 'text';
                                        }),
                                    onPanUpdate: (d) => setState(() {
                                          _label = i;
                                          p.labels[i]
                                            ..x = (p.labels[i].x + d.delta.dx / s.width).clamp(.05, .95)
                                            ..y = (p.labels[i].y + d.delta.dy / s.height).clamp(.05, .95);
                                          // it sticks to the middle
                                          if ((p.labels[i].x - .5).abs() < .012) p.labels[i].x = .5;
                                        }),
                                    child: i == _label ? DecoratedBox(decoration: BoxDecoration(border: Border.all(color: Colors.white70), borderRadius: BorderRadius.circular(8))) : null)),
                          if (!_playing && _label < 0) const IgnorePointer(child: Center(child: Icon(Icons.play_arrow_rounded, size: 66, color: Colors.white70))),
                        ])))));
      });

  Widget _bar() => Padding(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 2),
      child: Row(children: [
        RoundBtn(_playing ? Icons.pause_rounded : Icons.play_arrow_rounded, size: 40, tip: L('تشغيل', 'Play'), onTap: () => _play(!_playing)),
        const Spacer(),
        ValueListenableBuilder(valueListenable: _pos, builder: (_, t, _) => Text('${_t(t)}  /  ${_t(p.ms)}', textDirection: TextDirection.ltr, style: ts(13, w: 600, c: p.ms > (app.me?.longClips ?? false ? 185000 : 65000) ? C.gold : C.text2))),
        const Spacer(),
        RoundBtn(Icons.add_rounded, size: 40, tip: L('إضافة مقطع', 'Add a clip'), onTap: _add),
      ]));

  String _t(int ms) => '${ms ~/ 60000}:${(ms % 60000 / 1000).toStringAsFixed(1).padLeft(4, '0')}';

  Widget _timeline() => Directionality(
      textDirection: TextDirection.ltr,
      child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
          child: LayoutBuilder(builder: (context, box) {
            final total = math.max(1, p.ms), w = box.maxWidth;
            void at(double dx) {
              if (_playing) unawaited(_play(false));
              unawaited(_seek((dx / w * total).round()));
            }

            return SizedBox(
                height: 58,
                child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTapUp: (d) {
                      var x = d.localPosition.dx / w * total, i = 0;
                      while (i < p.parts.length - 1 && x >= p.parts[i].out) {
                        x -= p.parts[i].out;
                        i++;
                      }
                      setState(() => _sel = i);
                      at(d.localPosition.dx);
                    },
                    onHorizontalDragUpdate: (d) => at(d.localPosition.dx.clamp(0, w)),
                    child: Stack(clipBehavior: Clip.none, children: [
                      Row(children: [
                        for (var i = 0; i < p.parts.length; i++)
                          Expanded(
                              flex: math.max(1, p.parts[i].out),
                              child: Container(
                                  margin: EdgeInsets.only(right: i == p.parts.length - 1 ? 0 : 2),
                                  clipBehavior: Clip.antiAlias,
                                  foregroundDecoration: BoxDecoration(borderRadius: BorderRadius.circular(9), border: Border.all(color: i == _sel ? C.a : Colors.transparent, width: 2.4)),
                                  decoration: BoxDecoration(color: C.card2, borderRadius: BorderRadius.circular(9)),
                                  child: Stack(fit: StackFit.expand, children: [
                                    _thumbs(p.parts[i]),
                                    if (p.parts[i].speed != 1 || p.parts[i].volume == 0)
                                      Align(alignment: Alignment.bottomLeft, child: Container(margin: const EdgeInsets.all(5), padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1), decoration: BoxDecoration(color: Colors.black87, borderRadius: BorderRadius.circular(5)), child: Row(mainAxisSize: MainAxisSize.min, children: [if (p.parts[i].speed != 1) Text('${_n(p.parts[i].speed)}x', style: ts(10, w: 700, c: Colors.white)), if (p.parts[i].volume == 0) const Icon(Icons.volume_off_rounded, size: 11, color: Colors.white)]))),
                                  ])))
                      ]),
                      ValueListenableBuilder(
                          valueListenable: _pos,
                          builder: (_, t, _) => Positioned(left: (t / total * w).clamp(0, w) - 1.5, top: -5, bottom: -5, child: Container(width: 3, decoration: BoxDecoration(color: C.light ? C.text : Colors.white, borderRadius: BorderRadius.circular(2), boxShadow: [if (!C.light) const BoxShadow(blurRadius: 4, color: Colors.black87)])))),
                    ])));
          })));

  Widget _thumbs(Part a) {
    final s = _strips[a.m.path];
    if (s == null || s.isEmpty) return const SizedBox.shrink();
    final n = s.length, i0 = (a.from / a.m.ms * n).floor().clamp(0, n - 1), i1 = (a.to / a.m.ms * n).ceil().clamp(i0 + 1, n);
    return Row(children: [for (var i = i0; i < i1; i++) Expanded(child: Image.memory(s[i], fit: BoxFit.cover, height: 58, gaplessPlayback: true))]);
  }

  String _n(double x) => x == x.roundToDouble() ? '${x.toInt()}' : '$x';

  // ---- the tools ----
  Widget _tools() {
    final l = <(String, IconData, String, VoidCallback?)>[
      ('trim', Icons.content_cut_rounded, L('قص', 'Trim'), null),
      ('', Icons.splitscreen_rounded, L('تقسيم', 'Split'), _split),
      ('', Icons.delete_outline_rounded, L('حذف', 'Delete'), _delete),
      ('shape', Icons.crop_portrait_rounded, L('الشكل', 'Shape'), null),
      ('text', Icons.title_rounded, L('نص', 'Text'), null),
      ('speed', Icons.speed_rounded, L('السرعة', 'Speed'), null),
      ('sound', Icons.volume_up_rounded, L('الصوت', 'Sound'), null),
      ('look', Icons.auto_awesome_rounded, L('الألوان', 'Colours'), null),
      ('music', Icons.music_note_rounded, L('موسيقى', 'Music'), null),
      if (p.parts.length > 1) ('join', Icons.compare_rounded, L('الانتقال', 'Transition'), null),
      if (p.parts.length > 1) ('order', Icons.swap_horiz_rounded, L('الترتيب', 'Order'), null),
    ];
    return SizedBox(
        height: 74,
        child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 8), children: [
          for (final t in l)
            PressInk(
                borderRadius: BorderRadius.circular(14),
                onTap: () {
                  app.tick();
                  if (t.$4 != null) return t.$4!();
                  setState(() {
                    _tool = _tool == t.$1 ? '' : t.$1;
                    if (_tool != 'text') _label = -1;
                  });
                },
                child: SizedBox(
                    width: 68,
                    child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                      Icon(t.$2, size: 24, color: t.$1.isNotEmpty && t.$1 == _tool ? C.a : C.text),
                      const SizedBox(height: 5),
                      Text(t.$3, maxLines: 1, style: ts(11.5, w: 500, c: t.$1.isNotEmpty && t.$1 == _tool ? C.a : C.text2)),
                    ])))
        ]));
  }

  Widget _panel() {
    final part = p.parts[_sel.clamp(0, p.parts.length - 1)];
    final Widget w = switch (_tool) {
      'trim' => _trim(part),
      'shape' => Column(children: [
          _chips([('orig', L('الأصل', 'Original')), ('fit', L('طولي كامل', 'Tall, whole')), ('tall', L('طولي مقصوص', 'Tall, cut')), ('square', L('مربع', 'Square'))], p.shape, (v) => _change(() => p.shape = v)),
          if (p.shape == 'tall' || p.shape == 'square') Padding(padding: const EdgeInsets.only(top: 8), child: Text(L('اسحب الصورة يمينًا ويسارًا لتختار ما يظهر.', 'Drag the picture left or right to choose what shows.'), style: ts(12, c: C.mute))),
        ]),
      'speed' => _chips([for (final s in [.25, .5, .75, 1.0, 1.25, 1.5, 2.0, 3.0]) (s, '${_n(s)}x')], part.speed, (v) {
          _change(() => part.speed = v);
          unawaited(_seek(_start(_sel), play: true));
        }),
      'sound' => _slide(L('صوت هذا الجزء', 'Sound of this part'), part.volume, 0, 1, (v) {
          setState(() => part.volume = v);
          unawaited(_v[part.m.path]?.setVolume(v));
        }, end: () {}),
      'look' => Column(mainAxisSize: MainAxisSize.min, children: [
          SizedBox(
              height: 78,
              child: ListView(scrollDirection: Axis.horizontal, children: [
                for (final e in looks.entries)
                  GestureDetector(
                      onTap: () {
                        app.tick();
                        _change(() => p.look = e.key);
                      },
                      child: Padding(
                          padding: const EdgeInsetsDirectional.only(end: 8),
                          child: Column(children: [
                            Container(
                                width: 70,
                                height: 50,
                                clipBehavior: Clip.antiAlias,
                                foregroundDecoration: BoxDecoration(borderRadius: BorderRadius.circular(10), border: Border.all(color: p.look == e.key ? C.a : Colors.transparent, width: 2.2)),
                                decoration: BoxDecoration(color: C.card2, borderRadius: BorderRadius.circular(10)),
                                child: _strips[part.m.path]?.isNotEmpty ?? false ? ColorFiltered(colorFilter: ColorFilter.matrix(e.value.$3), child: Image.memory(_strips[part.m.path]![_strips[part.m.path]!.length ~/ 2], fit: BoxFit.cover, gaplessPlayback: true)) : null),
                            const SizedBox(height: 4),
                            Text(L(e.value.$1, e.value.$2), style: ts(11, w: 500, c: p.look == e.key ? C.a : C.text2)),
                          ])))
              ])),
          if (p.look != 'none') _slide(L('القوة', 'Strength'), p.lookPower, .1, 1, (v) => setState(() => p.lookPower = v), end: () {}),
        ]),
      'music' => p.music.isEmpty
          ? Row(children: [Expanded(child: Text(L('أضف ملفًا صوتيًا من هاتفك.', 'Add an audio file from your phone.'), style: ts(13.5, c: C.text2))), Btn(L('اختيار ملف', 'Pick a file'), small: true, icon: Icons.library_music_rounded, onTap: _pickSong)])
          : Column(mainAxisSize: MainAxisSize.min, children: [
              Row(children: [
                Icon(Icons.music_note_rounded, size: 18, color: C.ink),
                const SizedBox(width: 6),
                Expanded(child: Text(p.musicName, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, w: 600))),
                TextButton(onPressed: _pickSong, child: Text(L('تغيير', 'Change'), style: ts(13, w: 600, c: C.text2))),
                TextButton(
                    onPressed: () {
                      _change(() => p.music = p.musicName = '');
                      unawaited(_loadSong());
                    },
                    child: Text(L('إزالة', 'Remove'), style: ts(13, w: 600, c: C.bad))),
              ]),
              _slide(L('صوت الموسيقى', 'Music'), p.musicVol, 0, 1, (v) {
                setState(() => p.musicVol = v);
                unawaited(_song?.setVolume(v));
              }, end: () {}),
              if ((_song?.value.duration.inMilliseconds ?? 0) > 3000)
                _slide(L('تبدأ من ${clock(p.musicFrom / 1000)}', 'Starts at ${clock(p.musicFrom / 1000)}'), p.musicFrom.toDouble(), 0, _song!.value.duration.inMilliseconds - 1000.0, (v) => setState(() => p.musicFrom = v.round()), end: () => unawaited(_seek(0, play: true))),
            ]),
      'join' => _chips([('none', L('بلا', 'None')), ('fade', L('تلاشٍ', 'Fade')), ('black', L('عبر الأسود', 'Through black')), ('flash', L('وميض', 'Flash')), ('whip', L('لفة سريعة', 'Whip')), ('zoom', L('تقريب', 'Zoom')), ('glitch', L('تشويش', 'Glitch'))], p.join, (v) => _change(() => p.join = v), note: p.join == 'none' ? null : L('يظهر الانتقال بين الأجزاء في الفيديو النهائي.', 'The transition shows between the parts in the finished video.')),
      'order' => Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          Btn(L('أبكر', 'Earlier'), small: true, kind: 1, icon: Icons.keyboard_double_arrow_left_rounded, onTap: _sel == 0 ? null : () => _swap(-1)),
          const SizedBox(width: 10),
          Text(L('الجزء ${_sel + 1} من ${p.parts.length}', 'Part ${_sel + 1} of ${p.parts.length}'), style: ts(13, w: 600)),
          const SizedBox(width: 10),
          Btn(L('أحدث', 'Later'), small: true, kind: 1, icon: Icons.keyboard_double_arrow_right_rounded, onTap: _sel >= p.parts.length - 1 ? null : () => _swap(1)),
        ]),
      'text' => _text(),
      _ => const SizedBox.shrink(),
    };
    return Container(width: double.infinity, margin: const EdgeInsets.fromLTRB(10, 0, 10, 4), padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)), child: w);
  }

  void _swap(int d) {
    app.tick();
    _change(() {
      final a = p.parts.removeAt(_sel);
      _sel += d;
      p.parts.insert(_sel, a);
      _i = 0;
    });
    unawaited(_seek(_start(_sel)));
  }

  Widget _chips<T>(List<(T, String)> l, T value, void Function(T) f, {String? note}) => Column(mainAxisSize: MainAxisSize.min, children: [
        SizedBox(
            height: 38,
            child: ListView(scrollDirection: Axis.horizontal, children: [
              for (final x in l)
                GestureDetector(
                    onTap: () {
                      app.tick();
                      f(x.$1);
                    },
                    child: Container(margin: const EdgeInsetsDirectional.only(end: 7), padding: const EdgeInsets.symmetric(horizontal: 14), alignment: Alignment.center, decoration: BoxDecoration(color: x.$1 == value ? C.a : C.card3, borderRadius: BorderRadius.circular(11)), child: Text(x.$2, style: ts(13, w: 600, c: x.$1 == value ? C.onA : C.text))))
            ])),
        if (note != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(note, style: ts(12, c: C.mute))),
      ]);

  Widget _slide(String t, double v, double a, double b, void Function(double) f, {required VoidCallback end}) => Row(children: [
        SizedBox(width: 108, child: Text(t, maxLines: 2, style: ts(12.5, c: C.text2))),
        Expanded(child: Slider(value: v.clamp(a, b), min: a, max: b, onChangeStart: (_) => _undo.add(p.copy()), onChanged: f, onChangeEnd: (_) => end())),
        if (b <= 1) SizedBox(width: 40, child: Text('${(v * 100).round()}%', textDirection: TextDirection.ltr, style: ts(12, w: 600))),
      ]);

  /// The whole source of the chosen piece, with two handles; the small buttons move them by a tenth of a second.
  Widget _trim(Part a) => Directionality(
      textDirection: TextDirection.ltr,
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        LayoutBuilder(builder: (context, box) {
          final w = box.maxWidth - 28, k = w / a.m.ms;
          void end() => unawaited(_seek(_start(_sel)));
          Widget handle(bool left) => GestureDetector(
              behavior: HitTestBehavior.opaque,
              onHorizontalDragStart: (_) {
                unawaited(_play(false));
                _undo.add(p.copy());
              },
              onHorizontalDragUpdate: (d) {
                setState(() {
                  final by = (d.delta.dx / k).round();
                  left ? a.from = (a.from + by).clamp(0, a.to - 300) : a.to = (a.to + by).clamp(a.from + 300, a.m.ms);
                });
                unawaited(_v[a.m.path]?.seekTo(Duration(milliseconds: left ? a.from : a.to - 40)));
              },
              onHorizontalDragEnd: (_) => end(),
              child: SizedBox(width: 28, height: 56, child: Center(child: Container(width: 14, height: 56, decoration: BoxDecoration(color: C.a, borderRadius: BorderRadius.horizontal(left: Radius.circular(left ? 8 : 0), right: Radius.circular(left ? 0 : 8))), child: Icon(left ? Icons.chevron_left_rounded : Icons.chevron_right_rounded, size: 14, color: C.onA)))));
          return SizedBox(
              height: 56,
              child: Stack(children: [
                Positioned(left: 14, right: 14, top: 0, bottom: 0, child: ClipRRect(borderRadius: BorderRadius.circular(8), child: ColoredBox(color: C.card3, child: _thumbs(Part(a.m))))),
                Positioned(left: 14, width: a.from * k, top: 0, bottom: 0, child: const ColoredBox(color: Color(0xB3000000))),
                Positioned(left: 14 + a.to * k, right: 14, top: 0, bottom: 0, child: const ColoredBox(color: Color(0xB3000000))),
                Positioned(left: 14 + a.from * k, width: math.max(0, (a.to - a.from) * k), top: 0, bottom: 0, child: IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(border: Border.symmetric(horizontal: BorderSide(color: C.a, width: 3)))))),
                Positioned(left: a.from * k - 7, child: handle(true)),
                Positioned(left: a.to * k + 7, child: handle(false)),
              ]));
        }),
        const SizedBox(height: 8),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          _nudge(a, true),
          Text(_t(a.out), style: ts(13, w: 700)),
          _nudge(a, false),
        ]),
      ]));

  Widget _nudge(Part a, bool left) {
    Widget b(IconData i, int d) => RoundBtn(i, size: 34, bg: C.card3, tip: d < 0 ? L('أبكر', 'Earlier') : L('أحدث', 'Later'), onTap: () {
          app.tick();
          _change(() => left ? a.from = (a.from + d).clamp(0, a.to - 300) : a.to = (a.to + d).clamp(a.from + 300, a.m.ms));
          unawaited(_seek(left ? _start(_sel) : _start(_sel) + a.out - 60));
        });
    return Row(children: [b(Icons.chevron_left_rounded, -100), Padding(padding: const EdgeInsets.symmetric(horizontal: 6), child: Text(_t(left ? a.from : a.to), style: ts(12, c: C.text2))), b(Icons.chevron_right_rounded, 100)]);
  }

  Future<void> _write([Label? old]) async {
    final t = await askText(old == null ? L('أضف نصًا', 'Add text') : L('تعديل النص', 'Edit text'), initial: old?.text ?? '', max: 120, lines: 2, hint: L('مثلًا: شوف اللي حصل 😂', 'For example: watch this 😂'), yes: L('تم', 'Done'));
    if (t == null) return;
    _change(() {
      if (old != null) {
        old.text = t;
      } else {
        p.labels.add(Label(t, y: p.shape == 'fit' ? .2 : .82));
        _label = p.labels.length - 1;
      }
    });
  }

  Widget _text() {
    final l = _label >= 0 && _label < p.labels.length ? p.labels[_label] : null;
    if (l == null) {
      return Row(children: [Expanded(child: Text(p.labels.isEmpty ? L('اكتب كلمة أو جملة على الفيديو.', 'Put a word or a line on the video.') : L('اضغط على نص في الصورة لتعدّله.', 'Tap a text in the picture to change it.'), style: ts(13.5, c: C.text2))), Btn(L('إضافة نص', 'Add text'), small: true, icon: Icons.add_rounded, onTap: _write)]);
    }
    return Column(mainAxisSize: MainAxisSize.min, children: [
      Row(children: [
        Expanded(child: _chips([(1, L('محدّد', 'Outline')), (2, L('خلفية', 'Box')), (0, L('بسيط', 'Plain'))], l.style, (v) => _change(() => l.style = v))),
        RoundBtn(Icons.edit_rounded, size: 38, tip: L('تعديل', 'Edit'), onTap: () => _write(l)),
        RoundBtn(Icons.delete_outline_rounded, size: 38, color: C.bad, tip: L('حذف', 'Delete'), onTap: () => _change(() {
              p.labels.removeAt(_label);
              _label = -1;
            })),
      ]),
      const SizedBox(height: 8),
      SizedBox(
          height: 32,
          child: ListView(scrollDirection: Axis.horizontal, children: [
            for (final c in [0xFFFFFFFF, 0xFF0A0A0D, 0xFFFFC93C, 0xFFFF5B3A, 0xFF3FD18B, 0xFF38BDF8, 0xFF7C6CFF, 0xFFFF4FB8, 0xFFFF2E2E])
              GestureDetector(onTap: () => _change(() => l.color = c), child: Container(width: 30, height: 30, margin: const EdgeInsetsDirectional.only(end: 9), decoration: BoxDecoration(color: Color(c), shape: BoxShape.circle, border: Border.all(color: l.color == c ? C.a : Colors.white24, width: l.color == c ? 3 : 1))))
          ])),
      _slide(L('الحجم', 'Size'), l.size * 5, .15, 1, (v) => setState(() => l.size = v / 5), end: () {}),
      Row(children: [
        SizedBox(width: 108, child: Text(L('يظهر من ${_t(l.from)}', 'Shows from ${_t(l.from)}'), style: ts(12.5, c: C.text2))),
        Expanded(
            child: RangeSlider(
                values: RangeValues(l.from.toDouble().clamp(0, p.ms.toDouble()), l.to < 0 ? p.ms.toDouble() : l.to.toDouble().clamp(l.from.toDouble(), p.ms.toDouble())),
                max: math.max(1, p.ms.toDouble()),
                onChangeStart: (_) => _undo.add(p.copy()),
                onChanged: (r) => setState(() {
                      l
                        ..from = r.start.round()
                        ..to = r.end >= p.ms - 50 ? -1 : r.end.round();
                    }))),
      ]),
    ]);
  }
}

class _LabelPaint extends CustomPainter {
  _LabelPaint(this.l, this.text);
  final Label l;
  final String text;
  @override
  void paint(Canvas canvas, Size size) => l.paint(canvas, size);
  @override
  bool shouldRepaint(_LabelPaint o) => true;
}

/// Makes the video, with a progress window. Returns the file.
Future<String?> makeVideo(Project p, {int side = 1080, int? maxBytes}) async {
  final f = await withProgress<String>(L('جاري تجهيز الفيديو…', 'Making your video…'), (on, c) => render(p, side: side, maxBytes: maxBytes, on: on, cancel: c), sub: L('اترك التطبيق مفتوحًا', 'Keep the app open'));
  if (f != null && app.signedIn) {
    for (final k in ['edit', if (p.many) 'montage', if (p.shape == 'tall' || p.shape == 'fit') 'vertical']) {
      unawaited(Api.post('/api/s/me/act', {'kind': k}).then((_) {}, onError: (_) {}));
    }
  }
  return f;
}

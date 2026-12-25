import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:video_player/video_player.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../core/app_state.dart';
import '../core/models.dart';
import 'kit.dart';
import 'theme.dart';

VideoPlayerController netVideo(String url) => VideoPlayerController.networkUrl(Uri.parse(url), videoPlayerOptions: VideoPlayerOptions(mixWithOthers: false));

/// Players that are no longer needed are closed when nothing is moving: closing one takes a few milliseconds of the phone's main
/// thread, which showed as a hitch when it happened in the middle of a scroll.
class Bin {
  static final List<VideoPlayerController> _l = [];
  static Timer? _t;
  static bool moving = false;
  static void drop(VideoPlayerController? v) {
    if (v == null) return;
    if (v.value.isInitialized) unawaited(v.pause());
    _l.add(v);
    _soon(moving && _l.length <= 4 ? 1500 : 260);
  }

  static void _soon([int ms = 260]) {
    _t?.cancel();
    _t = Timer(Duration(milliseconds: ms), () {
      if (_l.isEmpty) return;
      unawaited(_l.removeAt(0).dispose());
      if (_l.isNotEmpty) _soon();
    });
  }

  static void still() {
    moving = false;
    if (_l.isNotEmpty) _soon();
  }
}

/// In the lists only one clip plays at a time: the one nearest the middle of the screen, chosen once the list stops. While it moves
/// nothing is opened or closed.
class FeedPlay extends ChangeNotifier {
  final Map<String, BuildContext> _cards = {};
  String current = '';
  bool on = true;
  Timer? _t;

  void add(String id, BuildContext c) {
    _cards[id] = c;
    if (!Bin.moving) kick();
  }

  void remove(String id, BuildContext c) {
    if (_cards[id] == c) _cards.remove(id);
    if (current == id) current = '';
  }

  /// Give every list's scroll notices to this.
  bool heard(ScrollNotification n) {
    if (n.metrics.axis != Axis.vertical) return false;
    if (n is ScrollStartNotification) {
      Bin.moving = true;
      _t?.cancel();
    } else if (n is ScrollEndNotification) {
      Bin.still();
      kick();
    }
    return false;
  }

  void kick() {
    _t?.cancel();
    _t = Timer(const Duration(milliseconds: 220), pick);
  }

  void pick() {
    if (!on || !app.autoplay || app.dataSaver) {
      _set('');
      return;
    }
    var best = '';
    var dist = double.infinity;
    for (final e in _cards.entries) {
      if (!e.value.mounted) continue;
      final r = e.value.findRenderObject();
      if (r is! RenderBox || !r.attached || !r.hasSize) continue;
      final win = MediaQuery.sizeOf(e.value), at = r.localToGlobal(Offset.zero), h = win.height, y = at.dy, mid = y + r.size.height / 2;
      if ((at.dx + r.size.width / 2 - win.width / 2).abs() > win.width / 2) continue; // on the tab beside this one
      if (y < -r.size.height * .35 || y + r.size.height * .6 > h) continue;
      final d = (mid - h * .42).abs();
      if (d < dist) {
        dist = d;
        best = e.key;
      }
    }
    _set(best);
  }

  void pause() {
    on = false;
    _t?.cancel();
    _set('');
  }

  void resume() {
    on = true;
    kick();
  }

  void _set(String id) {
    if (id == current) return;
    current = id;
    notifyListeners();
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }
}

/// How wide a full-width picture is on this screen, in real pixels (never decoded bigger than that).
int fullW(BuildContext c) => (MediaQuery.sizeOf(c).width * MediaQuery.devicePixelRatioOf(c)).round().clamp(320, 1080);

/// The picture of a clip in a list; when it is this clip's turn it plays silently in place.
class InlineClip extends StatefulWidget {
  const InlineClip(this.p, this.feed, {super.key, this.onOpen});
  final Post p;
  final FeedPlay feed;
  final void Function(Duration at)? onOpen;
  @override
  State<InlineClip> createState() => _InlineClipState();
}

class _InlineClipState extends State<InlineClip> {
  VideoPlayerController? _v;
  bool _ready = false;
  Timer? _seen;

  @override
  void initState() {
    super.initState();
    widget.feed.addListener(_turn);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.feed.add(widget.p.id, context);
    });
  }

  @override
  void dispose() {
    widget.feed.removeListener(_turn);
    widget.feed.remove(widget.p.id, context);
    _seen?.cancel();
    Bin.drop(_v);
    super.dispose();
  }

  void _turn() {
    final mine = widget.feed.current == widget.p.id;
    if (mine && _v == null) {
      unawaited(_start());
    } else if (!mine && _v != null) {
      _seen?.cancel();
      Bin.drop(_v);
      _v = null;
      _ready = false;
      if (mounted) setState(() {});
    }
  }

  Future<void> _start() async {
    if (widget.p.video.isEmpty) return;
    final v = _v = netVideo(widget.p.video);
    try {
      await v.initialize();
      if (_v != v || !mounted) return;
      await v.setLooping(true);
      await v.setVolume(app.muted ? 0 : 1);
      await v.play();
      _seen = Timer(const Duration(seconds: 3), () => unawaited(widget.p.view()));
      if (mounted) setState(() => _ready = true);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.p, v = _v;
    return GestureDetector(
        onTap: () => widget.onOpen?.call(v?.value.position ?? Duration.zero),
        child: Stack(fit: StackFit.expand, children: [
          const ColoredBox(color: C.card),
          Pic(p.thumb, cacheW: fullW(context), fallback: const SizedBox.shrink()),
          if (_ready && v != null) RepaintBoundary(child: FittedBox(fit: BoxFit.cover, clipBehavior: Clip.hardEdge, child: SizedBox(width: v.value.size.width, height: v.value.size.height, child: VideoPlayer(v)))),
          if (_ready && v != null)
            PositionedDirectional(
                top: 4,
                end: 4,
                child: Semantics(
                    button: true,
                    label: L('الصوت', 'Sound'),
                    child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () {
                          app.toggleMute();
                          unawaited(v.setVolume(app.muted ? 0 : 1));
                        },
                        child: Padding(padding: const EdgeInsets.all(8), child: _tag(ValueListenableBuilder(valueListenable: app.mute, builder: (_, m, _) => Icon(m ? Icons.volume_off_rounded : Icons.volume_up_rounded, size: 18, color: Colors.white)))))))
          else if (p.dur > 0)
            PositionedDirectional(bottom: 10, end: 10, child: _tag(Text(clock(p.dur), style: ts(11.5, w: 600, c: Colors.white, h: 1.2)))),
          if (_ready && v != null) Positioned(left: 0, right: 0, bottom: 0, child: RepaintBoundary(child: ThinBar(v))),
        ]));
  }

  Widget _tag(Widget w) => Container(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6), decoration: BoxDecoration(color: Colors.black.withValues(alpha: .62), borderRadius: BorderRadius.circular(9)), child: w);
}

class ThinBar extends StatelessWidget {
  const ThinBar(this.v, {super.key});
  final VideoPlayerController v;
  @override
  Widget build(BuildContext context) => Directionality(
      textDirection: TextDirection.ltr,
      child: ValueListenableBuilder(
          valueListenable: v,
          builder: (_, x, _) => LinearProgressIndicator(
              minHeight: 2.5, value: x.duration.inMilliseconds == 0 ? 0 : (x.position.inMilliseconds / x.duration.inMilliseconds).clamp(0, 1), color: C.a, backgroundColor: Colors.white12)));
}

/// The full player: tap = pause, double tap on the sides = back / forward 5 seconds, double tap in the middle = like, hold = 2x.
class Player extends StatefulWidget {
  const Player({super.key, required this.controller, this.poster = '', this.onLike, this.cover = false, this.onTapOverride, this.barBottom = 0, this.showBar = true});
  final VideoPlayerController controller;
  final String poster;
  final VoidCallback? onLike, onTapOverride;
  final bool cover, showBar;
  final double barBottom;
  @override
  State<Player> createState() => _PlayerState();
}

class _PlayerState extends State<Player> with TickerProviderStateMixin {
  late final _heart = AnimationController(vsync: this, duration: const Duration(milliseconds: 750));
  late final _jump = AnimationController(vsync: this, duration: const Duration(milliseconds: 620));
  int _dir = -1;
  Offset _at = Offset.zero;
  bool _fast = false, _drag = false;
  double _pos = 0;

  VideoPlayerController get v => widget.controller;

  @override
  void dispose() {
    _heart.dispose();
    _jump.dispose();
    super.dispose();
  }

  void _toggle() {
    if (widget.onTapOverride != null) return widget.onTapOverride!();
    v.value.isPlaying ? unawaited(v.pause()) : unawaited(v.play());
    unawaited(WakelockPlus.toggle(enable: !v.value.isPlaying));
  }

  void _double(TapDownDetails d, double w) {
    final x = d.localPosition.dx / w;
    if (x > .33 && x < .67 && widget.onLike != null) {
      _at = d.localPosition;
      app.bump();
      unawaited(_heart.forward(from: 0));
      widget.onLike!();
      setState(() {});
      return;
    }
    _dir = x < .5 ? -1 : 1;
    app.tick();
    final t = v.value.position + Duration(seconds: 5 * _dir), m = v.value.duration;
    unawaited(v.seekTo(t < Duration.zero ? Duration.zero : (t > m ? m : t)));
    unawaited(_jump.forward(from: 0));
    setState(() {});
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
      builder: (context, box) => Stack(fit: StackFit.expand, children: [
            GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: _toggle,
                onDoubleTapDown: (d) => _double(d, box.maxWidth),
                onDoubleTap: () {},
                onLongPressStart: (_) {
                  if (!v.value.isPlaying) return;
                  app.bump();
                  unawaited(v.setPlaybackSpeed(2));
                  setState(() => _fast = true);
                },
                onLongPressEnd: (_) {
                  if (!_fast) return;
                  unawaited(v.setPlaybackSpeed(1));
                  setState(() => _fast = false);
                },
                child: ValueListenableBuilder(
                    valueListenable: v,
                    builder: (_, x, _) => Stack(fit: StackFit.expand, alignment: Alignment.center, children: [
                          if (!x.isInitialized && widget.poster.isNotEmpty) Pic(widget.poster, cacheW: fullW(context), fit: widget.cover ? BoxFit.cover : BoxFit.contain, fallback: const SizedBox.shrink()),
                          if (x.isInitialized)
                            RepaintBoundary(child: FittedBox(fit: widget.cover ? BoxFit.cover : BoxFit.contain, clipBehavior: Clip.hardEdge, child: SizedBox(width: x.size.width, height: x.size.height, child: VideoPlayer(v)))),
                          if (x.hasError)
                            Center(child: _bubble(Column(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.videocam_off_rounded, color: Colors.white, size: 30), const SizedBox(height: 6), Text(L('تعذّر تشغيل المقطع', 'This clip can’t be played'), style: ts(13, c: Colors.white))])))
                          else if (!x.isInitialized || x.isBuffering && x.isPlaying)
                            const Center(child: Rewinding(size: 36))
                          else if (!x.isPlaying && !_drag)
                            const Center(child: IgnorePointer(child: Icon(Icons.play_arrow_rounded, size: 78, color: Colors.white70))),
                        ]))),
            if (_fast) Positioned(top: 90, left: 0, right: 0, child: Center(child: _bubble(Text('2x  ▶▶', style: ts(13, w: 700, c: Colors.white))))),
            IgnorePointer(
                child: AnimatedBuilder(
                    animation: _heart,
                    builder: (_, _) => _heart.isDismissed || _heart.isCompleted
                        ? const SizedBox.shrink()
                        : Stack(children: [
                            Positioned(
                                left: _at.dx - 50,
                                top: _at.dy - 60 - 40 * _heart.value,
                                child: Opacity(
                                    opacity: (1 - math.max(0, _heart.value - .6) / .4).clamp(0, 1),
                                    child: Transform.scale(scale: .5 + Curves.elasticOut.transform((_heart.value * 1.6).clamp(0, 1)) * .6, child: Icon(Icons.favorite_rounded, size: 100, color: C.a))))
                          ]))),
            IgnorePointer(
                child: AnimatedBuilder(
                    animation: _jump,
                    builder: (_, _) => _jump.isDismissed || _jump.isCompleted
                        ? const SizedBox.shrink()
                        : Align(
                            alignment: Alignment(_dir * .72, 0),
                            child: Opacity(
                                opacity: math.sin(_jump.value * math.pi).clamp(0, 1),
                                child: _bubble(Column(mainAxisSize: MainAxisSize.min, children: [
                                  Transform.translate(offset: Offset(_dir * 10 * _jump.value, 0), child: Icon(_dir < 0 ? Icons.fast_rewind_rounded : Icons.fast_forward_rounded, color: Colors.white, size: 32)),
                                  Text(L('5 ث', '5 s'), style: ts(12, w: 600, c: Colors.white)),
                                ])))))),
            if (widget.showBar)
              Positioned(
                  left: 0,
                  right: 0,
                  bottom: widget.barBottom,
                  child: Directionality(
                      textDirection: TextDirection.ltr,
                      child: ValueListenableBuilder(
                          valueListenable: v,
                          builder: (_, x, _) {
                            final m = x.duration.inMilliseconds.toDouble();
                            if (m <= 0) return const SizedBox(height: 24);
                            final p = _drag ? _pos : (x.position.inMilliseconds / m).clamp(0.0, 1.0);
                            void go(double dx) {
                              _pos = (dx / box.maxWidth).clamp(0, 1);
                              setState(() {});
                            }

                            return Column(mainAxisSize: MainAxisSize.min, children: [
                              if (_drag) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text('${clock(_pos * m / 1000)} / ${clock(m / 1000)}', style: ts(20, w: 700, c: Colors.white).copyWith(shadows: const [Shadow(blurRadius: 8)]))),
                              GestureDetector(
                                  behavior: HitTestBehavior.opaque,
                                  onHorizontalDragStart: (d) {
                                    _drag = true;
                                    go(d.localPosition.dx);
                                  },
                                  onHorizontalDragUpdate: (d) => go(d.localPosition.dx),
                                  onHorizontalDragEnd: (_) {
                                    unawaited(v.seekTo(Duration(milliseconds: (_pos * m).round())));
                                    setState(() => _drag = false);
                                  },
                                  onTapDown: (d) => unawaited(v.seekTo(Duration(milliseconds: ((d.localPosition.dx / box.maxWidth) * m).round()))),
                                  child: SizedBox(
                                      height: 24,
                                      child: Align(
                                          alignment: Alignment.bottomLeft,
                                          child: Stack(clipBehavior: Clip.none, children: [
                                            Container(height: _drag ? 6 : 3, color: Colors.white24),
                                            Container(height: _drag ? 6 : 3, width: box.maxWidth * p, color: C.a),
                                            if (_drag) Positioned(left: box.maxWidth * p - 7, top: -4, child: const CircleAvatar(radius: 7, backgroundColor: Colors.white)),
                                          ])))),
                            ]);
                          }))),
          ]));

  Widget _bubble(Widget w) => Container(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10), decoration: BoxDecoration(color: Colors.black.withValues(alpha: .55), borderRadius: BorderRadius.circular(16)), child: w);
}

/// A wide clip on the whole screen, turned on its side.
class FullscreenClip extends StatefulWidget {
  const FullscreenClip(this.v, {super.key, this.title = ''});
  final VideoPlayerController v;
  final String title;
  @override
  State<FullscreenClip> createState() => _FullscreenClipState();
}

class _FullscreenClipState extends State<FullscreenClip> {
  @override
  void initState() {
    super.initState();
    unawaited(SystemChrome.setPreferredOrientations([DeviceOrientation.landscapeLeft, DeviceOrientation.landscapeRight]));
    unawaited(SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky));
  }

  @override
  void dispose() {
    unawaited(SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]));
    unawaited(SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge));
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      backgroundColor: Colors.black,
      body: Stack(children: [
        Positioned.fill(child: Player(controller: widget.v, barBottom: 6)),
        PositionedDirectional(
            top: 10,
            start: 14,
            child: SafeArea(child: Row(children: [RoundBtn(Icons.close_fullscreen_rounded, bg: Colors.black45, color: Colors.white, tip: L('خروج', 'Exit'), onTap: () => Navigator.pop(context)), const SizedBox(width: 10), Text(widget.title, style: ts(14, w: 600, c: Colors.white))]))),
      ]));
}

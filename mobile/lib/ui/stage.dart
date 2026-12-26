import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb;
import 'package:flutter/material.dart';

import '../core/app_state.dart';
import 'kit.dart';
import 'theme.dart';

const _gold = Color(0xFFFFDD7A);

/// The big logo with its dial: the two arrows can be pulled out, the body spins like a reel, the ticks wind back around it.
/// The same drawing as on the PC's sign-in screen.
class MarkPainter extends CustomPainter {
  MarkPainter({this.pull = 0, this.lit = 1, this.spin = 0, this.dial = 0, this.dialOn = 1, this.split = 0, this.glow = 0, this.held = false});

  /// How far the arrows are pulled (0 … 1), how lit the logo is (0 dark, 1 yellow), turns of the body and of the dial.
  final double pull, lit, spin, dial, dialOn, split, glow;
  final bool held;

  static final _arrows = Path()
    ..addPolygon(const [Offset(76, 128), Offset(126, 95), Offset(126, 161)], true)
    ..addPolygon(const [Offset(126, 128), Offset(176, 95), Offset(176, 161)], true);
  static final _solid = Path()
    ..moveTo(232, 128)
    ..lineTo(232, 232)
    ..lineTo(128, 232)
    ..arcTo(const Rect.fromLTWH(24, 24, 208, 208), math.pi / 2, math.pi * 1.5, false)
    ..close();

  @override
  void paint(Canvas c, Size s) {
    c.scale(s.width / 256);
    const mid = Offset(128, 128);
    if (dialOn > 0) {
      final a = Paint()..strokeCap = StrokeCap.round;
      for (var i = 0; i < 60; i++) {
        final big = i % 5 == 0, r = i * math.pi / 30 + dial * math.pi * 2, d = Offset(math.sin(r), -math.cos(r));
        final hot = held || lit > .5;
        a
          ..strokeWidth = big ? 2.6 : 1.8
          ..color = big ? Color.lerp(const Color(0x47FFFFFF), C.sun.withValues(alpha: .75), hot ? 1 : 0)!.withValues(alpha: (hot ? .75 : .28) * dialOn) : Colors.white.withValues(alpha: .13 * dialOn);
        c.drawLine(mid + d * (big ? 153 : 161), mid + d * 169, a);
      }
    }
    void body(Color? flat) {
      c.save();
      c.translate(128, 128);
      c.rotate(spin * math.pi * 2 - pull * .24);
      c.translate(-128, -128);
      final p = Paint();
      if (flat != null) {
        p.color = flat;
      } else if (lit <= 0) {
        p.color = Color.lerp(const Color(0xFF2B2D31), const Color(0xFF3A3C43), held ? 1 : 0)!;
      } else {
        p.shader = LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [
          for (final x in const [_gold, C.sun, Color(0xFFE6A412)]) Color.lerp(const Color(0xFF2B2D31), x, lit)!
        ]).createShader(const Rect.fromLTWH(24, 24, 208, 208));
      }
      c.drawPath(_solid, p);
      if (flat == null && lit < 1) c.drawPath(_solid, Paint()..style = PaintingStyle.stroke..strokeWidth = 1.5..color = Colors.white.withValues(alpha: .08 * (1 - lit)));
      c.restore();
    }

    if (split > 0) {
      c.save();
      c.translate(-6 * split, 0);
      body(const Color(0x8000E6FF));
      c.translate(12 * split, 0);
      body(const Color(0x80FF0046));
      c.restore();
    }
    if (lit > 0) c.drawCircle(mid, 128, Paint()..shader = RadialGradient(colors: [C.sun.withValues(alpha: .26 * lit), Colors.transparent]).createShader(Rect.fromCircle(center: mid, radius: 150)));
    body(null);
    // the holes the arrows leave
    if (pull > .01) c.drawPath(_arrows, Paint()..color = const Color(0xFF08090C));
    c.save();
    c.translate(pull * 118, 0);
    if (glow > 0 || held) c.drawPath(_arrows, Paint()..style = PaintingStyle.stroke..strokeWidth = 9..strokeJoin = StrokeJoin.round..color = C.sun.withValues(alpha: held ? .32 : .22 * glow));
    c.drawPath(_arrows, Paint()..color = held ? (pull > .55 ? const Color(0xFFFFF8E6) : _gold) : const Color(0xFF08090C));
    if (lit < 1 || held) c.drawPath(_arrows, Paint()..style = PaintingStyle.stroke..strokeWidth = 2.2..strokeJoin = StrokeJoin.round..color = C.sun.withValues(alpha: held ? 1 : (.4 + .6 * glow) * (1 - lit)));
    c.restore();
  }

  @override
  bool shouldRepaint(MarkPainter o) => o.pull != pull || o.lit != lit || o.spin != spin || o.dial != dial || o.dialOn != dialOn || o.split != split || o.glow != glow || o.held != held;
}

/// A tape winding back over the whole screen: scan lines, tracking bands, streaks and the words of an old player.
class TapePainter extends CustomPainter {
  TapePainter(this.t, this.on, {this.words = true}) : super(repaint: null);

  /// Time in seconds, and how strong it is (0 … 1).
  final double t, on;
  final bool words;
  @override
  void paint(Canvas c, Size s) {
    if (on <= 0) return;
    final line = Paint()..color = Colors.white.withValues(alpha: .045 * on);
    for (var y = (t * 40) % 5; y < s.height; y += 5) {
      c.drawRect(Rect.fromLTWH(0, y, s.width, 1), line);
    }
    for (final (h, speed, a) in [(s.height * .12, 2.4, .10), (s.height * .05, 1.5, .16)]) {
      final y = s.height * (1.05 - ((t * speed) % 1) * 1.2);
      c.drawRect(Rect.fromLTWH(0, y, s.width, h), Paint()..shader = LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Colors.transparent, Colors.white.withValues(alpha: a * on), Colors.transparent]).createShader(Rect.fromLTWH(0, y, s.width, h)));
    }
    final r = math.Random(7);
    for (var i = 0; i < 14; i++) {
      final y = r.nextDouble() * s.height, w = s.width * (.2 + r.nextDouble() * .5), sp = 2.2 + r.nextDouble() * 2.6, p = (t * sp + r.nextDouble()) % 1;
      final x = s.width * (1.1 - p * 1.8), q = Rect.fromLTWH(x, y, w, 2);
      c.drawRect(q, Paint()..shader = LinearGradient(colors: [Colors.transparent, const Color(0xFFFFB38A).withValues(alpha: .7 * on), Colors.white.withValues(alpha: .85 * on)]).createShader(q));
    }
  }

  @override
  bool shouldRepaint(TapePainter o) => o.t != t || o.on != on;
}

/// "◀◀ REWIND" and the running time, in the corners.
class Osd extends StatelessWidget {
  const Osd({super.key, required this.play, required this.time, required this.on});
  final bool play;
  final String time;
  final double on;
  @override
  Widget build(BuildContext context) {
    final st = ts(19, w: 800, c: Colors.white, h: 1.2).copyWith(letterSpacing: 2, shadows: const [Shadow(color: Color(0x99FF0046), offset: Offset(1.6, 0)), Shadow(color: Color(0x9900E6FF), offset: Offset(-1.6, 0))]);
    return IgnorePointer(
        child: Opacity(
            opacity: on.clamp(0, 1),
            child: Directionality(
                textDirection: TextDirection.ltr,
                child: SafeArea(
                    child: Padding(
                        padding: const EdgeInsets.fromLTRB(22, 58, 22, 22),
                        child: Stack(children: [
                          Align(alignment: Alignment.topLeft, child: Row(mainAxisSize: MainAxisSize.min, children: [Icon(play ? Icons.play_arrow_rounded : Icons.fast_rewind_rounded, color: Colors.white, size: 27, shadows: st.shadows), const SizedBox(width: 6), Text(play ? 'PLAY' : 'REWIND', style: st)])),
                          if (!play) Align(alignment: Alignment.bottomRight, child: Text(time, style: st)),
                        ]))))));
  }
}

String tapeTime(double s) => [s ~/ 3600, s ~/ 60 % 60, s.floor() % 60].map((x) => '$x'.padLeft(2, '0')).join(':');

// ---------------- the way into the app ----------------
final GlobalKey<LaunchState> launchKey = GlobalKey<LaunchState>();

/// Lies over the app while it opens: the logo's arrows are pulled back and let go, the reel spins back, and it opens into the app.
/// Runs when the app starts (signed in) and right after signing in, with a hello.
class Launch extends StatefulWidget {
  const Launch({super.key, required this.child, this.atStart = false});
  final Widget child;
  final bool atStart;
  @override
  State<Launch> createState() => LaunchState();
}

class LaunchState extends State<Launch> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500));
  String _hello = '';
  bool _show = false;
  int _beat = 0;

  @override
  void initState() {
    super.initState();
    _c.addListener(_feel);
    _c.addStatusListener((s) {
      if (s == AnimationStatus.completed && mounted) setState(() => _show = false);
    });
    if (widget.atStart && !app.calm) {
      _show = true;
      // the first pictures of the app are drawn behind it, under the phone's own start screen
      WidgetsBinding.instance.addPostFrameCallback((_) => _run(1500));
    }
  }

  void _run(int ms) {
    _beat = 0;
    _c.duration = Duration(milliseconds: ms);
    unawaited(_c.forward(from: 0));
  }

  /// After signing in: the same logo, already in the middle of the screen, says hello first.
  void hello(String name) {
    if (app.calm) return;
    setState(() {
      _hello = name;
      _show = true;
    });
    _run(2300);
  }

  void _feel() {
    final b = _v(_t0 + .30, _t0 + .31) > 0 ? 2 : _v(_t0 + .05, _t0 + .06) > 0 ? 1 : 0;
    if (b != _beat && _show) {
      _beat = b;
      b == 2 ? app.bump() : app.tick();
    }
  }

  double get _t0 => _hello.isEmpty ? .06 : .34;
  double _v(double a, double b, [Curve k = Curves.linear]) => k.transform(((_c.value - a) / (b - a)).clamp(0, 1));

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Stack(textDirection: TextDirection.ltr, children: [
        widget.child,
        if (_show)
          Positioned.fill(
              child: AnimatedBuilder(
                  animation: _c,
                  builder: (context, _) {
                    final z = _t0, k = (1 - z) / .94; // the same beats, squeezed when there is a hello before them
                    double v(double a, double b, [Curve c = Curves.linear]) => _v(z + a * k, z + b * k, c);
                    final pulled = v(.03, .27, Curves.easeOutCubic), home = v(.27, .34, Curves.easeInCubic), rw = v(.31, .74, Curves.easeInOutCubic), out = v(.72, .94, Curves.easeInQuart);
                    final raw = v(.31, .74), on = math.sin(raw * math.pi).clamp(0.0, 1.0);
                    final from = kIsWeb ? 128.0 : defaultTargetPlatform == TargetPlatform.android ? 157.0 : 112.0, size = _hello.isEmpty ? from + (136 - from) * v(0, .14, Curves.easeOut) : 150.0;
                    final jit = on > .15 ? Offset((_c.value * 997).floor().isEven ? 2.0 : -2.0, 0) : Offset.zero;
                    return AbsorbPointer(
                        child: Stack(children: [
                      Positioned.fill(child: ColoredBox(color: C.bg.withValues(alpha: 1 - v(.76, .94, Curves.easeIn)))),
                      Positioned.fill(child: CustomPaint(painter: TapePainter(_c.value * _c.duration!.inMilliseconds / 1000, on))),
                      Center(
                          child: Opacity(
                              opacity: (1 - v(.80, .94)).clamp(0, 1),
                              child: Transform.translate(
                                  offset: jit,
                                  child: Transform.scale(
                                      scale: 1 + 8 * out,
                                      child: SizedBox.square(
                                          dimension: size,
                                          child: CustomPaint(
                                              painter: MarkPainter(
                                                  pull: pulled * (1 - home) * .82, held: pulled > .02 && home < .9, spin: -2 * rw, dial: -.45 * pulled * (1 - home) - 3 * rw, dialOn: _hello.isEmpty ? v(.02, .16) : 1, split: on))))))),
                      if (_hello.isNotEmpty)
                        Center(
                            child: Transform.translate(
                                offset: const Offset(0, 150),
                                child: Opacity(
                                    opacity: (_v(.02, .14) * (1 - v(.30, .42))).clamp(0, 1),
                                    child: DefaultTextStyle(style: ts(20, w: 700, c: Colors.white).copyWith(fontFamily: 'Alexandria'), textAlign: TextAlign.center, child: Text(L('أهلًا، ${iso(_hello)}', 'Welcome, $_hello')))))),
                      if (on > .02) Positioned.fill(child: DefaultTextStyle(style: ts(19).copyWith(fontFamily: 'Alexandria'), child: Osd(play: false, time: tapeTime(math.pow(1 - raw, 2.2) * 1724.0), on: on))),
                    ]));
                  })),
      ]);
}

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../core/app_state.dart';
import 'theme.dart';

enum BarIcon { home, find, add, clips }

class BarItem {
  const BarItem(this.label, {this.icon, this.face});
  final String label;
  final BarIcon? icon;
  final Widget Function(bool on)? face;
}

/// The bar at the bottom: a dark capsule that floats over the page. Thin line icons without words; the one of the open place fills with
/// white, and a soft light slides under it. In the middle is the mark itself: touched, a new post; held, the last minute is saved on the PC.
class QBar extends StatelessWidget {
  const QBar({super.key, required this.items, required this.index, required this.onTap, required this.onHold});
  final List<BarItem> items;
  final int index;
  final ValueChanged<int> onTap;

  /// Answers when the PC has done it (the mark winds back until then).
  final Future<void> Function() onHold;
  static const height = 60.0, _rise = 12.0;

  @override
  Widget build(BuildContext context) {
    final inset = MediaQuery.viewPaddingOf(context).bottom, ios = Theme.of(context).platform == TargetPlatform.iOS;
    final under = ios ? math.max(12.0, inset - 12) : inset + 8;
    return SizedBox(
        height: _rise + height + under,
        child: Stack(clipBehavior: Clip.none, children: [
          // the page fades out under the capsule
          Positioned.fill(
              top: -18,
              child: IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [0, .55, 1], colors: [C.bg.withValues(alpha: 0), C.bg.withValues(alpha: .62), C.bg.withValues(alpha: .95)]))))),
          Positioned(
              left: 14,
              right: 14,
              bottom: under,
              height: height,
              child: DecoratedBox(
                  decoration: BoxDecoration(
                      color: C.light ? const Color(0xFFF7F8F9) : const Color(0xFF17181B),
                      borderRadius: BorderRadius.circular(height / 2),
                      border: Border.all(color: C.light ? Colors.white : const Color(0x14FFFFFF)),
                      boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: C.light ? .16 : .5), blurRadius: 24, offset: const Offset(0, 8))]))),
          Positioned(
              left: 20,
              right: 20,
              bottom: under,
              height: height + _rise,
              child: LayoutBuilder(builder: (context, box) {
                final w = box.maxWidth / items.length;
                return Stack(clipBehavior: Clip.none, children: [
                  AnimatedPositionedDirectional(
                      duration: const Duration(milliseconds: 380),
                      curve: const Cubic(.3, 1.35, .5, 1),
                      start: w * index + (w - 46) / 2,
                      bottom: (height - 46) / 2,
                      child: IgnorePointer(child: Container(width: 46, height: 46, decoration: BoxDecoration(shape: BoxShape.circle, color: C.text.withValues(alpha: C.light ? .07 : .09))))),
                  Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                    for (final (i, it) in items.indexed)
                      Expanded(
                          child: i == 2
                              ? SizedBox(height: height + _rise, child: MarkButton(label: it.label, onTap: () => onTap(i), onHold: onHold))
                              : SizedBox(height: height, child: Semantics(button: true, selected: i == index, label: it.label, onTap: () => onTap(i), excludeSemantics: true, child: _BarTab(it, on: i == index, onTap: () => onTap(i)))))
                  ]),
                ]);
              })),
        ]));
  }
}

/// The mark drawn around [o] with radius [m]; [dx] moves its two arrows (they wind back).
void paintMark(Canvas c, Offset o, double m, [double dx = 0]) {
  final body = Path()
    ..moveTo(o.dx + m, o.dy)
    ..lineTo(o.dx + m, o.dy + m)
    ..lineTo(o.dx, o.dy + m)
    ..arcToPoint(Offset(o.dx + m, o.dy), radius: Radius.circular(m), largeArc: true)
    ..close();
  c.drawPath(body, Paint()..shader = const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFFFDD7A), C.sun, Color(0xFFF0B224)]).createShader(Rect.fromCircle(center: o, radius: m)));
  final u = m / 104;
  for (final x in const [-52.0, -2.0]) {
    final p = Path()
      ..moveTo(o.dx + x * u + dx, o.dy)
      ..lineTo(o.dx + (x + 50) * u + dx, o.dy - 33 * u)
      ..lineTo(o.dx + (x + 50) * u + dx, o.dy + 33 * u)
      ..close();
    c.drawPath(p, Paint()..color = C.onA);
  }
}

/// The mark in the middle of the bar.
class MarkButton extends StatefulWidget {
  const MarkButton({super.key, required this.label, required this.onTap, required this.onHold});
  final String label;
  final VoidCallback onTap;
  final Future<void> Function() onHold;
  @override
  State<MarkButton> createState() => _MarkButtonState();
}

class _MarkButtonState extends State<MarkButton> with TickerProviderStateMixin {
  late final _ring = AnimationController(vsync: this, duration: const Duration(milliseconds: 500), reverseDuration: const Duration(milliseconds: 180));
  late final _wind = AnimationController(vsync: this, duration: const Duration(milliseconds: 620));
  bool _busy = false;

  @override
  void dispose() {
    _ring.dispose();
    _wind.dispose();
    super.dispose();
  }

  Future<void> _held() async {
    if (_busy) return;
    _busy = true;
    if (!app.calm) unawaited(_wind.repeat());
    try {
      await widget.onHold();
    } finally {
      _busy = false;
      if (mounted) {
        _wind.stop();
        unawaited(_wind.animateTo(1, duration: const Duration(milliseconds: 260)).then((_) {
          if (mounted && !_busy) _wind.value = 0;
        }));
      }
    }
  }

  @override
  Widget build(BuildContext context) => Semantics(
      button: true,
      label: widget.label,
      onLongPressHint: L('حفظ آخر دقيقة على الكمبيوتر', 'Save the last minute on your PC'),
      child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapDown: (_) => _busy ? null : _ring.forward(from: 0),
          onTapUp: (_) => _ring.reverse(),
          onTapCancel: () => _ring.reverse(),
          onTap: widget.onTap,
          onLongPress: _held,
          child: Center(
              child: RepaintBoundary(
                  child: AnimatedBuilder(
                      animation: Listenable.merge([_ring, _wind]),
                      builder: (_, _) => Transform.scale(
                          scale: 1 - .07 * math.min(1, _ring.value * 5),
                          child: CustomPaint(size: const Size.square(64), painter: _MarkPaint(_ring.status == AnimationStatus.forward || _ring.isCompleted ? const Interval(.24, 1).transform(_ring.value) : 0, _wind.value, _wind.isAnimating))))))));
}

class _MarkPaint extends CustomPainter {
  _MarkPaint(this.ring, this.wind, this.busy);
  final double ring, wind;
  final bool busy;
  @override
  void paint(Canvas c, Size s) {
    final o = s.center(Offset.zero);
    const m = 25.0;
    c.drawCircle(o + const Offset(0, 5), m + 3, Paint()..color = const Color(0x40FFC93C)..maskFilter = const MaskFilter.blur(BlurStyle.normal, 10));
    paintMark(c, o, m, busy ? -math.sin(wind * math.pi) * 4 : 0);
    final arc = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round
      ..color = Colors.white;
    if (ring > 0) c.drawArc(Rect.fromCircle(center: o, radius: 30), -math.pi / 2, -math.pi * 2 * ring, false, arc);
    if (busy) c.drawArc(Rect.fromCircle(center: o, radius: 30), -math.pi / 2 - wind * math.pi * 2, math.pi * .55, false, arc..color = C.sun);
  }

  @override
  bool shouldRepaint(_MarkPaint o) => o.ring != ring || o.wind != wind || o.busy != busy;
}

class _BarTab extends StatefulWidget {
  const _BarTab(this.item, {required this.on, required this.onTap});
  final BarItem item;
  final bool on;
  final VoidCallback onTap;
  @override
  State<_BarTab> createState() => _BarTabState();
}

class _BarTabState extends State<_BarTab> with TickerProviderStateMixin {
  late final _fill = AnimationController(vsync: this, duration: const Duration(milliseconds: 260), reverseDuration: const Duration(milliseconds: 160), value: widget.on ? 1 : 0);
  late final _touch = AnimationController(vsync: this, duration: const Duration(milliseconds: 130), reverseDuration: const Duration(milliseconds: 320));

  @override
  void didUpdateWidget(_BarTab o) {
    super.didUpdateWidget(o);
    if (o.on != widget.on) widget.on ? _fill.forward() : _fill.reverse();
  }

  @override
  void dispose() {
    _fill.dispose();
    _touch.dispose();
    super.dispose();
  }

  /// A quick touch still shows its circle before it fades.
  Future<void> _let() async {
    if (_touch.value < 1) await _touch.forward().orCancel.catchError((_) {});
    if (mounted) await _touch.reverse().orCancel.catchError((_) {});
  }

  @override
  Widget build(BuildContext context) => GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) => _touch.forward(),
      onTapUp: (_) => _let(),
      onTapCancel: _let,
      onTap: widget.onTap,
      child: Center(
          child: RepaintBoundary(
              child: SizedBox.square(
                  dimension: 50,
                  child: AnimatedBuilder(
                      animation: Listenable.merge([_fill, _touch]),
                      builder: (context, _) {
                        final t = _touch.value, f = Curves.easeOut.transform(_fill.value);
                        // swells once on the way to being chosen
                        final s = (1 - .08 * t) * (1 + (widget.on ? .14 * math.sin(_fill.value * math.pi) : 0));
                        return Stack(alignment: Alignment.center, children: [
                          if (t > 0)
                            Transform.scale(scale: .7 + .3 * Curves.easeOut.transform(t), child: DecoratedBox(decoration: BoxDecoration(shape: BoxShape.circle, color: C.text.withValues(alpha: .15 * t)), child: const SizedBox.square(dimension: 48))),
                          Transform.scale(scale: s, child: widget.item.face?.call(widget.on) ?? CustomPaint(size: const Size.square(27), painter: BarIconPainter(widget.item.icon!, f))),
                        ]);
                      })))));
}

/// Qumrh's own line icons, drawn on a 24 grid. [f] goes from the line drawing (0) to the filled one (1).
class BarIconPainter extends CustomPainter {
  BarIconPainter(this.icon, this.f);
  final bool _light = C.light;
  final BarIcon icon;
  final double f;

  @override
  void paint(Canvas c, Size s) {
    c.scale(s.width / 24);
    final col = Color.lerp(C.light ? C.mute : const Color(0xFF85878E), C.light ? C.text : Colors.white, f)!;
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.7
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..color = col;
    final fill = Paint()..color = (C.light ? C.text : Colors.white).withValues(alpha: f);
    // what is cut out of the filled icon: the line in the empty one, black in the full one
    final cut = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.7
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..color = Color.lerp(col, C.bg, f)!;
    switch (icon) {
      case BarIcon.home:
        final p = Path()
          ..moveTo(3.4, 10.9)
          ..quadraticBezierTo(3.4, 9.7, 4.3, 9)
          ..lineTo(10.7, 3.7)
          ..quadraticBezierTo(12, 2.7, 13.3, 3.7)
          ..lineTo(19.7, 9)
          ..quadraticBezierTo(20.6, 9.7, 20.6, 10.9)
          ..lineTo(20.6, 18)
          ..quadraticBezierTo(20.6, 20.6, 18, 20.6)
          ..lineTo(6, 20.6)
          ..quadraticBezierTo(3.4, 20.6, 3.4, 18)
          ..close();
        c.drawPath(p, fill);
        c.drawPath(p, line);
        c.drawLine(const Offset(9.2, 16.4), const Offset(14.8, 16.4), cut);
      case BarIcon.find:
        c.drawCircle(const Offset(10.9, 10.9), 7.4, line..strokeWidth = 1.7 + 1.1 * f);
        c.drawLine(const Offset(16.4, 16.4), const Offset(20.8, 20.8), line);
      case BarIcon.add:
        // the circle of the mark, with its one square corner
        final p = Path()
          ..moveTo(21, 12)
          ..lineTo(21, 19.4)
          ..quadraticBezierTo(21, 21, 19.4, 21)
          ..lineTo(12, 21)
          ..arcToPoint(const Offset(21, 12), radius: const Radius.circular(9), largeArc: true);
        c.drawPath(p, line);
        c.drawLine(const Offset(12, 8.2), const Offset(12, 15.8), line);
        c.drawLine(const Offset(8.2, 12), const Offset(15.8, 12), line);
      case BarIcon.clips:
        // a clip with the two rewind arrows, and the edge of the next one behind it
        c.drawLine(const Offset(7, 3.4), const Offset(17, 3.4), line);
        final r = RRect.fromRectAndRadius(const Rect.fromLTRB(3.2, 7, 20.8, 20.8), const Radius.circular(3.8));
        c.drawRRect(r, fill);
        c.drawRRect(r, line);
        final a = Paint()..color = cut.color;
        for (final x in const [7.3, 11.9]) {
          final t = Path()
            ..moveTo(x, 13.9)
            ..lineTo(x + 4.3, 11)
            ..lineTo(x + 4.3, 16.8)
            ..close();
          c.drawPath(t, a);
          c.drawPath(
              t,
              Paint()
                ..style = PaintingStyle.stroke
                ..strokeWidth = .9
                ..strokeJoin = StrokeJoin.round
                ..color = cut.color);
        }
    }
  }

  @override
  bool shouldRepaint(BarIconPainter o) => o.f != f || o.icon != icon || o._light != _light;
}

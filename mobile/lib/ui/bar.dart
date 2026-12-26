import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'theme.dart';

enum BarIcon { home, find, add, clips }

class BarItem {
  const BarItem(this.label, {this.icon, this.face});
  final String label;
  final BarIcon? icon;
  final Widget Function(bool on)? face;
}

/// The bar at the bottom: flat, black, always there. Thin line icons without words; the one of the open place fills with white.
class QBar extends StatelessWidget {
  const QBar({super.key, required this.items, required this.index, required this.onTap});
  final List<BarItem> items;
  final int index;
  final ValueChanged<int> onTap;
  static const height = 58.0;

  @override
  Widget build(BuildContext context) => ColoredBox(
      color: C.bg,
      child: SafeArea(
          top: false,
          child: SizedBox(
              height: height,
              child: Row(children: [
                for (final (i, it) in items.indexed)
                  Expanded(child: Semantics(button: true, selected: i == index, label: it.label, onTap: () => onTap(i), excludeSemantics: true, child: _BarTab(it, on: i == index, onTap: () => onTap(i))))
              ]))));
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

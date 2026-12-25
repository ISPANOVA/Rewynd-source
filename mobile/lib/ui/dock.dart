import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/physics.dart';

import '../core/app_state.dart';
import 'theme.dart';

class DockItem {
  const DockItem(this.label, {this.on, this.off, this.face});
  final String label;
  final IconData? on, off;
  final Widget Function(bool near)? face;
}

/// The floating bar: a dark capsule with icons and a yellow lens on the current place. Slide a finger along it and the lens
/// follows, ticking at each icon; let go to open the one under it. While a page is scrolled down it folds into a round button
/// at the bottom left; scrolling up, or a touch on it, opens it again.
class Dock extends StatefulWidget {
  const Dock({super.key, required this.items, required this.index, required this.folded, required this.onTap, required this.onUnfold});
  final List<DockItem> items;
  final int index;
  final bool folded;
  final ValueChanged<int> onTap;
  final VoidCallback onUnfold;
  static const height = 62.0, _ball = 56.0, _pad = 5.0;
  @override
  State<Dock> createState() => _DockState();
}

class _DockState extends State<Dock> with TickerProviderStateMixin {
  late final _lens = AnimationController.unbounded(vsync: this, value: widget.index.toDouble());
  late final _fold = AnimationController(vsync: this, duration: const Duration(milliseconds: 400), reverseDuration: const Duration(milliseconds: 360), value: widget.folded ? 1 : 0);
  late final _press = AnimationController(vsync: this, duration: const Duration(milliseconds: 140), reverseDuration: const Duration(milliseconds: 260));
  int? _finger;
  double _x0 = 0, _x = 0;
  bool _slide = false;
  int _hover = -1;
  static const _spring = SpringDescription(mass: 1, stiffness: 430, damping: 30);
  int get _n => widget.items.length;

  @override
  void didUpdateWidget(Dock o) {
    super.didUpdateWidget(o);
    if (o.index != widget.index && _finger == null) _settle(widget.index);
    if (o.folded != widget.folded) widget.folded ? _fold.forward() : _fold.reverse();
  }

  @override
  void dispose() {
    _lens.dispose();
    _fold.dispose();
    _press.dispose();
    super.dispose();
  }

  void _settle(int i) => _lens.animateWith(SpringSimulation(_spring, _lens.value, i.toDouble(), _lens.isAnimating ? _lens.velocity : 0));

  double _at(double dx, double w) {
    final slot = (w - Dock._pad * 2) / _n, x = ((dx - Dock._pad) / slot - .5).clamp(0.0, _n - 1.0);
    return Directionality.of(context) == TextDirection.rtl ? _n - 1 - x : x;
  }

  void _down(PointerDownEvent e, double w) {
    if (_finger != null) return;
    _finger = e.pointer;
    _x0 = _x = e.localPosition.dx;
    _slide = false;
    _hover = _at(_x, w).round();
    _press.forward();
  }

  void _move(PointerMoveEvent e, double w) {
    if (e.pointer != _finger) return;
    _x = e.localPosition.dx;
    if (!_slide && (_x - _x0).abs() < 6) return;
    _slide = true;
    _lens.value = _at(_x, w);
    final h = _lens.value.round();
    if (h != _hover) {
      _hover = h;
      app.tick();
    }
  }

  void _up(PointerEvent e, double w) {
    if (e.pointer != _finger) return;
    _finger = null;
    _press.reverse();
    if (e is PointerUpEvent) _x = e.localPosition.dx;
    final to = (_slide ? _lens.value : _at(_x, w)).round().clamp(0, _n - 1);
    _slide = false;
    _settle(to);
    if (e is PointerCancelEvent) return _settle(widget.index);
    widget.onTap(to);
    // the + (or a place that asked for an account first): the lens goes back to where we are
    Future<void>.delayed(const Duration(milliseconds: 260), () {
      if (mounted && _finger == null && widget.index != to) _settle(widget.index);
    });
  }

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.viewPaddingOf(context).bottom, rtl = Directionality.of(context) == TextDirection.rtl;
    return Padding(
        padding: EdgeInsets.fromLTRB(16, 4, 16, 8 + math.max(bottom - 6, 4)),
        child: SizedBox(
            height: Dock.height,
            child: LayoutBuilder(builder: (context, box) {
              final full = math.min(box.maxWidth, 440.0), left = (box.maxWidth - full) / 2;
              return AnimatedBuilder(
                  animation: Listenable.merge([_fold, _lens, _press]),
                  builder: (context, _) {
                    final t = Curves.easeInOutCubic.transform(_fold.value), w = full + (Dock._ball - full) * t, h = Dock.height + (Dock._ball - Dock.height) * t;
                    final slot = (full - Dock._pad * 2) / _n, lens = _lens.value, swell = _press.value;
                    final lx = rtl ? full - Dock._pad - (lens + 1) * slot : Dock._pad + lens * slot;
                    final bar = SizedBox(
                        width: full,
                        height: Dock.height,
                        child: Stack(children: [
                          Positioned(
                              left: lx + 2 - swell * 3,
                              top: Dock._pad - swell * 2,
                              width: slot - 4 + swell * 6,
                              height: Dock.height - 2 - Dock._pad * 2 + swell * 4,
                              child: const DecoratedBox(
                                  decoration: BoxDecoration(
                                      gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFFFDD7A), C.a, Color(0xFFF0B224)]),
                                      borderRadius: BorderRadius.all(Radius.circular(40))))),
                          Positioned.fill(
                              left: Dock._pad,
                              right: Dock._pad,
                              child: Row(children: [
                                for (final (i, it) in widget.items.indexed)
                                  Expanded(
                                      child: Semantics(
                                          button: true,
                                          selected: i == widget.index,
                                          label: it.label,
                                          onTap: () => widget.onTap(i),
                                          child: () {
                                            final near = (1 - (lens - i).abs()).clamp(0.0, 1.0);
                                            return Center(
                                                child: Transform.scale(
                                                    scale: 1 + .12 * near,
                                                    child: it.face != null ? it.face!(near > .5) : Icon(near > .5 ? it.on : it.off, size: 25, color: Color.lerp(C.text2, C.onA, near > .5 ? 1 : 0))));
                                          }()))
                              ])),
                        ]));
                    final cur = widget.items[widget.index];
                    return Stack(children: [
                      Positioned(
                          left: left * (1 - t),
                          bottom: 0,
                          width: w,
                          height: h,
                          child: Listener(
                              behavior: HitTestBehavior.opaque,
                              onPointerDown: t > .5 ? null : (e) => _down(e, full),
                              onPointerMove: t > .5 ? null : (e) => _move(e, full),
                              onPointerUp: t > .5
                                  ? (_) {
                                      app.tick();
                                      widget.onUnfold();
                                    }
                                  : (e) => _up(e, full),
                              onPointerCancel: t > .5 ? null : (e) => _up(e, full),
                              child: DecoratedBox(
                                  decoration: BoxDecoration(
                                      gradient: const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFA222018), Color(0xFA121110)]),
                                      borderRadius: BorderRadius.circular(40),
                                      border: Border.all(color: C.a.withValues(alpha: .24)),
                                      boxShadow: const [BoxShadow(color: Color(0x99000000), blurRadius: 18, offset: Offset(0, 6))]),
                                  child: ClipRRect(
                                      borderRadius: BorderRadius.circular(40),
                                      child: Stack(alignment: Alignment.center, children: [
                                        if (t < .62) Positioned(left: 0, top: (h - Dock.height) / 2, child: t == 0 ? bar : Opacity(opacity: (1 - t * 1.7).clamp(0, 1), child: bar)),
                                        if (t > 0)
                                          Opacity(
                                              opacity: ((t - .4) / .6).clamp(0, 1),
                                              child: Container(
                                                  width: Dock._ball - 10,
                                                  height: Dock._ball - 10,
                                                  alignment: Alignment.center,
                                                  decoration: const BoxDecoration(shape: BoxShape.circle, color: C.a),
                                                  child: cur.face != null ? cur.face!(true) : Icon(cur.on, size: 24, color: C.onA))),
                                      ]))))),
                    ]);
                  });
            })));
  }
}

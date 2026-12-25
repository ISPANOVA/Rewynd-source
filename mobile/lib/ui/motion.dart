import 'dart:math' as math;

import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;
import 'package:flutter/material.dart';
import 'package:flutter/physics.dart';

import '../core/app_state.dart';

/// The app keeps its own motion even when the phone's animations are switched off for the whole system (many players do that
/// to make the phone feel quicker); "Less motion" in the settings turns it off here.
class QumrhBinding extends WidgetsFlutterBinding {
  @override
  bool get disableAnimations => app.calm;

  static void ensure() {
    try {
      WidgetsBinding.instance;
    } catch (_) {
      QumrhBinding();
    }
  }
}

/// Anything you can press gives way under the finger and springs back.
class Press extends StatefulWidget {
  const Press({super.key, required this.child, this.scale = .95, this.on = true});
  final Widget child;
  final double scale;
  final bool on;
  @override
  State<Press> createState() => _PressState();
}

class _PressState extends State<Press> with SingleTickerProviderStateMixin {
  AnimationController? _made;
  AnimationController get _c => _made ??= AnimationController.unbounded(vsync: this, value: 0)..addListener(_draw);
  Offset _at = Offset.zero;
  bool _down = false;

  void _draw() => setState(() {});

  void _press(PointerDownEvent e) {
    if (!widget.on || _down) return;
    _down = true;
    _at = e.position;
    _c.animateTo(1, duration: const Duration(milliseconds: 90), curve: Curves.easeOut);
  }

  void _let() {
    if (!_down) return;
    _down = false;
    // a very quick touch still shows the press before it springs back
    final v = _c.value < .55 ? .55 : _c.value;
    _c.animateWith(SpringSimulation(const SpringDescription(mass: 1, stiffness: 520, damping: 19), v, 0, 0));
  }

  @override
  void dispose() {
    _made?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final v = _made?.value ?? 0;
    return Listener(
        onPointerDown: _press,
        onPointerMove: (e) {
          if ((e.position - _at).distance > 14) _let();
        },
        onPointerUp: (_) => _let(),
        onPointerCancel: (_) => _let(),
        child: Transform.scale(scale: 1 - (1 - widget.scale) * v, child: widget.child));
  }
}

/// A plain pressable piece: no colour of its own, only the movement.
class Tap extends StatelessWidget {
  const Tap({super.key, required this.child, this.onTap, this.onLongPress, this.scale = .95, this.label, this.behavior = HitTestBehavior.opaque});
  final HitTestBehavior behavior;
  final Widget child;
  final VoidCallback? onTap, onLongPress;
  final double scale;
  final String? label;
  @override
  Widget build(BuildContext context) {
    final w = Press(scale: scale, on: onTap != null, child: GestureDetector(behavior: behavior, onTap: onTap, onLongPress: onLongPress, child: child));
    return label == null ? w : Semantics(button: true, label: label, child: w);
  }
}

/// A row or a card of a list: lights up and gives way.
class PressInk extends StatelessWidget {
  const PressInk({super.key, required this.child, this.onTap, this.onLongPress, this.borderRadius, this.scale = .97});
  final Widget child;
  final VoidCallback? onTap, onLongPress;
  final BorderRadius? borderRadius;
  final double scale;
  @override
  Widget build(BuildContext context) => Press(scale: scale, on: onTap != null, child: InkWell(onTap: onTap, onLongPress: onLongPress, borderRadius: borderRadius, child: child));
}

/// Jumps once each time [on] becomes true (a like, a save, a follow).
class Pop extends StatefulWidget {
  const Pop({super.key, required this.on, required this.child});
  final bool on;
  final Widget child;
  @override
  State<Pop> createState() => _PopState();
}

class _PopState extends State<Pop> with SingleTickerProviderStateMixin {
  AnimationController? _c;
  @override
  void didUpdateWidget(Pop o) {
    super.didUpdateWidget(o);
    if (widget.on && !o.on) {
      _c ??= AnimationController(vsync: this, duration: const Duration(milliseconds: 460));
      _c!.forward(from: 0);
      setState(() {});
    }
  }

  @override
  void dispose() {
    _c?.dispose();
    super.dispose();
  }

  static final _t = TweenSequence<double>([
    TweenSequenceItem(tween: Tween(begin: 1.0, end: .6).chain(CurveTween(curve: Curves.easeOut)), weight: 18),
    TweenSequenceItem(tween: Tween(begin: .6, end: 1.35).chain(CurveTween(curve: Curves.easeOut)), weight: 34),
    TweenSequenceItem(tween: Tween(begin: 1.35, end: 1.0).chain(CurveTween(curve: Curves.easeInOut)), weight: 48),
  ]);

  @override
  Widget build(BuildContext context) => _c == null ? widget.child : ScaleTransition(scale: _c!.drive(_t), child: widget.child);
}

/// From page to page on Android: the new page slides over, the one behind steps aside and darkens.
/// Only movement, nothing is redrawn while it runs. On the iPhone the system's own slide (with the swipe back) stays.
class SlidePages extends PageTransitionsBuilder {
  const SlidePages();
  @override
  Duration get transitionDuration => const Duration(milliseconds: 380);
  @override
  Duration get reverseTransitionDuration => const Duration(milliseconds: 300);

  static const _in = Curves.fastEaseInToSlowEaseOut;

  @override
  Widget buildTransitions<T>(PageRoute<T> route, BuildContext context, Animation<double> a, Animation<double> s, Widget child) {
    final side = Directionality.of(context) == TextDirection.rtl ? -1.0 : 1.0, up = route.fullscreenDialog;
    double at(Animation<double> x) => x.status == AnimationStatus.reverse ? 1 - Curves.easeOutCubic.transform(1 - x.value) : _in.transform(x.value);
    return AnimatedBuilder(
        animation: Listenable.merge([a, s]),
        child: child,
        builder: (context, child) {
          final v = 1 - at(a), b = at(s);
          return FractionalTranslation(
              translation: up ? Offset(0, v) : Offset((v - b * .24) * side, 0),
              child: DecoratedBox(position: DecorationPosition.foreground, decoration: BoxDecoration(color: Color.fromRGBO(0, 0, 0, .5 * b)), child: child));
        });
  }
}

const appPages = PageTransitionsTheme(builders: {TargetPlatform.android: SlidePages(), TargetPlatform.linux: SlidePages(), TargetPlatform.iOS: CupertinoPageTransitionsBuilder()});

/// Children come in one after another, a little from the side (the way the pieces of the sign-in card do).
class Pieces extends StatelessWidget {
  const Pieces({super.key, required this.t, required this.i, required this.child, this.dx = 28});
  final Animation<double> t;
  final int i;
  final double dx;
  final Widget child;
  @override
  Widget build(BuildContext context) => AnimatedBuilder(
      animation: t,
      child: child,
      builder: (_, c) {
        final v = Curves.easeOutCubic.transform(((t.value * 1.9 - i * .075).clamp(0, 1)).toDouble());
        return v >= 1 ? c! : Opacity(opacity: v, child: Transform.translate(offset: Offset(dx * (1 - v), 0), child: c));
      });
}

/// Rows of a page rise into place the first time they are shown.
class Rise extends StatefulWidget {
  const Rise({super.key, required this.child, this.i = 0});
  final Widget child;
  final int i;
  @override
  State<Rise> createState() => _RiseState();
}

class _RiseState extends State<Rise> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: Duration(milliseconds: 260 + 45 * math.min(widget.i, 8)))..forward();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
      animation: _c,
      child: widget.child,
      builder: (_, w) {
        final v = Curves.easeOutCubic.transform(_c.value);
        return v >= 1 ? w! : Opacity(opacity: v, child: Transform.translate(offset: Offset(0, 18 * (1 - v)), child: w));
      });
}

/// The app's five places side by side: changing place slides to it, the way the lens in the bar moves.
/// Pages that are not in view are kept but not drawn.
class Places extends StatefulWidget {
  const Places({super.key, required this.index, required this.count, required this.page});
  final int index, count;
  final Widget Function(int) page;
  @override
  State<Places> createState() => _PlacesState();
}

class _PlacesState extends State<Places> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 340), value: 1);
  late final Set<int> _built = {widget.index};
  late int _from = widget.index;

  @override
  void didUpdateWidget(Places o) {
    super.didUpdateWidget(o);
    if (o.index != widget.index) {
      _built.add(widget.index);
      _from = o.index;
      _c.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final side = Directionality.of(context) == TextDirection.rtl ? -1.0 : 1.0;
    final dir = (widget.index > _from ? 1.0 : -1.0) * side;
    final pages = {for (final i in _built) i: RepaintBoundary(child: widget.page(i))}; // made once per change, not on every step of the slide
    return AnimatedBuilder(
        animation: _c,
        builder: (context, _) {
          final t = Curves.easeOutQuint.transform(_c.value), moving = _c.value < 1;
          return Stack(fit: StackFit.expand, children: [
            for (var i = 0; i < widget.count; i++)
              if (_built.contains(i))
                () {
                  final cur = i == widget.index, old = i == _from && moving && !cur;
                  return Offstage(
                      key: ValueKey(i),
                      offstage: !cur && !old,
                      child: TickerMode(
                          enabled: cur,
                          child: FractionalTranslation(translation: Offset(cur ? (moving ? dir * (1 - t) : 0) : old ? -dir * t : 0, 0), child: pages[i])));
                }()
          ]);
        });
  }
}

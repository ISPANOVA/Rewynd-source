import 'package:flutter/material.dart';

import '../core/app_state.dart';
import 'motion.dart';
import 'theme.dart';

/// How things move here: the same curves as on the PC (renderer/fx.js).
abstract final class Ease {
  static const out = Cubic(.22, 1, .36, 1); // what arrives
  static const move = Cubic(.65, 0, .2, 1); // what goes from one place to another
  static const snap = Cubic(.25, 1, .5, 1); // what answers the hand
  static const spring = _Spring(); // one soft pass over the end
}

class _Spring extends Curve {
  const _Spring();
  static const _y = [0.0, .0466, .1595, .3037, .4543, .5945, .7149, .8118, .8851, .9374, .9725, .9943, 1.0065, 1.0122, 1.0137, 1.0130, 1.0112, 1.0089, 1.0067, 1.0048, 1.0];
  @override
  double transformInternal(double t) {
    final x = t * (_y.length - 1), i = x.floor().clamp(0, _y.length - 2);
    return _y[i] + (_y[i + 1] - _y[i]) * (x - i);
  }
}

/// The shape of the mark: round, with one square corner.
BorderRadius leaf(double r, [double k = .3]) => BorderRadius.only(topLeft: Radius.circular(r), topRight: Radius.circular(r), bottomLeft: Radius.circular(r), bottomRight: Radius.circular(r * k));

/// A number whose digits turn to the new value, each in its own place; signs and letters stand still.
class Num extends StatelessWidget {
  const Num(this.text, {super.key, required this.style, this.from});
  final String text;
  final TextStyle style;

  /// What it counts from the first time it is seen.
  final String? from;

  static final _digit = RegExp(r'^\d$');

  @override
  Widget build(BuildContext context) {
    final st = style.copyWith(fontFeatures: const [FontFeature.tabularFigures()]);
    if (app.calm || !text.contains(RegExp(r'\d'))) return Text(text, maxLines: 1, style: st);
    final n = text.length;
    return Semantics(
        label: text,
        excludeSemantics: true,
        child: Row(mainAxisSize: MainAxisSize.min, textDirection: TextDirection.ltr, children: [
          for (var i = 0; i < n; i++)
            _digit.hasMatch(text[i])
                ? _Roll(int.parse(text[i]), style: st, from: from == null ? null : int.tryParse(from!.length > n - 1 - i ? from![from!.length - (n - i)] : '0') ?? 0, key: ValueKey(n - i), wait: (n - 1 - i) * 30)
                : Text(text[i], key: ValueKey('s${n - i}'), style: st),
        ]));
  }
}

class _Roll extends StatefulWidget {
  const _Roll(this.d, {super.key, required this.style, this.from, this.wait = 0});
  final int d;
  final int? from;
  final int wait;
  final TextStyle style;
  @override
  State<_Roll> createState() => _RollState();
}

class _RollState extends State<_Roll> with SingleTickerProviderStateMixin {
  AnimationController? _c;
  double _a = 0, _b = 0;

  @override
  void initState() {
    super.initState();
    _a = _b = (widget.from ?? widget.d).toDouble();
    if (widget.from != null && widget.from != widget.d) _to(widget.d);
  }

  @override
  void didUpdateWidget(_Roll o) {
    super.didUpdateWidget(o);
    if (o.d != widget.d) _to(widget.d);
  }

  double get _now => _c == null ? _b : _a + (_b - _a) * Ease.out.transform(_c!.value);

  void _to(int d) {
    // the short way round: 9 → 0 is one step on, 0 → 9 one step back
    final at = _now, k = at.round() % 10;
    var step = (d - k) % 10;
    if (step > 5) step -= 10;
    _a = at;
    _b = at.roundToDouble() + step;
    _c ??= AnimationController(vsync: this, duration: const Duration(milliseconds: 620));
    _c!.forward(from: 0);
  }

  @override
  void dispose() {
    _c?.dispose();
    super.dispose();
  }

  Widget _t(int x) => Text('${x % 10}', style: widget.style);

  @override
  Widget build(BuildContext context) => _c == null
      ? _t(widget.d)
      : AnimatedBuilder(
          animation: _c!,
          builder: (_, _) {
            final v = _now, lo = v.floor(), f = v - lo;
            if (f < .001) return _t(lo);
            return ClipRect(
                child: Stack(children: [
              FractionalTranslation(translation: Offset(0, -f), child: Opacity(opacity: 1 - f * .6, child: _t(lo))),
              FractionalTranslation(translation: Offset(0, 1 - f), child: Opacity(opacity: .4 + f * .6, child: _t(lo + 1))),
            ]));
          });
}

/// A heading that comes in word by word (Arabic letters are joined, so a word is never cut).
class Words extends StatefulWidget {
  const Words(this.text, {super.key, required this.style});
  final String text;
  final TextStyle style;
  @override
  State<Words> createState() => _WordsState();
}

class _WordsState extends State<Words> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 620));
  @override
  void initState() {
    super.initState();
    app.calm ? _c.value = 1 : _c.forward();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final w = widget.text.split(' ');
    return Semantics(
        header: true,
        label: widget.text,
        excludeSemantics: true,
        child: AnimatedBuilder(
            animation: _c,
            builder: (_, _) => _c.isCompleted
                ? Text(widget.text, maxLines: 1, overflow: TextOverflow.ellipsis, style: widget.style)
                : Wrap(spacing: widget.style.fontSize! * .26, children: [
                    for (final (i, x) in w.indexed)
                      () {
                        final v = Ease.out.transform(((_c.value * (1 + .16 * (w.length - 1)) - i * .16).clamp(0, 1)).toDouble());
                        return Opacity(opacity: v, child: Transform.translate(offset: Offset(0, 14 * (1 - v)), child: Text(x, style: widget.style)));
                      }()
                  ])));
  }
}

/// A switch: the knob stretches under the finger, then lands, and its tick draws itself.
class QSwitch extends StatefulWidget {
  const QSwitch({super.key, required this.value, required this.onChanged});
  final bool value;
  final ValueChanged<bool>? onChanged;
  @override
  State<QSwitch> createState() => _QSwitchState();
}

class _QSwitchState extends State<QSwitch> with TickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 460), value: widget.value ? 1 : 0);
  late final _p = AnimationController(vsync: this, duration: const Duration(milliseconds: 160));
  double _dx = 0;

  @override
  void didUpdateWidget(QSwitch o) {
    super.didUpdateWidget(o);
    if (o.value != widget.value) {
      widget.value ? _c.forward() : _c.reverse();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    _p.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final on = widget.onChanged != null, rtl = Directionality.of(context) == TextDirection.rtl;
    return Semantics(
        toggled: widget.value,
        enabled: on,
        child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapDown: on ? (_) => _p.forward() : null,
            onTapCancel: _p.reverse,
            onTapUp: (_) => _p.reverse(),
            onTap: on
                ? () {
                    app.tick();
                    widget.onChanged!(!widget.value);
                  }
                : null,
            onHorizontalDragStart: on
                ? (_) {
                    _dx = 0;
                    _p.forward();
                  }
                : null,
            onHorizontalDragUpdate: on ? (d) => _dx += d.delta.dx : null,
            onHorizontalDragCancel: _p.reverse,
            onHorizontalDragEnd: on
                ? (_) {
                    _p.reverse();
                    final to = (_dx > 0) != rtl;
                    if (_dx.abs() > 3 && to != widget.value) {
                      app.tick();
                      widget.onChanged!(to);
                    }
                  }
                : null,
            child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 2),
                child: Opacity(
                    opacity: on ? 1 : .45,
                    child: AnimatedBuilder(animation: Listenable.merge([_c, _p]), builder: (_, _) => CustomPaint(size: const Size(52, 31), painter: _SwitchPaint(_c.value, _c.status == AnimationStatus.reverse || _c.isDismissed, _p.value, rtl, C.light ? C.card3 : const Color(0xFF3B3B44), C.a, C.light ? Colors.white : const Color(0xFFF1F1F4))))))));
  }
}

class _SwitchPaint extends CustomPainter {
  _SwitchPaint(this.v, this.back, this.press, this.rtl, this.off, this.on, this.knob);
  final double v, press;
  final bool back, rtl;
  final Color off, on, knob;
  @override
  void paint(Canvas c, Size s) {
    if (rtl) {
      c.translate(s.width, 0);
      c.scale(-1, 1);
    }
    final t = back ? 1 - Ease.spring.transform(1 - v) : Ease.spring.transform(v), h = s.height, d = h - 9, w = d + 6 * press;
    final k = Curves.easeOut.transform((v * 1.8).clamp(0, 1).toDouble());
    c.drawRRect(RRect.fromRectAndRadius(Offset.zero & s, Radius.circular(h / 2)), Paint()..color = Color.lerp(off, on, k)!);
    final x = 4.5 + (s.width - 9 - w) * t, r = Rect.fromLTWH(x, 4.5, w, d);
    c.drawRRect(RRect.fromRectAndRadius(r, Radius.circular(d / 2)), Paint()..color = Color.lerp(knob, C.onA, k)!);
    final q = ((v - .45) / .55).clamp(0.0, 1.0);
    if (q > 0) {
      final m = r.center;
      if (rtl) {
        c.save();
        c.translate(m.dx * 2, 0);
        c.scale(-1, 1);
      }
      final a = m + const Offset(-4.4, .4), b = m + const Offset(-1.2, 3.6), e = m + const Offset(4.8, -3.4), p = Path()..moveTo(a.dx, a.dy);
      final f = (q / .4).clamp(0.0, 1.0), g = ((q - .4) / .6).clamp(0.0, 1.0);
      p.lineTo(a.dx + (b.dx - a.dx) * f, a.dy + (b.dy - a.dy) * f);
      if (g > 0) p.lineTo(b.dx + (e.dx - b.dx) * g, b.dy + (e.dy - b.dy) * g);
      c.drawPath(p, Paint()..color = on..style = PaintingStyle.stroke..strokeWidth = 2.4..strokeCap = StrokeCap.round..strokeJoin = StrokeJoin.round);
      if (rtl) c.restore();
    }
  }

  @override
  bool shouldRepaint(_SwitchPaint o) => o.v != v || o.press != press || o.off != off || o.rtl != rtl;
}

/// The last minutes as a tape: now at one end, the past running away from it. Slide the finger or touch a mark to choose how much to keep.
class Tape extends StatelessWidget {
  const Tape({super.key, required this.lens, required this.value, required this.held, required this.name, required this.onChanged});
  final List<int> lens;
  final int value;

  /// Seconds in memory now (less than 0: not known).
  final num held;
  final String Function(int) name;
  final ValueChanged<int> onChanged;

  /// Every mark has the same room, whatever it stands for.
  double _at(num s) {
    if (s <= 0) return 0;
    var a = 0, i = 0;
    for (final x in lens) {
      if (s <= x) return (i + (s - a) / (x - a)) / lens.length;
      a = x;
      i++;
    }
    return 1;
  }

  @override
  Widget build(BuildContext context) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return LayoutBuilder(builder: (_, box) {
      final w = box.maxWidth, step = w / lens.length;
      void pick(Offset o) {
        final x = rtl ? w - o.dx : o.dx, s = lens[(x / step).ceil().clamp(1, lens.length) - 1];
        if (s != value) {
          app.tick();
          onChanged(s);
        }
      }

      final i = lens.indexOf(value), up = i >= 0 && i < lens.length - 1, down = i > 0;
      return Semantics(
          slider: true,
          label: L('المدة', 'Length'),
          value: name(value),
          increasedValue: up ? name(lens[i + 1]) : null,
          decreasedValue: down ? name(lens[i - 1]) : null,
          onIncrease: up ? () => onChanged(lens[i + 1]) : null,
          onDecrease: down ? () => onChanged(lens[i - 1]) : null,
          excludeSemantics: true,
          child: GestureDetector(
              excludeFromSemantics: true,
              behavior: HitTestBehavior.opaque,
              onTapUp: (d) => pick(d.localPosition),
              onHorizontalDragStart: (d) => pick(d.localPosition),
              onHorizontalDragUpdate: (d) => pick(d.localPosition),
              child: SizedBox(
                  height: 78,
                  child: Column(children: [
                    TweenAnimationBuilder<double>(
                        tween: Tween(end: _at(value)),
                        duration: Duration(milliseconds: app.calm ? 0 : 420),
                        curve: Ease.spring,
                        builder: (_, v, _) => TweenAnimationBuilder<double>(
                            tween: Tween(end: held < 0 ? 1 : _at(held)),
                            duration: const Duration(milliseconds: 500),
                            curve: Ease.out,
                            builder: (_, h, _) => CustomPaint(size: Size(w, 40), painter: _TapePaint(v, h, lens.length, rtl)))),
                    const SizedBox(height: 10),
                    Row(children: [
                      for (final s in lens)
                        Expanded(
                            child: Align(
                                alignment: AlignmentDirectional.centerEnd,
                                child: AnimatedDefaultTextStyle(
                                    duration: const Duration(milliseconds: 180),
                                    style: ts(13.5, w: s == value ? 700 : 500, c: s == value ? Colors.white : Colors.white60, h: 1.3).copyWith(fontFamily: 'Alexandria'),
                                    child: Text(name(s), maxLines: 1)))),
                    ]),
                  ]))));
    });
  }
}

class _TapePaint extends CustomPainter {
  _TapePaint(this.v, this.held, this.n, this.rtl);
  final double v, held;
  final int n;
  final bool rtl;
  @override
  void paint(Canvas c, Size s) {
    if (rtl) {
      c.translate(s.width, 0);
      c.scale(-1, 1);
    }
    final body = RRect.fromLTRBAndCorners(0, 3, s.width, s.height - 3, topLeft: const Radius.circular(13), topRight: const Radius.circular(13), bottomLeft: Radius.circular(rtl ? 4 : 13), bottomRight: Radius.circular(rtl ? 13 : 4));
    c.save();
    c.clipRRect(body);
    c.drawRect(Offset.zero & s, Paint()..color = const Color(0x24FFFFFF));
    c.drawRect(Rect.fromLTWH(0, 0, s.width * held, s.height), Paint()..color = const Color(0x38FFC93C));
    c.drawRect(Rect.fromLTWH(0, 0, s.width * v, s.height), Paint()..color = C.sun.withValues(alpha: held >= v - .001 ? 1 : .55));
    final l = Paint()
      ..color = const Color(0x40000000)
      ..strokeWidth = 1;
    for (var x = 9.0; x < s.width; x += 9) {
      c.drawLine(Offset(x, 0), Offset(x, s.height), l);
    }
    c.restore();
    for (var i = 1; i <= n; i++) {
      final x = s.width * i / n - 1.5;
      c.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(x - 1.5, 8, 3, s.height - 16), const Radius.circular(2)), Paint()..color = i / n <= v + .001 ? const Color(0x8C000000) : const Color(0x66FFFFFF));
    }
    c.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(s.width * v - 4, 0, 5, s.height), const Radius.circular(3)), Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(_TapePaint o) => o.v != v || o.held != held || o.n != n || o.rtl != rtl;
}

/// Where a like or a copy is: the sign turns into a tick for a moment.
class CopySign extends StatefulWidget {
  const CopySign({super.key, required this.onTap, required this.child, this.size = 15, this.color});
  final VoidCallback onTap;
  final Widget child;
  final double size;
  final Color? color;
  @override
  State<CopySign> createState() => _CopySignState();
}

class _CopySignState extends State<CopySign> {
  bool _did = false;
  @override
  Widget build(BuildContext context) => Tap(
      onTap: () {
        widget.onTap();
        setState(() => _did = true);
        Future<void>.delayed(const Duration(milliseconds: 1500), () {
          if (mounted) setState(() => _did = false);
        });
      },
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Flexible(child: widget.child),
        const SizedBox(width: 6),
        AnimatedSwitcher(
            duration: const Duration(milliseconds: 260),
            switchInCurve: Ease.spring,
            transitionBuilder: (w, a) => ScaleTransition(scale: a, child: w),
            child: Icon(_did ? Icons.check_rounded : Icons.content_copy_rounded, key: ValueKey(_did), size: widget.size, color: _did ? C.ok : widget.color ?? C.mute)),
      ]));
}

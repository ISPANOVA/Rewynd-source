import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

/// What a picture looks like from far away: its strongest colour, and a tiny soft copy of it to stretch over a whole page. Both are worked
/// out once from a 40-dot-wide copy, so a page in the colours of a clip costs nothing while it moves (no blur is ever drawn on the screen).
class Glow {
  Glow(this.color, this.soft);
  final Color color;
  final ui.Image soft;

  static final Map<String, Glow> _have = {};
  static final Map<String, Future<Glow?>> _asked = {};

  /// Known already?
  static Glow? now(String url) => _have[url];

  static Future<Glow?> of(String url) {
    if (url.isEmpty) return Future.value();
    final h = _have[url];
    if (h != null) return Future.value(h);
    return _asked[url] ??= _look(CachedNetworkImageProvider(url)).then((g) {
      unawaited(_asked.remove(url));
      if (g != null) {
        if (_have.length > 80) _have.remove(_have.keys.first); // let go, not disposed: a page may still show it
        _have[url] = g;
      }
      return g;
    });
  }

  /// The same for a picture that arrived as bytes.
  static Future<Glow?> bytes(Uint8List b) => _look(MemoryImage(b));

  static Future<Glow?> _look(ImageProvider p) async {
    final done = Completer<ImageInfo?>(), s = ResizeImage(p, width: 40, allowUpscaling: true).resolve(ImageConfiguration.empty);
    late final ImageStreamListener l;
    l = ImageStreamListener((i, _) {
      if (!done.isCompleted) done.complete(i);
    }, onError: (_, _) {
      if (!done.isCompleted) done.complete(null);
    });
    s.addListener(l);
    try {
      final i = await done.future.timeout(const Duration(seconds: 20), onTimeout: () => null);
      if (i == null) return null;
      final w = i.image.width, h = i.image.height, d = await i.image.toByteData();
      if (d == null || w < 2 || h < 2) return null;
      final px = Uint8List.fromList(d.buffer.asUint8List(d.offsetInBytes, w * h * 4));
      final c = mainColor(px), soft = await _image(blurred(px, w, h), w, h);
      return Glow(c, soft);
    } catch (_) {
      return null;
    } finally {
      s.removeListener(l);
    }
  }

  static Future<ui.Image> _image(Uint8List px, int w, int h) {
    final c = Completer<ui.Image>();
    ui.decodeImageFromPixels(px, w, h, ui.PixelFormat.rgba8888, c.complete);
    return c.future;
  }

  /// The colour that says most about the picture: the hue with the most lively dots, never too dark or too pale to use on a page.
  static Color mainColor(Uint8List px) {
    final sum = List.filled(24, 0.0), r = List.filled(24, 0.0), g = List.filled(24, 0.0), b = List.filled(24, 0.0);
    for (var i = 0; i + 3 < px.length; i += 4) {
      final c = HSVColor.fromColor(Color.fromARGB(255, px[i], px[i + 1], px[i + 2])), k = c.saturation * c.saturation * c.value;
      if (k < .02) continue;
      final n = (c.hue / 15).floor() % 24;
      sum[n] += k;
      r[n] += k * px[i];
      g[n] += k * px[i + 1];
      b[n] += k * px[i + 2];
    }
    var best = 0;
    double near(int n) => sum[n] + .5 * (sum[(n + 1) % 24] + sum[(n + 23) % 24]);
    for (var n = 1; n < 24; n++) {
      if (near(n) > near(best)) best = n;
    }
    if (sum[best] < px.length / 4 * .012) return const Color(0xFF8A8F9C); // a grey picture stays grey
    final h = HSLColor.fromColor(Color.fromARGB(255, r[best] ~/ sum[best], g[best] ~/ sum[best], b[best] ~/ sum[best]));
    return h.withSaturation(h.saturation.clamp(.45, .85)).withLightness(h.lightness.clamp(.46, .62)).toColor();
  }

  /// Three quick passes of a box blur, round the edges too.
  static Uint8List blurred(Uint8List src, int w, int h, [int rad = 4]) {
    var a = src, b = Uint8List(src.length);
    for (var pass = 0; pass < 3; pass++) {
      for (final across in const [true, false]) {
        final n = across ? w : h, m = across ? h : w, q = math.min(rad, n - 1);
        for (var j = 0; j < m; j++) {
          for (var i = 0; i < n; i++) {
            var r = 0, g = 0, bl = 0, k = 0;
            for (var d = -q; d <= q; d++) {
              final x = (i + d).clamp(0, n - 1), o = (across ? j * w + x : x * w + j) * 4;
              r += a[o];
              g += a[o + 1];
              bl += a[o + 2];
              k++;
            }
            final o = (across ? j * w + i : i * w + j) * 4;
            b[o] = r ~/ k;
            b[o + 1] = g ~/ k;
            b[o + 2] = bl ~/ k;
            b[o + 3] = 255;
          }
        }
        final t = a;
        a = b;
        b = identical(t, src) ? Uint8List(src.length) : t;
      }
    }
    return a;
  }
}

/// The soft copy, stretched over the page; it fades in when it is ready, and from one picture to the next.
class GlowBack extends StatefulWidget {
  const GlowBack({super.key, this.url = '', this.glow});
  final String url;
  final Glow? glow;
  @override
  State<GlowBack> createState() => _GlowBackState();
}

class _GlowBackState extends State<GlowBack> {
  Glow? _g;

  @override
  void initState() {
    super.initState();
    _get();
  }

  @override
  void didUpdateWidget(GlowBack o) {
    super.didUpdateWidget(o);
    if (o.url != widget.url || o.glow != widget.glow) _get();
  }

  void _get() {
    _g = widget.glow ?? Glow.now(widget.url) ?? _g;
    if (widget.glow != null || widget.url.isEmpty || Glow.now(widget.url) != null) return;
    final u = widget.url;
    unawaited(Glow.of(u).then((g) {
      if (mounted && g != null && u == widget.url && widget.glow == null) setState(() => _g = g);
    }));
  }

  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
      duration: const Duration(milliseconds: 700),
      layoutBuilder: (now, old) => Stack(fit: StackFit.expand, children: [...old, ?now]),
      child: _g == null ? const SizedBox.expand() : SizedBox.expand(key: ObjectKey(_g), child: RawImage(image: _g!.soft, fit: BoxFit.cover, filterQuality: FilterQuality.high)));
}

import 'dart:async';
import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:dio/dio.dart' show CancelToken;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pro_video_editor/pro_video_editor.dart' as pv;

import 'api.dart';

/// What is known about a video file.
class Media {
  Media(this.path, this.ms, this.w, this.h, this.bytes, this.sound);
  final String path;
  final int ms, bytes;
  final double w, h;
  final bool sound;
  double get ratio => w / h;

  /// The same video after its file moved.
  Media at(String to) => to == path ? this : _known[to] = Media(to, ms, w, h, bytes, sound);

  static final Map<String, Media> _known = {};
  static Future<Media> of(String path) async {
    final k = _known[path];
    if (k != null) return k;
    final v = kIsWeb ? pv.EditorVideo.network(path) : pv.EditorVideo.file(path);
    final m = await pv.ProVideoEditor.instance.getMetadata(v);
    if (m.duration <= Duration.zero || m.resolution.width <= 0) throw ApiError('video', 1);
    var s = true;
    try {
      s = await pv.ProVideoEditor.instance.hasAudioTrack(v);
    } catch (_) {}
    return _known[path] = Media(path, m.duration.inMilliseconds, m.resolution.width, m.resolution.height, m.fileSize, s);
  }

  static Future<List<Uint8List>> strip(String path, List<int> atMs, {double height = 96, double ratio = 16 / 9}) => pv.ProVideoEditor.instance
      .getThumbnails(pv.ThumbnailConfigs(video: kIsWeb ? pv.EditorVideo.network(path) : pv.EditorVideo.file(path), outputSize: Size(height * ratio, height), jpegQuality: 70, timestamps: [for (final t in atMs) Duration(milliseconds: t)]));

  /// One picture of the video, big enough to be its cover.
  static Future<Uint8List?> cover(String path, int ms) async {
    final m = await of(path), k = math.min(1.0, 1280 / math.max(m.w, m.h));
    final l = await pv.ProVideoEditor.instance.getThumbnails(pv.ThumbnailConfigs(
        video: kIsWeb ? pv.EditorVideo.network(path) : pv.EditorVideo.file(path), outputSize: Size((m.w * k).roundToDouble(), (m.h * k).roundToDouble()), jpegQuality: 84, timestamps: [Duration(milliseconds: ms)]));
    return l.isEmpty ? null : l.first;
  }
}

/// A piece of a video on the timeline.
class Part {
  Part(this.m, {this.from = 0, int? to, this.speed = 1, this.volume = 1}) : to = to ?? m.ms;
  Media m;
  int from, to; // in the source, milliseconds
  double speed, volume;
  int get out => ((to - from) / speed).round(); // how long it plays
  Part copy() => Part(m, from: from, to: to, speed: speed, volume: volume);
}

/// Words on the picture.
class Label {
  Label(this.text, {this.x = .5, this.y = .5, this.size = .075, this.color = 0xFFFFFFFF, this.style = 1, this.from = 0, this.to = -1});
  String text;
  double x, y, size;
  int color, style; // 0 plain, 1 outline, 2 box
  int from, to; // when it shows (ms, -1 = to the end)
  Label copy() => Label(text, x: x, y: y, size: size, color: color, style: style, from: from, to: to);

  /// The same drawing on the screen and in the exported video.
  void paint(Canvas c, Size s) {
    final fs = size * math.min(s.width, s.height) * (s.width < s.height ? 1.15 : 1);
    final col = Color(color), dark = col.computeLuminance() > .5;
    TextPainter tp(Paint? stroke, Color? fill) => TextPainter(
        text: TextSpan(text: text, style: TextStyle(fontFamily: 'Alexandria', fontSize: fs, height: 1.35, fontWeight: FontWeight.w800, fontVariations: const [ui.FontVariation('wght', 800)], foreground: stroke, color: stroke == null ? fill : null)),
        textAlign: TextAlign.center,
        textDirection: RegExp(r'[\u0590-\u08FF]').hasMatch(text) ? TextDirection.rtl : TextDirection.ltr)
      ..layout(maxWidth: s.width * .92);
    final t = tp(null, style == 2 ? (dark ? Colors.black : Colors.white) : col), o = Offset(x * s.width - t.width / 2, y * s.height - t.height / 2);
    if (style == 2) c.drawRRect(RRect.fromRectAndRadius((o & t.size).inflate(fs * .28), Radius.circular(fs * .3)), Paint()..color = col);
    if (style == 1) {
      tp(
              Paint()
                ..style = PaintingStyle.stroke
                ..strokeJoin = StrokeJoin.round
                ..strokeWidth = fs * .17
                ..color = dark ? Colors.black : Colors.white,
              null)
          .paint(c, o);
    }
    if (style == 0) {
      TextPainter(text: TextSpan(text: text, style: (t.text! as TextSpan).style!.copyWith(shadows: [Shadow(blurRadius: fs * .25, color: Colors.black87)])), textAlign: TextAlign.center, textDirection: t.textDirection)
        ..layout(maxWidth: s.width * .92)
        ..paint(c, o);
    } else {
      t.paint(c, o);
    }
  }
}

const identity = <double>[1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
List<double> _sat(double s, [double k = 1, double add = 0]) {
  const r = .2126, g = .7152, b = .0722;
  final o = (1 - k) * 127 + add;
  return [
    k * (r * (1 - s) + s), k * g * (1 - s), k * b * (1 - s), 0, o, //
    k * r * (1 - s), k * (g * (1 - s) + s), k * b * (1 - s), 0, o, //
    k * r * (1 - s), k * g * (1 - s), k * (b * (1 - s) + s), 0, o, 0, 0, 0, 1, 0
  ];
}

List<double> _tint(List<double> m, double r, double g, double b, [double ro = 0, double go = 0, double bo = 0]) =>
    [for (var i = 0; i < 20; i++) i < 5 ? m[i] * r + (i == 4 ? ro : 0) : i < 10 ? m[i] * g + (i == 9 ? go : 0) : i < 15 ? m[i] * b + (i == 14 ? bo : 0) : m[i]];

/// key → (Arabic, English, colours)
final Map<String, (String, String, List<double>)> looks = {
  'none': ('الأصل', 'Original', identity),
  'vivid': ('حيوي', 'Vivid', _sat(1.35, 1.08)),
  'cinema': ('سينما', 'Cinema', _tint(_sat(1.05, 1.1, -6), 1.06, 1, .95, 4, 0, 8)),
  'warm': ('دافئ', 'Warm', _tint(_sat(1.1), 1.08, 1.01, .88)),
  'cold': ('بارد', 'Cold', _tint(_sat(1.05), .92, 1, 1.1)),
  'neon': ('نيون', 'Neon', _tint(_sat(1.5, 1.12), 1.05, .96, 1.12)),
  'fade': ('باهت', 'Faded', _sat(.75, .86, 12)),
  'tape': ('شريط قديم', 'Old tape', _tint(_sat(.7, .92, 8), 1.05, .98, .86, 6, 2, 4)),
  'mono': ('أبيض وأسود', 'Black & white', _sat(0, 1.1)),
};
List<double> lookOf(String k, double power) {
  final m = looks[k]?.$3 ?? identity;
  return [for (var i = 0; i < 20; i++) identity[i] + (m[i] - identity[i]) * power];
}

/// Everything about one edit.
class Project {
  List<Part> parts = [];
  List<Label> labels = [];
  String shape = 'orig'; // orig, tall (cut to 9:16), fit (whole picture on 9:16), square
  double pan = .5; // which side stays in the picture when it is cut
  String look = 'none';
  double lookPower = 1;
  String join = 'none'; // between the pieces
  String music = '', musicName = '';
  double musicVol = .6;
  int musicFrom = 0;

  /// The post's words and game, kept with the edit while going back and forth.
  String title = '', game = '';

  J toJson(String Function(String) f) => {
        'parts': [for (final p in parts) {'f': f(p.m.path), 'ms': p.m.ms, 'w': p.m.w, 'h': p.m.h, 'b': p.m.bytes, 's': p.m.sound, 'a': p.from, 'z': p.to, 'x': p.speed, 'v': p.volume}],
        'labels': [for (final l in labels) {'t': l.text, 'x': l.x, 'y': l.y, 's': l.size, 'c': l.color, 'k': l.style, 'a': l.from, 'z': l.to}],
        'shape': shape, 'pan': pan, 'look': look, 'lookPower': lookPower, 'join': join, 'musicVol': musicVol, 'musicFrom': musicFrom, 'musicName': musicName, 'title': title, 'game': game,
        'music': music.isEmpty ? '' : f(music),
      };

  static Project fromJson(J j, String Function(String) f) {
    double d(Object? v, double or) => v is num ? v.toDouble() : or;
    int n(Object? v, int or) => v is num ? v.toInt() : or;
    final p = Project()
      ..shape = '${j['shape'] ?? 'orig'}'
      ..pan = d(j['pan'], .5)
      ..look = '${j['look'] ?? 'none'}'
      ..lookPower = d(j['lookPower'], 1)
      ..join = '${j['join'] ?? 'none'}'
      ..musicVol = d(j['musicVol'], .6)
      ..musicFrom = n(j['musicFrom'], 0)
      ..musicName = '${j['musicName'] ?? ''}'
      ..music = '${j['music'] ?? ''}'.isEmpty ? '' : f('${j['music']}')
      ..title = '${j['title'] ?? ''}'
      ..game = '${j['game'] ?? ''}';
    for (final x in (j['parts'] as List? ?? []).cast<Map>()) {
      final path = f('${x['f']}');
      final m = Media._known[path] ??= Media(path, n(x['ms'], 1), d(x['w'], 16), d(x['h'], 9), n(x['b'], 0), x['s'] != false);
      p.parts.add(Part(m, from: n(x['a'], 0), to: n(x['z'], m.ms), speed: d(x['x'], 1), volume: d(x['v'], 1)));
    }
    for (final x in (j['labels'] as List? ?? []).cast<Map>()) {
      p.labels.add(Label('${x['t']}', x: d(x['x'], .5), y: d(x['y'], .5), size: d(x['s'], .075), color: n(x['c'], 0xFFFFFFFF), style: n(x['k'], 1), from: n(x['a'], 0), to: n(x['z'], -1)));
    }
    return p;
  }

  int get ms => parts.fold(0, (a, p) => a + p.out);
  bool get many => {for (final p in parts) p.m.path}.length > 1;
  Size get base => Size(parts.first.m.w, parts.first.m.h);
  double get ratio => switch (shape) { 'tall' || 'fit' => 9 / 16, 'square' => 1, _ => base.width / base.height };

  Project copy() => Project()
    ..parts = [for (final p in parts) p.copy()]
    ..labels = [for (final l in labels) l.copy()]
    ..shape = shape
    ..pan = pan
    ..look = look
    ..lookPower = lookPower
    ..join = join
    ..music = music
    ..musicName = musicName
    ..musicVol = musicVol
    ..musicFrom = musicFrom
    ..title = title
    ..game = game;

  bool get plain => parts.length == 1 && parts.first.speed == 1 && parts.first.volume == 1 && labels.isEmpty && shape == 'orig' && look == 'none' && music.isEmpty && parts.first.from == 0 && parts.first.to == parts.first.m.ms;
}

int _even(double v) => math.max(2, (v / 2).round() * 2);

const _joins = {
  'fade': pv.ClipTransitionType.dissolve,
  'black': pv.ClipTransitionType.fadeToBlack,
  'flash': pv.ClipTransitionType.flash,
  'whip': pv.ClipTransitionType.whipPan,
  'zoom': pv.ClipTransitionType.zoomIn,
  'glitch': pv.ClipTransitionType.glitch,
};

/// Turns the edit into one MP4 (H.264, plays everywhere). [side] = the longest short side: 720 or 1080; [maxBytes] keeps it small enough to post.
Future<String> render(Project p, {int side = 1080, int? maxBytes, void Function(double)? on, CancelToken? cancel}) async {
  try {
    return await _render(p, side: side, maxBytes: maxBytes, on: on, cancel: cancel, hdr: true);
  } catch (e) {
    if (e is ApiError || (cancel?.isCancelled ?? false)) rethrow;
    debugPrint('render: $e');
    // some phones can't turn an HDR recording into a normal one, or can't encode this size: once more the simple way
    return _render(p, side: math.min(side, 720), maxBytes: maxBytes, on: on, cancel: cancel, hdr: false);
  }
}

Future<String> _render(Project p, {required int side, int? maxBytes, required bool hdr, bool fast60 = true, void Function(double)? on, CancelToken? cancel}) async {
  final e = pv.ProVideoEditor.instance, dir = await getTemporaryDirectory(), stamp = DateTime.now().millisecondsSinceEpoch;
  final secs = math.max(.5, p.ms / 1000);
  final tall = p.shape == 'tall' || p.shape == 'fit';
  // the size of the finished video: never bigger than the source
  final b = p.base;
  final double ow, oh;
  if (tall) {
    final h = math.min(side * 16 / 9, p.shape == 'fit' ? side * 16 / 9 : math.max(1280, b.height));
    oh = h.toDouble();
    ow = oh * 9 / 16;
  } else if (p.shape == 'square') {
    ow = oh = math.min(side.toDouble(), math.min(b.width, b.height));
  } else {
    final k = math.min(1.0, side / math.min(b.width, b.height));
    ow = b.width * k;
    oh = b.height * k;
  }
  final w = _even(ow), h = _even(oh);
  var rate = (w * h * (fast60 ? 4.6 : 3.4)).round().clamp(2000000, 16000000);
  if (maxBytes != null) rate = math.min(rate, (maxBytes * 8 / secs * .93 - 160000).round());
  rate = math.max(rate, 700000);

  final segs = [
    for (var i = 0; i < p.parts.length; i++)
      pv.VideoSegment(
          video: pv.EditorVideo.file(p.parts[i].m.path),
          startTime: Duration(milliseconds: p.parts[i].from),
          endTime: Duration(milliseconds: p.parts[i].to),
          playbackSpeed: p.parts[i].speed == 1 ? null : p.parts[i].speed,
          volume: p.parts[i].volume == 1 ? null : p.parts[i].volume,
          transition: i < p.parts.length - 1 && _joins[p.join] != null && p.parts[i].out > 1200 && p.parts[i + 1].out > 1200 ? pv.ClipTransition(type: _joins[p.join]!, duration: const Duration(milliseconds: 400)) : null)
  ];
  final colors = p.look == 'none' ? const <pv.ColorFilter>[] : [pv.ColorFilter(matrix: lookOf(p.look, p.lookPower))];
  final songs = p.music.isEmpty
      ? const <pv.VideoAudioTrack>[]
      : [pv.VideoAudioTrack(path: p.music, volume: p.musicVol, loop: true, audioStartTime: p.musicFrom > 0 ? Duration(milliseconds: p.musicFrom) : null, fadeOutDuration: Duration(milliseconds: math.min(900, p.ms ~/ 4)))];

  final two = p.shape == 'fit' || (p.many && p.shape != 'orig');
  final tmp = <String>[];
  Future<String> run(pv.VideoRenderData d, String name, double a, double z) async {
    final sub = d.progressStream.listen((x) => on?.call(a + (z - a) * x.progress));
    if (cancel != null) unawaited(cancel.whenCancel.then((_) => e.cancel(d.id).then((_) {}, onError: (_) {})));
    try {
      return await e.renderVideoToFile(name, d);
    } on pv.RenderCanceledException {
      throw ApiError('cancelled', -1);
    } finally {
      await sub.cancel();
    }
  }

  try {
    final out = '${dir.path}/qumrh-$stamp.mp4';
    if (!two) {
      pv.ExportTransform t;
      Size frame = b;
      if (p.shape == 'orig') {
        t = pv.ExportTransform(scaleX: w / b.width, scaleY: h / b.height);
      } else {
        final cr = p.ratio, cw = math.min(b.width, b.height * cr), ch = math.min(b.height, b.width / cr);
        frame = Size(_even(cw).toDouble(), _even(ch).toDouble());
        final x = ((b.width - frame.width) * p.pan).round(), y = ((b.height - frame.height) / 2).round();
        t = pv.ExportTransform(x: x, y: y, width: frame.width.round(), height: frame.height.round(), scaleX: w / frame.width, scaleY: h / frame.height);
      }
      await run(
          pv.VideoRenderData(
              videoSegments: segs,
              // clips of different sizes are fitted on one canvas
              qualityConfig: p.many ? pv.VideoQualityConfig(bitrate: rate, resolution: Size(w.toDouble(), h.toDouble()), preset: pv.VideoQualityPreset.custom) : null,
              transform: p.many ? null : t,
              colorFilters: colors,
              audioTracks: songs,
              imageLayers: await _layers(p, p.many ? b : frame),
              bitrate: rate,
              maxFrameRate: hdr ? 60 : 30,
              shouldOptimizeForNetworkUse: true,
              toneMapHdrToSdr: hdr),
          out,
          0,
          1);
      return out;
    }
    // two steps: first the cut itself, then the picture placed on its new shape
    final mid = '${dir.path}/qumrh-$stamp-a.mp4';
    tmp.add(mid);
    final k = math.min(1.0, side / math.min(b.width, b.height)), mw = _even(b.width * k), mh = _even(b.height * k);
    await run(
        pv.VideoRenderData(videoSegments: segs, qualityConfig: pv.VideoQualityConfig(bitrate: 14000000, resolution: Size(mw.toDouble(), mh.toDouble()), preset: pv.VideoQualityPreset.custom), colorFilters: colors, bitrate: 14000000, maxFrameRate: hdr ? 60 : 30, toneMapHdrToSdr: hdr),
        mid,
        0,
        .5);
    if (p.shape == 'fit') {
      final canvas = Size(w.toDouble(), h.toDouble()), vh = w * mh / mw, box = Rect.fromLTWH(0, (h - vh) / 2, w.toDouble(), vh);
      final back = await _backdrop(p, canvas, box);
      await run(
          pv.VideoRenderData(
              composition: pv.VideoComposition(canvasSize: canvas, layers: [
                pv.VideoLayer(clips: [pv.VideoSegment(video: pv.EditorVideo.file(mid), transform: pv.SegmentTransform(offset: box.topLeft, size: box.size, fit: pv.SegmentFit.fill))])
              ]),
              imageLayers: [pv.ImageLayer(image: pv.EditorLayerImage.memory(back)), ...await _layers(p, canvas)],
              audioTracks: songs,
              bitrate: rate,
              maxFrameRate: hdr ? 60 : 30,
              shouldOptimizeForNetworkUse: true),
          out,
          .5,
          1);
    } else {
      final cr = p.ratio, cw = _even(math.min(mw.toDouble(), mh * cr)), ch = _even(math.min(mh.toDouble(), mw / cr));
      await run(
          pv.VideoRenderData(
              videoSegments: [pv.VideoSegment(video: pv.EditorVideo.file(mid))],
              transform: pv.ExportTransform(x: ((mw - cw) * p.pan).round(), y: ((mh - ch) / 2).round(), width: cw, height: ch, scaleX: w / cw, scaleY: h / ch),
              imageLayers: await _layers(p, Size(cw.toDouble(), ch.toDouble())),
              audioTracks: songs,
              bitrate: rate,
              maxFrameRate: hdr ? 60 : 30,
              shouldOptimizeForNetworkUse: true),
          out,
          .5,
          1);
    }
    return out;
  } finally {
    for (final f in tmp) {
      unawaited(File(f).delete().then((_) {}, onError: (_) {}));
    }
  }
}

Future<Uint8List> _png(Size s, void Function(Canvas) f) async {
  final r = ui.PictureRecorder();
  f(Canvas(r));
  final img = await r.endRecording().toImage(s.width.round(), s.height.round());
  final d = await img.toByteData(format: ui.ImageByteFormat.png);
  img.dispose();
  return d!.buffer.asUint8List();
}

Future<List<pv.ImageLayer>> _layers(Project p, Size s) async => [
      for (final l in p.labels)
        if (l.text.trim().isNotEmpty && l.from < p.ms - 50)
          pv.ImageLayer(
              image: pv.EditorLayerImage.memory(await _png(s, (c) => l.paint(c, s))),
              startTime: l.from <= 0 ? null : Duration(milliseconds: l.from),
              endTime: l.to < 0 || l.to >= p.ms ? null : Duration(milliseconds: math.max(l.to, l.from + 100)))
    ];

/// The blurred picture above and below a wide clip on a tall video.
Future<Uint8List> _backdrop(Project p, Size s, Rect hole) async {
  ui.Image? img;
  try {
    final part = p.parts.first, t = await Media.strip(part.m.path, [part.from + (part.to - part.from) ~/ 2], height: 180, ratio: part.m.ratio);
    if (t.isNotEmpty) img = (await (await ui.instantiateImageCodec(t.first)).getNextFrame()).image;
  } catch (_) {}
  return _png(s, (c) {
    final all = Offset.zero & s;
    c.saveLayer(all, Paint());
    c.drawRect(all, Paint()..color = const Color(0xFF0A0A0D));
    if (img != null) {
      final iw = img.width.toDouble(), ih = img.height.toDouble(), k = math.max(s.width / iw, s.height / ih);
      c.drawImageRect(img, Rect.fromCenter(center: Offset(iw / 2, ih / 2), width: s.width / k, height: s.height / k), all, Paint()..imageFilter = ui.ImageFilter.blur(sigmaX: s.width / 28, sigmaY: s.width / 28, tileMode: TileMode.clamp));
      c.drawRect(all, Paint()..color = const Color(0x73000000));
    }
    c.drawRect(hole, Paint()..blendMode = BlendMode.clear);
    c.restore();
  });
}

/// Videos left in the temporary folder for more than a day are removed when the app opens.
Future<void> tidyTemp() async {
  try {
    final d = await getTemporaryDirectory(), old = DateTime.now().subtract(const Duration(days: 1));
    for (final f in [...d.listSync(), if (Directory('${d.path}/shared').existsSync()) ...Directory('${d.path}/shared').listSync()]) {
      if (f is File && RegExp(r'\.(mp4|mov)$', caseSensitive: false).hasMatch(f.path) && f.lastModifiedSync().isBefore(old)) f.deleteSync();
    }
  } catch (_) {}
}

// ignore_for_file: avoid_print
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:path_provider/path_provider.dart';
import 'package:qumrh/core/edit.dart';

import 'clips.g.dart';

/// The editor's real work on a real phone system: every shape and tool goes through the encoder and the file that comes out is measured.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  late String a, b, m;
  setUpAll(() async {
    final t = (await getTemporaryDirectory()).path;
    a = '$t/a.mp4';
    b = '$t/b.mp4';
    m = '$t/m.m4a';
    File(a).writeAsBytesSync(base64Decode(a64));
    File(b).writeAsBytesSync(base64Decode(b64));
    File(m).writeAsBytesSync(base64Decode(m64));
  });

  Future<void> go(String name, Project p, {required int ms, double? ratio, int side = 720, int slack = 350}) async {
    double last = 0;
    final w = Stopwatch()..start(), f = await render(p, side: side, maxBytes: 38 * 1024 * 1024, on: (x) => last = x), r = await Media.of(f);
    print('RESULT $name ${r.w.round()}x${r.h.round()} ${r.ms}ms (asked $ms) ${r.bytes}B sound=${r.sound} in ${w.elapsedMilliseconds}ms progress=$last');
    // a small picture of the middle goes into the log, so the result can be looked at
    final c = await Media.strip(f, [r.ms ~/ 2], height: 260, ratio: r.ratio), t = c.isEmpty ? '' : base64Encode(c.first);
    for (var i = 0; i < t.length; i += 700) {
      print('PIC $name ${t.substring(i, i + 700 > t.length ? t.length : i + 700)}');
    }
    expect((r.ms - ms).abs(), lessThan(slack), reason: name);
    if (ratio != null) expect(r.ratio, closeTo(ratio, .02), reason: name);
    expect(r.bytes, greaterThan(20000));
    final head = String.fromCharCodes(File(f).openSync().readSync(400000));
    expect(head.contains('avc1'), isTrue, reason: '$name is H.264');
  }

  testWidgets('info and pictures', (t) async {
    final x = await Media.of(a);
    expect(x.w, 1280);
    expect(x.ms, closeTo(6000, 120));
    expect(x.sound, isTrue);
    expect((await Media.strip(a, [100, 2000, 4000])).length, 3);
  });
  testWidgets('as it is', (t) async => go('plain', Project()..parts = [Part(await Media.of(a))], ms: 6000, ratio: 16 / 9));
  testWidgets('trim', (t) async => go('trim', Project()..parts = [Part(await Media.of(a), from: 1000, to: 3500)], ms: 2500, ratio: 16 / 9));
  testWidgets('cut out the middle, with speed', (t) async {
    final x = await Media.of(a);
    await go('speed', Project()..parts = [Part(x, to: 1000), Part(x, from: 3000, to: 5000, speed: 2), Part(x, from: 5000, to: 5500, speed: .5)], ms: 3000, ratio: 16 / 9);
  });
  testWidgets('tall, cut, with words', (t) async => go('tall', Project()
    ..parts = [Part(await Media.of(a), to: 3000)]
    ..shape = 'tall'
    ..pan = .2
    ..labels = [Label('شوف اللي حصل 😱', y: .8), Label('ACE', y: .2, style: 2, color: 0xFFFF5B3A, from: 500, to: 2500)], ms: 3000, ratio: 9 / 16));
  testWidgets('tall, whole, blurred back', (t) async => go('fit', Project()
    ..parts = [Part(await Media.of(a), to: 3000, speed: 1.5)]
    ..shape = 'fit'
    ..labels = [Label('Qumrh', y: .2)], ms: 2000, ratio: 9 / 16));
  testWidgets('square, black and white, with music', (t) async => go('square', Project()
    ..parts = [Part(await Media.of(a), to: 4000, volume: .3)]
    ..shape = 'square'
    ..look = 'mono'
    ..music = m, ms: 4000, ratio: 1));
  testWidgets('montage of two sizes with a transition', (t) async => go('montage', Project()
    ..parts = [Part(await Media.of(a), from: 3000), Part(await Media.of(b))]
    ..join = 'flash'
    ..labels = [Label('GG', y: .5)], ms: 7000, ratio: 16 / 9, slack: 900));
  testWidgets('tall montage', (t) async => go('tallmontage', Project()
    ..parts = [Part(await Media.of(a), from: 3000), Part(await Media.of(b))]
    ..join = 'fade'
    ..shape = 'fit', ms: 7000, ratio: 9 / 16, slack: 900));
}

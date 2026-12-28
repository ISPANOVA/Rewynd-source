import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qumrh/core/glow.dart';
import 'package:qumrh/core/mine.dart';
import 'package:qumrh/core/plays.dart';

void main() {
  const h = 3600000, t = 1800000000000;
  MyClip c(int at, String g, [From f = From.pc]) => MyClip(f, '$at$g${f.name}', game: g, at: at);
  List<int> n(List<Play> l) => [for (final p in l) p.clips.length];

  test('the PC knows when it was played', () {
    final l = playsOf([c(t + 5 * 60000, 'Rust'), c(t - h, 'Rust'), c(t - 9 * h, 'Rust')], const [PlayNote('Rust', t - 3 * h, t, 9000), PlayNote('Rust', t - 10 * h, t - 8 * h, 5000)]);
    expect(n(l), [2, 1]);
    expect([l[0].secs, l[1].secs, l[0].known], [9000, 5000, true]);
  });
  test('two games at the same hour do not mix', () {
    final l = playsOf([c(t, 'Rust'), c(t - 60000, 'VALORANT'), c(t - 120000, 'Rust')], const [PlayNote('Rust', t - h, t, 3000)]);
    expect(n(l), [2, 1]);
    expect(l[1].game, 'VALORANT');
    expect(l[1].secs, 0);
  });
  test('without notes: one game, close together', () {
    final l = playsOf([c(t, 'A'), c(t - h, 'A'), c(t - 2 * h - 60000, 'A'), c(t - 6 * h, 'A')], const []);
    expect(n(l), [3, 1]);
  });
  test('every clip is in exactly one, newest first; cloud and phone stay apart', () {
    final cl = [for (var i = 0; i < 90; i++) c(t - i * 1700000, ['A', 'B', ''][i % 3], From.values[i % 7 == 0 ? 1 : i % 11 == 0 ? 2 : 0])];
    final l = playsOf(cl, const [PlayNote('A', t - 20 * h, t - 10 * h, 60)]);
    expect({for (final p in l) for (final x in p.clips) x.key}.length, 90);
    expect(l.fold(0, (a, p) => a + p.clips.length), 90);
    for (var i = 1; i < l.length; i++) {
      expect(l[i - 1].at >= l[i].at, true);
    }
  });
  Uint8List px(List<Color> l) => Uint8List.fromList([for (final x in l) ...[(x.r * 255).round(), (x.g * 255).round(), (x.b * 255).round(), 255]]);
  test('the main colour is the lively one, and grey stays grey', () {
    final blue = HSLColor.fromColor(Glow.mainColor(px([for (var i = 0; i < 100; i++) i < 30 ? const Color(0xFF1040FF) : const Color(0xFF202020)])));
    expect(blue.hue, closeTo(228, 12));
    expect(blue.lightness, greaterThan(.45));
    expect(HSLColor.fromColor(Glow.mainColor(px(List.filled(100, const Color(0xFF808080))))).saturation, lessThan(.15));
    expect(HSLColor.fromColor(Glow.mainColor(px(List.filled(100, const Color(0xFF000000))))).saturation, lessThan(.15));
  });
  test('the blur keeps size and evens out', () {
    final a = px([for (var i = 0; i < 40 * 22; i++) i % 40 < 20 ? Colors.black : Colors.white]), b = Glow.blurred(a, 40, 22);
    expect(b.length, a.length);
    expect(b[(11 * 40 + 20) * 4], inInclusiveRange(90, 165));
    expect(a[0], 0);
    expect(b[(11 * 40 + 39) * 4], greaterThan(215));
  });
}

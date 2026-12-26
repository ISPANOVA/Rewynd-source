import 'dart:async';
import 'dart:io';
import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:qumrh/core/clipcache.dart';

void main() {
  test('a clip is fetched once, whatever the player asks for', () async {
    HttpOverrides.global = null;
    final data = List<int>.generate(9 << 20, (i) => (i * 31 + (i >> 8)) & 255), dir = await Directory.systemTemp.createTemp('cc');
    var sent = 0, asks = 0, fail = 0;
    final s = await HttpServer.bind('127.0.0.1', 0);
    s.listen((q) async {
      asks++;
      if (fail > 0) {
        fail--;
        q.response.statusCode = 500;
        return q.response.close();
      }
      final m = RegExp(r'bytes=(\d+)-(\d*)').firstMatch(q.headers.value('range')!)!, a = int.parse(m[1]!), b = m[2]!.isEmpty ? data.length - 1 : int.parse(m[2]!);
      q.response.statusCode = 206;
      q.response.headers
        ..set('content-range', 'bytes $a-$b/${data.length}')
        ..contentLength = b - a + 1;
      try {
        for (var i = a; i <= b; i += 65536) {
          final p = data.sublist(i, min(i + 65536, b + 1));
          sent += p.length;
          q.response.add(p);
          await q.response.flush();
          await Future<void>.delayed(const Duration(milliseconds: 2));
        }
        await q.response.close();
      } catch (_) {}
    });
    await ClipCache.start(at: dir);
    final url = ClipCache.of('http://127.0.0.1:${s.port}/m/s/v/a.mp4?k=1');
    expect(url.startsWith('http://127.0.0.1:'), true);
    Future<(int, List<int>)> get(String u, String? range, {int? stopAt}) async {
      final c = HttpClient(), q = await c.getUrl(Uri.parse(u));
      if (range != null) q.headers.set('range', range);
      final r = await q.close(), o = <int>[];
      await for (final d in r) {
        o.addAll(d);
        if (stopAt != null && o.length >= stopAt) break;
      }
      c.close(force: true);
      return (r.statusCode, o);
    }

    // a look at the beginning only: not the whole file is fetched
    final p = await get(url, 'bytes=0-', stopAt: 200000);
    expect(p.$2.sublist(0, 200000), data.sublist(0, 200000));
    await Future<void>.delayed(const Duration(seconds: 5));
    final kept = [for (final f in Directory('${dir.path}/clips').listSync()) (f as File).lengthSync()].reduce(max);
    expect(kept < 5 << 20, true, reason: '$kept');
    expect(ClipCache.watching, [0]); // nobody watches: nothing is held open
    asks = sent = 0;
    // the whole, then the start over: nothing is fetched again
    final w = await get(url, 'bytes=0-');
    expect(w.$1, 206);
    expect(w.$2.length, data.length);
    expect(w.$2, data);
    final n = sent, k = asks, t = Stopwatch()..start();
    final again = await get(url, 'bytes=0-');
    expect(again.$2, data);
    expect(sent, n);
    expect(asks, k);
    expect(sent <= data.length, true, reason: '$sent');
    // ignore: avoid_print
    print('again: ${t.elapsedMilliseconds} ms, asked the net $asks times');
    expect((await get(url, 'bytes=5000000-5000099')).$2, data.sublist(5000000, 5000100));
    expect((await get(url, null)).$1, 200);
    expect((await get(url, 'bytes=99999999-')).$1, 416);
    // another clip: a jump far ahead comes at once, a hiccup of the net is got over
    final u2 = ClipCache.of('http://127.0.0.1:${s.port}/m/s/v/b.mp4');
    expect((await get(u2, 'bytes=8000000-8000999')).$2, data.sublist(8000000, 8001000));
    fail = 1;
    expect((await get(u2, 'bytes=0-6000000')).$2, data.sublist(0, 6000001));
    // two at once
    final both = await Future.wait([get(u2, 'bytes=0-'), get(u2, 'bytes=1000-')]);
    expect(both[0].$2, data);
    expect(both[1].$2, data.sublist(1000));
    // a stranger without the key
    expect((await get(url.replaceFirst(RegExp(r'/[0-9a-f]{32}/'), '/x/'), null)).$1, 404);
    await s.close(force: true);
  }, timeout: const Timeout(Duration(seconds: 60)));
}

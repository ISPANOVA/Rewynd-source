// ignore_for_file: avoid_print
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:path_provider/path_provider.dart';
import 'package:qumrh/core/api.dart';
import 'package:qumrh/core/app_state.dart';
import 'package:qumrh/core/drafts.dart';
import 'package:qumrh/core/edit.dart';
import 'package:qumrh/core/outbox.dart';

import 'clips.g.dart';

/// Posts really handed to the phone's own uploader, against a small server inside the test (QBASE=http://127.0.0.1:8899), and drafts.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  const step = 1 << 20;
  final got = <String, List<int>>{}, seen = <String>[], posts = <String, String>{};
  var refuse = 0, parts = 0;
  late HttpServer srv;

  Future<void> serve(HttpRequest r) async {
    final b = <int>[];
    await for (final c in r) {
      b.addAll(c);
    }
    final p = r.uri.path, q = r.uri.queryParameters;
    seen.add('${r.method} $p ${r.headers.value('authorization')} ${b.length}');
    var code = 200;
    Object out = {'ok': true};
    if (p == '/api/s/cover') {
      got['cover'] = b;
      out = {'cover': 'c' * 16};
    } else if (p == '/api/s/upkey') {
      out = {'key': 'upkey1'};
    } else if (p == '/api/s/posts' && r.method == 'POST') {
      if (refuse-- > 0) {
        code = 429;
        out = {'error': 'daily limit'};
      } else {
        got['post'] = b;
        posts[q['once']!] = 'P${posts.length + 1}';
        got['q'] = utf8.encode(jsonEncode(q));
        out = {'id': posts[q['once']]};
      }
    } else if (p == '/api/s/cloud/start') {
      final j = jsonDecode(utf8.decode(b)) as Map;
      got['start'] = b;
      parts = ((j['size'] as num) / step).ceil();
      out = {'id': 'cl1', 'partSize': step};
    } else if (p.startsWith('/api/s/cloud/cl1/part/')) {
      got['part${p.split('/').last}'] = b;
      final all = [for (var i = 1; i <= parts; i++) got.containsKey('part$i')].every((x) => x);
      out = {'n': 1, 'etag': 'e', if (all) 'post': 'BIG'};
    } else if (p.startsWith('/api/s/once/')) {
      out = {'id': posts[p.split('/').last] ?? '', 'err': ''};
    } else {
      code = 404;
      out = {'error': 'not found'};
    }
    r.response
      ..statusCode = code
      ..headers.contentType = ContentType.json
      ..write(jsonEncode(out));
    await r.response.close();
  }

  Future<File> make(String name, int size) async {
    final r = Random(size), f = File('${(await getTemporaryDirectory()).path}/$name');
    await f.writeAsBytes(Uint8List.fromList(List.generate(size, (_) => r.nextInt(256))));
    return f;
  }

  Future<void> until(bool Function() f, String what, [int s = 90]) async {
    final w = Stopwatch()..start();
    while (!f()) {
      if (w.elapsed.inSeconds > s) fail('$what: ${[for (final x in outbox.list) x.j]}\n${seen.join('\n')}');
      await Future<void>.delayed(const Duration(milliseconds: 200));
    }
    print('RESULT $what in ${w.elapsedMilliseconds}ms');
  }

  setUpAll(() async {
    srv = await HttpServer.bind(InternetAddress.loopbackIPv4, 8899, shared: true);
    srv.listen((r) => unawaited(serve(r)));
    await app.load();
    Api.token = 'session-key';
    await app.prefs.remove('outbox');
    await outbox.start();
  });
  tearDownAll(() => srv.close(force: true));

  testWidgets('a post goes up by itself', (t) => t.runAsync(() async {
        final f = await make('qumrh-1.mp4', 3000000), sum = '${md5.convert(await f.readAsBytes())}';
        await outbox.add(f.path, {'title': 'لحظة #ace & more', 'game': 'VALORANT', 'vis': 'public', 'w': 1280}, cover: Uint8List.fromList(List.filled(2000, 7)), big: false, draft: '');
        final x = outbox.list.first;
        await until(() => x.state != Sending.up, 'small post');
        expect(x.state, Sending.done, reason: '${x.j} ${seen.join('\n')}');
        expect('${md5.convert(got['post']!)}', sum);
        final q = jsonDecode(utf8.decode(got['q']!)) as Map;
        expect(q['title'], 'لحظة #ace & more');
        expect(q['once'], x.id);
        expect(q['cover'], 'c' * 16);
        expect(got['cover']!.length, 2000);
        expect(seen.where((s) => s.startsWith('POST /api/s/posts')).single, contains('Bearer upkey1'));
        expect(f.existsSync(), isFalse);
        await outbox.remove(x);
      }));

  testWidgets('a big one goes in pieces', (t) => t.runAsync(() async {
        final f = await make('qumrh-2.mp4', step * 2 + 12345), all = await f.readAsBytes();
        await outbox.add(f.path, {'title': 'Big', 'vis': 'public', 'w': 1, 'h': 1, 'dur': 9}, big: true, draft: '');
        final x = outbox.list.first;
        await until(() => x.state != Sending.up, 'big post');
        expect(x.state, Sending.done, reason: '${x.j}');
        expect(x.post, 'BIG');
        expect(listEquals([...got['part1']!, ...got['part2']!, ...got['part3']!], all), isTrue);
        final s = jsonDecode(utf8.decode(got['start']!)) as Map;
        expect(s['auto'], isTrue);
        expect('${s['post']}', contains('once=${x.id}'));
        await outbox.remove(x);
      }));

  testWidgets('refused, then sent again', (t) => t.runAsync(() async {
        refuse = 20;
        final f = await make('qumrh-3.mp4', 200000);
        await outbox.add(f.path, {'title': 'Again', 'vis': 'public'}, big: false, draft: '');
        final x = outbox.list.first;
        await until(() => x.state == Sending.fail, 'refused', 150);
        expect(x.err, 'daily limit');
        refuse = 0;
        await outbox.again(x);
        await until(() => x.state == Sending.done, 'again');
        await outbox.remove(x);
        expect(outbox.list, isEmpty);
      }));

  testWidgets('drafts', (t) => t.runAsync(() async {
        final tmp = (await getTemporaryDirectory()).path, f = File('$tmp/in.mp4')..writeAsBytesSync(base64Decode(a64));
        for (final d in [...drafts.list]) {
          await drafts.remove(d.id);
        }
        final p = Project()
          ..parts = [Part(await Media.of(f.path), from: 500, to: 3000, speed: 2), Part(await Media.of(f.path), from: 3000)]
          ..labels = [Label('GG', x: .3, style: 2)]
          ..shape = 'tall'
          ..title = 'فوز';
        final ms = p.ms;
        // the phone closed the app in the middle: only the notes were written, the video is still in the temporary folder
        await drafts.save(p, id: 'd1', kept: false);
        expect(f.existsSync(), isTrue);
        await drafts.load();
        expect(drafts.list.single.title, 'فوز');
        expect(f.existsSync(), isFalse);
        final o = await drafts.open('d1');
        expect(o.ms, ms);
        expect(o.shape, 'tall');
        expect(o.labels.single.text, 'GG');
        expect(o.parts.map((x) => x.m.path).toSet().length, 1);
        expect(File(o.parts.first.m.path).existsSync(), isTrue);
        expect(File(drafts.list.single.pic).lengthSync(), greaterThan(500));
        o.labels.clear();
        await drafts.save(o, id: 'd1', kept: false); // edited again and closed by the phone: still a kept draft
        expect((await drafts.open('d1')).labels, isEmpty);
        expect(drafts.list.length, 1);
        await drafts.remove('d1');
        expect(drafts.list, isEmpty);
      }));
}

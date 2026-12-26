import 'dart:async';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

/// Clips that were watched stay on the phone for a while. The player keeps nothing of what it has shown, so a clip that started over
/// was fetched over again (the wait at every repeat), and so was every jump back. Here a tiny server inside the app, that only this
/// phone can reach, hands the player the clip from the disk while the rest is still arriving; nothing is fetched twice.
class ClipCache {
  static HttpServer? _s;
  static Directory? _dir;
  static final Map<String, _Clip> _open = {};
  static final HttpClient _net = HttpClient()
    ..connectionTimeout = const Duration(seconds: 12)
    ..idleTimeout = const Duration(seconds: 40)
    ..maxConnectionsPerHost = 6;
  static String _key = '';
  static bool _off = false;
  static const most = 220 << 20, ahead = 4 << 20;

  static Future<void> start({Directory? at}) async {
    if (kIsWeb || _s != null || _off) return;
    try {
      _dir = await Directory('${(at ?? await getTemporaryDirectory()).path}/clips').create(recursive: true);
      _key = md5.convert('${DateTime.now().microsecondsSinceEpoch}$pid'.codeUnits).toString();
      _s = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      _s!.listen((r) => unawaited(_serve(r)), onError: (_) {});
      unawaited(_trim());
    } catch (_) {
      _off = true;
    }
  }

  /// The address to give the player for this clip.
  static String of(String url) {
    final s = _s;
    if (s == null || !url.startsWith('http') || url.contains('.m3u8')) return url;
    return 'http://127.0.0.1:${s.port}/$_key/c.mp4?u=${Uri.encodeQueryComponent(url)}';
  }

  /// A player could not use the address above: the app goes without it from now on.
  static void giveUp() => _off = true;
  @visibleForTesting
  static List<int> get watching => [for (final c in _open.values) c._readers + (c._coming ? 100 : 0)];
  static bool get ok => _s != null && !_off;

  static Future<void> _serve(HttpRequest q) async {
    final r = q.response;
    try {
      final u = q.uri.queryParameters['u'] ?? '';
      if (q.uri.pathSegments.firstOrNull != _key || u.isEmpty) {
        r.statusCode = 404;
        await r.close();
        return;
      }
      // the same clip whatever key its address carries
      final id = md5.convert(Uri.parse(u).path.codeUnits).toString();
      final c = _open.putIfAbsent(id, () => _Clip(File('${_dir!.path}/$id')))..url = u;
      final size = await c.size();
      final m = RegExp(r'bytes=(\d*)-(\d*)').firstMatch(q.headers.value('range') ?? '');
      var a = 0, b = size - 1;
      if (m != null && (m[1]!.isNotEmpty || m[2]!.isNotEmpty)) {
        if (m[1]!.isEmpty) {
          a = size - int.parse(m[2]!);
        } else {
          a = int.parse(m[1]!);
          if (m[2]!.isNotEmpty) b = int.parse(m[2]!).clamp(0, size - 1);
        }
        if (a < 0) a = 0;
        if (a > b) {
          r.statusCode = 416;
          r.headers.set('content-range', 'bytes */$size');
          await r.close();
          return;
        }
        r.statusCode = 206;
        r.headers.set('content-range', 'bytes $a-$b/$size');
      }
      r.headers
        ..set('content-type', 'video/mp4')
        ..set('accept-ranges', 'bytes')
        ..contentLength = b - a + 1;
      if (q.method == 'HEAD') {
        await r.close();
        return;
      }
      r.persistentConnection = false;
      final k = await r.detachSocket(); // the line itself: it tells when the player hangs up (it does at every jump)
      try {
        await c.send(k, a, b);
        await k.close();
      } finally {
        k.destroy();
      }
    } catch (_) {
      try {
        r.statusCode = 502;
      } catch (_) {}
      try {
        await r.close();
      } catch (_) {}
    }
  }

  /// The clips not watched for the longest go when there are too many.
  static Future<void> _trim() async {
    try {
      final l = [for (final f in await _dir!.list().toList()) if (f is File && !_open.containsKey(f.uri.pathSegments.last)) (f, await f.stat())]..sort((a, b) => a.$2.modified.compareTo(b.$2.modified));
      var sum = l.fold<int>(0, (s, x) => s + x.$2.size);
      for (final x in l) {
        if (sum <= most * .8) break;
        sum -= x.$2.size;
        await x.$1.delete();
      }
    } catch (_) {}
  }

  static Future<void> clear() async {
    for (final c in _open.values) {
      c.stop();
    }
    _open.clear();
    try {
      for (final f in await _dir!.list().toList()) {
        await f.delete();
      }
    } catch (_) {}
  }
}

/// One clip: its first part, as far as it has arrived, is in a file; the rest keeps coming only while somebody is watching, a few
/// megabytes ahead of where they are.
class _Clip {
  _Clip(this.file);
  final File file;
  String url = '';
  int have = 0, _size = -1, _readers = 0, _far = 0;
  bool _coming = false, _known = false;
  Future<int>? _asking;
  StreamSubscription<List<int>>? _sub;
  Completer<void> _more = Completer();

  void _tick() {
    final m = _more;
    _more = Completer();
    if (!m.isCompleted) m.complete();
  }

  Future<HttpClientResponse> _ask(int from, [int? to]) async {
    final q = await ClipCache._net.getUrl(Uri.parse(url));
    q.headers.set('range', 'bytes=$from-${to ?? ''}');
    final r = await q.close().timeout(const Duration(seconds: 20));
    if (r.statusCode != 206 && !(r.statusCode == 200 && from == 0)) {
      unawaited(r.drain<void>().then((_) {}, onError: (_) {}));
      throw HttpException('${r.statusCode}');
    }
    return r;
  }

  Future<int> size() => _known ? Future.value(_size) : _asking ??= _first().whenComplete(() => _asking = null);
  Future<int> _first() async {
    final note = File('${file.path}.n');
    if (file.existsSync() && note.existsSync()) {
      _size = int.tryParse(await note.readAsString()) ?? -1;
      have = await file.length();
      if (_size > 0 && have <= _size) {
        _known = true;
        unawaited(file.setLastModified(DateTime.now()).then((_) {}, onError: (_) {}));
        return _size;
      }
      have = 0;
    }
    final r = await _ask(0), cr = RegExp(r'/(\d+)$').firstMatch(r.headers.value('content-range') ?? '');
    _size = cr != null ? int.parse(cr[1]!) : r.contentLength;
    if (_size <= 0) throw const HttpException('size');
    await file.writeAsBytes(const []);
    await note.writeAsString('$_size');
    have = 0;
    _known = true;
    _take(r);
    return _size;
  }

  void _take(HttpClientResponse r) {
    _coming = true;
    final out = file.openSync(mode: FileMode.append);
    late final StreamSubscription<List<int>> s;
    void end() {
      if (_sub != s) return;
      _sub = null;
      _coming = false;
      try {
        out.closeSync();
      } catch (_) {}
      _tick();
    }

    s = _sub = r.listen((d) {
      try {
        out.writeFromSync(d);
      } catch (_) {
        unawaited(s.cancel());
        return end();
      }
      have += d.length;
      _tick();
      // far enough for now: the rest waits until it is needed, and when nobody watches any more it stops
      if (have > _far + ClipCache.ahead && have < _size && !s.isPaused) {
        s.pause();
        if (_readers == 0) _leave();
      }
    }, onError: (_) => end(), onDone: end, cancelOnError: true);
    _stopper = () {
      unawaited(s.cancel());
      end();
    };
  }

  void Function()? _stopper;
  Timer? _idle;
  void _leave() {
    _idle?.cancel();
    _idle = Timer(const Duration(seconds: 4), () {
      if (_readers == 0) stop();
    });
  }

  void stop() {
    if (_coming) _stopper?.call();
  }

  void _need(int at) {
    if (at > _far) _far = at;
    final s = _sub;
    if (s != null && s.isPaused && have <= _far + ClipCache.ahead ~/ 2) s.resume();
  }

  Future<void> _go() async {
    if (_coming || have >= _size) return;
    _coming = true;
    try {
      _take(await _ask(have));
    } catch (_) {
      _coming = false;
      rethrow;
    }
  }

  /// Bytes [a]…[b] to the player: from the file as far as it goes, waiting for what is on its way; a place far ahead comes straight from the net.
  Future<void> send(Socket r, int a, int b) async {
    var gone = false;
    r.listen((_) {}, onError: (_) => gone = true, onDone: () => gone = true, cancelOnError: true);
    if (a > have + ClipCache.ahead ~/ 2) {
      final x = await _ask(a, b);
      await r.addStream(x);
      return;
    }
    _readers++;
    _idle?.cancel();
    if (a <= _far - ClipCache.ahead) _far = a; // it started over
    RandomAccessFile? f;
    var fails = 0;
    unawaited(r.done.then((_) => gone = true, onError: (_) => gone = true));
    try {
      f = await file.open();
      var at = a;
      while (at <= b && !gone) {
        _need(at);
        if (at < have) {
          await f.setPosition(at);
          final d = await f.read((have - at < 131072 ? have - at : 131072).clamp(0, b - at + 1));
          if (d.isEmpty) throw const FileSystemException('short');
          r.add(d);
          await r.flush();
          at += d.length;
        } else {
          final w = _more.future;
          if (!_coming) {
            try {
              await _go();
            } catch (_) {
              if (++fails > 3) rethrow;
              await Future<void>.delayed(Duration(milliseconds: 500 * fails));
              continue;
            }
          }
          if (at >= have) await w.timeout(const Duration(seconds: 25));
          if (gone) break;
        }
      }
    } finally {
      _readers--;
      await f?.close();
      if (_readers == 0) _leave();
    }
  }
}

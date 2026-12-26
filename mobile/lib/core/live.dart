import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

import 'api.dart';
import 'app_state.dart';

/// The open line to the server while the app is on the screen: orders to the PC go over it and are answered at once, and messages,
/// Pro and bans arrive the moment they happen. Without it (a network that blocks it) the regular checks do the same, a little later.
class Live extends ChangeNotifier {
  WebSocketChannel? _ch;
  StreamSubscription<dynamic>? _sub;
  Timer? _beat, _again, _close;
  int _tries = 0, _run = 0;
  bool _want = false, _waiting = false;
  String _for = '';

  /// The line is open.
  bool up = false;

  /// The PCs that are on the line now, each with what it says about itself.
  final Map<String, J> pcs = {};

  /// Everything that is said.
  final heard = StreamController<J>.broadcast();

  void start() {
    _close?.cancel();
    _close = null;
    _want = true;
    if (_for != Api.token) _drop();
    if (_ch == null && Api.token.isNotEmpty) {
      _again?.cancel();
      _tries = 0;
      unawaited(_open());
    } else if (up) {
      _ping(); // still there after the phone slept?
    }
  }

  /// The app left the screen: the line closes a little later (a quick look at another app keeps it).
  void rest() {
    _close?.cancel();
    _close = Timer(const Duration(seconds: 25), stop);
  }

  void stop() {
    _want = false;
    _again?.cancel();
    _drop();
  }

  Future<void> _open() async {
    final run = ++_run, t = _for = Api.token;
    if (t.isEmpty) return;
    try {
      final ch = _ch = WebSocketChannel.connect(Uri.parse('${kBase.replaceFirst('http', 'ws')}/api/s/live'), protocols: ['qumrh', t]);
      await ch.ready.timeout(const Duration(seconds: 12));
      if (run != _run) {
        unawaited(ch.sink.close());
        return;
      }
      _tries = 0;
      up = true;
      _waiting = false;
      _sub = ch.stream.listen((d) => _said(d), onError: (_) => _lost(run), onDone: () => _lost(run, ch.closeCode), cancelOnError: true);
      _beat = Timer.periodic(const Duration(seconds: 25), (_) => _ping());
      notifyListeners();
    } catch (_) {
      _lost(run);
    }
  }

  void _ping() {
    if (_waiting) return _lost(_run);
    _waiting = true;
    try {
      _ch?.sink.add('ping');
    } catch (_) {}
    final run = _run;
    Timer(const Duration(seconds: 8), () {
      if (_waiting && run == _run && up) _lost(run);
    });
  }

  void _said(dynamic d) {
    _waiting = false;
    if (d == 'pong' || d is! String) return;
    J m;
    try {
      m = Map<String, dynamic>.from(jsonDecode(d) as Map);
    } catch (_) {
      return;
    }
    J st(Object? s) {
      try {
        return Map<String, dynamic>.from(jsonDecode('$s') as Map);
      } catch (_) {
        return {};
      }
    }

    switch (m['t']) {
      case 'hi':
        pcs.clear();
        (m['pcs'] as Map? ?? {}).forEach((k, v) => pcs['$k'] = st(v));
        notifyListeners();
      case 'pc':
        m['on'] == true ? pcs.putIfAbsent('${m['id']}', () => {}) : pcs.remove('${m['id']}');
        notifyListeners();
      case 'st':
        pcs['${m['pc']}'] = st(m['st']);
        notifyListeners();
      case 'me' || 'n' || 'dm' || 'tk' || 'out':
        unawaited(app.counts());
    }
    heard.add(m);
  }

  void _lost(int run, [int? code]) {
    if (run != _run) return;
    _drop();
    if (!_want || Api.token.isEmpty) return;
    if (code == 4003) unawaited(app.counts()); // the sign-in ended: it says why
    _again?.cancel();
    _again = Timer(Duration(milliseconds: min(60000, 700 * (1 << min(7, _tries++))) + Random().nextInt(400)), () {
      if (_want && _ch == null) unawaited(_open());
    });
  }

  void _drop() {
    _run++;
    _beat?.cancel();
    unawaited(_sub?.cancel());
    _sub = null;
    final c = _ch;
    _ch = null;
    if (c != null) unawaited(c.sink.close().then((_) {}, onError: (_) {}));
    final was = up || pcs.isNotEmpty;
    up = false;
    pcs.clear();
    if (was) notifyListeners();
  }

  bool say(J m) {
    if (!up) return false;
    try {
      _ch!.sink.add(jsonEncode(m));
      return true;
    } catch (_) {
      return false;
    }
  }

  /// Waits for the first thing said that fits.
  Future<J?> next(bool Function(J m) f, Duration most) async {
    try {
      return await heard.stream.firstWhere(f).timeout(most);
    } catch (_) {
      return null;
    }
  }

  static String id() {
    const a = 'abcdefghijkmnpqrstuvwxyz23456789';
    final r = Random();
    return [for (var i = 0; i < 14; i++) a[r.nextInt(a.length)]].join();
  }
}

final live = Live();

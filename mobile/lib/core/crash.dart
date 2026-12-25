import 'dart:async';
import 'dart:convert';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'api.dart';
import 'app_state.dart';

/// When something goes wrong the team hears what it was (never clips or messages), so it can be fixed. A switch in the settings
/// turns it off. Errors of the app are caught here; a crash of the phone's own code is read from the phone the next time the app opens.
class Crash {
  static const _ch = MethodChannel('qumrh/phone');
  static final Set<String> _said = {};
  static String version = '';
  static String page = '';

  static void start() {
    final old = FlutterError.onError;
    FlutterError.onError = (d) {
      old?.call(d);
      if (!d.silent) _note(d.exception, d.stack, d.context?.toDescription() ?? '');
    };
    PlatformDispatcher.instance.onError = (e, s) {
      _note(e, s, '');
      return true;
    };
    unawaited(_last());
  }

  static bool _skip(Object e) =>
      e is ApiError || e is TimeoutException || RegExp('SocketException|HttpException|HandshakeException|ClientException|Connection (closed|reset)|Failed host lookup|Invalid statusCode').hasMatch('$e');

  static void _note(Object e, StackTrace? s, String where) {
    if (_skip(e)) return;
    unawaited(send('$e', [if (where.isNotEmpty) where, '${s ?? ''}'].join('\n')));
  }

  /// At most six a day, and the same one once a day.
  static Future<void> send(String msg, String log) async {
    if (kDebugMode || !app.reports) return;
    try {
      final day = DateTime.now().toIso8601String().substring(0, 10), sig = msg.replaceAll(RegExp(r'\d+'), '#'), key = sig.length > 90 ? sig.substring(0, 90) : sig;
      final l = (app.prefs.getStringList('crashes') ?? []).where((x) => x.startsWith(day)).toList();
      if (l.length >= 6 || l.contains('$day $key') || !_said.add(key)) return;
      await app.prefs.setStringList('crashes', [...l, '$day $key']);
      if (version.isEmpty) {
        final i = await PackageInfo.fromPlatform();
        version = '${i.version} (${i.buildNumber})';
      }
      Map<Object?, Object?> d = {};
      try {
        d = await _ch.invokeMapMethod<Object?, Object?>('device') ?? {};
      } catch (_) {}
      await Api.post('/api/s/crash', {
        'kind': 'phone',
        'version': '$version ${kIsWeb ? 'web' : Platform.operatingSystem}',
        'msg': msg.length > 380 ? msg.substring(0, 380) : msg,
        'log': log.length > 20000 ? log.substring(0, 20000) : log,
        'info': {'phone': d['model'] ?? '', 'os': d['os'] ?? (kIsWeb ? 'web' : Platform.operatingSystemVersion), 'lang': app.lang, 'page': page},
      });
    } catch (_) {}
  }

  /// How the app ended last time, when it was not the player who closed it.
  static Future<void> _last() async {
    if (kIsWeb) return;
    try {
      final l = await _ch.invokeListMethod<Object?>('ends', app.prefs.getInt('endsAt') ?? 0) ?? [];
      await app.prefs.setInt('endsAt', DateTime.now().millisecondsSinceEpoch);
      for (final x in l.take(2)) {
        final m = Map<String, dynamic>.from(x! as Map);
        await send('${m['why']}: ${m['msg'] ?? ''}', '${m['log'] ?? jsonEncode(m)}');
      }
    } catch (_) {}
  }
}

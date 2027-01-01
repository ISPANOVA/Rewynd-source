import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import '../ui/kit.dart' show toast;
import 'api.dart';
import 'app_state.dart';
import 'background.dart';
import 'live.dart';
import 'mine.dart';
import 'phone.dart';

/// The app's own Firebase project. These are its public names (they are inside every copy of the app), not keys that open anything.
class _Fire {
  static const project = 'qumrh-app', sender = '122689221292';
  static const apiAndroid = 'AIzaSyAeUp5OtT2qU9Vvy7NzCwuKvCcV918RSx8', android = '1:122689221292:android:6be8d4359d627ee3232509';
  static const apiIos = 'AIzaSyCXsnB0ePfEwp8MTfutdh5h9CWBut2cCVc', ios = '1:122689221292:ios:535f3e670c9a3a2b232509';
  static FirebaseOptions? get options {
    final i = defaultTargetPlatform == TargetPlatform.iOS, id = i ? ios : android, key = i ? apiIos : apiAndroid;
    return id.isEmpty || key.isEmpty ? null : FirebaseOptions(apiKey: key, appId: id, messagingSenderId: sender, projectId: project, iosBundleId: i ? 'com.qumrh.app' : null);
  }
}

/// The groups a player can switch off one by one.
const pushGroups = ['dm', 'act', 'fol', 'pc', 'team'];

/// Notices that arrive the moment something happens. Where the phone or the server has no Firebase, the check every quarter of an
/// hour (Background) does the work instead, so there is always one of the two and never both.
class Push {
  static bool _init = false, _busy = false;
  static bool on = false;
  static String _token = '';
  static void Function(Map<String, dynamic>)? onTap;

  static bool get _phone => !kIsWeb && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS);
  static List<String> get off => app.prefs.getStringList('pushOff') ?? [];

  static Future<bool> _start() async {
    final o = _Fire.options;
    if (!_phone || o == null || !phone.push) return false;
    if (_init) return true;
    await Firebase.initializeApp(options: o);
    _init = true;
    FirebaseMessaging.onMessage.listen((m) {
      if (!live.up) unawaited(app.counts());
      if (m.data['kind'] == 'clip') {
        unawaited(mine.load(cloudToo: false));
        toast(m.notification?.body ?? L('وصل مقطعك', 'Your clip is here'));
      }
    });
    FirebaseMessaging.onMessageOpenedApp.listen((m) => onTap?.call(m.data));
    // the plugin's newer way (by installation id) is off by default on phones; this one is what works everywhere today
    // ignore: deprecated_member_use
    FirebaseMessaging.instance.onTokenRefresh.listen((t) {
      _token = t;
      unawaited(_tell());
    }, onError: (_) {});
    final first = await FirebaseMessaging.instance.getInitialMessage();
    if (first != null) onTap?.call(first.data);
    return true;
  }

  /// Apple gives the phone its address a moment after the app starts, so the first answer is often empty: a few more tries.
  static Future<bool> _apple() async {
    for (var i = 0; i < 10; i++) {
      if (await FirebaseMessaging.instance.getAPNSToken().timeout(const Duration(seconds: 3), onTimeout: () => null) != null) return true;
      await Future<void>.delayed(const Duration(seconds: 1));
    }
    return false;
  }

  static Future<void> _tell() async {
    if (_token.isEmpty || !app.signedIn) return;
    final r = await Api.post('/api/s/push', {'token': _token, 'plat': defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android', 'lang': app.lang, 'off': off});
    on = r['on'] == true;
  }

  /// After signing in, at every start, and when a switch or the language changes.
  static Future<void> sync({bool ask = false}) async {
    if (!_phone || _busy) return;
    _busy = true;
    try {
      if (!app.signedIn || !app.notify) return;
      on = false;
      try {
        if (await _start()) {
          await Background.channels();
          if (ask) await FirebaseMessaging.instance.requestPermission();
          // an iPhone copy that was not signed by a developer account has no address for notices: the regular check stays
          if (defaultTargetPlatform == TargetPlatform.iOS && !await _apple()) throw StateError('no apns');
          // ignore: deprecated_member_use
          _token = await FirebaseMessaging.instance.getToken().timeout(const Duration(seconds: 20)) ?? '';
          await _tell();
        }
      } catch (e) {
        debugPrint('push: $e');
      }
      await (on ? Background.off() : Background.on(ask: ask));
    } finally {
      _busy = false;
    }
  }

  /// The server ended the session itself: nothing to tell it, only the regular check stops.
  static Future<void> over() async {
    on = false;
    await Background.off();
  }

  static Future<void> stop() async {
    on = false;
    await Background.off();
    if (_token.isEmpty) return;
    try {
      await Api.del('/api/s/push', query: {'token': _token}).timeout(const Duration(seconds: 4));
    } catch (_) {}
  }
}

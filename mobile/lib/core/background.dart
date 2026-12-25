import 'dart:async';
import 'dart:ui' show DartPluginRegistrant;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:workmanager/workmanager.dart';

import 'api.dart';
import 'app_state.dart' show L;

const _task = 'com.qumrh.app.check';

/// Runs now and then while the app is closed (the phone decides when): is there anything new?
@pragma('vm:entry-point')
void backgroundEntry() {
  Workmanager().executeTask((name, data) async {
    WidgetsFlutterBinding.ensureInitialized();
    DartPluginRegistrant.ensureInitialized();
    try {
      await Background.check();
    } catch (_) {}
    return true;
  });
}

class Background {
  static final _n = FlutterLocalNotificationsPlugin();
  static void Function(String what)? onTap;
  static bool _ready = false;

  static bool get _phone => !kIsWeb && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS);

  static Future<void> _init() async {
    if (_ready) return;
    await _n.initialize(
        settings: const InitializationSettings(
            android: AndroidInitializationSettings('ic_note'), iOS: DarwinInitializationSettings(requestAlertPermission: false, requestBadgePermission: false, requestSoundPermission: false)),
        onDidReceiveNotificationResponse: (r) => onTap?.call(r.payload ?? ''));
    _ready = true;
  }

  static Future<void> start() async {
    if (!_phone) return;
    try {
      await _init();
      await Workmanager().initialize(backgroundEntry);
      final l = await _n.getNotificationAppLaunchDetails();
      if (l?.didNotificationLaunchApp ?? false) onTap?.call(l!.notificationResponse?.payload ?? '');
    } catch (e) {
      debugPrint('background: $e');
    }
  }

  /// The kinds of notices, as the phone lists them in its own settings.
  static Future<void> channels() async {
    if (!_phone || defaultTargetPlatform != TargetPlatform.android) return;
    await _init();
    final a = _n.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
    for (final c in [('dm', 'الرسائل', 'Messages'), ('act', 'التفاعل مع مقاطعك', 'Activity on your clips'), ('fol', 'المتابعون', 'Followers'), ('pc', 'مقاطع الكمبيوتر', 'Clips from your PC'), ('team', 'أخبار حسابك', 'Your account')]) {
      await a?.createNotificationChannel(AndroidNotificationChannel(c.$1, L(c.$2, c.$3), importance: c.$1 == 'fol' || c.$1 == 'team' ? Importance.defaultImportance : Importance.high));
    }
  }

  /// Asks for permission once (only when the player signs in or switches it on) and starts the checks.
  static Future<void> on({bool ask = false}) async {
    if (!_phone) return;
    try {
      await _init();
      if (ask) {
        await _n.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.requestNotificationsPermission();
        await _n.resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()?.requestPermissions(alert: true, badge: true, sound: true);
      }
      await Workmanager().registerPeriodicTask(_task, _task, frequency: const Duration(minutes: 15), constraints: Constraints(networkType: NetworkType.connected), existingWorkPolicy: ExistingPeriodicWorkPolicy.keep);
    } catch (e) {
      debugPrint('background: $e');
    }
  }

  static Future<void> off() async {
    if (!_phone) return;
    try {
      await Workmanager().cancelByUniqueName(_task);
    } catch (_) {}
  }

  static Future<void> check() async {
    final p = await SharedPreferences.getInstance();
    await p.reload();
    if (!(p.getBool('notify') ?? true)) return;
    Api.token = await Vault.read();
    if (Api.token.isEmpty) return;
    final ar = (p.getString('lang') ?? 'ar') == 'ar';
    final r = await Future.wait([Api.get('/api/s/notes/count'), Api.get('/api/s/dm/count')]);
    final a = (r[0]['unread'] as num).toInt(), b = (r[1]['unread'] as num).toInt(), a0 = p.getInt('seenN') ?? 0, b0 = p.getInt('seenD') ?? 0;
    await p.setInt('seenN', a);
    await p.setInt('seenD', b);
    if (b > b0) {
      var who = '', text = '';
      try {
        final l = ((await Api.get('/api/s/dm'))['chats'] as List).cast<Map>().where((c) => (c['unread'] as num? ?? 0) > 0).toList();
        if (l.isNotEmpty) {
          who = '${(l.first['user'] as Map)['name']}';
          text = '${(l.first['last'] as Map)['body']}';
          if (RegExp(r'^https?://\S+/p/\w+$').hasMatch(text)) text = ar ? '🎬 مقطع' : '🎬 A clip';
        }
      } catch (_) {}
      await _show(1, who.isEmpty ? 'Qumrh' : who, text.isEmpty ? (ar ? 'لديك رسالة جديدة' : 'You have a new message') : text, 'dm', ar ? 'الرسائل' : 'Messages', 'dm');
    }
    if (a > a0) await _show(2, 'Qumrh', ar ? (a == 1 ? 'لديك إشعار جديد' : 'لديك $a إشعارات جديدة') : (a == 1 ? 'You have a new notification' : 'You have $a new notifications'), 'notes', ar ? 'الإشعارات' : 'Notifications', 'notes');
  }

  static Future<void> _show(int id, String t, String b, String ch, String chName, String payload) async {
    await _init();
    await _n.show(
        id: id,
        title: t,
        body: b,
        notificationDetails: NotificationDetails(android: AndroidNotificationDetails(ch, chName, importance: Importance.high, priority: Priority.high, color: const Color(0xFFFFC93C)), iOS: const DarwinNotificationDetails()),
        payload: payload);
  }
}

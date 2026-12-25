import 'dart:async';
import 'dart:convert';
import 'dart:ui' show PlatformDispatcher;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'models.dart';

/// The account, the settings and the unread numbers — one object for the whole app.
class AppState extends ChangeNotifier {
  late SharedPreferences prefs;
  String lang = 'ar';
  bool autoplay = true, dataSaver = false, haptics = true, notify = true, loop = true;

  /// Errors are reported to the team (see Crash).
  bool reports = true;

  /// Less motion: the app's own switch (see QumrhBinding).
  bool calm = false;

  /// Looking around without an account, until the app is closed.
  bool guest = false;
  Me? me;
  int unreadNotes = 0, unreadDm = 0;
  Timer? _poll;
  bool paused = false;

  /// Sound in the lists: its own switch, so pressing it redraws one button and not the whole app.
  final mute = ValueNotifier<bool>(true);
  bool get muted => mute.value;
  void toggleMute() {
    mute.value = !mute.value;
    unawaited(prefs.setBool('muted', mute.value));
  }

  /// Goes up when a clip was posted, so the lists show it.
  final posted = ValueNotifier<int>(0);

  bool get ar => lang == 'ar';
  bool get signedIn => Api.token.isNotEmpty;

  Future<void> load() async {
    prefs = await SharedPreferences.getInstance();
    lang = prefs.getString('lang') ?? (PlatformDispatcher.instance.locale.languageCode == 'ar' ? 'ar' : 'en');
    autoplay = prefs.getBool('autoplay') ?? true;
    mute.value = prefs.getBool('muted') ?? true;
    dataSaver = prefs.getBool('dataSaver') ?? false;
    haptics = prefs.getBool('haptics') ?? true;
    notify = prefs.getBool('notify') ?? true;
    loop = prefs.getBool('loop') ?? true;
    calm = prefs.getBool('calm') ?? false;
    reports = prefs.getBool('reports') ?? true;
    Api.token = await Vault.read();
    Api.onSignedOut = () => unawaited(_dropSession());
    if (signedIn) {
      final c = prefs.getString('me');
      if (c != null) {
        try {
          me = Me(Map<String, dynamic>.from(jsonDecode(c) as Map));
        } catch (_) {}
      }
      unawaited(refreshMe());
    }
    _poll = Timer.periodic(const Duration(seconds: 45), (_) => unawaited(counts()));
    unawaited(counts());
  }

  void set(String key, Object value) {
    switch (key) {
      case 'lang':
        lang = value as String;
      case 'autoplay':
        autoplay = value as bool;
      case 'dataSaver':
        dataSaver = value as bool;
      case 'haptics':
        haptics = value as bool;
      case 'notify':
        notify = value as bool;
      case 'loop':
        loop = value as bool;
      case 'calm':
        calm = value as bool;
      case 'reports':
        reports = value as bool;
    }
    if (value is String) unawaited(prefs.setString(key, value));
    if (value is bool) unawaited(prefs.setBool(key, value));
    if (value is int) unawaited(prefs.setInt(key, value));
    notifyListeners();
  }

  void lookAround() {
    guest = true;
    notifyListeners();
  }

  /// A new sign-in, in two steps: the account is fetched while the sign-in screen is still there; [enter] then opens the app.
  Future<void> keepToken(String token) async {
    Api.token = token;
    await Vault.write(token);
    try {
      final j = Map<String, dynamic>.from((await Api.get('/api/s/me'))['me'] as Map);
      me = Me(j);
      unawaited(prefs.setString('me', jsonEncode(j)));
    } on ApiError catch (_) {}
  }

  void enter() {
    if (me == null) unawaited(refreshMe());
    unawaited(counts());
    notifyListeners();
  }

  void setMe(J j) {
    me = Me(j);
    unawaited(prefs.setString('me', jsonEncode(j)));
    notifyListeners();
  }

  Future<void> refreshMe() async {
    if (!signedIn) return;
    try {
      setMe(Map<String, dynamic>.from((await Api.get('/api/s/me'))['me'] as Map));
    } on ApiError catch (_) {}
  }

  /// Runs before the session ends (this phone stops getting notices).
  Future<void> Function()? leaving;

  Future<void> signOut() async {
    await leaving?.call();
    try {
      await Api.post('/api/s/signout');
    } catch (_) {}
    await _dropSession();
  }

  Future<void> _dropSession() async {
    if (Api.token.isEmpty) return;
    Api.token = '';
    me = null;
    guest = false;
    unreadDm = unreadNotes = 0;
    Post.clear();
    await prefs.remove('me');
    for (final k in prefs.getKeys().where((k) => k.startsWith('c:')).toList()) {
      await prefs.remove(k);
    }
    await Vault.write('');
    notifyListeners();
  }

  Future<void> counts() async {
    if (!signedIn || paused) return;
    try {
      final r = await Future.wait([Api.get('/api/s/notes/count'), Api.get('/api/s/dm/count')]);
      final a = (r[0]['unread'] as num?)?.toInt() ?? 0, b = (r[1]['unread'] as num?)?.toInt() ?? 0;
      if (a != unreadNotes || b != unreadDm) {
        unreadNotes = a;
        unreadDm = b;
        notifyListeners();
      }
      unawaited(prefs.setInt('seenN', a));
      unawaited(prefs.setInt('seenD', b));
    } catch (_) {}
  }

  void clearNotes() {
    unreadNotes = 0;
    unawaited(prefs.setInt('seenN', 0));
    notifyListeners();
  }

  // ---- the last answer of a page, shown at once while the new one loads (and when there is no internet) ----
  J? cached(String key) {
    try {
      final s = prefs.getString('c:$key');
      return s == null ? null : Map<String, dynamic>.from(jsonDecode(s) as Map);
    } catch (_) {
      return null;
    }
  }

  void cache(String key, J j) => unawaited(prefs.setString('c:$key', jsonEncode(j)));

  void tick() {
    if (haptics) unawaited(HapticFeedback.selectionClick());
  }

  void bump() {
    if (haptics) unawaited(HapticFeedback.lightImpact());
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }
}

final AppState app = AppState();

/// Arabic / English text side by side.
String L(String ar, String en) => app.lang == 'ar' ? ar : en;

/// A page of the site, in the language of the app.
String site(String path) => '$kBase$path?lang=${app.lang}';

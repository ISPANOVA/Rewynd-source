import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'api.dart';

/// What the server says about the phone app: the oldest version that still works, the newest one, and what is switched on.
class PhoneInfo extends ChangeNotifier {
  J _j = {};
  String version = '';
  bool get push => _j['push'] == true;
  bool get apple => _j['apple'] == true;
  bool get mail => _j['mail'] == true;
  String get latest => '${_j['latest'] ?? ''}';
  String get store => '${_j[!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android'] ?? ''}';

  /// The owner's own words for the update (empty = the usual ones), and the number of this message: each one is said once.
  String text(bool ar) => '${_j[ar ? 'ar' : 'en'] ?? ''}'.isNotEmpty ? '${_j[ar ? 'ar' : 'en']}' : '${_j[ar ? 'en' : 'ar'] ?? ''}';
  String get said => '${_j['id'] ?? ''}'.isNotEmpty ? '${_j['id']}' : latest;

  /// This version was stopped (a problem in it, or it no longer fits the server).
  bool get stopped => version.isNotEmpty && older(version, '${_j['min'] ?? ''}');
  bool get newer => version.isNotEmpty && older(version, latest);

  static bool older(String a, String b) {
    if (b.isEmpty) return false;
    List<int> n(String s) => [for (final x in s.split('.')) int.tryParse(x) ?? 0];
    final x = n(a), y = n(b);
    for (var i = 0; i < 4; i++) {
      final p = i < x.length ? x[i] : 0, q = i < y.length ? y[i] : 0;
      if (p != q) return p < q;
    }
    return false;
  }

  Future<void> load() async {
    try {
      if (version.isEmpty) version = (await PackageInfo.fromPlatform()).version;
      _j = await Api.get('/api/s/phone');
      notifyListeners();
    } catch (_) {}
  }
}

final phone = PhoneInfo();

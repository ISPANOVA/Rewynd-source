import 'dart:async';

import 'package:flutter/services.dart';

/// Videos another app sends to Qumrh ("Share" → Qumrh).
class Incoming {
  static const _ch = MethodChannel('qumrh/incoming');
  static void listen(void Function(List<String>) f) {
    _ch.setMethodCallHandler((c) async {
      if (c.method == 'videos') f((c.arguments as List).cast<String>());
    });
    unawaited(_ch.invokeListMethod<String>('first').then((l) {
      if (l != null && l.isNotEmpty) f(l);
    }, onError: (_) {}));
  }
}

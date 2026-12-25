import 'dart:async';

import 'package:cross_file/cross_file.dart';
import 'package:dio/dio.dart' show CancelToken;

import '../ui/kit.dart';
import '../core/app_state.dart';
import 'api.dart';
import 'edit.dart';
import 'share.dart';

/// Sends a file to the account's cloud in pieces; a piece that fails is tried again.
Future<String> cloudUpload(XFile f, String title, {required void Function(double) on, CancelToken? cancel}) async {
  final m = await Media.of(f.path), size = await f.length();
  final r = await Api.post('/api/s/cloud/start', {'title': title, 'size': size, 'w': m.w.round(), 'h': m.h.round(), 'dur': (m.ms / 1000).round()});
  final id = '${r['id']}', step = (r['partSize'] as num).toInt(), parts = <J>[];
  try {
    for (var n = 1, at = 0; at < size; n++, at += step) {
      final end = at + step > size ? size : at + step;
      for (var go = 0;; go++) {
        try {
          final x = await Api.sendFile('PUT', '/api/s/cloud/$id/part/$n', f, type: 'video/mp4', start: at, end: end, cancel: cancel, onProgress: (a, _) => on((at + a) / size));
          parts.add({'n': n, 'etag': x['etag']});
          break;
        } on ApiError catch (e) {
          if (e.code == 'cancelled' || go >= 3 || e.status == 404) rethrow;
          await Future<void>.delayed(Duration(seconds: 2 << go));
        }
      }
    }
    await Api.post('/api/s/cloud/$id/finish', {'parts': parts});
    return id;
  } catch (_) {
    unawaited(Api.del('/api/s/cloud/$id').then((_) {}, onError: (_) {}));
    rethrow;
  }
}

/// Brings a video from the account's cloud to the phone, to edit it.
Future<String?> fetchVideo(String url, String name) => withProgress<String>(L('جاري تنزيل المقطع…', 'Downloading the clip…'), (on, c) async {
      final f = await tmpFile('$name.mp4');
      await Api.download(url, f, onProgress: on, cancel: c);
      return f;
    });

void uploadFailed(Object e) => toast(friendly(e), bad: true);

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:background_downloader/background_downloader.dart' as bd;
import 'package:cross_file/cross_file.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

import 'api.dart';
import 'app_state.dart';
import 'drafts.dart';

enum Sending { up, done, fail }

/// One clip on its way to Qumrh.
class Out {
  Out(this.j);
  final J j;
  String get id => '${j['id']}';
  String get title => '${j['title'] ?? ''}';
  String get post => '${j['post'] ?? ''}';
  String get err => '${j['err'] ?? ''}';
  String get vis => '${j['vis'] ?? 'public'}';
  int get size => (j['size'] as num).toInt();
  int get parts => (j['parts'] as num? ?? 0).toInt();
  bool get later => j['later'] == true;
  Sending get state => Sending.values.byName('${j['state']}');
  final Map<int, double> got = {};
  double get progress => got.isEmpty ? 0 : (got.values.fold(0.0, (a, b) => a + b) / (parts > 0 ? parts : 1)).clamp(0, 1);
}

/// Posts are handed to the phone itself, which finishes them even when the app is closed: the cover goes first, then the video with
/// everything the post needs, so nothing is left to do afterwards. The server knows each one by its number and never posts it twice.
class Outbox extends ChangeNotifier {
  List<Out> list = [];
  String _dir = '';
  bool _ready = false;
  static const _group = 'posts';

  Future<void> start() async {
    if (kIsWeb || _ready) return;
    _ready = true;
    _dir = (await Directory('${(await getApplicationSupportDirectory()).path}/outbox').create(recursive: true)).path;
    try {
      list = [for (final x in jsonDecode(app.prefs.getString('outbox') ?? '[]') as List) Out(Map<String, dynamic>.from(x as Map))];
    } catch (_) {}
    list.removeWhere((x) => x.state == Sending.done);
    names();
    bd.FileDownloader().updates.listen(_heard);
    await bd.FileDownloader().start(autoCleanDatabase: true);
    unawaited(check());
  }

  void names() {
    if (kIsWeb) return;
    bd.FileDownloader().configureNotificationForGroup(_group,
        running: bd.TaskNotification(L('جاري نشر مقطعك', 'Posting your clip'), '{displayName}'),
        complete: bd.TaskNotification(L('نُشر مقطعك', 'Your clip is up'), '{displayName}'),
        error: bd.TaskNotification(L('لم يُنشر المقطع', 'Your clip was not posted'), L('افتح Qumrh للمحاولة مرة أخرى', 'Open Qumrh to try again')),
        progressBar: true);
    // a clip in several pieces says it is up only once, through the server
    bd.FileDownloader().configureNotificationForGroup('${_group}2',
        running: bd.TaskNotification(L('جاري نشر مقطعك', 'Posting your clip'), '{displayName}'),
        error: bd.TaskNotification(L('لم يُنشر المقطع', 'Your clip was not posted'), L('افتح Qumrh للمحاولة مرة أخرى', 'Open Qumrh to try again')),
        progressBar: true,
        groupNotificationId: 'big');
  }

  void _keep() {
    unawaited(app.prefs.setString('outbox', jsonEncode([for (final x in list) x.j])));
    notifyListeners();
  }

  /// [q]: the post (title, game, who sees it…). [big]: over the size of one request (Pro): in pieces, through the account's cloud.
  Future<void> add(String file, J q, {Uint8List? cover, required bool big, required String draft}) async {
    final id = Api.randomState().substring(0, 24), f = File(file), tmp = (await getTemporaryDirectory()).path;
    final to = '$_dir/$id.mp4';
    if (file.startsWith('$tmp/qumrh-')) {
      await f.rename(to).catchError((_) => f.copy(to));
    } else {
      await f.copy(to);
    }
    if (cover != null) await File('$_dir/$id.jpg').writeAsBytes(cover);
    final x = Out({'id': id, 'title': q['title'], 'vis': q['vis'], 'later': q['at'] != null, 'q': q, 'size': await File(to).length(), 'big': big, 'state': 'up', 'uid': app.me?.id ?? '', 'at': DateTime.now().millisecondsSinceEpoch});
    list = [x, ...list];
    _keep();
    if (draft.isNotEmpty) unawaited(drafts.remove(draft));
    await _send(x);
  }

  File fileOf(Out x) => File('$_dir/${x.id}.mp4');
  File picOf(Out x) => File('$_dir/${x.id}.jpg');

  Future<void> _send(Out x) async {
    x.got.clear();
    x.j
      ..['state'] = 'up'
      ..['err'] = '';
    _keep();
    try {
      final q = Map<String, dynamic>.from(x.j['q'] as Map)..['once'] = x.id;
      if (picOf(x).existsSync()) {
        try {
          q['cover'] = (await Api.sendBytes('PUT', '/api/s/cover', await picOf(x).readAsBytes(), type: 'image/jpeg'))['cover'];
        } on ApiError catch (e) {
          if (e.offline) rethrow;
        }
      }
      final key = '${(await Api.post('/api/s/upkey', {'once': x.id}))['key']}', head = {'authorization': 'Bearer $key', 'x-qumrh': 'phone'}, name = x.title.isEmpty ? 'Qumrh' : x.title;
      final qs = Uri(queryParameters: {for (final e in q.entries) if (e.value != null) e.key: '${e.value}'}).query;
      bd.UploadTask task(String tid, String url, {String method = 'POST', String range = '', String group = _group}) => bd.UploadTask(
          taskId: tid,
          url: url,
          filename: '${x.id}.mp4',
          directory: 'outbox',
          baseDirectory: bd.BaseDirectory.applicationSupport,
          httpRequestMethod: method,
          post: 'binary',
          mimeType: 'video/mp4',
          headers: {...head, 'content-type': 'video/mp4', if (range.isNotEmpty) 'Range': range},
          updates: bd.Updates.statusAndProgress,
          group: group,
          priority: 0,
          retries: 4,
          metaData: x.id,
          displayName: name);
      if (x.j['big'] == true) {
        if (x.j['cloud'] != null) unawaited(Api.del('/api/s/cloud/${x.j['cloud']}').then((_) {}, onError: (_) {})); // what is left of the last try
        final r = await Api.post('/api/s/cloud/start', {'title': x.title, 'size': x.size, 'w': q['w'], 'h': q['h'], 'dur': q['dur'], 'auto': true, 'post': qs});
        final step = (r['partSize'] as num).toInt(), n = (x.size / step).ceil();
        x.j
          ..['parts'] = n
          ..['cloud'] = r['id'];
        _keep();
        for (var i = 0; i < n; i++) {
          final z = (i + 1) * step >= x.size ? x.size : (i + 1) * step;
          if (!await bd.FileDownloader().enqueue(task('${x.id}-${i + 1}', '$kBase/api/s/cloud/${r['id']}/part/${i + 1}', method: 'PUT', range: 'bytes=${i * step}-${z - 1}', group: '${_group}2'))) throw ApiError('offline', 0);
        }
      } else {
        x.j['parts'] = 1;
        _keep();
        if (!await bd.FileDownloader().enqueue(task('${x.id}-1', '$kBase/api/s/posts?$qs'))) throw ApiError('offline', 0);
      }
    } catch (e) {
      _fail(x, e is ApiError ? e.code : 'error');
    }
  }

  void _fail(Out x, String why) {
    x.j
      ..['state'] = 'fail'
      ..['err'] = why;
    _keep();
  }

  Future<void> _done(Out x, String post) async {
    if (x.state == Sending.done) return;
    x.j
      ..['state'] = 'done'
      ..['post'] = post;
    for (final f in [fileOf(x)]) {
      unawaited(f.delete().then((_) {}, onError: (_) {}));
    }
    app.posted.value++;
    _keep();
  }

  void _heard(bd.TaskUpdate u) {
    final x = list.where((x) => x.id == u.task.metaData).firstOrNull;
    if (x == null || x.state == Sending.done) return;
    final n = int.tryParse(u.task.taskId.split('-').last) ?? 1;
    if (u is bd.TaskProgressUpdate) {
      if (u.progress >= 0 && u.progress <= 1) {
        x.got[n] = u.progress;
        notifyListeners();
      }
      return;
    }
    if (u is! bd.TaskStatusUpdate) return;
    J j = {};
    // the server's answer: iPhone gives it as the answer, Android puts a refusal inside the error
    for (final t in [u.responseBody, u.exception?.description]) {
      try {
        if (j.isEmpty && t != null) j = Map<String, dynamic>.from(jsonDecode(t) as Map);
      } catch (_) {}
    }
    if (u.status == bd.TaskStatus.complete) {
      x.got[n] = 1;
      final p = '${j['id'] ?? j['post'] ?? ''}';
      if (p.isNotEmpty) {
        unawaited(_done(x, p));
      } else if (j['error'] != null) {
        _fail(x, '${j['error']}');
      } else {
        notifyListeners();
      }
    } else if (u.status == bd.TaskStatus.failed || u.status == bd.TaskStatus.notFound) {
      _fail(x, '${j['error'] ?? 'offline'}');
    }
  }

  /// The app is open again: what became of the ones that were on their way?
  Future<void> check() async {
    if (kIsWeb || !_ready || !app.signedIn) return;
    final live = {for (final id in await bd.FileDownloader().allTaskIds(allGroups: true)) id.split('-').first};
    for (final x in [...list]) {
      if (x.state != Sending.up || live.contains(x.id)) continue;
      if (DateTime.now().millisecondsSinceEpoch - (x.j['at'] as num) < 15000) continue; // still being handed over
      try {
        final r = await Api.get('/api/s/once/${x.id}');
        if ('${r['id']}'.isNotEmpty) {
          await _done(x, '${r['id']}');
        } else {
          _fail(x, '${r['err']}'.isEmpty ? 'offline' : '${r['err']}');
        }
      } catch (_) {}
    }
  }

  Future<void> again(Out x) => _send(x);

  /// The account was banned: nothing of it goes up any more.
  Future<void> drop() async {
    for (final x in [...list]) {
      await remove(x);
    }
  }

  Future<void> remove(Out x) async {
    if (x.state == Sending.up) await bd.FileDownloader().cancelTasksWithIds([for (var i = 1; i <= x.parts; i++) '${x.id}-$i']);
    list = [for (final y in list) if (y != x) y];
    _keep();
    for (final f in [fileOf(x), picOf(x)]) {
      unawaited(f.delete().then((_) {}, onError: (_) {}));
    }
    if (x.state != Sending.done && x.j['cloud'] != null) unawaited(Api.del('/api/s/cloud/${x.j['cloud']}').then((_) {}, onError: (_) {}));
  }
}

final outbox = Outbox();

/// In the browser (used for testing) there is no phone to hand it to: it goes up while the page is open.
Future<J> postNow(XFile f, J q, void Function(double) on) => Api.sendFile('POST', '/api/s/posts', f, type: 'video/mp4', query: q, onProgress: (a, b) => on(a / b));

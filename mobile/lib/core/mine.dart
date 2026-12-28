import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

import 'api.dart';
import 'app_state.dart';
import 'edit.dart';
import 'live.dart';
import 'models.dart' show jList;
import 'plays.dart';

enum From { pc, cloud, phone }

/// One of my own clips, wherever it is: on the PC, in the cloud or on this phone.
class MyClip {
  MyClip(this.from, this.id, {this.title = '', this.game = '', required this.at, this.dur = 0, this.size = 0, this.pic = '', this.fav = false, this.cloud = '', this.raw = const {}});
  final From from;
  final String id, title, game, pic, cloud;
  final int at, size;
  final num dur;
  final bool fav;
  final J raw;
  String get name => title.isNotEmpty ? title : game;
  String get key => '${from.name}:$id';
}

/// Everything I recorded: the list of the chosen PC (with other PCs to pick from), the cloud, and videos made here.
class Mine extends ChangeNotifier {
  bool known = false, linked = false;
  List<J> pcs = [];
  String pc = '';
  List<MyClip> pcClips = [], cloudClips = [], phoneClips = [];

  /// When which game was played on the chosen PC (Qumrh 1.5.1 there, or newer).
  List<PlayNote> plays = [];
  J cloud = {};
  Object? error;
  int _rev = 0, _watch = 0;
  String _dir = '', _base = '', _k = '', _uid = '';
  Timer? _t;

  /// While several clips are being picked in the library (null = not picking).
  Set<String>? picked;
  void pickMode(bool on, [MyClip? first]) {
    picked = on ? {if (first != null) first.key} : null;
    notifyListeners();
  }

  void pickOnly(List<MyClip> l) {
    picked = {for (final c in l) c.key};
    notifyListeners();
  }

  void pickClip(MyClip c) {
    final p = picked;
    if (p == null) return;
    if (!p.remove(c.key)) p.add(c.key);
    notifyListeners();
  }

  /// Asks the PC to do something with its own clips and waits until it has: 'del' (to its Recycle Bin) or 'ren'.
  Future<void> pcOrder(String act, List<MyClip> l, {String name = ''}) async {
    final to = pc, early = <J>[], sub = live.heard.stream.where((m) => m['t'] == 'done').listen(early.add); // the answer may come before the order's own number
    final J r;
    try {
      r = await Api.post('/api/s/pc/cmd', {'pc': to, 'act': act, 'clips': [for (final c in l) c.id], 'name': name});
      if (live.up) {
        final a = early.where((m) => m['id'] == r['id']).firstOrNull ?? await live.next((m) => m['t'] == 'done' && m['id'] == r['id'], Duration(seconds: act == 'del' ? 60 : 20));
        if (a != null) {
          await load(cloudToo: false);
          if (a['ok'] == true) return;
          throw ApiError('pc ${a['err'] == 'none' ? 'old' : a['err']}', 400);
        }
      }
    } finally {
      unawaited(sub.cancel());
    }
    final end = DateTime.now().add(Duration(seconds: act == 'del' ? 240 : 60));
    while (DateTime.now().isBefore(end)) {
      await Future<void>.delayed(const Duration(milliseconds: 900));
      final c = (await Api.get('/api/s/pc/remote', query: {'pc': to, 'cmd': r['id']}))['cmd'];
      if (c is! Map) continue;
      if (c['state'] == 'done' || c['state'] == 'fail') await load(cloudToo: false);
      if (c['state'] == 'done') return;
      if (c['state'] == 'fail') throw ApiError('pc ${c['err'] == 'none' ? 'old' : c['err']}', 400);
      if (c['state'] == 'late') break;
    }
    throw ApiError('pc quiet', 408);
  }

  J? get current => pcs.where((x) => x['id'] == pc).firstOrNull;
  /// With the line open it is known to the second; without it, from when the PC was last heard.
  bool isOn(Object? id) => live.pcs.containsKey('$id') || (pcs.where((x) => x['id'] == id).firstOrNull?['online'] == true && !(live.up && pcs.where((x) => x['id'] == id).firstOrNull?['live'] == 1));
  bool get online => isOn(pc);

  Mine() {
    live.addListener(notifyListeners);
    // the PC sent its list again (a clip was saved, renamed or deleted there)
    live.heard.stream.listen((m) {
      if (m['t'] == 'list' && linked) unawaited(load(cloudToo: false));
      if (m['t'] == 'pc' && m['on'] == true && linked && !pcs.any((x) => x['id'] == m['id'])) unawaited(load(cloudToo: false));
    });
  }
  num get used => (cloud['usedBytes'] as num?) ?? 0;
  num get quota => (cloud['quotaBytes'] as num?) ?? 1;

  List<MyClip> get all {
    final inPc = {for (final c in pcClips) if (c.cloud.isNotEmpty) c.cloud};
    return [...pcClips, for (final c in cloudClips) if (!inPc.contains(c.id)) c, ...phoneClips]..sort((a, b) => b.at.compareTo(a.at));
  }

  Future<File?> _file() async => kIsWeb ? null : File('${(await getApplicationSupportDirectory()).path}/mine.json');

  void _reset() {
    known = linked = false;
    plays = [];
    pcs = [];
    pc = '';
    pcClips = [];
    cloudClips = [];
    cloud = {};
    _rev = 0;
  }

  /// What was here last time, shown at once.
  Future<void> open() async {
    final me = app.me?.id ?? '';
    if (me != _uid) {
      _uid = me;
      _reset();
      try {
        final f = await _file();
        if (f != null && f.existsSync()) {
          final j = Map<String, dynamic>.from(jsonDecode(await f.readAsString()) as Map);
          if (j['uid'] == me && me.isNotEmpty) {
            _pc(Map<String, dynamic>.from(j['pc'] as Map));
            if (j['cloud'] is Map) _cloud(Map<String, dynamic>.from(j['cloud'] as Map));
          }
        }
      } catch (_) {}
    }
    await _phone();
    notifyListeners();
    await load();
  }

  J _last = {};
  void _pc(J r) {
    known = true;
    linked = r['on'] == true;
    pcs = jList(r['pcs']);
    if (!linked) {
      pcClips = [];
      plays = [];
      pc = '';
      _rev = 0;
      _last = r;
      return;
    }
    pc = '${r['id'] ?? ''}';
    _base = '${r['base'] ?? ''}';
    _k = '${r['k'] ?? ''}';
    if (r['clips'] is List) {
      _rev = ((current?['rev'] as num?) ?? 0).toInt();
      plays = [for (final x in jList(r['ses'])) PlayNote('${x['g'] ?? ''}', ((x['a'] as num?) ?? 0).toInt(), ((x['b'] as num?) ?? 0).toInt(), ((x['s'] as num?) ?? 0).toInt())];
      pcClips = [
        for (final x in jList(r['clips']))
          MyClip(From.pc, '${x['k']}',
              title: '${x['t'] ?? ''}',
              game: '${x['g'] ?? ''}',
              at: ((x['c'] as num?) ?? 0).toInt(),
              dur: (x['d'] as num?) ?? 0,
              size: ((x['s'] as num?) ?? 0).toInt(),
              pic: x['p'] == 1 ? '$_base${x['k']}.jpg?k=$_k' : '',
              fav: x['f'] == 1,
              cloud: '${x['cl'] ?? ''}',
              raw: x)
      ];
      _last = r;
    }
  }

  void _cloud(J r) {
    cloud = r;
    cloudClips = [
      for (final x in jList(r['clips']))
        MyClip(From.cloud, '${x['id']}', title: '${x['title'] ?? ''}', at: ((x['created'] as num?) ?? 0).toInt(), dur: (x['dur'] as num?) ?? 0, size: ((x['size'] as num?) ?? 0).toInt(), pic: '${x['thumb']}', cloud: '${x['id']}', raw: x)
    ];
  }

  Future<void> load({bool cloudToo = true}) async {
    if (!app.signedIn) return;
    try {
      final r = await Future.wait([Api.get('/api/s/pc', query: {if ((app.prefs.getString('pc') ?? pc).isNotEmpty) 'id': app.prefs.getString('pc') ?? pc, if (_rev > 0) 'rev': _rev}), if (cloudToo) Api.get('/api/s/cloud')]);
      final was = _rev;
      _pc(r[0]);
      if (cloudToo) _cloud(r[1]);
      error = null;
      if (cloudToo || was != _rev) unawaited(_keep());
    } catch (e) {
      error = e;
    }
    notifyListeners();
  }

  Future<void> _keep() async {
    try {
      await (await _file())?.writeAsString(jsonEncode({'uid': _uid, 'pc': {..._last, 'pcs': pcs}, 'cloud': cloud}));
    } catch (_) {}
  }

  Future<void> pick(String id) async {
    pc = id;
    picked = null;
    unawaited(app.prefs.setString('pc', id));
    _rev = 0;
    pcClips = [];
    plays = [];
    notifyListeners();
    await load(cloudToo: false);
  }

  Future<void> link() async {
    await Api.post('/api/s/pc/link');
    linked = true;
    known = true;
    notifyListeners();
    await load(cloudToo: false);
  }

  Future<void> unlink() async {
    await Api.del('/api/s/pc/link');
    _pc({'on': false});
    unawaited(_keep());
    notifyListeners();
  }

  /// While one of my-clips pages is on the screen the list stays fresh (and the PC answers within seconds).
  void watch(bool on) {
    _watch += on ? 1 : -1;
    _t?.cancel();
    if (_watch <= 0) return;
    _t = Timer.periodic(const Duration(seconds: 12), (_) {
      if (app.signedIn && linked && !app.paused) unawaited(load(cloudToo: false));
    });
  }

  // ---- videos made on this phone: kept in the app's own folder until they are deleted ----
  Future<Directory> _videos() async => Directory('${(await getApplicationDocumentsDirectory()).path}/videos').create(recursive: true);
  List<J> _made() {
    try {
      return jList(jsonDecode(app.prefs.getString('made') ?? '[]'));
    } catch (_) {
      return [];
    }
  }

  Future<void> _phone() async {
    if (kIsWeb) return;
    if (_dir.isEmpty) _dir = (await _videos()).path;
    phoneClips = [
      for (final x in _made())
        MyClip(From.phone, '${x['n']}', title: '${x['title'] ?? ''}', at: ((x['at'] as num?) ?? 0).toInt(), dur: ((x['ms'] as num?) ?? 0) / 1000, size: ((x['size'] as num?) ?? 0).toInt(), pic: '$_dir/${x['n']}.jpg', raw: x)
    ];
  }

  String fileOf(MyClip c) => '$_dir/${c.id}.mp4';

  Future<void> keepExport(String file, int ms, String title) async {
    if (kIsWeb) return;
    try {
      final d = await _videos(), n = 'q${DateTime.now().millisecondsSinceEpoch}';
      await File(file).copy('${d.path}/$n.mp4');
      final t = await Media.cover(file, ms ~/ 3);
      if (t != null) await File('${d.path}/$n.jpg').writeAsBytes(t);
      final l = _made()..insert(0, {'n': n, 'ms': ms, 'title': title.length > 60 ? title.substring(0, 60) : title, 'at': DateTime.now().millisecondsSinceEpoch, 'size': await File(file).length()});
      await app.prefs.setString('made', jsonEncode(l));
      await _phone();
      notifyListeners();
    } catch (_) {}
  }

  Future<void> renameHere(MyClip c, String name) async {
    await app.prefs.setString('made', jsonEncode([for (final y in _made()) y['n'] == c.id ? {...y, 'title': name} : y]));
    await _phone();
    notifyListeners();
  }

  Future<void> removeHere(MyClip c) async {
    await app.prefs.setString('made', jsonEncode(_made()..removeWhere((y) => y['n'] == c.id)));
    for (final e in ['mp4', 'jpg']) {
      unawaited(File('$_dir/${c.id}.$e').delete().then((_) {}, onError: (_) {}));
    }
    await _phone();
    notifyListeners();
  }
}

final mine = Mine();

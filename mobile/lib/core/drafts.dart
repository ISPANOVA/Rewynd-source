import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

import 'api.dart';
import 'edit.dart';

class Draft {
  Draft(this.id, this.at, this.ms, this.title, this.pic);
  final String id, title, pic;
  final int at, ms;
}

/// Edits that are not finished yet. Leaving the editor keeps one (its videos move into the app's own folder, so the phone does not
/// clean them away); and while editing, one is written whenever the app goes to the background, in case the phone closes it.
class Drafts extends ChangeNotifier {
  List<Draft> list = [];
  String _root = '', _tmp = '', _docs = '', _sup = '';

  Future<bool> _ready() async {
    if (kIsWeb) return false;
    if (_root.isEmpty) {
      _tmp = (await getTemporaryDirectory()).path;
      _docs = (await getApplicationDocumentsDirectory()).path;
      _sup = (await getApplicationSupportDirectory()).path;
      _root = (await Directory('$_sup/drafts').create(recursive: true)).path;
    }
    return true;
  }

  // the app's folders change their address on an iPhone after an update, so files are written down by the folder they are in
  String _in(String p) => p.startsWith('$_sup/') ? 'S:${p.substring(_sup.length)}' : p.startsWith('$_docs/') ? 'D:${p.substring(_docs.length)}' : p.startsWith('$_tmp/') ? 'T:${p.substring(_tmp.length)}' : p;
  String _out(String p) => p.startsWith('S:') ? _sup + p.substring(2) : p.startsWith('D:') ? _docs + p.substring(2) : p.startsWith('T:') ? _tmp + p.substring(2) : p;

  Future<void> load() async {
    if (!await _ready()) return;
    final l = <Draft>[];
    for (final d in Directory(_root).listSync().whereType<Directory>()) {
      final id = d.path.split('/').last;
      try {
        final j = await _json(id);
        if (j['kept'] != true) {
          // left behind by an app the phone closed: its files are still in the temporary folder, so they are taken in now
          final p = await _read(j);
          if (p == null) throw const FileSystemException('gone');
          await save(p, id: id, tell: false);
        }
        l.add(Draft(id, (j['at'] as num).toInt(), (j['ms'] as num).toInt(), '${j['title'] ?? ''}', '${d.path}/cover.jpg'));
      } catch (_) {
        try {
          d.deleteSync(recursive: true);
        } catch (_) {}
      }
    }
    list = l..sort((a, b) => b.at - a.at);
    notifyListeners();
  }

  Future<J> _json(String id) async => Map<String, dynamic>.from(jsonDecode(await File('$_root/$id/draft.json').readAsString()) as Map);

  static String newId() => 'd${DateTime.now().millisecondsSinceEpoch}';

  Future<String> _take(String f, String dir) async {
    if (f.startsWith('$dir/')) return f;
    final to = '$dir/${DateTime.now().microsecondsSinceEpoch}-${f.split('/').last.replaceAll(RegExp(r'[^A-Za-z0-9._-]'), '_')}';
    if (f.startsWith('$_tmp/')) {
      try {
        return (await File(f).rename(to)).path;
      } catch (_) {}
    }
    return (await File(f).copy(to)).path;
  }

  /// [kept]: the editor is closed, so the videos can move in. Otherwise only what was done to them is written down.
  Future<void> save(Project p, {required String id, bool kept = true, bool tell = true}) async {
    if (!await _ready()) return;
    final dir = (await Directory('$_root/$id').create(recursive: true)).path;
    if (kept) {
      final moved = <String, String>{};
      Future<String> t(String f) async => moved[f] ??= await _take(f, dir);
      for (final a in p.parts) {
        a.m = a.m.at(await t(a.m.path));
      }
      if (p.music.isNotEmpty) p.music = await t(p.music);
    }
    final cover = File('$dir/cover.jpg');
    if (kept || !cover.existsSync()) {
      try {
        final a = p.parts.first, c = await Media.cover(a.m.path, a.from + (a.to - a.from) ~/ 3);
        if (c != null) await cover.writeAsBytes(c);
      } catch (_) {}
    }
    kept = kept || p.parts.every((a) => a.m.path.startsWith('$dir/')); // nothing new was added: it is as good as kept
    final j = {'v': 1, 'at': DateTime.now().millisecondsSinceEpoch, 'ms': p.ms, 'title': p.title.isNotEmpty ? p.title : p.game, 'kept': kept, 'p': p.toJson(_in)};
    final f = File('$dir/draft.tmp');
    await f.writeAsString(jsonEncode(j), flush: true);
    await f.rename('$dir/draft.json');
    if (tell) await load0();
  }

  /// The list again, without taking anything in (an open editor's own files stay where they are).
  Future<void> load0() async {
    final l = <Draft>[];
    for (final d in Directory(_root).listSync().whereType<Directory>()) {
      try {
        final id = d.path.split('/').last, j = await _json(id);
        if (j['kept'] == true) l.add(Draft(id, (j['at'] as num).toInt(), (j['ms'] as num).toInt(), '${j['title'] ?? ''}', '${d.path}/cover.jpg'));
      } catch (_) {}
    }
    list = l..sort((a, b) => b.at - a.at);
    notifyListeners();
  }

  Future<Project?> _read(J j) async {
    final p = Project.fromJson(Map<String, dynamic>.from(j['p'] as Map), _out);
    for (final a in p.parts) {
      if (!File(a.m.path).existsSync()) return null;
    }
    if (p.music.isNotEmpty && !File(p.music).existsSync()) p.music = p.musicName = '';
    return p.parts.isEmpty ? null : p;
  }

  Future<Project> open(String id) async {
    await _ready();
    final p = await _read(await _json(id));
    if (p == null) throw ApiError('draft gone', 1);
    return p;
  }

  Future<void> remove(String id) async {
    if (!await _ready()) return;
    try {
      await Directory('$_root/$id').delete(recursive: true);
    } catch (_) {}
    list = [for (final d in list) if (d.id != id) d];
    notifyListeners();
  }
}

final drafts = Drafts();

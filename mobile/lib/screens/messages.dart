import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/live.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/rich.dart';
import '../ui/theme.dart';
import 'lists.dart';
import 'post_screen.dart';
import 'profile.dart';

class MessagesScreen extends StatefulWidget {
  const MessagesScreen({super.key});
  @override
  State<MessagesScreen> createState() => _MessagesScreenState();
}

class _MessagesScreenState extends State<MessagesScreen> with WidgetsBindingObserver {
  List<J>? _l;
  Object? _e;
  String _q = '';
  Timer? _t;
  StreamSubscription<J>? _h;
  int _beats = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final c = app.cached('dm');
    if (c != null) _l = jList(c['chats']);
    unawaited(_load());
    _t = Timer.periodic(const Duration(seconds: 12), (_) {
      if (!app.paused && (!live.up || ++_beats % 5 == 0)) unawaited(_load());
    });
    _h = live.heard.stream.listen((m) {
      if (m['t'] == 'dm') unawaited(_load());
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _t?.cancel();
    unawaited(_h?.cancel());
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final r = await Api.get('/api/s/dm');
      app.cache('dm', r);
      if (mounted) {
        setState(() {
          _l = jList(r['chats']);
          _e = null;
        });
      }
    } catch (e) {
      if (mounted && _l == null) setState(() => _e = e);
    }
  }

  Future<void> _who() async {
    String mode = 'all';
    if (!await attempt(() async => mode = '${(await Api.get('/api/s/dm/settings'))['mode']}')) return;
    await menu([
      for (final m in [('all', L('الجميع', 'Everyone')), ('followers', L('من أتابعهم فقط', 'Only people I follow')), ('none', L('لا أحد', 'Nobody'))])
        Act(mode == m.$1 ? Icons.check_circle_rounded : Icons.circle_outlined, m.$2, () => attempt(() => Api.post('/api/s/dm/settings', {'mode': m.$1}), ok: L('تم الحفظ', 'Saved')))
    ], title: L('من يستطيع مراسلتي', 'Who can message me'));
  }

  @override
  Widget build(BuildContext context) {
    final l = [
      for (final c in _l ?? <J>[])
        if (_q.isEmpty || '${(c['user'] as Map)['name']} ${(c['user'] as Map)['handle']}'.toLowerCase().contains(_q)) c
    ];
    return Scaffold(
        appBar: AppBar(title: Text(L('الرسائل', 'Messages')), actions: [
          RoundBtn(Icons.shield_outlined, tip: L('من يستطيع مراسلتي', 'Who can message me'), onTap: _who),
          RoundBtn(Icons.edit_square, tip: L('محادثة جديدة', 'New chat'), onTap: () async {
            final u = await pickPerson(L('محادثة جديدة', 'New chat'));
            if (u != null) await push<void>(ChatScreen(user: u));
            await _load();
          }),
          const SizedBox(width: 6),
        ]),
        body: Pull(
            onRefresh: _load,
            child: ListView(children: [
              if ((_l?.length ?? 0) > 6) Padding(padding: const EdgeInsets.fromLTRB(16, 4, 16, 8), child: TextField(decoration: InputDecoration(prefixIcon: Icon(Icons.search_rounded, color: C.mute), hintText: L('ابحث في المحادثات…', 'Find a chat…')), onChanged: (v) => setState(() => _q = v.trim().toLowerCase()))),
              if (_l == null) (_e != null ? Failed(_e!, _load) : const Padding(padding: EdgeInsets.all(40), child: Rewinding())),
              if (_l != null && l.isEmpty) Empty(icon: Icons.forum_rounded, title: L('لا توجد محادثات بعد', 'No chats yet'), sub: L('ابدأ محادثة مع صديق من الزر في الأعلى.', 'Start one with a friend from the button above.')),
              for (final c in l) _row(c),
            ])));
  }

  Widget _row(J c) {
    final u = User(Map<String, dynamic>.from(c['user'] as Map)), last = Map<String, dynamic>.from(c['last'] as Map), un = (c['unread'] as num?)?.toInt() ?? 0;
    var b = '${last['body']}';
    if (RegExp(r'^https?://\S+/p/\w+$').hasMatch(b)) b = L('🎬 مقطع', '🎬 A clip');
    return PressInk(
        onTap: () async {
          await push<void>(ChatScreen(user: u));
          await _load();
          unawaited(app.counts());
        },
        onLongPress: () => menu([
              Act(Icons.person_rounded, L('الملف الشخصي', 'Profile'), () => push<void>(ProfileScreen(handle: u.handle))),
              Act(Icons.delete_outline_rounded, L('حذف المحادثة عندي', 'Delete this chat for me'), () async {
                if (await attempt(() => Api.del('/api/s/dm/${Uri.encodeComponent(u.handle)}'))) await _load();
              }, danger: true),
            ]),
        child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            child: Row(children: [
              Avatar(u, size: 52),
              const SizedBox(width: 12),
              Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [Expanded(child: Align(alignment: AlignmentDirectional.centerStart, child: NameText(u, size: 15, weight: un > 0 ? 700 : 600))), Text(ago((last['created'] as num).toInt()), style: ts(12, c: un > 0 ? C.a : C.mute))]),
                const SizedBox(height: 2),
                Row(children: [
                  Expanded(child: Text('${last['mine'] == true ? L('أنت: ', 'You: ') : ''}${tidy(b)}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13.5, w: un > 0 ? 600 : 400, c: un > 0 ? C.text : C.mute))),
                  if (un > 0) Container(margin: const EdgeInsetsDirectional.only(start: 8), padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2), decoration: BoxDecoration(color: C.a, borderRadius: BorderRadius.circular(10)), child: Text('$un', style: ts(11, w: 700, c: C.onA))),
                ]),
              ])),
            ])));
  }
}

/// Pick a player: people you talked to or follow first, or search.
Future<User?> pickPerson(String title) => sheet<User>((_) => _People(title), tall: true);

class _People extends StatefulWidget {
  const _People(this.title);
  final String title;
  @override
  State<_People> createState() => _PeopleState();
}

class _PeopleState extends State<_People> {
  List<User> _near = [], _found = [];
  String _q = '';
  Timer? _t;
  @override
  void initState() {
    super.initState();
    unawaited(() async {
      try {
        final r = await Future.wait([Api.get('/api/s/dm'), Api.get('/api/s/u/${Uri.encodeComponent(app.me?.handle ?? '')}/following')]);
        final a = [for (final c in jList(r[0]['chats'])) User(Map<String, dynamic>.from(c['user'] as Map))], ids = {for (final u in a) u.id};
        a.addAll([for (final u in jList(r[1]['users'])) if (!ids.contains('${u['id']}')) User(u)]);
        if (mounted) setState(() => _near = a);
      } catch (_) {}
    }());
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = _q.isEmpty ? _near : [..._near.where((u) => '${u.name} ${u.handle}'.toLowerCase().contains(_q)), ..._found.where((u) => !_near.any((x) => x.id == u.id))];
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 10), child: Text(widget.title, style: ts(18, w: 700))),
      Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
          child: TextField(
              decoration: InputDecoration(prefixIcon: Icon(Icons.search_rounded, color: C.mute), hintText: L('ابحث عن لاعب…', 'Find a player…')),
              onChanged: (v) {
                setState(() => _q = v.trim().toLowerCase());
                _t?.cancel();
                if (_q.isEmpty) return;
                _t = Timer(const Duration(milliseconds: 350), () async {
                  try {
                    final r = await Api.get('/api/s/search', query: {'q': _q});
                    if (mounted) setState(() => _found = [for (final u in jList(r['users'])) if ('${u['id']}' != app.me?.id) User(u)]);
                  } catch (_) {}
                });
              })),
      Expanded(child: l.isEmpty ? Empty(icon: Icons.person_search_rounded, title: L('ابحث بالاسم', 'Search by name')) : ListView(children: [for (final u in l) UserRow(u, trailing: const SizedBox.shrink(), onTap: () => Navigator.pop(context, u))])),
    ]);
  }
}

Future<void> sendToFriend(Post p) async {
  final u = await pickPerson(L('إرسال إلى', 'Send to'));
  if (u == null) return;
  await attempt(() => Api.post('/api/s/dm/${Uri.encodeComponent(u.handle)}', {'body': p.link}), ok: L('أُرسل إلى ${u.name}', 'Sent to ${u.name}'));
}

const _faces = ['❤️', '😂', '😮', '😢', '🔥', '👍'];
final _clipLink = RegExp(r'^https?://[^\s/]+/p/([A-Za-z0-9]+)$');
String _short(Object? b) => _clipLink.hasMatch('$b') ? L('🎬 مقطع', '🎬 A clip') : tidy('$b');

class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key, required this.user});
  final User user;
  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  late User _u = widget.user;
  List<J>? _m;
  Object? _e;
  bool _can = true, _busy = false, _old = true;
  String _why = '';
  Timer? _t;
  StreamSubscription<J>? _h;
  int _beats = 0;
  final _c = TextEditingController(), _focus = FocusNode(), _sc = ScrollController();

  /// The message being answered, and the one that lights up after its quote was touched.
  J? _re;
  String _hit = '';
  int _since = 0, _seenTo = 0;
  final Map<String, GlobalKey> _keys = {};

  String get _path => '/api/s/dm/${Uri.encodeComponent(widget.user.handle)}';

  @override
  void initState() {
    super.initState();
    unawaited(_load());
    _t = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!app.paused && _m != null && (!live.up || ++_beats % 8 == 0)) unawaited(_pull());
    });
    _h = live.heard.stream.listen((m) {
      if (m['t'] == 'dm' && _m != null) unawaited(_pull()); // it is here the moment it is sent
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    unawaited(_h?.cancel());
    _c.dispose();
    _focus.dispose();
    _sc.dispose();
    super.dispose();
  }

  void _state(J r) {
    _u = User(Map<String, dynamic>.from(r['user'] as Map));
    _can = r['can'] == true;
    _why = '${r['why'] ?? ''}';
    _since = ((r['now'] as num?) ?? 0).toInt();
    _seenTo = ((r['seenTo'] as num?) ?? 0).toInt();
  }

  Future<void> _load() async {
    try {
      final r = await Api.get(_path);
      if (!mounted) return;
      setState(() {
        _state(r);
        _m = jList(r['msgs']);
        _old = _m!.length >= 60;
        _e = null;
      });
      unawaited(app.counts());
    } catch (e) {
      if (mounted) setState(() => _e = e);
    }
  }

  Future<void> _pull() async {
    try {
      final last = _m!.isEmpty ? 0 : (_m!.last['created'] as num).toInt();
      final r = await Api.get(_path, query: {'after': last, if (_since > 0) 'since': _since - 1500});
      if (!mounted) return;
      final have = {for (final x in _m!) x['id']}, n = [for (final x in jList(r['msgs'])) if (!have.contains(x['id'])) x];
      final c = _changes(jList(r['chg']));
      if (n.isNotEmpty || c || _can != (r['can'] == true) || _seenTo != ((r['seenTo'] as num?) ?? 0).toInt()) {
        setState(() {
          _state(r);
          _m!.addAll(n);
        });
      } else {
        _since = ((r['now'] as num?) ?? _since).toInt();
      }
    } catch (_) {}
  }

  /// Reactions, and messages taken back, on what is already on the screen.
  bool _changes(List<J> l) {
    var any = false;
    for (final x in l) {
      final i = _m!.indexWhere((y) => y['id'] == x['id']);
      if (x['gone'] == true) {
        if (i >= 0) _m!.removeAt(i);
        for (final y in _m!) {
          final q = y['re'];
          if (q is Map && q['id'] == x['id'] && q['gone'] != true) {
            y['re'] = {'id': x['id'], 'gone': true};
            any = true;
          }
        }
        if (_re?['id'] == x['id']) _re = null;
        any = any || i >= 0;
      } else if (i >= 0 && !_touching.contains(x['id']) && ('${_m![i]['my']}' != '${x['my']}' || '${_m![i]['his']}' != '${x['his']}')) {
        _m![i] = x;
        any = true;
      }
    }
    return any;
  }

  final Set<Object?> _touching = {};
  Future<void> _react(J x, String e) async {
    final was = x['my'], now = was == e ? '' : e;
    app.tick();
    void put(Object? v) {
      final y = _m!.where((y) => y['id'] == x['id']).firstOrNull;
      if (y != null && mounted) setState(() => (v == null || v == '') ? y.remove('my') : y['my'] = v);
    }

    put(now);
    _touching.add(x['id']);
    if (!await attempt(() => Api.post('$_path/${x['id']}', {'react': now}))) put(was);
    _touching.remove(x['id']);
  }

  Future<void> _takeBack(J x) async {
    if (!await ask(L('حذف هذه الرسالة؟', 'Delete this message?'), sub: L('تختفي عندك وعند ${iso(_u.name)}.', 'It disappears for you and for ${_u.name}.'), yes: L('حذف عند الطرفين', 'Delete for both'), danger: true)) return;
    if (await attempt(() => Api.del('$_path/${x['id']}')) && mounted) setState(() => _changes([{'id': x['id'], 'gone': true}]));
  }

  void _answer(J x) {
    app.tick();
    setState(() => _re = x);
    _focus.requestFocus();
  }

  Future<void> _hold(J x) async {
    if (x['wait'] == true) return;
    app.bump();
    final mine = x['mine'] == true, clip = _clipLink.hasMatch('${x['body']}');
    final e = await sheet<Object>((c) => SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Padding(
              padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
              child: Row(children: [
                for (final f in _faces)
                  Expanded(
                      child: Tap(
                          label: f,
                          scale: .8,
                          onTap: () => Navigator.pop(c, f),
                          child: Center(
                              child: Container(
                                  width: 48,
                                  height: 48,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(shape: BoxShape.circle, color: x['my'] == f ? C.a.withValues(alpha: .28) : C.card2),
                                  child: Text(f, style: const TextStyle(fontSize: 24, height: 1.2)))))),
              ])),
          for (final a in [
            if (_can) (Icons.reply_rounded, L('رد', 'Reply'), 1, null),
            (Icons.copy_rounded, clip ? L('نسخ الرابط', 'Copy link') : L('نسخ', 'Copy'), 2, null),
            if (mine) (Icons.delete_outline_rounded, L('حذف عند الطرفين', 'Delete for both'), 3, C.bad),
          ])
            Tile(a.$1, a.$2, color: a.$4, trailing: const SizedBox.shrink(), onTap: () => Navigator.pop(c, a.$3)),
          const SizedBox(height: 8),
        ])));
    if (!mounted || e == null) return;
    if (e is String) return unawaited(_react(x, e));
    if (e == 1) _answer(x);
    if (e == 2) await copy('${x['body']}');
    if (e == 3) await _takeBack(x);
  }

  /// To the message a quote came from; older ones are read until it is found.
  Future<void> _show(String id) async {
    for (var tries = 0; tries < 6 && !_m!.any((x) => x['id'] == id) && _old; tries++) {
      await _earlier();
    }
    if (!mounted || !_m!.any((x) => x['id'] == id)) return toast(L('هذه الرسالة أقدم مما هو محمّل هنا.', 'That message is older than what is loaded here.'));
    setState(() => _hit = id);
    for (var k = 0; k < 40 && mounted; k++) {
      final c = _keys[id]?.currentContext;
      if (c != null && c.mounted) {
        await Scrollable.ensureVisible(c, alignment: .5, duration: const Duration(milliseconds: 260), curve: Curves.easeOutCubic);
        break;
      }
      final p = _sc.position;
      if (p.pixels >= p.maxScrollExtent) break;
      await _sc.animateTo((p.pixels + p.viewportDimension * .8).clamp(0, p.maxScrollExtent), duration: const Duration(milliseconds: 90), curve: Curves.linear);
    }
    await Future<void>.delayed(const Duration(milliseconds: 1100));
    if (mounted) setState(() => _hit = '');
  }

  Future<void> _earlier() async {
    if (_busy || !_old || (_m?.isEmpty ?? true)) return;
    _busy = true;
    try {
      final l = jList((await Api.get(_path, query: {'before': _m!.first['created']}))['msgs']);
      _old = l.length >= 60;
      if (mounted && l.isNotEmpty) setState(() => _m = [...l, ..._m!]);
    } catch (_) {}
    _busy = false;
  }

  Future<void> _send([String? text]) async {
    final b = (text ?? _c.text).trim();
    if (b.isEmpty) return;
    final re = _re;
    _re = null;
    final tmp = <String, dynamic>{if (re != null) 're': {'id': re['id'], 'body': re['body'], 'mine': re['mine']}, 'id': 'tmp${DateTime.now().microsecondsSinceEpoch}', 'body': b, 'created': DateTime.now().millisecondsSinceEpoch, 'mine': true, 'wait': true};
    if (text == null) _c.clear();
    app.tick();
    setState(() => (_m ??= []).add(tmp));
    try {
      final r = await Api.post(_path, {'body': b, if (re != null) 're': re['id']});
      final i = _m!.indexOf(tmp), msg = Map<String, dynamic>.from(r['msg'] as Map);
      if (i >= 0) _m!.any((x) => x['id'] == msg['id']) ? _m!.removeAt(i) : _m![i] = msg;
    } catch (e) {
      _m!.remove(tmp);
      if (text == null) _c.text = b;
      _re ??= re;
      toast(friendly(e), bad: true);
    }
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final m = _m;
    return Scaffold(
        appBar: AppBar(
            titleSpacing: 0,
            title: Tap(onTap: () => push<void>(ProfileScreen(handle: _u.handle)), child: Row(children: [Avatar(_u, size: 38), const SizedBox(width: 10), Flexible(child: NameText(_u, size: 16, weight: 700))])),
            actions: [
              RoundBtn(Icons.more_vert_rounded,
                  tip: L('المزيد', 'More'),
                  onTap: () => menu([
                        Act(Icons.person_rounded, L('الملف الشخصي', 'Profile'), () => push<void>(ProfileScreen(handle: _u.handle))),
                        Act(Icons.flag_rounded, L('الإبلاغ', 'Report'), () => report('user', _u.id), danger: true),
                        Act(Icons.block_rounded, L('حظر', 'Block'), () => blockUser(_u.id, onDone: _load), danger: true),
                        Act(Icons.delete_outline_rounded, L('حذف المحادثة عندي', 'Delete this chat for me'), () async {
                          if (await attempt(() => Api.del(_path)) && context.mounted) Navigator.pop(context);
                        }, danger: true),
                      ])),
              const SizedBox(width: 4),
            ]),
        body: Column(children: [
          Expanded(
              child: _e != null && m == null
                  ? Failed(_e!, _load)
                  : m == null
                      ? const Rewinding()
                      : m.isEmpty
                          ? Empty(icon: Icons.waving_hand_rounded, title: L('ابدأ المحادثة', 'Start the chat'), sub: L('أرسل أول رسالة إلى ${_u.name}.', 'Send ${_u.name} the first message.'))
                          : NotificationListener<ScrollNotification>(
                              onNotification: (n) {
                                if (n.metrics.extentAfter < 200) unawaited(_earlier());
                                return false;
                              },
                              child: ListView.builder(
                                  controller: _sc,
                                  reverse: true,
                                  padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
                                  itemCount: m.length,
                                  itemBuilder: (_, i) {
                                    final k = m.length - 1 - i, x = m[k], t = (x['created'] as num).toInt(), pt = k == 0 ? 0 : (m[k - 1]['created'] as num).toInt();
                                    final nd = k == 0 || day(t) != day(pt);
                                    return Column(children: [
                                      if (nd) Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Text(dayWord(t), style: ts(12, w: 500, c: C.mute))),
                                      _Bubble(x,
                                          key: _keys.putIfAbsent('${x['id']}', GlobalKey.new),
                                          name: _u.name,
                                          tail: k == m.length - 1 || m[k + 1]['mine'] != x['mine'] || (m[k + 1]['created'] as num) - t > 5 * 60000,
                                          last: k == m.length - 1,
                                          seen: x['seen'] == true || t <= _seenTo,
                                          hit: _hit == x['id'],
                                          onHold: () => _hold(x),
                                          onReply: _can && x['wait'] != true ? () => _answer(x) : null,
                                          onReact: x['wait'] == true ? null : (e) => _react(x, e),
                                          onQuote: _show),
                                    ]);
                                  }))),
          if (!_can)
            Container(width: double.infinity, padding: const EdgeInsets.fromLTRB(20, 14, 20, 22), color: C.card, child: Text(friendly(ApiError(_why, 403)), textAlign: TextAlign.center, style: ts(13.5, c: C.text2)))
          else
            Container(
                padding: EdgeInsets.fromLTRB(10, 8, 8, 8 + MediaQuery.paddingOf(context).bottom),
                decoration: BoxDecoration(border: Border(top: BorderSide(color: C.line))),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                if (_re != null)
                  Padding(
                      padding: const EdgeInsetsDirectional.fromSTEB(10, 0, 0, 6),
                      child: Row(children: [
                        Icon(Icons.reply_rounded, size: 20, color: C.ink),
                        const SizedBox(width: 10),
                        Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(_re!['mine'] == true ? L('رد على رسالتك', 'Replying to yourself') : L('رد على ${iso(_u.name)}', 'Replying to ${_u.name}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, w: 700)),
                          Text(iso(_short(_re!['body'])), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, c: C.mute)),
                        ])),
                        RoundBtn(Icons.close_rounded, size: 42, color: C.mute, tip: L('إلغاء الرد', 'Cancel the reply'), onTap: () => setState(() => _re = null)),
                      ])),
                Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  RoundBtn(Icons.movie_rounded, color: C.text2, size: 46, tip: L('أرسل مقطعًا', 'Send a clip'), onTap: () async {
                    final p = await pickMyPost();
                    if (p != null) await _send(p.link);
                  }),
                  Expanded(child: TextField(controller: _c, focusNode: _focus, minLines: 1, maxLines: 5, maxLength: 1000, buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: L('اكتب رسالة…', 'Write a message…')))),
                  const SizedBox(width: 6),
                  RoundBtn(Icons.send_rounded, size: 46, bg: _c.text.trim().isEmpty ? C.card2 : C.a, color: _c.text.trim().isEmpty ? C.mute : C.onA, tip: L('إرسال', 'Send'), onTap: _send),
                ])])),
        ]));
  }
}

/// One message. Dragging it to the side answers it, holding it opens what can be done with it, two touches put a heart on it.
class _Bubble extends StatefulWidget {
  const _Bubble(this.x, {super.key, required this.name, required this.tail, required this.last, required this.seen, required this.hit, required this.onHold, required this.onReply, required this.onReact, required this.onQuote});
  final J x;
  final String name;
  final bool tail, last, seen, hit;
  final VoidCallback onHold;
  final VoidCallback? onReply;
  final void Function(String)? onReact;
  final void Function(String id) onQuote;
  @override
  State<_Bubble> createState() => _BubbleState();
}

class _BubbleState extends State<_Bubble> with SingleTickerProviderStateMixin {
  AnimationController? _made;
  double _dx = 0;
  bool _armed = false;

  @override
  void dispose() {
    _made?.dispose();
    super.dispose();
  }

  void _drag(DragUpdateDetails d, double side) {
    final v = (_dx + d.delta.dx * side).clamp(0.0, 76.0);
    if (v >= 54 && !_armed) app.bump();
    setState(() {
      _armed = v >= 54;
      _dx = v;
    });
  }

  void _drop() {
    if (_armed) widget.onReply?.call();
    _armed = false;
    final from = _dx, c = _made ??= AnimationController(vsync: this, duration: const Duration(milliseconds: 200));
    void step() => setState(() => _dx = from * (1 - Curves.easeOutCubic.transform(c.value)));
    c.addListener(step);
    c.forward(from: 0).whenCompleteOrCancel(() => c.removeListener(step));
  }

  @override
  Widget build(BuildContext context) {
    final x = widget.x, mine = x['mine'] == true, body = '${x['body']}', clip = _clipLink.firstMatch(body), q = x['re'];
    final my = '${x['my'] ?? ''}', his = '${x['his'] ?? ''}', side = Directionality.of(context) == TextDirection.rtl ? -1.0 : 1.0;
    const r = Radius.circular(18), s = Radius.circular(5);
    final fill = mine ? Color.alphaBlend(C.a.withValues(alpha: .3), C.card) : C.card2, tail = widget.tail;
    final bubble = AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .76),
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
            color: widget.hit ? Color.alphaBlend(C.a.withValues(alpha: .4), fill) : fill, borderRadius: BorderRadiusDirectional.only(topStart: r, topEnd: r, bottomStart: !mine && tail ? s : r, bottomEnd: mine && tail ? s : r)),
        child: IntrinsicWidth(
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
          if (q is Map)
            Tap(
                scale: .98,
                onTap: q['gone'] == true ? null : () => widget.onQuote('${q['id']}'),
                child: Container(
                    margin: const EdgeInsets.fromLTRB(6, 6, 6, 0),
                    padding: const EdgeInsets.fromLTRB(11, 7, 11, 7),
                    decoration: BoxDecoration(color: Colors.black.withValues(alpha: .28), borderRadius: BorderRadius.circular(13)),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      if (q['gone'] != true) Text(q['mine'] == true ? L('أنت', 'You') : iso(widget.name), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, w: 700, c: C.a)),
                      Text(q['gone'] == true ? L('رسالة محذوفة', 'Deleted message') : iso(_short(q['body'])), maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(12.5, c: q['gone'] == true ? C.mute : C.text2, h: 1.4)),
                    ]))),
          if (clip != null) _ClipCard(clip[1]!) else Padding(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9), child: Rich(body, style: ts(14.5, h: 1.5))),
        ])));
    return GestureDetector(
        behavior: HitTestBehavior.translucent,
        onLongPress: widget.onHold,
        onDoubleTap: clip != null || widget.onReact == null ? null : () => widget.onReact!('❤️'),
        onHorizontalDragUpdate: widget.onReply == null ? null : (d) => _drag(d, side),
        onHorizontalDragEnd: widget.onReply == null ? null : (_) => _drop(),
        onHorizontalDragCancel: widget.onReply == null
            ? null
            : () {
                _armed = false;
                if (_dx > 0) _drop();
              },
        child: Stack(alignment: AlignmentDirectional.centerStart, children: [
          if (_dx > 2)
            PositionedDirectional(
                start: 4,
                child: Opacity(
                    opacity: (_dx / 54).clamp(0, 1),
                    child: Transform.scale(scale: _armed ? 1.12 : .6 + .4 * (_dx / 54).clamp(0, 1), child: Container(width: 34, height: 34, decoration: BoxDecoration(shape: BoxShape.circle, color: _armed ? C.a : C.card3), child: Icon(Icons.reply_rounded, size: 19, color: _armed ? C.onA : C.text2))))),
          Transform.translate(
              offset: Offset(_dx * side, 0),
              child: Align(
                  alignment: mine ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
                  child: Padding(
                      padding: EdgeInsets.only(bottom: tail ? 9 : 3),
                      child: Column(crossAxisAlignment: mine ? CrossAxisAlignment.end : CrossAxisAlignment.start, children: [
                        bubble,
                        if (my.isNotEmpty || his.isNotEmpty)
                          Transform.translate(
                              offset: const Offset(0, -6),
                              child: Tap(
                                  onTap: widget.onHold,
                                  child: Container(
                                      margin: const EdgeInsets.symmetric(horizontal: 9),
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                      decoration: BoxDecoration(color: C.card3, borderRadius: BorderRadius.circular(14), border: Border.all(color: C.bg, width: 2)),
                                      child: Text('${his != my ? his : ''}$my${my.isNotEmpty && my == his ? ' 2' : ''}', style: ts(13, w: 600, h: 1.35))))),
                        if (tail)
                          Padding(padding: const EdgeInsets.fromLTRB(4, 3, 4, 0), child: Text('${hm((x['created'] as num).toInt())}${x['wait'] == true ? ' …' : mine && widget.last && widget.seen ? L(' · شوهدت', ' · Seen') : ''}', style: ts(11, c: C.mute))),
                      ])))),
        ]));
  }
}

class _ClipCard extends StatefulWidget {
  const _ClipCard(this.id);
  final String id;
  static final Map<String, Post?> seen = {};
  @override
  State<_ClipCard> createState() => _ClipCardState();
}

class _ClipCardState extends State<_ClipCard> {
  @override
  void initState() {
    super.initState();
    if (!_ClipCard.seen.containsKey(widget.id)) {
      unawaited(() async {
        try {
          _ClipCard.seen[widget.id] = Post.of((await Api.get('/api/s/posts/${widget.id}'))['post']);
        } on ApiError catch (e) {
          if (e.status == 404) _ClipCard.seen[widget.id] = null;
        }
        if (mounted) setState(() {});
      }());
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = _ClipCard.seen[widget.id], gone = _ClipCard.seen.containsKey(widget.id) && p == null;
    return SizedBox(
        width: 250,
        child: PressInk(
            onTap: gone ? null : () => push<void>(PostScreen(id: widget.id)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              AspectRatio(
                  aspectRatio: 16 / 9,
                  child: Stack(fit: StackFit.expand, children: [Pic(p?.thumb ?? ''), Center(child: gone ? Icon(Icons.videocam_off_rounded, color: C.mute) : p == null ? const Rewinding(size: 24) : const Icon(Icons.play_circle_fill_rounded, size: 44, color: Colors.white))])),
              Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(gone ? L('لم يعد هذا المقطع متاحًا', 'This clip is no longer available') : p == null ? '…' : p.title.isEmpty ? iso(p.game) : tidy(p.title), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13.5, w: 600)),
                    if (p != null) Text('${iso(p.user.name)}${p.game.isEmpty ? '' : ' · ${iso(p.game)}'}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, c: C.text2)),
                  ])),
            ])));
  }
}

/// One of my own posted clips.
Future<Post?> pickMyPost() => sheet<Post>(
    (c) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 10), child: Text(L('اختر مقطعًا', 'Pick a clip'), style: ts(18, w: 700))),
          Expanded(
              child: Loader<List<Post>>(
                  load: () async => Post.list((await Api.get('/api/s/u/${Uri.encodeComponent(app.me?.handle ?? '')}'))['posts']),
                  builder: (_, l, _) => l.isEmpty
                      ? Empty(icon: Icons.movie_rounded, title: L('لم تنشر مقاطع بعد', 'You haven’t posted clips yet'))
                      : GridView.builder(
                          padding: const EdgeInsets.all(12),
                          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 260, mainAxisSpacing: 14, crossAxisSpacing: 10, mainAxisExtent: 158),
                          itemCount: l.length,
                          itemBuilder: (_, i) => PostThumb(l[i], onTap: () => Navigator.pop(c, l[i]))))),
        ]),
    tall: true);

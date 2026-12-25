import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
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

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final c = app.cached('dm');
    if (c != null) _l = jList(c['chats']);
    unawaited(_load());
    _t = Timer.periodic(const Duration(seconds: 12), (_) {
      if (!app.paused) unawaited(_load());
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _t?.cancel();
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
              if ((_l?.length ?? 0) > 6) Padding(padding: const EdgeInsets.fromLTRB(16, 4, 16, 8), child: TextField(decoration: InputDecoration(prefixIcon: const Icon(Icons.search_rounded, color: C.mute), hintText: L('ابحث في المحادثات…', 'Find a chat…')), onChanged: (v) => setState(() => _q = v.trim().toLowerCase()))),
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
                  Expanded(child: Text('${last['mine'] == true ? L('أنت: ', 'You: ') : ''}$b', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13.5, w: un > 0 ? 600 : 400, c: un > 0 ? C.text : C.mute))),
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
              decoration: InputDecoration(prefixIcon: const Icon(Icons.search_rounded, color: C.mute), hintText: L('ابحث عن لاعب…', 'Find a player…')),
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
  final _c = TextEditingController();

  String get _path => '/api/s/dm/${Uri.encodeComponent(widget.user.handle)}';

  @override
  void initState() {
    super.initState();
    unawaited(_load());
    _t = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!app.paused && _m != null) unawaited(_pull());
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    _c.dispose();
    super.dispose();
  }

  void _state(J r) {
    _u = User(Map<String, dynamic>.from(r['user'] as Map));
    _can = r['can'] == true;
    _why = '${r['why'] ?? ''}';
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
      final r = await Api.get(_path, query: {'after': last});
      if (!mounted) return;
      final have = {for (final x in _m!) x['id']}, n = [for (final x in jList(r['msgs'])) if (!have.contains(x['id'])) x];
      if (n.isNotEmpty || _can != (r['can'] == true)) {
        setState(() {
          _state(r);
          _m!.addAll(n);
        });
      }
    } catch (_) {}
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
    final tmp = <String, dynamic>{'id': 'tmp${DateTime.now().microsecondsSinceEpoch}', 'body': b, 'created': DateTime.now().millisecondsSinceEpoch, 'mine': true, 'wait': true};
    if (text == null) _c.clear();
    app.tick();
    setState(() => (_m ??= []).add(tmp));
    try {
      final r = await Api.post(_path, {'body': b});
      final i = _m!.indexOf(tmp), msg = Map<String, dynamic>.from(r['msg'] as Map);
      if (i >= 0) _m!.any((x) => x['id'] == msg['id']) ? _m!.removeAt(i) : _m![i] = msg;
    } catch (e) {
      _m!.remove(tmp);
      if (text == null) _c.text = b;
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
            title: PressInk(onTap: () => push<void>(ProfileScreen(handle: _u.handle)), child: Row(children: [Avatar(_u, size: 38), const SizedBox(width: 10), Flexible(child: NameText(_u, size: 16, weight: 700))])),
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
                                  reverse: true,
                                  padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
                                  itemCount: m.length,
                                  itemBuilder: (_, i) {
                                    final k = m.length - 1 - i, x = m[k], t = (x['created'] as num).toInt(), pt = k == 0 ? 0 : (m[k - 1]['created'] as num).toInt();
                                    final nd = k == 0 || day(t) != day(pt);
                                    return Column(children: [
                                      if (nd) Padding(padding: const EdgeInsets.symmetric(vertical: 12), child: Text(day(t), style: ts(12, w: 500, c: C.mute))),
                                      _Bubble(x, tail: k == m.length - 1 || m[k + 1]['mine'] != x['mine'], last: k == m.length - 1),
                                    ]);
                                  }))),
          if (!_can)
            Container(width: double.infinity, padding: const EdgeInsets.fromLTRB(20, 14, 20, 22), color: C.card, child: Text(friendly(ApiError(_why, 403)), textAlign: TextAlign.center, style: ts(13.5, c: C.text2)))
          else
            Container(
                padding: EdgeInsets.fromLTRB(10, 8, 8, 8 + MediaQuery.paddingOf(context).bottom),
                decoration: const BoxDecoration(border: Border(top: BorderSide(color: C.line))),
                child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  RoundBtn(Icons.movie_rounded, color: C.text2, size: 46, tip: L('أرسل مقطعًا', 'Send a clip'), onTap: () async {
                    final p = await pickMyPost();
                    if (p != null) await _send(p.link);
                  }),
                  Expanded(child: TextField(controller: _c, minLines: 1, maxLines: 5, maxLength: 1000, buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: L('اكتب رسالة…', 'Write a message…')))),
                  const SizedBox(width: 6),
                  RoundBtn(Icons.send_rounded, size: 46, bg: _c.text.trim().isEmpty ? C.card2 : C.a, color: _c.text.trim().isEmpty ? C.mute : C.onA, tip: L('إرسال', 'Send'), onTap: _send),
                ])),
        ]));
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble(this.x, {required this.tail, required this.last});
  final J x;
  final bool tail, last;
  @override
  Widget build(BuildContext context) {
    final mine = x['mine'] == true, body = '${x['body']}', clip = RegExp(r'^https?://[^\s/]+/p/([A-Za-z0-9]+)$').firstMatch(body);
    const r = Radius.circular(18), s = Radius.circular(5);
    return Align(
        alignment: mine ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
        child: GestureDetector(
            onLongPress: () => copy(body),
            child: Padding(
                padding: EdgeInsets.only(bottom: tail ? 9 : 3),
                child: Column(crossAxisAlignment: mine ? CrossAxisAlignment.end : CrossAxisAlignment.start, children: [
                  Container(
                      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .76),
                      clipBehavior: Clip.antiAlias,
                      padding: clip != null ? EdgeInsets.zero : const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                      decoration: BoxDecoration(color: mine ? Color.alphaBlend(C.a.withValues(alpha: .3), C.card) : C.card2, borderRadius: BorderRadiusDirectional.only(topStart: r, topEnd: r, bottomStart: !mine && tail ? s : r, bottomEnd: mine && tail ? s : r)),
                      child: clip != null ? _ClipCard(clip[1]!) : Rich(body, style: ts(14.5, h: 1.5))),
                  if (tail) Padding(padding: const EdgeInsets.fromLTRB(4, 3, 4, 0), child: Text('${hm((x['created'] as num).toInt())}${x['wait'] == true ? ' …' : mine && last && x['seen'] == true ? L(' · شوهدت', ' · Seen') : ''}', style: ts(11, c: C.mute))),
                ]))));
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
                  child: Stack(fit: StackFit.expand, children: [Pic(p?.thumb ?? ''), Center(child: gone ? const Icon(Icons.videocam_off_rounded, color: C.mute) : p == null ? const Rewinding(size: 24) : const Icon(Icons.play_circle_fill_rounded, size: 44, color: Colors.white))])),
              Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(gone ? L('لم يعد هذا المقطع متاحًا', 'This clip is no longer available') : p?.title ?? '…', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13.5, w: 600)),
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

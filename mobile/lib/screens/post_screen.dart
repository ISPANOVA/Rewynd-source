import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:video_player/video_player.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../core/share.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/rich.dart';
import '../ui/theme.dart';
import '../ui/video.dart';
import 'auth.dart';
import 'lists.dart';
import 'profile.dart';

/// Opens one clip by its id (a link, a notification, a message), then more clips below it.
class PostScreen extends StatelessWidget {
  const PostScreen({super.key, required this.id, this.comments = false});
  final String id;
  final bool comments;
  @override
  Widget build(BuildContext context) => Scaffold(
      backgroundColor: Colors.black,
      body: Stack(children: [
        Loader<Post>(
            load: () async => Post.of((await Api.get('/api/s/posts/$id'))['post']),
            builder: (_, p, _) => ReelsScreen(posts: [p], start: 0, openComments: comments, more: (last) async => Post.list((await Api.get('/api/s/feed', query: {'before': last.created}))['posts']))),
        PositionedDirectional(top: 0, start: 6, child: SafeArea(child: BackButton(color: Colors.white, onPressed: () => Navigator.maybePop(context)))),
      ]));
}

/// Clips one after another on the whole screen.
class ReelsScreen extends StatefulWidget {
  const ReelsScreen({super.key, required this.posts, this.start = 0, this.more, this.openComments = false, this.at = Duration.zero, this.embedded = false, this.active = true});
  final List<Post> posts;
  final int start;
  final Duration at;
  final Future<List<Post>> Function(Post last)? more;
  final bool openComments, embedded, active;
  @override
  State<ReelsScreen> createState() => _ReelsScreenState();
}

class _ReelsScreenState extends State<ReelsScreen> with WidgetsBindingObserver {
  late final List<Post> _list = [...widget.posts];
  late int _i = widget.start;
  late final _pc = PageController(initialPage: widget.start);
  bool _loading = false, _end = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(WakelockPlus.enable());
    if (_i >= _list.length - 3) unawaited(_more());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(WakelockPlus.disable());
    _pc.dispose();
    super.dispose();
  }

  Future<void> _more() async {
    if (_loading || _end || widget.more == null || _list.isEmpty) return;
    _loading = true;
    try {
      final have = {for (final p in _list) p.id};
      final n = (await widget.more!(_list.last)).where((p) => !have.contains(p.id)).toList();
      if (n.isEmpty) _end = true;
      if (mounted && n.isNotEmpty) setState(() => _list.addAll(n));
    } catch (_) {}
    _loading = false;
  }

  void _gone(Post p) {
    if (_list.length <= 1) {
      if (!widget.embedded) Navigator.maybePop(context);
      return;
    }
    setState(() {
      _list.remove(p);
      _i = _i.clamp(0, _list.length - 1);
    });
  }

  @override
  Widget build(BuildContext context) => AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
          backgroundColor: Colors.black,
          body: Stack(children: [
            PageView.builder(
                controller: _pc,
                scrollDirection: Axis.vertical,
                allowImplicitScrolling: true,
                onPageChanged: (i) {
                  app.tick();
                  setState(() => _i = i);
                  if (i >= _list.length - 3) unawaited(_more());
                },
                itemCount: _list.length,
                itemBuilder: (_, i) => ReelPage(
                    key: ValueKey(_list[i].id), p: _list[i], active: i == _i && widget.active, near: (i - _i).abs() <= 1, at: i == widget.start ? widget.at : Duration.zero, openComments: widget.openComments && i == widget.start, onGone: () => _gone(_list[i]), embedded: widget.embedded)),
            if (!widget.embedded)
              PositionedDirectional(
                  top: 0, start: 6, child: SafeArea(child: IconButton(tooltip: L('رجوع', 'Back'), icon: const Icon(Icons.arrow_back_rounded, color: Colors.white, shadows: [Shadow(blurRadius: 8)]), onPressed: () => Navigator.maybePop(context)))),
          ])));
}

bool _viewerMuted = false;

class ReelPage extends StatefulWidget {
  const ReelPage({super.key, required this.p, required this.active, required this.near, this.at = Duration.zero, this.openComments = false, this.onGone, this.embedded = false});
  final Post p;
  final bool active, near, openComments, embedded;
  final Duration at;
  final VoidCallback? onGone;
  @override
  State<ReelPage> createState() => _ReelPageState();
}

class _ReelPageState extends State<ReelPage> with WidgetsBindingObserver {
  VideoPlayerController? _v;
  Timer? _seen;
  bool _open = false, _was = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _sync();
    if (widget.openComments) WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(openComments(widget.p, onTime: _jump)));
  }

  @override
  void didUpdateWidget(ReelPage o) {
    super.didUpdateWidget(o);
    if (o.active != widget.active || o.near != widget.near) _sync();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.paused || s == AppLifecycleState.hidden) {
      _was = _v?.value.isPlaying ?? false;
      unawaited(_v?.pause());
    } else if (s == AppLifecycleState.resumed && _was && widget.active) {
      unawaited(_v?.play());
    }
  }

  void _sync() {
    if (!widget.near) {
      unawaited(_v?.dispose());
      _v = null;
      return;
    }
    if (_v == null) {
      if (!widget.active && app.dataSaver) return; // data saver: nothing loads before you reach it
      unawaited(_start());
    } else if (widget.active) {
      _play();
    } else {
      _seen?.cancel();
      unawaited(_v!.pause());
      unawaited(_v!.seekTo(Duration.zero));
    }
  }

  Future<void> _start() async {
    if (widget.p.video.isEmpty) return;
    final v = _v = netVideo(widget.p.video);
    try {
      await v.initialize();
      if (_v != v || !mounted) return;
      await v.setLooping(app.loop);
      if (widget.at > Duration.zero) await v.seekTo(widget.at);
      if (mounted) setState(() {});
      if (widget.active) _play();
    } catch (_) {
      if (mounted) setState(() {});
    }
  }

  void _play() {
    final v = _v;
    if (v == null || !v.value.isInitialized) return;
    unawaited(v.setVolume(_viewerMuted ? 0 : 1));
    unawaited(v.play());
    _seen?.cancel();
    _seen = Timer(const Duration(seconds: 2), () => unawaited(widget.p.view()));
  }

  void _jump(int s) {
    unawaited(_v?.seekTo(Duration(seconds: s)));
    unawaited(_v?.play());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _seen?.cancel();
    unawaited(_v?.dispose());
    super.dispose();
  }

  Future<void> _go(Widget w) async {
    final play = _v?.value.isPlaying ?? false;
    unawaited(_v?.pause());
    await push<void>(w);
    if (mounted && play && widget.active) unawaited(_v?.play());
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.p, pad = MediaQuery.paddingOf(context), bottom = widget.embedded ? 10.0 : pad.bottom + 10;
    const sh = [Shadow(blurRadius: 10, color: Colors.black87), Shadow(blurRadius: 2, color: Colors.black54)];
    return ListenableBuilder(
        listenable: p,
        builder: (context, _) => Stack(fit: StackFit.expand, children: [
              const ColoredBox(color: Colors.black),
              if (p.thumb.isNotEmpty) RepaintBoundary(child: ImageFiltered(imageFilter: ui.ImageFilter.blur(sigmaX: 26, sigmaY: 26), child: Opacity(opacity: .38, child: Pic(p.thumb, cacheW: 90, fallback: const SizedBox.shrink())))),
              if (_v != null)
                Player(
                    controller: _v!,
                    poster: p.thumb,
                    cover: p.ratio < .66,
                    barBottom: widget.embedded ? 0 : pad.bottom,
                    onLike: () {
                      if (needAccount() && !p.liked) unawaited(attempt(() => p.like(true)));
                    })
              else
                Pic(p.thumb, fit: BoxFit.contain, fallback: const SizedBox.shrink()),
              const Positioned(left: 0, right: 0, bottom: 0, height: 300, child: IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Colors.transparent, Colors.black87]))))),
              // the buttons
              PositionedDirectional(
                  end: 8,
                  bottom: bottom + 26,
                  child: Column(children: [
                    if (!p.tall && _v != null && _v!.value.isInitialized) _side(Icons.screen_rotation_rounded, '', () => push<void>(FullscreenClip(_v!, title: p.title)), tip: L('ملء الشاشة', 'Full screen')),
                    _side(p.liked ? Icons.favorite_rounded : Icons.favorite_rounded, nf(p.likes), () {
                      if (!needAccount()) return;
                      app.bump();
                      unawaited(attempt(p.like));
                    }, c: p.liked ? C.a : Colors.white, tip: L('إعجاب', 'Like')),
                    _side(Icons.mode_comment_rounded, nf(p.comments), () => openComments(p, onTime: _jump), tip: L('التعليقات', 'Comments')),
                    GestureDetector(
                        onTap: () => reactPick(p),
                        child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
                            child: Column(children: [
                              if (p.rx.isEmpty) Icon(Icons.add_reaction_rounded, size: 29, color: Colors.white, shadows: sh, semanticLabel: L('تفاعل', 'React')) else Text(reactEmoji[(p.rx.entries.toList()..sort((a, b) => b.value - a.value)).first.key] ?? '🔥', style: const TextStyle(fontSize: 25, height: 1.2)),
                              if (p.rx.isNotEmpty) Text(nf(p.rx.values.fold(0, (a, b) => a + b)), style: ts(12, w: 600, c: p.myRx.isEmpty ? Colors.white : C.a).copyWith(shadows: sh)),
                            ]))),
                    _side(Icons.bookmark_rounded, '', () {
                      if (!needAccount()) return;
                      app.tick();
                      unawaited(attempt(p.save));
                    }, c: p.saved ? C.gold : Colors.white, tip: L('حفظ', 'Save')),
                    _side(Icons.ios_share_rounded, '', () => shareSheet(p), tip: L('مشاركة', 'Share')),
                    _side(Icons.more_horiz_rounded, '', () => postMenu(p, onGone: widget.onGone), tip: L('المزيد', 'More')),
                  ])),
              // who and what
              PositionedDirectional(
                  start: 14,
                  end: 74,
                  bottom: bottom + 26,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Avatar(p.user, size: 40, onTap: () => _go(ProfileScreen(handle: p.user.handle))),
                      const SizedBox(width: 10),
                      Flexible(
                          child: GestureDetector(
                              onTap: () => _go(ProfileScreen(handle: p.user.handle)),
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameText(p.user, size: 15, weight: 700, color: Colors.white), Text('${iso('@${p.user.handle}')} · ${iso(ago(p.created))}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, c: Colors.white70))]))),
                    ]),
                    if (p.replyId.isNotEmpty)
                      Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: GestureDetector(onTap: () => _go(PostScreen(id: p.replyId)), child: Row(children: [const Icon(Icons.reply_rounded, size: 16, color: Colors.white70), const SizedBox(width: 5), Text(L('ردًّا على @${p.replyHandle}', 'Reply to @${p.replyHandle}'), style: ts(12.5, w: 600, c: Colors.white70))]))),
                    if (p.title.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 9), child: GestureDetector(onTap: () => setState(() => _open = !_open), child: Rich(p.title, maxLines: _open ? null : 2, style: ts(14.5, w: 500, c: Colors.white, h: 1.5)))),
                    const SizedBox(height: 9),
                    Row(children: [
                      if (p.game.isNotEmpty) Flexible(child: GameChip(p.game, dark: true)),
                      if (p.game.isNotEmpty) const SizedBox(width: 8),
                      const Icon(Icons.visibility_rounded, size: 15, color: Colors.white70),
                      const SizedBox(width: 4),
                      Text(nf(p.views), style: ts(12.5, w: 600, c: Colors.white70)),
                      if (p.replies > 0) ...[
                        const SizedBox(width: 10),
                        GestureDetector(
                            onTap: () => _go(RepliesScreen(p)), child: Row(children: [const Icon(Icons.movie_filter_rounded, size: 15, color: Colors.white70), const SizedBox(width: 4), Text(L(arN(p.replies, 'رد بمقطع', 'ردّان بمقطع', 'ردود بمقاطع', 'ردًّا بمقطع'), p.replies == 1 ? '1 clip reply' : '${p.replies} clip replies'), style: ts(12.5, w: 600, c: Colors.white70))]))
                      ],
                    ]),
                  ])),
              PositionedDirectional(
                  top: 0,
                  end: 6,
                  child: SafeArea(
                      child: IconButton(
                          tooltip: L('الصوت', 'Sound'),
                          icon: Icon(_viewerMuted ? Icons.volume_off_rounded : Icons.volume_up_rounded, color: Colors.white, shadows: sh),
                          onPressed: () {
                            setState(() => _viewerMuted = !_viewerMuted);
                            unawaited(_v?.setVolume(_viewerMuted ? 0 : 1));
                          }))),
            ]));
  }

  Widget _side(IconData i, String t, VoidCallback f, {Color c = Colors.white, required String tip}) => Semantics(
      button: true,
      label: '$tip $t',
      child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: f,
          child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
              child: Column(children: [
                Icon(i, size: 30, color: c, shadows: const [Shadow(blurRadius: 10, color: Colors.black87)]),
                if (t.isNotEmpty) Text(t, style: ts(12, w: 600, c: Colors.white).copyWith(shadows: const [Shadow(blurRadius: 8)])),
              ]))));
}

// ---------------- comments ----------------
Future<void> openComments(Post p, {void Function(int)? onTime}) async => sheet<void>((_) => _Comments(p, onTime: onTime), tall: true);

class _Comments extends StatefulWidget {
  const _Comments(this.p, {this.onTime});
  final Post p;
  final void Function(int)? onTime;
  @override
  State<_Comments> createState() => _CommentsState();
}

class _CommentsState extends State<_Comments> {
  List<Comment>? _list;
  Object? _err;
  bool _canPin = false, _busy = false, _new = false;
  Comment? _to;
  final _t = TextEditingController();
  final _f = FocusNode();
  final Set<String> _openThreads = {};

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _t.dispose();
    _f.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final r = await Api.get('/api/s/posts/${widget.p.id}');
      Post.of(r['post']).touch();
      if (!mounted) return;
      setState(() {
        _canPin = r['canPin'] == true;
        _list = [for (final c in jList(r['comments'])) Comment(c)];
        _err = null;
      });
    } catch (e) {
      if (mounted) setState(() => _err = e);
    }
  }

  Future<void> _send() async {
    final b = _t.text.trim();
    if (b.isEmpty || _busy) return;
    if (!needAccount()) return;
    setState(() => _busy = true);
    await attempt(() async {
      final r = await Api.post('/api/s/posts/${widget.p.id}/comments', {'body': b, if (_to != null) 'replyTo': _to!.id});
      final c = Comment(Map<String, dynamic>.from(r['comment'] as Map));
      _list = [...?_list, c];
      if (c.replyTo.isNotEmpty) _openThreads.add(c.replyTo);
      _t.clear();
      _to = null;
      widget.p
        ..comments += 1
        ..touch();
    });
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _more(Comment c) async {
    await menu([
      Act(Icons.copy_rounded, L('نسخ', 'Copy'), () => copy(c.body)),
      if (_canPin && c.replyTo.isEmpty)
        Act(Icons.push_pin_rounded, c.pinned ? L('إلغاء التثبيت', 'Unpin') : L('تثبيت في الأعلى', 'Pin to the top'), () => attempt(() async {
              c.pinned ? await Api.del('/api/s/posts/${widget.p.id}/pin') : await Api.put('/api/s/posts/${widget.p.id}/pin', {'cid': c.id});
              final on = !c.pinned;
              for (final x in _list!) {
                x.pinned = false;
              }
              c.pinned = on;
              if (mounted) setState(() {});
            })),
      if (!c.mine) Act(Icons.flag_rounded, L('الإبلاغ عن التعليق', 'Report this comment'), () => report('comment', c.id), danger: true),
      if (c.canDelete)
        Act(Icons.delete_outline_rounded, L('حذف', 'Delete'), () => attempt(() async {
              final r = await Api.del('/api/s/comments/${c.id}');
              _list!.removeWhere((x) => x.id == c.id || x.replyTo == c.id);
              widget.p
                ..comments = (widget.p.comments - ((r['removed'] as num?)?.toInt() ?? 1)).clamp(0, 1 << 31)
                ..touch();
              if (mounted) setState(() {});
            }), danger: true),
    ]);
  }

  Widget _one(Comment c, {bool kid = false}) => InkWell(
      onLongPress: () => _more(c),
      child: Padding(
          padding: EdgeInsetsDirectional.fromSTEB(kid ? 62 : 16, 8, 8, 8),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Avatar(c.user, size: kid ? 28 : 36, onTap: () => push<void>(ProfileScreen(handle: c.user.handle))),
            const SizedBox(width: 10),
            Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Flexible(child: NameText(c.user, size: 13)),
                const SizedBox(width: 6),
                Text(ago(c.created), style: ts(11.5, c: C.mute)),
                if (c.pinned) ...[const SizedBox(width: 6), Icon(Icons.push_pin_rounded, size: 13, color: C.a)],
              ]),
              const SizedBox(height: 2),
              Rich(c.body,
                  style: ts(14, h: 1.5),
                  onTime: widget.onTime == null
                      ? null
                      : (s) {
                          Navigator.pop(context);
                          widget.onTime!(s);
                        }),
              GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () {
                    setState(() => _to = c);
                    if (kid) _t.text = '@${c.user.handle} ';
                    _f.requestFocus();
                  },
                  child: Padding(padding: const EdgeInsets.only(top: 5, bottom: 2), child: Text(L('رد', 'Reply'), style: ts(12.5, w: 600, c: C.mute)))),
            ])),
            RoundBtn(Icons.more_horiz_rounded, size: 34, color: C.mute, tip: L('المزيد', 'More'), onTap: () => _more(c)),
          ])));

  @override
  Widget build(BuildContext context) {
    final l = _list;
    var top = [for (final c in l ?? <Comment>[]) if (c.replyTo.isEmpty) c];
    if (_new) top = top.reversed.toList();
    top.sort((a, b) => a.pinned == b.pinned ? 0 : (a.pinned ? -1 : 1));
    return Column(children: [
      Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 12, 6),
          child: Row(children: [
            Expanded(child: Text(L('التعليقات', 'Comments') + (l == null || l.isEmpty ? '' : '  ${l.length}'), style: ts(17, w: 700))),
            if ((l?.length ?? 0) > 3) TextButton.icon(onPressed: () => setState(() => _new = !_new), icon: const Icon(Icons.swap_vert_rounded, size: 18, color: C.text2), label: Text(_new ? L('الأحدث أولًا', 'Newest first') : L('الأقدم أولًا', 'Oldest first'), style: ts(12.5, w: 600, c: C.text2))),
          ])),
      const Divider(height: 1, color: C.line),
      Expanded(
          child: _err != null
              ? Failed(_err!, () {
                  setState(() => _err = null);
                  unawaited(_load());
                })
              : l == null
                  ? const Rewinding()
                  : l.isEmpty
                      ? Empty(icon: Icons.mode_comment_outlined, title: L('لا توجد تعليقات بعد', 'No comments yet'), sub: L('كن أول من يعلّق.', 'Be the first.'))
                      : ListView(padding: const EdgeInsets.symmetric(vertical: 8), children: [
                          for (final c in top) ...[
                            _one(c),
                            ...() {
                              final kids = [for (final k in l) if (k.replyTo == c.id) k];
                              if (kids.isEmpty) return const <Widget>[];
                              if (kids.length > 2 && !_openThreads.contains(c.id)) {
                                return [
                                  _one(kids.first, kid: true),
                                  InkWell(
                                      onTap: () => setState(() => _openThreads.add(c.id)),
                                      child: Padding(padding: const EdgeInsetsDirectional.fromSTEB(62, 6, 16, 10), child: Text(L('عرض ${arN(kids.length - 1, 'رد آخر', 'ردين آخرين', 'ردود أخرى', 'ردًّا آخر')}', 'Show ${kids.length - 1} more replies'), style: ts(12.5, w: 600, c: C.a))))
                                ];
                              }
                              return [for (final k in kids) _one(k, kid: true)];
                            }()
                          ]
                        ])),
      Container(
          padding: const EdgeInsets.fromLTRB(12, 8, 8, 10),
          decoration: const BoxDecoration(border: Border(top: BorderSide(color: C.line))),
          child: Column(children: [
            if (_to != null)
              Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(children: [Icon(Icons.reply_rounded, size: 17, color: C.a), const SizedBox(width: 6), Expanded(child: Text(L('رد على ${_to!.user.name}', 'Replying to ${_to!.user.name}'), style: ts(12.5, c: C.text2))), RoundBtn(Icons.close_rounded, size: 30, color: C.mute, onTap: () => setState(() => _to = null))])),
            SizedBox(
                height: 36,
                child: ListView(scrollDirection: Axis.horizontal, children: [
                  for (final e in ['🔥', '😂', '😮', '💀', '👏', '❤️', '🎯', '🐐', '😭', '🤝', 'GG'])
                    InkWell(
                        borderRadius: BorderRadius.circular(10),
                        onTap: () {
                          final s = _t.selection, x = _t.text, at = s.isValid ? s.start : x.length;
                          _t.value = TextEditingValue(text: x.replaceRange(at, s.isValid ? s.end : at, e), selection: TextSelection.collapsed(offset: at + e.length));
                          setState(() {});
                        },
                        child: Padding(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 2), child: Text(e, style: const TextStyle(fontSize: 20, height: 1.4, color: C.text2))))
                ])),
            const SizedBox(height: 6),
            Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Expanded(child: TextField(controller: _t, focusNode: _f, minLines: 1, maxLines: 4, maxLength: 500, buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null, onChanged: (_) => setState(() {}), textInputAction: TextInputAction.newline, decoration: InputDecoration(hintText: app.signedIn ? L('اكتب تعليقًا…', 'Write a comment…') : L('سجّل الدخول لتعلّق', 'Sign in to comment')), onTap: () => needAccount())),
              const SizedBox(width: 6),
              RoundBtn(_busy ? Icons.more_horiz_rounded : Icons.send_rounded, size: 46, bg: _t.text.trim().isEmpty ? C.card2 : C.a, color: _t.text.trim().isEmpty ? C.mute : C.onA, tip: L('إرسال', 'Send'), onTap: _send),
            ]),
          ])),
    ]);
  }
}

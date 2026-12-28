import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/physics.dart';
import 'package:flutter/services.dart';
import 'package:video_player/video_player.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/glow.dart';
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
  late int _i = widget.start, _near = widget.start;
  late final _pc = PageController(initialPage: widget.start);
  bool _loading = false, _end = false;

  /// The comments are open. Its own switch: opening them redraws one clip, not the whole list.
  final _talk = ValueNotifier(false);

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
    _talk.dispose();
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
      _i = _near = _i.clamp(0, _list.length - 1);
    });
  }

  /// The page came to rest: only now are the clips next to it opened (and the far ones closed), so a swipe never waits for that.
  bool _rest(ScrollNotification n) {
    if (n.metrics.axis != Axis.vertical || n.depth != 0) return false;
    if (n is ScrollStartNotification) Bin.moving = true;
    if (n is ScrollEndNotification) {
      Bin.still();
      if (_near != _i && mounted) setState(() => _near = _i);
      if (_i >= _list.length - 3) unawaited(_more());
    }
    return false;
  }

  @override
  Widget build(BuildContext context) => AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: ValueListenableBuilder(
          valueListenable: _talk,
          builder: (_, talk, page) => PopScope(
              canPop: !talk,
              onPopInvokedWithResult: (done, _) {
                if (!done) _talk.value = false;
              },
              child: page!),
          child: Scaffold(
              backgroundColor: Colors.black,
              resizeToAvoidBottomInset: false, // the panel makes room for the keyboard itself, so the clip is never laid out again
              body: Stack(children: [
                NotificationListener<ScrollNotification>(
                    onNotification: _rest,
                    child: PageView.builder(
                        controller: _pc,
                        scrollDirection: Axis.vertical,
                        allowImplicitScrolling: true,
                        physics: const _Snap(),
                        onPageChanged: (i) {
                          app.tick();
                          setState(() => _i = i);
                        },
                        itemCount: _list.length,
                        itemBuilder: (_, i) => ReelPage(
                            key: ValueKey(_list[i].id),
                            p: _list[i],
                            active: i == _i && widget.active,
                            near: (i - _near).abs() <= 1 || i == _i,
                            at: i == widget.start ? widget.at : Duration.zero,
                            talk: _talk,
                            openComments: widget.openComments && i == widget.start,
                            onGone: () => _gone(_list[i]),
                            embedded: widget.embedded))),
                if (!widget.embedded)
                  PositionedDirectional(
                      top: 0,
                      start: 6,
                      child: SafeArea(
                          child: ValueListenableBuilder(
                              valueListenable: _talk,
                              builder: (_, talk, b) => AnimatedOpacity(opacity: talk ? 0 : 1, duration: const Duration(milliseconds: 180), child: IgnorePointer(ignoring: talk, child: b)),
                              child: Press(scale: .82, child: IconButton(tooltip: L('رجوع', 'Back'), icon: const Icon(Icons.arrow_back_rounded, color: Colors.white), onPressed: () => Navigator.maybePop(context)))))),
              ]))));
}

/// A quicker, firmer snap from clip to clip.
class _Snap extends PageScrollPhysics {
  const _Snap({super.parent});
  @override
  _Snap applyTo(ScrollPhysics? ancestor) => _Snap(parent: buildParent(ancestor));
  @override
  SpringDescription get spring => const SpringDescription(mass: 1, stiffness: 320, damping: 36);
}

bool _viewerMuted = false;

class ReelPage extends StatefulWidget {
  const ReelPage({super.key, required this.p, required this.active, required this.near, this.at = Duration.zero, this.openComments = false, this.onGone, this.embedded = false, required this.talk});
  final Post p;
  final bool active, near, openComments, embedded;
  final ValueNotifier<bool> talk;
  final Duration at;
  final VoidCallback? onGone;
  @override
  State<ReelPage> createState() => _ReelPageState();
}

class _ReelPageState extends State<ReelPage> with WidgetsBindingObserver, SingleTickerProviderStateMixin {
  VideoPlayerController? _v;
  Timer? _seen;
  bool _open = false, _was = false, _starting = false, _seek = false;

  /// How far the comments are up: 0 = away, 1 = open. The finger moves it directly; let go, a spring finishes.
  late final _up = AnimationController(vsync: this);
  static const _spring = SpringDescription(mass: 1, stiffness: 300, damping: 34);
  double _range = 400;
  Widget? _panel; // made the first time the comments open, then kept: closing and opening again builds nothing

  void _talked() {
    if (!widget.active) return;
    if (widget.talk.value && _panel == null) {
      setState(() => _panel = RepaintBoundary(child: _Panel(video: () => _v, onDrag: _drag, onDrop: _drop, child: _Comments(widget.p, onTime: _jump, onClose: () => widget.talk.value = false))));
    }
    if (!widget.talk.value) FocusManager.instance.primaryFocus?.unfocus();
    _to(widget.talk.value ? 1 : 0);
  }

  void _to(double x, [double v = 0]) => unawaited(_up.animateWith(SpringSimulation(_spring, _up.value, x, v)..tolerance = const Tolerance(distance: .001, velocity: .01)));

  void _drag(double dy) {
    _up.stop();
    _up.value = (_up.value - dy / _range).clamp(0, 1);
  }

  void _drop(double v) {
    final close = v > 550 || (v > -300 && _up.value < .8);
    if (close && widget.talk.value) {
      FocusManager.instance.primaryFocus?.unfocus();
      _to(0, -v / _range);
      widget.talk.value = false;
    } else {
      _to(1, -v / _range);
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.talk.addListener(_talked);
    _sync();
    if (widget.openComments) {
      // the page slides in first, then the comments come up
      unawaited(Future<void>.delayed(const Duration(milliseconds: 420), () {
        if (mounted && widget.active) widget.talk.value = true;
      }));
    }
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
      Bin.drop(_v);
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
      final v = _v!;
      if (v.value.isInitialized) {
        unawaited(v.pause());
        unawaited(v.seekTo(Duration.zero));
      }
    }
  }

  Future<void> _start() async {
    if (widget.p.video.isEmpty) return;
    // the one on the screen first, its neighbours a moment later
    if (_starting) return;
    _starting = true;
    await Future<void>.delayed(Duration(milliseconds: widget.active ? 0 : 350));
    try {
      final v = await openVideo(widget.p.video, (x) {
        if (!mounted || !widget.near) return false;
        setState(() => _v = x);
        return true;
      });
      _starting = false;
      if (v == null || _v != v || !mounted) {
        if (mounted && widget.near && _v == null) unawaited(_start()); // left and came back meanwhile
        return;
      }
      await v.setLooping(app.loop);
      if (widget.at > Duration.zero) await v.seekTo(widget.at);
      if (mounted) setState(() {});
      if (widget.active) _play();
    } catch (_) {
      _starting = false;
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
    widget.talk.removeListener(_talked);
    _seen?.cancel();
    _up.dispose();
    Bin.drop(_v);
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
    final p = widget.p, pad = MediaQuery.viewPaddingOf(context), bottom = widget.embedded ? 10.0 : pad.bottom + 10;
    final cover = p.ratio < .66;
    final screen = RepaintBoundary(
        child: _v != null
            ? Player(
                controller: _v!,
                poster: p.thumb,
                cover: cover,
                showBar: false,
                hold: _seek,
                onLike: () {
                  if (needAccount() && !p.liked) unawaited(attempt(() => p.like(true)));
                })
            : Pic(p.thumb, cacheW: fullW(context), fit: BoxFit.contain, fallback: const SizedBox.shrink()));
    final words = RepaintBoundary(child: _words(p, bottom));
    // around a clip that does not fill the screen: its own colours, soft
    final back = cover ? const ColoredBox(color: Colors.black) : RepaintBoundary(child: Stack(fit: StackFit.expand, children: [const ColoredBox(color: Color(0xFF0B0B0D)), GlowBack(url: p.thumb), const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [0, .3, .62, 1], colors: [Color(0x66000000), Color(0x1F000000), Color(0x40000000), Color(0x99000000)])))]));
    // With the comments open the clip moves up and stays whole above them; they take the rest of the screen.
    // The clip itself is only moved and scaled (never laid out again), so the video keeps running smoothly under it.
    return LayoutBuilder(builder: (context, box) {
      final h = box.maxHeight, keys = (MediaQuery.viewInsetsOf(context).bottom / 260).clamp(0.0, 1.0);
      final real = cover ? h : (box.maxWidth / p.ratio).clamp(0.0, h); // how tall the picture is on the full screen
      final most = h * (.46 - .18 * keys), small = real.clamp(h * .2, most > h * .2 ? most : h * .2), k = (small / real).clamp(0.0, 1.0);
      _range = h - pad.top - small;
      final lift = p.ratio > 1 ? -h * .085 : 0.0; // a wide clip stands a little higher: its words are under it, not on it
      return AnimatedBuilder(
          animation: _up,
          builder: (context, _) {
            final t = _up.value.clamp(0.0, 1.0), top = pad.top + small;
            return Stack(children: [
              Positioned.fill(child: t > 0 ? Opacity(opacity: 1 - t * .6, child: back) : back),
              Positioned.fill(
                  child: Transform(
                      alignment: Alignment.center,
                      transform: Matrix4.translationValues(0, lift + (pad.top + small / 2 - h / 2 - lift) * t, 0)..scaleByDouble(1 + (k - 1) * t, 1 + (k - 1) * t, 1, 1),
                      child: screen)),
              if (t > 0) // the finger on the clip pulls the comments down too
                Positioned(top: 0, left: 0, right: 0, height: top, child: GestureDetector(behavior: HitTestBehavior.translucent, onVerticalDragUpdate: (d) => _drag(d.delta.dy), onVerticalDragEnd: (d) => _drop(d.primaryVelocity ?? 0))),
              Positioned.fill(child: IgnorePointer(ignoring: t > 0, child: Opacity(opacity: (1 - t * 2.2).clamp(0, 1), child: words))),
              if (_panel != null)
                Positioned(
                    top: top,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    child: Offstage(offstage: t <= 0, child: Transform.translate(offset: Offset(0, (h - top) * (1 - t)), child: _panel))),
            ]);
          });
    });
  }

  Widget _words(Post p, double bottom) => ListenableBuilder(
        listenable: p,
        builder: (context, _) => Stack(fit: StackFit.expand, children: [
              if (p.ratio < 1) const Positioned(left: 0, right: 0, bottom: 0, height: 460, child: IgnorePointer(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [0, .45, 1], colors: [Colors.transparent, Color(0x59000000), Color(0xD9000000)]))))),
              // who and what, then everything to do with it in one row near the thumb (out of the way while the place in the clip is picked)
              Positioned(
                  left: 14,
                  right: 14,
                  bottom: bottom + SeekBar.height - 4,
                  child: _aside(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Avatar(p.user, size: 44, onTap: () => _go(ProfileScreen(handle: p.user.handle))),
                      const SizedBox(width: 11),
                      Expanded(
                          child: Tap(
                              onTap: () => _go(ProfileScreen(handle: p.user.handle)),
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameText(p.user, size: 16, weight: 700, color: Colors.white), Text('${iso('@${p.user.handle}')} · ${iso(ago(p.created))}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, c: Colors.white70))]))),
                      if (!_followed && p.user.id != app.me?.id) ...[const SizedBox(width: 10), _follow(p.user)],
                    ]),
                    if (p.replyId.isNotEmpty)
                      Padding(
                          padding: const EdgeInsets.only(top: 9),
                          child: Tap(onTap: () => _go(PostScreen(id: p.replyId)), child: Row(children: [const Icon(Icons.reply_rounded, size: 16, color: Colors.white70), const SizedBox(width: 5), Text(L('ردًّا على @${p.replyHandle}', 'Reply to @${p.replyHandle}'), style: ts(12.5, w: 600, c: Colors.white70))]))),
                    if (p.title.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 11), child: GestureDetector(onTap: () => setState(() => _open = !_open), child: Rich(p.title, maxLines: _open ? null : 2, style: ts(16.5, w: 600, c: Colors.white, h: 1.45)))),
                    const SizedBox(height: 11),
                    Row(children: [
                      if (p.game.isNotEmpty) ...[Flexible(child: _pill(Icons.sports_esports_rounded, iso(p.game), () => _go(GameScreen(name: p.game)))), const SizedBox(width: 8)],
                      _pill(Icons.visibility_rounded, nf(p.views), null),
                      if (p.replies > 0) ...[const SizedBox(width: 8), _pill(Icons.movie_filter_rounded, L(arN(p.replies, 'رد', 'ردّان', 'ردود', 'ردًّا'), p.replies == 1 ? '1 reply' : '${p.replies} replies'), () => _go(RepliesScreen(p)))],
                    ]),
                    const SizedBox(height: 14),
                    Container(
                        height: 66,
                        decoration: BoxDecoration(color: const Color(0x73000000), borderRadius: BorderRadius.circular(24)),
                        child: Row(children: [
                          _side(Icons.favorite_rounded, nf(p.likes), () {
                            if (!needAccount()) return;
                            app.bump();
                            unawaited(attempt(p.like));
                          }, c: p.liked ? C.sun : Colors.white, tip: L('إعجاب', 'Like')),
                          _side(Icons.mode_comment_rounded, nf(p.comments), () => widget.talk.value = true, tip: L('التعليقات', 'Comments')),
                          _side(Icons.add_reaction_rounded, p.rx.isEmpty ? L('تفاعل', 'React') : nf(p.rx.values.fold(0, (a, b) => a + b)), () => reactPick(p),
                              c: p.myRx.isEmpty ? Colors.white : C.sun,
                              tip: L('تفاعل', 'React'),
                              face: p.rx.isEmpty ? null : reactEmoji[(p.rx.entries.toList()..sort((a, b) => b.value - a.value)).first.key] ?? '🔥'),
                          _side(Icons.bookmark_rounded, p.saved ? L('محفوظ', 'Saved') : L('حفظ', 'Save'), () {
                            if (!needAccount()) return;
                            app.tick();
                            unawaited(attempt(p.save));
                          }, c: p.saved ? C.sun : Colors.white, tip: L('حفظ', 'Save')),
                          _side(Icons.ios_share_rounded, L('إرسال', 'Send'), () => shareSheet(p), tip: L('مشاركة', 'Share')),
                        ])),
                  ]))),
              if (_v != null) Positioned(left: 0, right: 0, bottom: bottom - 10, child: SeekBar(_v!, key: ObjectKey(_v), onDrag: (d) => setState(() => _seek = d))),
              PositionedDirectional(
                  top: 0,
                  end: 4,
                  child: SafeArea(
                      child: _aside(Row(children: [
                    if (!p.tall && _v != null && _v!.value.isInitialized) RoundBtn(Icons.screen_rotation_rounded, size: 46, color: Colors.white, tip: L('ملء الشاشة', 'Full screen'), onTap: () => push<void>(FullscreenClip(_v!, title: p.title))),
                    RoundBtn(_viewerMuted ? Icons.volume_off_rounded : Icons.volume_up_rounded, size: 46, color: Colors.white, tip: L('الصوت', 'Sound'), onTap: () {
                      setState(() => _viewerMuted = !_viewerMuted);
                      unawaited(_v?.setVolume(_viewerMuted ? 0 : 1));
                    }),
                    RoundBtn(Icons.more_horiz_rounded, size: 46, color: Colors.white, tip: L('المزيد', 'More'), onTap: () => postMenu(p, onGone: widget.onGone)),
                  ])))),
            ]));

  /// Followed before this clip was opened: no button. Followed from here: the button stays and says so.
  late final bool _followed = widget.p.user.followed;

  Widget _follow(User u) => Tap(
      scale: .9,
      onTap: () => followToggle(u, () {
            if (mounted) setState(() {});
          }),
      child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 9),
          decoration: BoxDecoration(color: u.followed || u.requested ? Colors.white24 : Colors.white, borderRadius: BorderRadius.circular(22)),
          child: Text(u.followed ? L('تتابعه', 'Following') : u.requested ? L('تم الطلب', 'Requested') : L('متابعة', 'Follow'), style: ts(13, w: 700, c: u.followed || u.requested ? Colors.white : Colors.black, h: 1.25))));

  Widget _pill(IconData i, String t, VoidCallback? f) {
    final w = Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
        decoration: BoxDecoration(color: Colors.white.withValues(alpha: .16), borderRadius: BorderRadius.circular(20)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [Icon(i, size: 15, color: Colors.white), const SizedBox(width: 6), Flexible(child: Text(t, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, w: 600, c: Colors.white, h: 1.25)))]));
    return f == null ? w : Tap(onTap: f, child: w);
  }

  Widget _aside(Widget w) => IgnorePointer(ignoring: _seek, child: AnimatedOpacity(opacity: _seek ? .08 : 1, duration: const Duration(milliseconds: 140), child: w));

  Widget _side(IconData i, String t, VoidCallback f, {Color c = Colors.white, required String tip, String? face}) => Expanded(
      child: Semantics(
          button: true,
          label: '$tip $t',
          excludeSemantics: true,
          onTap: f,
          child: Tap(
              scale: .82,
              onTap: f,
              child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                SizedBox(height: 28, child: Center(child: face != null ? Text(face, style: const TextStyle(fontSize: 22, height: 1.1)) : Pop(on: c != Colors.white, child: Icon(i, size: 26, color: c)))),
                const SizedBox(height: 3),
                Text(t, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, w: 600, c: c == Colors.white ? Colors.white : C.sun, h: 1.2)),
              ]))));
}

// ---------------- comments ----------------
/// The lower part of the screen, under a clip that stays in view. It follows the finger; pulled down, it closes.
class _Panel extends StatelessWidget {
  const _Panel({required this.child, required this.video, required this.onDrag, required this.onDrop});
  final Widget child;
  final VideoPlayerController? Function() video;
  final void Function(double) onDrag, onDrop;
  @override
  Widget build(BuildContext context) {
    final v = video();
    var pulling = false; // the list is at its top and the finger still goes down
    return GestureDetector(
        behavior: HitTestBehavior.opaque,
        onVerticalDragUpdate: (d) => onDrag(d.delta.dy),
        onVerticalDragEnd: (d) => onDrop(d.primaryVelocity ?? 0),
        child: NotificationListener<ScrollNotification>(
            onNotification: (n) {
              if (n.metrics.axis != Axis.vertical) return false;
              if (n is OverscrollNotification && n.dragDetails != null && n.overscroll < 0) {
                pulling = true;
                onDrag(n.dragDetails!.delta.dy);
              } else if (n is ScrollUpdateNotification && pulling && n.dragDetails != null) {
                onDrag(n.dragDetails!.delta.dy);
              } else if (n is ScrollEndNotification && pulling) {
                pulling = false;
                onDrop(n.dragDetails?.primaryVelocity ?? 0);
              }
              return true; // the list of clips behind must not hear the comments scroll
            },
            child: Material(
                color: C.card,
                clipBehavior: Clip.antiAlias,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                child: Column(children: [
                  if (v != null) RepaintBoundary(child: ThinBar(v)),
                  SizedBox(height: 20, child: Center(child: Container(width: 38, height: 4, decoration: BoxDecoration(color: C.line2, borderRadius: BorderRadius.circular(2))))),
                  Expanded(child: child),
                  Builder(builder: (context) => SizedBox(height: math.max(MediaQuery.viewInsetsOf(context).bottom, MediaQuery.viewPaddingOf(context).bottom))),
                ]))));
  }
}

class _Comments extends StatefulWidget {
  const _Comments(this.p, {this.onTime, this.onClose});
  final Post p;
  final VoidCallback? onClose;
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
      // asked at once, drawn when the panel has come up: the two never fight for the same moment
      final r = (await Future.wait([Api.get('/api/s/posts/${widget.p.id}'), if (_list == null) Future<J>.delayed(const Duration(milliseconds: 330), () => {})])).first;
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

  Widget _one(Comment c, {bool kid = false}) => PressInk(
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
                if (c.pinned) ...[const SizedBox(width: 6), Icon(Icons.push_pin_rounded, size: 13, color: C.ink)],
              ]),
              const SizedBox(height: 2),
              Rich(c.body,
                  style: ts(14, h: 1.5),
                  onTime: widget.onTime == null
                      ? null
                      : (s) {
                          widget.onTime!(s);
                        }),
              Tap(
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
          padding: const EdgeInsetsDirectional.fromSTEB(16, 0, 6, 0),
          child: Row(children: [
            Expanded(child: Text(L('التعليقات', 'Comments') + (l == null || l.isEmpty ? '' : '  ${l.length}'), style: ts(15.5, w: 700))),
            if ((l?.length ?? 0) > 3) TextButton.icon(onPressed: () => setState(() => _new = !_new), icon: Icon(Icons.swap_vert_rounded, size: 18, color: C.text2), label: Text(_new ? L('الأحدث أولًا', 'Newest first') : L('الأقدم أولًا', 'Oldest first'), style: ts(12.5, w: 600, c: C.text2))),
            if (widget.onClose != null) RoundBtn(Icons.close_rounded, size: 44, color: C.text2, tip: L('إغلاق', 'Close'), onTap: widget.onClose),
          ])),
      Divider(height: 1, color: C.line),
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
                      : ListView(physics: const AlwaysScrollableScrollPhysics(parent: ClampingScrollPhysics()), padding: const EdgeInsets.symmetric(vertical: 8), children: [
                          for (final (n, c) in top.indexed) ...[
                            Rise(key: ValueKey(c.id), i: n, child: _one(c)),
                            ...() {
                              final kids = [for (final k in l) if (k.replyTo == c.id) k];
                              if (kids.isEmpty) return const <Widget>[];
                              if (kids.length > 2 && !_openThreads.contains(c.id)) {
                                return [
                                  _one(kids.first, kid: true),
                                  PressInk(
                                      onTap: () => setState(() => _openThreads.add(c.id)),
                                      child: Padding(padding: const EdgeInsetsDirectional.fromSTEB(62, 6, 16, 10), child: Text(L('عرض ${arN(kids.length - 1, 'رد آخر', 'ردين آخرين', 'ردود أخرى', 'ردًّا آخر')}', 'Show ${kids.length - 1} more replies'), style: ts(12.5, w: 600, c: C.a))))
                                ];
                              }
                              return [for (final k in kids) _one(k, kid: true)];
                            }()
                          ]
                        ])),
      Container(
          padding: const EdgeInsets.fromLTRB(12, 6, 8, 8),
          decoration: BoxDecoration(border: Border(top: BorderSide(color: C.line))),
          child: Column(children: [
            if (_to != null)
              Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(children: [Icon(Icons.reply_rounded, size: 17, color: C.ink), const SizedBox(width: 6), Expanded(child: Text(L('رد على ${_to!.user.name}', 'Replying to ${_to!.user.name}'), style: ts(12.5, c: C.text2))), RoundBtn(Icons.close_rounded, size: 30, color: C.mute, onTap: () => setState(() => _to = null))])),
            SizedBox(
                height: 36,
                child: ListView(scrollDirection: Axis.horizontal, children: [
                  for (final e in ['🔥', '😂', '😮', '💀', '👏', '❤️', '🎯', '🐐', '😭', '🤝', 'GG'])
                    PressInk(
                        borderRadius: BorderRadius.circular(10),
                        onTap: () {
                          final s = _t.selection, x = _t.text, at = s.isValid ? s.start : x.length;
                          _t.value = TextEditingValue(text: x.replaceRange(at, s.isValid ? s.end : at, e), selection: TextSelection.collapsed(offset: at + e.length));
                          setState(() {});
                        },
                        child: Padding(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 2), child: Text(e, style: TextStyle(fontSize: 20, height: 1.4, color: C.text2))))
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

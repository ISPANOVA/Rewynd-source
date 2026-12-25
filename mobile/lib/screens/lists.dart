import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/theme.dart';
import 'auth.dart';
import 'post_screen.dart';
import 'profile.dart';

/// A page with a grid of clips that keeps loading as you scroll.
class PagedGrid extends StatefulWidget {
  const PagedGrid({super.key, required this.load, this.head, this.empty, this.showUser = true, this.pageSize = 20});

  /// before = null for the first page
  final Future<List<Post>> Function(Post? last) load;
  final Widget? head;
  final Widget? empty;
  final bool showUser;
  final int pageSize;
  @override
  State<PagedGrid> createState() => _PagedGridState();
}

class _PagedGridState extends State<PagedGrid> {
  List<Post>? _l;
  Object? _e;
  bool _busy = false, _end = false;
  @override
  void initState() {
    super.initState();
    unawaited(_first());
  }

  Future<void> _first() async {
    try {
      final r = await widget.load(null);
      if (mounted) {
        setState(() {
          _l = r;
          _e = null;
          _end = r.length < widget.pageSize;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _e = e);
    }
  }

  Future<List<Post>> _more(Post last) async {
    final have = {for (final p in _l!) p.id};
    final r = (await widget.load(last)).where((p) => !have.contains(p.id)).toList();
    if (r.isEmpty) _end = true;
    if (mounted) setState(() => _l!.addAll(r));
    return r;
  }

  @override
  Widget build(BuildContext context) => NotificationListener<ScrollNotification>(
      onNotification: (n) {
        if (n.metrics.axis == Axis.vertical && n.metrics.extentAfter < 600 && !_busy && !_end && (_l?.isNotEmpty ?? false)) {
          _busy = true;
          unawaited(_more(_l!.last).then((_) {}, onError: (_) {
            _end = true;
          }).whenComplete(() => _busy = false));
        }
        return false;
      },
      child: Pull(
          onRefresh: _first,
          child: CustomScrollView(physics: const AlwaysScrollableScrollPhysics(), slivers: [
            if (widget.head != null) SliverToBoxAdapter(child: widget.head),
            if (_e != null && _l == null)
              SliverToBoxAdapter(child: Failed(_e!, () => unawaited(_first())))
            else if (_l == null)
              const SliverToBoxAdapter(child: Padding(padding: EdgeInsets.all(40), child: Rewinding()))
            else if (_l!.isEmpty)
              SliverToBoxAdapter(child: widget.empty ?? Empty(icon: Icons.movie_rounded, title: L('لا توجد مقاطع بعد', 'No clips yet')))
            else
              PostGrid(_l!, more: _end ? null : _more, showUser: widget.showUser, onGone: (p) => setState(() => _l!.remove(p))),
          ])));
}

class TagScreen extends StatelessWidget {
  const TagScreen({super.key, required this.tag});
  final String tag;
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text('#$tag', textDirection: TextDirection.ltr)),
      body: PagedGrid(pageSize: 30, load: (last) async => Post.list((await Api.get('/api/s/tags/${Uri.encodeComponent(tag)}', query: {if (last != null) 'before': last.created}))['posts']), empty: Empty(icon: Icons.tag_rounded, title: L('لا توجد مقاطع بهذا الهاشتاج بعد', 'No clips with this hashtag yet'))));
}

class SavedScreen extends StatelessWidget {
  const SavedScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('المحفوظات', 'Saved'))),
      body: PagedGrid(pageSize: 40, load: (last) async => Post.list((await Api.get('/api/s/me/saved', query: {if (last != null) 'before': last.savedAt}))['posts']), empty: Empty(icon: Icons.bookmark_border_rounded, title: L('لم تحفظ مقاطع بعد', 'No saved clips yet'), sub: L('اضغط علامة الحفظ على أي مقطع لتجده هنا. لا يراها أحد غيرك.', 'Tap the bookmark on any clip to find it here. Only you can see these.'))));
}

class RepliesScreen extends StatelessWidget {
  const RepliesScreen(this.p, {super.key});
  final Post p;
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('ردود بالمقاطع', 'Clip replies'))),
      body: PagedGrid(pageSize: 999, load: (last) async => last != null ? [] : Post.list((await Api.get('/api/s/posts/${p.id}/replies'))['posts'])));
}

/// A game's own page: its art, numbers, the best clips and everything new.
class GameScreen extends StatelessWidget {
  const GameScreen({super.key, required this.name});
  final String name;
  @override
  Widget build(BuildContext context) => Scaffold(
      body: Loader<J>(
          load: () => Api.get('/api/s/game', query: {'name': name}),
          builder: (context, r, reload) {
            final g = Map<String, dynamic>.from(r['game'] as Map), s = Map<String, dynamic>.from(r['stats'] as Map), top = Post.list(r['top']);
            return PagedGrid(
                load: (last) async => Post.list((await Api.get('/api/s/feed', query: {'game': name, if (last != null) 'before': last.created}))['posts']),
                head: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  SizedBox(
                      height: 270,
                      child: Stack(fit: StackFit.expand, children: [
                        Pic('${g['cover']}'.isNotEmpty ? '${g['cover']}' : '${g['thumb']}', fallback: Container(color: C.card2, child: const Icon(Icons.sports_esports_rounded, size: 60, color: C.mute))),
                        DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [0, .45, 1], colors: [Colors.black54, Colors.transparent, C.bg]))),
                        PositionedDirectional(top: 0, start: 6, child: SafeArea(child: BackButton(color: Colors.white, onPressed: () => Navigator.pop(context)))),
                        PositionedDirectional(bottom: 8, start: 16, end: 16, child: Text(iso('${g['name']}'), style: ts(26, w: 800, h: 1.2), maxLines: 2)),
                      ])),
                  Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: StatefulBuilder(builder: (context, set) {
                        final on = r['following'] == true;
                        return Row(children: [
                          Expanded(
                              child: Text(
                                  L('${clipsN(s['posts'] as num)} · ${arN(s['players'] as num, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا')} · ${arN(s['followers'] as num, 'متابع واحد', 'متابعان', 'متابعين', 'متابعًا')}', '${clipsN(s['posts'] as num)} · ${nf(s['players'] as num)} players · ${nf(s['followers'] as num)} followers'),
                                  style: ts(13, c: C.text2))),
                          Btn(on ? L('تتابعها', 'Following') : L('متابعة', 'Follow'), small: true, kind: on ? 1 : 0, onTap: () async {
                            if (!needAccount()) return;
                            await attempt(() async {
                              final q = {'name': name};
                              final x = on ? await Api.del('/api/s/game/follow', query: q) : await Api.post('/api/s/game/follow', null, q);
                              r['following'] = x['following'];
                              s['followers'] = x['followers'];
                              r['stats'] = s;
                            });
                            set(() {});
                          }),
                        ]);
                      })),
                  if (top.isNotEmpty) ...[
                    Section(r['allTime'] == true ? L('الأفضل', 'The best') : L('أفضل هذا الأسبوع', 'Best this week')),
                    HScroll(top),
                  ],
                  Section(L('الأحدث', 'Newest')),
                ]));
          }));
}

/// A row of clips that scrolls sideways.
class HScroll extends StatelessWidget {
  const HScroll(this.posts, {super.key});
  final List<Post> posts;
  @override
  Widget build(BuildContext context) => SizedBox(
      height: 172,
      child: ListView.separated(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          itemCount: posts.length,
          separatorBuilder: (_, _) => const SizedBox(width: 10),
          itemBuilder: (_, i) => SizedBox(width: 206, child: PostThumb(posts[i], showUser: true, onTap: () => push<void>(ReelsScreen(posts: posts, start: i))))));
}

class PeopleScreen extends StatelessWidget {
  const PeopleScreen({super.key, required this.handle, required this.followers, this.mine = false});
  final String handle;
  final bool followers, mine;
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(followers ? L('المتابعون', 'Followers') : L('يتابعهم', 'Following'))),
      body: Loader<J>(
          load: () => Api.get('/api/s/u/${Uri.encodeComponent(handle)}/${followers ? 'followers' : 'following'}'),
          builder: (_, r, reload) {
            final l = [for (final u in jList(r['users'])) User(u)];
            if (l.isEmpty) return Empty(icon: Icons.group_rounded, title: r['hidden'] == true ? L('هذه القائمة مخفية', 'This list is hidden') : L('لا أحد هنا بعد', 'Nobody here yet'));
            return Pull(
                onRefresh: reload,
                child: ListView(children: [
                  for (final u in l)
                    UserRow(u,
                        onRemove: mine && followers
                            ? () async {
                                if (await ask(L('إزالة ${u.name} من متابعيك؟', 'Remove ${u.name} from your followers?'), sub: L('لن يصله إشعار بذلك.', 'They are not told.'), yes: L('إزالة', 'Remove'), danger: true)) {
                                  if (await attempt(() => Api.del('/api/s/me/followers/${u.id}'))) await reload();
                                }
                              }
                            : null)
                ]));
          }));
}

class UserRow extends StatelessWidget {
  const UserRow(this.u, {super.key, this.onRemove, this.onTap, this.trailing});
  final User u;
  final VoidCallback? onRemove, onTap;
  final Widget? trailing;
  @override
  Widget build(BuildContext context) => InkWell(
      onTap: onTap ?? () => push<void>(ProfileScreen(handle: u.handle)),
      child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
          child: Row(children: [
            Avatar(u, size: 46),
            const SizedBox(width: 12),
            Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              NameText(u, size: 14.5),
              Text('@${u.handle}', maxLines: 1, overflow: TextOverflow.ellipsis, textDirection: TextDirection.ltr, style: ts(12.5, c: C.mute)),
            ])),
            trailing ?? FollowBtn(u),
            if (onRemove != null) RoundBtn(Icons.person_remove_rounded, size: 38, color: C.mute, tip: L('إزالة', 'Remove'), onTap: onRemove),
          ])));
}

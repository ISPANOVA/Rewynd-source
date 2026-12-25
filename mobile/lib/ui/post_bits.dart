import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../core/share.dart';
import '../screens/auth.dart';
import '../screens/lists.dart';
import '../screens/post_screen.dart';
import '../screens/profile.dart';
import 'kit.dart';
import 'rich.dart';
import 'theme.dart';
import 'video.dart';

const Map<String, String> reactEmoji = {'fire': '🔥', 'lol': '😂', 'wow': '😮', 'skull': '💀'};

IconData visIcon(String v) => switch (v) { 'unlisted' => Icons.link_rounded, 'followers' => Icons.group_rounded, 'private' => Icons.lock_rounded, _ => Icons.public_rounded };
String visName(String v) => switch (v) {
      'unlisted' => L('من معه الرابط', 'Anyone with the link'),
      'followers' => L('المتابعون فقط', 'Followers only'),
      'private' => L('أنا فقط', 'Only me'),
      _ => L('الجميع', 'Everyone')
    };

Future<void> reactPick(Post p) async {
  if (!needAccount()) return;
  await sheet<void>((c) => Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
      child: ListenableBuilder(
          listenable: p,
          builder: (_, _) => Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
                for (final e in reactEmoji.entries)
                  GestureDetector(
                      onTap: () {
                        app.bump();
                        unawaited(attempt(() => p.react(e.key)));
                      },
                      child: AnimatedContainer(
                          duration: const Duration(milliseconds: 160),
                          width: 72,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          decoration: BoxDecoration(color: p.myRx.contains(e.key) ? C.a.withValues(alpha: .22) : C.card2, borderRadius: BorderRadius.circular(18), border: Border.all(color: p.myRx.contains(e.key) ? C.a : Colors.transparent)),
                          child: Column(children: [Text(e.value, style: const TextStyle(fontSize: 30, height: 1.25)), const SizedBox(height: 4), Text(nf(p.rx[e.key] ?? 0), style: ts(12, w: 600, c: C.text2))])))
              ]))));
}

Future<void> followToggle(User u, [VoidCallback? after]) async {
  if (!needAccount()) return;
  app.tick();
  final was = u.followed || u.requested;
  if (was && u.followed && !await ask(L('إلغاء متابعة ${u.name}؟', 'Unfollow ${u.name}?'), yes: L('إلغاء المتابعة', 'Unfollow'), danger: true)) return;
  await attempt(() async {
    final r = was ? await Api.del('/api/s/follow/${u.id}') : await Api.post('/api/s/follow/${u.id}');
    u.followed = r['followed'] == true;
    u.requested = r['requested'] == true;
    if (u.j['followers'] != null) u.j['followers'] = r['followers'];
    if (u.requested) toast(L('أُرسل طلب المتابعة', 'Follow request sent'));
  });
  after?.call();
}

class FollowBtn extends StatefulWidget {
  const FollowBtn(this.u, {super.key, this.small = true, this.wide = false, this.onChange});
  final User u;
  final bool small, wide;
  final VoidCallback? onChange;
  @override
  State<FollowBtn> createState() => _FollowBtnState();
}

class _FollowBtnState extends State<FollowBtn> {
  @override
  Widget build(BuildContext context) {
    final u = widget.u;
    if (u.isMe || u.id == app.me?.id) return const SizedBox.shrink();
    return Btn(u.followed ? L('تتابعه', 'Following') : u.requested ? L('تم الطلب', 'Requested') : L('متابعة', 'Follow'),
        small: widget.small,
        wide: widget.wide,
        kind: u.followed || u.requested ? 1 : 0,
        onTap: () => followToggle(u, () {
              if (mounted) setState(() {});
              widget.onChange?.call();
            }));
  }
}

/// Everything else you can do with a clip.
Future<void> postMenu(Post p, {VoidCallback? onGone}) async {
  final mine = p.user.id == app.me?.id;
  await menu([
    if (mine) Act(Icons.visibility_rounded, L('من يرى المقطع', 'Who can see it'), () => pickVis(p), sub: visName(p.vis)),
    if (mine)
      Act(Icons.push_pin_rounded, app.me?.pinned == p.id ? L('إلغاء التثبيت من ملفي', 'Unpin from my profile') : L('تثبيت أعلى ملفي', 'Pin to my profile'),
          () => attempt(() async => app.setMe(Map<String, dynamic>.from((await Api.patch('/api/s/me', {'pinned': app.me?.pinned == p.id ? '' : p.id}))['me'] as Map)), ok: L('تم', 'Done'))),
    if (mine) Act(Icons.download_rounded, L('حفظ الفيديو في الهاتف', 'Save the video to the phone'), () => saveToGallery(p.video, p.id)),
    if (!mine && p.vis == 'public')
      Act(Icons.repeat_rounded, p.reposted ? L('إلغاء إعادة النشر', 'Remove repost') : L('إعادة نشر في ملفي', 'Repost on my profile'), () => repost(p)),
    Act(Icons.link_rounded, L('نسخ الرابط', 'Copy link'), () => copy(p.link, L('تم نسخ الرابط', 'Link copied'))),
    if (!mine)
      Act(Icons.flag_rounded, L('الإبلاغ عن المقطع', 'Report this clip'), () => report('post', p.id), danger: true),
    if (!mine) Act(Icons.block_rounded, L('حظر ${p.user.name}', 'Block ${p.user.name}'), () => blockUser(p.user.id, onDone: onGone), danger: true),
    if (mine)
      Act(Icons.delete_outline_rounded, L('حذف المقطع', 'Delete this clip'), () async {
        if (!await ask(L('حذف هذا المقطع؟', 'Delete this clip?'), sub: L('سيُحذف من Qumrh مع تعليقاته، ولا يمكن استعادته.', 'It is removed from Qumrh with its comments and can’t be brought back.'), yes: L('حذف', 'Delete'), danger: true)) return;
        if (await attempt(() => Api.del('/api/s/posts/${p.id}'), ok: L('حُذف المقطع', 'Clip deleted'))) onGone?.call();
      }, danger: true),
  ]);
}

Future<void> repost(Post p) async {
  if (!needAccount()) return;
  if (p.reposted) {
    await attempt(() async {
      await Api.del('/api/s/posts/${p.id}/repost');
      p
        ..reposted = false
        ..touch();
    }, ok: L('أُزيلت إعادة النشر', 'Repost removed'));
    return;
  }
  final t = await askText(L('إعادة نشر', 'Repost'), sub: L('يظهر المقطع في ملفك باسم صاحبه، مع كلمة منك إن أحببت.', 'The clip shows on your profile under its owner’s name, with a line of yours if you like.'), hint: L('أضف تعليقك (اختياري)', 'Add a line (optional)'), yes: L('نشر', 'Post'), allowEmpty: true);
  if (t == null) return;
  await attempt(() async {
    await Api.post('/api/s/posts/${p.id}/repost', {'body': t});
    p
      ..reposted = true
      ..touch();
  }, ok: L('نُشر في ملفك', 'Posted on your profile'));
}

Future<void> pickVis(Post p) async {
  await menu([
    for (final v in ['public', 'unlisted', 'followers', 'private'])
      Act(p.vis == v ? Icons.check_circle_rounded : visIcon(v), visName(v), () => attempt(() async {
            final r = await Api.patch('/api/s/posts/${p.id}', {'vis': v});
            p
              ..vis = '${r['vis']}'
              ..touch();
            if (r['private'] == true) toast(L('حسابك خاص، لذلك يراه متابعوك فقط.', 'Your account is private, so only your followers see it.'));
          }))
  ], title: L('من يرى المقطع', 'Who can see it'));
}

Future<void> report(String kind, String id) async {
  if (!needAccount()) return;
  final reasons = [
    L('محتوى جنسي أو عُري', 'Sexual content or nudity'),
    L('كراهية أو تنمّر', 'Hate or bullying'),
    L('عنف أو إيذاء', 'Violence or harm'),
    L('احتيال أو رسائل مزعجة', 'Scam or spam'),
    L('ينتحل شخصية أو يسرق محتوى', 'Impersonation or stolen content'),
  ];
  await menu([
    for (final r in reasons) Act(Icons.flag_outlined, r, () => attempt(() => Api.post('/api/s/report', {'kind': kind, 'id': id, 'reason': r}), ok: L('وصل بلاغك إلى الفريق. شكرًا.', 'The team got your report. Thank you.'))),
    Act(Icons.edit_note_rounded, L('سبب آخر…', 'Another reason…'), () async {
      final t = await askText(L('ما المشكلة؟', 'What is wrong?'), max: 300, lines: 3, yes: L('إرسال', 'Send'));
      if (t != null) await attempt(() => Api.post('/api/s/report', {'kind': kind, 'id': id, 'reason': t}), ok: L('وصل بلاغك إلى الفريق. شكرًا.', 'The team got your report. Thank you.'));
    }),
  ], title: L('لماذا تبلّغ؟', 'Why are you reporting this?'));
}

Future<void> blockUser(String id, {VoidCallback? onDone}) async {
  if (!needAccount()) return;
  if (!await ask(L('حظر هذا الحساب؟', 'Block this account?'), sub: L('لن يرى ملفك أو مقاطعك، ولن يستطيع التعليق أو التفاعل أو متابعتك أو مراسلتك.', 'They won’t see your profile or clips, and can’t comment, react, follow or message you.'), yes: L('حظر', 'Block'), danger: true)) return;
  if (await attempt(() => Api.post('/api/s/users/$id/block'), ok: L('تم الحظر', 'Blocked'))) onDone?.call();
}

/// A clip in the home list.
class PostCard extends StatelessWidget {
  const PostCard(this.p, this.feed, {super.key, required this.onOpen, this.onGone});
  final Post p;
  final FeedPlay feed;
  final void Function(Duration at) onOpen;
  final VoidCallback? onGone;
  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: p,
      builder: (context, _) => Padding(
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 22),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Padding(
                padding: const EdgeInsets.fromLTRB(4, 0, 0, 9),
                child: Row(children: [
                  Avatar(p.user, size: 38, onTap: () => push<void>(ProfileScreen(handle: p.user.handle))),
                  const SizedBox(width: 10),
                  Expanded(
                      child: GestureDetector(
                          onTap: () => push<void>(ProfileScreen(handle: p.user.handle)),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            NameText(p.user, size: 14.5),
                            Row(children: [
                              Text(ago(p.created), style: ts(12, c: C.mute)),
                              if (p.vis != 'public') Padding(padding: const EdgeInsetsDirectional.only(start: 5), child: Icon(visIcon(p.vis), size: 13, color: C.mute)),
                              if (p.replyHandle.isNotEmpty) Flexible(child: Text('  ·  ${L('ردًّا على', 'reply to')} @${p.replyHandle}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, c: C.mute))),
                            ]),
                          ]))),
                  RoundBtn(Icons.more_horiz_rounded, size: 40, color: C.mute, tip: L('المزيد', 'More'), onTap: () => postMenu(p, onGone: onGone)),
                ])),
            ClipRRect(borderRadius: BorderRadius.circular(20), child: AspectRatio(aspectRatio: p.tall ? 4 / 5 : p.ratio.clamp(1.2, 2.0), child: InlineClip(p, feed, onOpen: onOpen))),
            Padding(
                padding: const EdgeInsets.fromLTRB(4, 11, 4, 0),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  if (p.title.isNotEmpty) Rich(p.title, style: ts(15.5, w: 600, h: 1.45), maxLines: 3),
                  const SizedBox(height: 7),
                  Row(children: [
                    if (p.game.isNotEmpty) Flexible(child: GameChip(p.game)),
                    if (p.game.isNotEmpty) const SizedBox(width: 10),
                    Text(L('${nf(p.views)} مشاهدة', '${nf(p.views)} views'), style: ts(12.5, c: C.mute)),
                  ]),
                  const SizedBox(height: 6),
                  PostActions(p, onComments: () => openComments(p)),
                ])),
          ])));
}

class GameChip extends StatelessWidget {
  const GameChip(this.name, {super.key, this.dark = false});
  final String name;
  final bool dark;
  @override
  Widget build(BuildContext context) => GestureDetector(
      onTap: () => push<void>(GameScreen(name: name)),
      child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          decoration: BoxDecoration(color: dark ? Colors.black45 : C.card2, borderRadius: BorderRadius.circular(9)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.sports_esports_rounded, size: 15, color: dark ? Colors.white : C.text2),
            const SizedBox(width: 6),
            Flexible(child: Text(iso(name), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, w: 600, c: dark ? Colors.white : C.text2, h: 1.2))),
          ])));
}

class PostActions extends StatelessWidget {
  const PostActions(this.p, {super.key, required this.onComments});
  final Post p;
  final VoidCallback onComments;
  Widget _b(IconData i, String t, VoidCallback f, {Color? c, required String tip}) => Semantics(
      label: '$tip $t',
      button: true,
      child: InkWell(
          onTap: f,
          borderRadius: BorderRadius.circular(12),
          child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 9),
              child: Row(children: [Icon(i, size: 23, color: c ?? C.text2), if (t.isNotEmpty) ...[const SizedBox(width: 6), Text(t, style: ts(13, w: 600, c: c ?? C.text2))]]))));
  @override
  Widget build(BuildContext context) {
    final rx = p.rx.values.fold(0, (a, b) => a + b);
    return Transform.translate(
        offset: Offset(app.ar ? 9 : -9, 0),
        child: Row(children: [
          _b(p.liked ? Icons.favorite_rounded : Icons.favorite_border_rounded, p.likes > 0 ? nf(p.likes) : '', () {
            if (!needAccount()) return;
            app.bump();
            unawaited(attempt(p.like));
          }, c: p.liked ? C.a : null, tip: L('إعجاب', 'Like')),
          _b(Icons.mode_comment_outlined, p.comments > 0 ? nf(p.comments) : '', onComments, tip: L('التعليقات', 'Comments')),
          InkWell(
              onTap: () => reactPick(p),
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 9),
                  child: rx == 0
                      ? Icon(Icons.add_reaction_outlined, size: 22, color: C.text2, semanticLabel: L('تفاعل', 'React'))
                      : Row(children: [
                          Text(p.rx.keys.map((k) => reactEmoji[k] ?? '').join(), style: const TextStyle(fontSize: 15, height: 1.3)),
                          const SizedBox(width: 5),
                          Text(nf(rx), style: ts(13, w: 600, c: p.myRx.isEmpty ? C.text2 : C.a)),
                        ]))),
          const Spacer(),
          _b(p.saved ? Icons.bookmark_rounded : Icons.bookmark_border_rounded, '', () {
            if (!needAccount()) return;
            app.tick();
            unawaited(attempt(p.save));
          }, c: p.saved ? C.gold : null, tip: L('حفظ', 'Save')),
          _b(Icons.ios_share_rounded, '', () => shareSheet(p), tip: L('مشاركة', 'Share')),
        ]));
  }
}

/// A small picture of a clip, for grids.
class PostThumb extends StatelessWidget {
  const PostThumb(this.p, {super.key, required this.onTap, this.pinned = false, this.onLong, this.showUser = false});
  final Post p;
  final VoidCallback onTap;
  final VoidCallback? onLong;
  final bool pinned, showUser;
  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: p,
      builder: (context, _) => GestureDetector(
          onTap: onTap,
          onLongPress: onLong,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            AspectRatio(
                aspectRatio: 16 / 10,
                child: ClipRRect(
                    borderRadius: BorderRadius.circular(14),
                    child: Stack(fit: StackFit.expand, children: [
                      Pic(p.thumb, cacheW: 480, fallback: Container(color: C.card2, child: const Icon(Icons.movie_rounded, color: C.mute))),
                      const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.center, end: Alignment.bottomCenter, colors: [Colors.transparent, Colors.black54]))),
                      PositionedDirectional(
                          bottom: 7,
                          start: 8,
                          child: Row(children: [const Icon(Icons.play_arrow_rounded, size: 15, color: Colors.white), Text(nf(p.views), style: ts(11.5, w: 600, c: Colors.white))])),
                      PositionedDirectional(bottom: 7, end: 8, child: Text(clock(p.dur), style: ts(11.5, w: 600, c: Colors.white))),
                      if (pinned || p.vis != 'public')
                        PositionedDirectional(
                            top: 7,
                            start: 7,
                            child: Container(padding: const EdgeInsets.all(5), decoration: BoxDecoration(color: pinned ? C.a : Colors.black54, borderRadius: BorderRadius.circular(8)), child: Icon(pinned ? Icons.push_pin_rounded : visIcon(p.vis), size: 13, color: pinned ? C.onA : Colors.white))),
                      if (p.created > DateTime.now().millisecondsSinceEpoch)
                        PositionedDirectional(top: 7, end: 7, child: Container(padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4), decoration: BoxDecoration(color: Colors.black54, borderRadius: BorderRadius.circular(8)), child: Row(children: [const Icon(Icons.schedule_rounded, size: 12, color: Colors.white), const SizedBox(width: 4), Text(ago(p.created), style: ts(10.5, w: 600, c: Colors.white))]))),
                    ]))),
            const SizedBox(height: 6),
            Text(p.title.isEmpty ? p.game : p.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, w: 600)),
            Text(showUser ? p.user.name : (p.game.isEmpty ? ago(p.created) : '${iso(p.game)} · ${iso(ago(p.created))}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, c: C.mute)),
          ])));
}

/// Two in a row (more on a tablet).
class PostGrid extends StatelessWidget {
  const PostGrid(this.posts, {super.key, this.pinned = '', this.more, this.onGone, this.showUser = false});
  final List<Post> posts;
  final String pinned;
  final Future<List<Post>> Function(Post last)? more;
  final void Function(Post)? onGone;
  final bool showUser;
  @override
  Widget build(BuildContext context) => SliverPadding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 24),
      sliver: SliverGrid.builder(
          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 260, mainAxisSpacing: 14, crossAxisSpacing: 10, mainAxisExtent: 158),
          itemCount: posts.length,
          itemBuilder: (_, i) => PostThumb(posts[i], showUser: showUser, pinned: posts[i].id == pinned, onTap: () => push<void>(ReelsScreen(posts: posts, start: i, more: more)), onLong: () => postMenu(posts[i], onGone: () => onGone?.call(posts[i])))));
}

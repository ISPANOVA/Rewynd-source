import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/theme.dart';
import 'achievements.dart';
import 'lists.dart';
import 'post_screen.dart';
import 'profile.dart';
import 'support.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});
  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final Map<String, String> _answered = {};

  Future<List<Note>> _load() async {
    final r = await Api.get('/api/s/notes'), out = <Note>[];
    // the same thing on the same clip by many people becomes one line
    for (final j in jList(r['notes'])) {
      final n = Note(j);
      final g = ['like', 'follow', 'react', 'repost'].contains(n.kind) ? out.where((x) => x.kind == n.kind && x.post == n.post && x.created - n.created < 3 * 864e5).firstOrNull : null;
      if (g != null) {
        if (g.user.id != n.user.id && !g.more.any((u) => u.id == n.user.id)) g.more.add(n.user);
        if (!n.seen) g.seen = false;
      } else {
        out.add(n);
      }
    }
    if ((r['unread'] as num? ?? 0) > 0) unawaited(Api.post('/api/s/notes').then((_) {}, onError: (_) {}));
    app.clearNotes();
    return out;
  }

  String _text(Note n) => switch (n.kind) {
        'like' => L('أعجبه مقطعك', 'liked your clip'),
        'comment' => L('علّق على مقطعك', 'commented on your clip'),
        'reply' => L('ردّ على تعليقك', 'replied to your comment'),
        'mention' => L('أشار إليك في تعليق', 'mentioned you in a comment'),
        'follow' => L('بدأ متابعتك', 'started following you'),
        'react' => L('تفاعل مع مقطعك ${reactEmoji[n.body] ?? ''}', 'reacted to your clip ${reactEmoji[n.body] ?? ''}'),
        'repost' => L('أعاد نشر مقطعك', 'reposted your clip'),
        'replyclip' => L('ردّ على مقطعك بمقطع', 'answered your clip with a clip'),
        'freq' => L('يريد متابعتك', 'wants to follow you'),
        'faccept' => L('قبل طلب متابعتك', 'accepted your follow request'),
        'ticket' => L('ردّ على تذكرتك', 'replied to your ticket'),
        _ => ''
      };

  (Widget, String)? _own(Note n) {
    final k = int.tryParse(n.body) ?? 0;
    switch (n.kind) {
      case 'trophy':
        return (TrophyIcon(trophyMeta.containsKey(k) ? k : 1, size: 44), L('حصلت على تروفي «${trophyName(k)}» بعد نشر ${clipsN(k)}!', 'You earned the ${trophyName(k)} trophy — ${clipsN(k)} posted!'));
      case 'ach':
        return (SvgPicture.asset(achAsset(n.body), width: 44), L('إنجاز جديد: ${achName(n.body)}', 'New achievement: ${achName(n.body)}'));
      case 'pro':
        return (SvgPicture.asset('assets/svg/pro_clip.svg', width: 40), n.body == 'life' ? L('هدية: Qumrh Pro مدى الحياة 🎁', 'A gift: Qumrh Pro for life 🎁') : L('هدية: Qumrh Pro لمدة ${n.body} يوم 🎁', 'A gift: Qumrh Pro for ${n.body} days 🎁'));
      case 'invite':
        final p = n.body.split('|');
        return (SvgPicture.asset(achAsset('invite_1'), width: 44), L('${n.user.name} أنشأ حسابًا بكود دعوتك، وحصل كل منكما على ${p[0]} نقطة${p.length > 1 ? ' وأسبوع Pro' : ''}', '${n.user.name} joined with your invite code — you both got ${p[0]} points${p.length > 1 ? ' and a Pro week' : ''}'));
      case 'views':
        return (const Text('🎉', style: TextStyle(fontSize: 30)), L('مقطعك «${n.title}» وصل إلى ${nf(k)} مشاهدة!', 'Your clip “${n.title}” just passed ${nf(k)} views!'));
      case 'verify_ok':
        return (const Icon(Icons.verified_rounded, size: 36, color: Color(0xFF1D9BF0)), L('تم توثيق حسابك!', 'Your account is now verified!'));
      case 'verify_no':
        return (const Icon(Icons.mail_rounded, size: 34, color: C.mute), L('لم يُقبل طلب التوثيق هذه المرة. يمكنك الطلب مرة أخرى بعد أسبوع.', 'Your verification request was not accepted this time. You can ask again in a week.'));
    }
    return null;
  }

  void _open(Note n) {
    if (n.kind == 'ticket') {
      push<void>(TicketScreen(id: n.post));
    } else if (['trophy', 'ach', 'verify_ok', 'verify_no', 'pro'].contains(n.kind)) {
      push<void>(ProfileScreen(handle: app.me?.handle ?? ''));
    } else if (n.post.isNotEmpty) {
      push<void>(PostScreen(id: n.post, comments: ['comment', 'reply', 'mention'].contains(n.kind)));
    } else {
      push<void>(ProfileScreen(handle: n.user.handle));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('الإشعارات', 'Notifications'))),
      body: Loader<List<Note>>(
          load: _load,
          builder: (_, l, reload) => Pull(
              onRefresh: reload,
              child: ListView(padding: const EdgeInsets.only(bottom: 24), children: [
                if ((app.me?.private ?? false) && (app.me?.requests ?? 0) > 0)
                  Tile(Icons.person_add_rounded, L('طلبات المتابعة', 'Follow requests'), value: '${app.me!.requests}', onTap: () async {
                    await push<void>(const RequestsScreen());
                    await app.refreshMe();
                    await reload();
                  }),
                if (l.isEmpty) Empty(icon: Icons.notifications_none_rounded, title: L('لا توجد إشعارات بعد', 'No notifications yet')),
                for (final (i, n) in l.indexed) ...[
                  // the new ones first, under their own word; nothing is painted over
                  if (i == 0 && !n.seen) Padding(padding: const EdgeInsets.fromLTRB(16, 6, 16, 4), child: Text(L('جديدة', 'New'), style: ts(15, w: 700))),
                  if (i > 0 && n.seen && !l[i - 1].seen) Padding(padding: const EdgeInsets.fromLTRB(16, 18, 16, 4), child: Text(L('سابقة', 'Earlier'), style: ts(15, w: 700))),
                  _row(n),
                ],
              ]))));

  Widget _row(Note n) {
    final own = _own(n);
    return Material(
        type: MaterialType.transparency,
        child: PressInk(
            onTap: () => _open(n),
            child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  SizedBox(width: 48, child: Center(child: own?.$1 ?? Avatar(n.user, size: 44, onTap: () => push<void>(ProfileScreen(handle: n.user.handle))))),
                  const SizedBox(width: 12),
                  Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    own != null
                        ? Text(own.$2, style: ts(14, w: 500, h: 1.5))
                        : Text.rich(
                            TextSpan(children: [
                              TextSpan(text: n.user.name, style: ts(14, w: 700)),
                              if (n.more.isNotEmpty) TextSpan(text: L(' و${arN(n.more.length, 'شخص آخر', 'شخصان آخران', 'آخرون', 'آخرون')}', n.more.length == 1 ? ' and 1 other' : ' and ${n.more.length} others'), style: ts(14, w: 700)),
                              TextSpan(text: ' ${_text(n)}'),
                            ]),
                            style: ts(14, h: 1.5)),
                    if (own == null && n.body.isNotEmpty && n.kind != 'react' && n.more.isEmpty) Text(n.body, maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(13, c: C.text2, h: 1.45)),
                    Text(ago(n.created), style: ts(12, c: C.mute)),
                    if (n.waiting || _answered[n.id] != null) Padding(padding: const EdgeInsets.only(top: 8), child: _answered[n.id] != null ? Text(_answered[n.id]!, style: ts(13, w: 600, c: C.text2)) : RequestButtons(n.user.id, (yes) => setState(() => _answered[n.id] = yes ? L('أصبح يتابعك', 'Now follows you') : L('رُفض الطلب', 'Request declined')))),
                  ])),
                  if (n.thumb.isNotEmpty) Padding(padding: const EdgeInsetsDirectional.only(start: 10), child: ClipRRect(borderRadius: BorderRadius.circular(9), child: Pic(n.thumb, width: 66, height: 42, cacheW: 200))),
                  if (!n.seen) Container(width: 8, height: 8, margin: const EdgeInsetsDirectional.only(start: 10, top: 8), decoration: const BoxDecoration(color: C.a, shape: BoxShape.circle)),
                ]))));
  }
}

class RequestButtons extends StatelessWidget {
  const RequestButtons(this.id, this.done, {super.key});
  final String id;
  final void Function(bool yes) done;
  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Btn(L('قبول', 'Accept'), small: true, onTap: () async {
          if (await attempt(() => Api.post('/api/s/me/requests/$id'))) done(true);
        }),
        const SizedBox(width: 8),
        Btn(L('رفض', 'Decline'), small: true, kind: 1, onTap: () async {
          if (await attempt(() => Api.del('/api/s/me/requests/$id'))) done(false);
        }),
      ]);
}

class RequestsScreen extends StatelessWidget {
  const RequestsScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('طلبات المتابعة', 'Follow requests'))),
      body: Loader<List<J>>(
          load: () async => jList((await Api.get('/api/s/me/requests'))['list']),
          builder: (_, l, reload) => l.isEmpty
              ? Empty(icon: Icons.person_add_rounded, title: L('لا توجد طلبات', 'No requests'))
              : ListView(children: [
                  for (final x in l) UserRow(User(Map<String, dynamic>.from(x['user'] as Map)), trailing: RequestButtons('${(x['user'] as Map)['id']}', (_) => reload()))
                ])));
}

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';

// name (ar, en), what it asks for (ar, en); {n} = how many
const Map<String, List<String>> achMeta = {
  'first_post': ['أول منشور', 'First post', 'انشر أول مقطع لك', 'Post your first clip'],
  'posts_10': ['صانع محتوى', 'Creator', 'انشر {n} مقاطع', 'Post {n} clips'],
  'posts_50': ['آلة المقاطع', 'Clip machine', 'انشر {n} مقطعًا', 'Post {n} clips'],
  'posts_200': ['أسطورة الأرشيف', 'Archive legend', 'انشر {n} مقطع', 'Post {n} clips'],
  'likes_100': ['محبوب', 'Loved', 'اجمع {n} إعجاب على مقاطعك', 'Get {n} likes on your clips'],
  'likes_1000': ['نجم المجتمع', 'Community star', 'اجمع {n} إعجاب على مقاطعك', 'Get {n} likes on your clips'],
  'views_1000': ['مشاهَد', 'Getting seen', '{n} مشاهدة على مقاطعك', '{n} views on your clips'],
  'views_10000': ['رائج', 'Trending', '{n} مشاهدة على مقاطعك', '{n} views on your clips'],
  'games_5': ['متعدد المواهب', 'All-rounder', 'مقاطع من {n} ألعاب مختلفة', 'Clips from {n} different games'],
  'fans_10': ['أول جمهور', 'First fans', '{n} متابعين', '{n} followers'],
  'fans_100': ['مؤثر', 'Influencer', '{n} متابع', '{n} followers'],
  'talk_25': ['اجتماعي', 'Social', 'اكتب {n} تعليقًا', 'Write {n} comments'],
  'montage': ['المخرج', 'Director', 'أنشئ أول مونتاج', 'Make your first montage'],
  'vertical': ['صانع القصير', 'Shorts maker', 'أنشئ أول فيديو طولي', 'Make your first vertical video'],
  'editor': ['المونتير', 'Editor', 'عدّل مقطعًا واحفظه', 'Edit and save a clip'],
  'streak_7': ['أسبوع ناري', 'Week on fire', 'العب {n} أيام متتالية', 'Play {n} days in a row'],
  'streak_30': ['مثابر', 'No days off', 'العب {n} يومًا متتاليًا', 'Play {n} days in a row'],
  'invite_1': ['أحضر صديقه', 'Brought a friend', 'ادعُ صديقًا ينشئ حسابًا بكودك', 'Invite a friend who signs up with your code'],
  'invite_10': ['قائد المجموعة', 'Squad leader', 'ادعُ {n} أصدقاء', 'Invite {n} friends'],
  'invited': ['انضم بدعوة', 'Invited', 'انضم بكود دعوة من صديقك', 'Join with a friend’s invite code'],
};
const Map<String, List<String>> chalMeta = {
  'post3': ['انشر {n} مقاطع هذا الأسبوع', 'Post {n} clips this week'],
  'likes20': ['اجمع {n} إعجابًا هذا الأسبوع', 'Get {n} likes this week'],
  'comment5': ['اكتب {n} تعليقات', 'Write {n} comments'],
  'react10': ['تفاعل مع {n} مقاطع', 'React to {n} clips'],
  'tag1': ['انشر مقطعًا فيه #هاشتاج', 'Post a clip with a #hashtag'],
  'play3': ['العب في {n} أيام هذا الأسبوع', 'Play on {n} days this week'],
  'edit1': ['عدّل مقطعًا في المحرر', 'Edit a clip in the editor'],
  'views100': ['{n} مشاهدة هذا الأسبوع', '{n} views this week'],
};
const Map<int, List<String>> trophyMeta = {
  1: ['أول مقطع', 'First clip'],
  5: ['بداية الحكاية', 'Getting started'],
  10: ['جامع المقاطع', 'Clip collector'],
  25: ['عين الكاميرا', 'Camera eye'],
  50: ['صانع لحظات', 'Moment maker'],
  100: ['أسطورة الترجيع', 'Rewind legend'],
  250: ['ماستر Qumrh', 'Qumrh master'],
  500: ['خالد في الأرشيف', 'Hall of fame'],
};
bool _season(String id) => RegExp(r'^s\d{4}q\d$').hasMatch(id);
int _seasonN(String id) => (int.parse(id.substring(1, 5)) - 2026) * 4 + int.parse(id.substring(6)) - 3;
String achAsset(String id) => 'assets/svg/ach_${_season(id) || !achMeta.containsKey(id) ? 'season' : id}.svg';
String achName(String id) => _season(id) ? L('الموسم ${_seasonN(id)}', 'Season ${_seasonN(id)}') : (achMeta[id] == null ? id : L(achMeta[id]![0], achMeta[id]![1]));
String achDesc(String id, num n) => _season(id) ? L('أكمل 6 تحديات أسبوعية في الموسم', 'Finish 6 weekly challenges in the season') : (achMeta[id] == null ? '' : L(achMeta[id]![2], achMeta[id]![3]).replaceAll('{n}', nf(n)));
String trophyName(int n) => trophyMeta[n] == null ? '$n' : L(trophyMeta[n]![0], trophyMeta[n]![1]);

class TrophyIcon extends StatelessWidget {
  const TrophyIcon(this.n, {super.key, this.size = 44, this.locked = false});
  final int n;
  final double size;
  final bool locked;
  @override
  Widget build(BuildContext context) {
    final w = Stack(alignment: Alignment.center, children: [
      SvgPicture.asset('assets/svg/tr_$n.svg', width: size, height: size),
      Text('$n', textScaler: TextScaler.noScaling, style: ts(size * (n > 99 ? .2 : .27), w: 800, c: Colors.white, h: 1)),
    ]);
    return locked ? Locked(w) : w;
  }
}

class Locked extends StatelessWidget {
  const Locked(this.child, {super.key});
  final Widget child;
  @override
  Widget build(BuildContext context) =>
      Opacity(opacity: .42, child: ColorFiltered(colorFilter: const ColorFilter.matrix([.21, .72, .07, 0, 0, .21, .72, .07, 0, 0, .21, .72, .07, 0, 0, 0, 0, 0, 1, 0]), child: child));
}

Future<void> levelSheet(User u) async {
  final l = u.level;
  if (l.isEmpty) return;
  final lv = (l['level'] as num).toInt(), xp = (l['xp'] as num).toInt(), from = (l['from'] as num).toInt(), to = (l['to'] as num).toInt();
  final rows = [(L('تنشر مقطعًا', 'Posting a clip'), 20), (L('تعليق على مقطعك', 'A comment on your clip'), 3), (L('إعجاب على مقطعك', 'A like on your clip'), 2), (L('تفاعل على مقطعك', 'A reaction on your clip'), 1), (L('تكتب تعليقًا', 'Writing a comment'), 1)];
  await sheet<void>((_) => Padding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        LevelBadge(lv, size: 84),
        const SizedBox(height: 12),
        Text(L('المستوى $lv', 'Level $lv'), style: ts(20, w: 700)),
        const SizedBox(height: 12),
        ClipRRect(borderRadius: BorderRadius.circular(6), child: LinearProgressIndicator(minHeight: 9, value: to > from ? ((xp - from) / (to - from)).clamp(0, 1) : 1, color: LevelBadge.color(lv), backgroundColor: C.card3)),
        const SizedBox(height: 7),
        Text(L('بقي ${nf(to - xp)} نقطة على المستوى ${lv + 1}', '${nf(to - xp)} points to level ${lv + 1}'), style: ts(13, c: C.text2)),
        const SizedBox(height: 18),
        Align(alignment: AlignmentDirectional.centerStart, child: Text(L('كيف تجمع النقاط', 'How to earn points'), style: ts(14, w: 700))),
        for (final r in rows) Padding(padding: const EdgeInsets.only(top: 9), child: Row(children: [Expanded(child: Text(r.$1, style: ts(14, c: C.text2))), Text('+${r.$2}', textDirection: TextDirection.ltr, style: ts(14, w: 700, c: C.a))])),
      ])));
}

/// Achievements (with how rare each one is), this week's challenges, the season and the trophies.
class AchievementsScreen extends StatelessWidget {
  const AchievementsScreen({super.key, required this.user, required this.mine});
  final User user;
  final bool mine;
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('الإنجازات', 'Achievements'))),
      body: Loader<J>(
          load: () async => mine ? await Api.get('/api/s/me/ach') : user.ach,
          builder: (context, r, reload) {
            final list = jList(r['list']), seasons = jList(r['seasons']), week = r['week'] is Map ? Map<String, dynamic>.from(r['week'] as Map) : null, season = r['season'] is Map ? Map<String, dynamic>.from(r['season'] as Map) : null;
            final sc = Map<String, dynamic>.from((r['showcase'] as Map?) ?? {}), picked = [for (final x in (sc['ach'] as List? ?? [])) '$x'];
            list.sort((a, b) => (b['got'] == true || !mine ? 1 : 0) - (a['got'] == true || !mine ? 1 : 0));
            Future<void> show(String id, J x) async {
              final got = !mine || x['got'] == true, rare = x['rare'] as num? ?? 0;
              await sheet<void>((c) => Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    got ? SvgPicture.asset(achAsset(id), width: 104) : Locked(SvgPicture.asset(achAsset(id), width: 104)),
                    const SizedBox(height: 12),
                    Text(achName(id), style: ts(20, w: 700)),
                    const SizedBox(height: 4),
                    Text(achDesc(id, x['need'] as num? ?? 0), textAlign: TextAlign.center, style: ts(14, c: C.text2)),
                    const SizedBox(height: 12),
                    if (got && (x['at'] as num? ?? 0) > 0) Text(L('حصلت عليه في ${day((x['at'] as num).toInt())}', 'Earned on ${day((x['at'] as num).toInt())}'), style: ts(13, c: C.mute)),
                    Text(L('لدى $rare% من اللاعبين', '$rare% of players have it'), style: ts(13, c: C.mute)),
                    if (mine && got) ...[
                      const SizedBox(height: 16),
                      Btn(picked.contains(id) ? L('إزالة من أعلى ملفي', 'Remove from my profile') : L('عرض أعلى ملفي', 'Show on my profile'), wide: true, kind: picked.contains(id) ? 1 : 0, onTap: () async {
                        final n = picked.contains(id) ? [for (final x in picked) if (x != id) x] : [...picked, id];
                        if (n.length > 3) n.removeAt(0);
                        Navigator.pop(c);
                        await attempt(() => Api.put('/api/s/me/showcase', {'ach': n, 'post': sc['post'] ?? ''}));
                        await reload();
                      }),
                    ],
                  ])));
            }

            return Pull(
                onRefresh: reload,
                child: ListView(padding: const EdgeInsets.only(bottom: 32), children: [
                  if (week != null) ...[
                    Section(L('تحديات الأسبوع', 'This week’s challenges')),
                    for (final x in jList(week['list']))
                      Container(
                          margin: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                          child: Row(children: [
                            Icon(x['done'] == true ? Icons.check_circle_rounded : Icons.bolt_rounded, color: x['done'] == true ? C.ok : C.gold, size: 26),
                            const SizedBox(width: 12),
                            Expanded(
                                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(chalMeta['${x['id']}'] == null ? '${x['id']}' : L(chalMeta['${x['id']}']![0], chalMeta['${x['id']}']![1]).replaceAll('{n}', '${x['need']}'), style: ts(14, w: 600)),
                              const SizedBox(height: 7),
                              ClipRRect(borderRadius: BorderRadius.circular(4), child: LinearProgressIndicator(minHeight: 6, value: ((x['have'] as num) / (x['need'] as num)).clamp(0, 1).toDouble(), color: x['done'] == true ? C.ok : C.a, backgroundColor: C.card3)),
                            ])),
                            const SizedBox(width: 12),
                            Column(children: [Text('${x['have']}/${x['need']}', textDirection: TextDirection.ltr, style: ts(13, w: 600)), Text('+${x['xp']}', textDirection: TextDirection.ltr, style: ts(12, w: 600, c: C.gold))]),
                          ])),
                    if (season != null)
                      Padding(
                          padding: const EdgeInsets.fromLTRB(20, 6, 20, 0),
                          child: Row(children: [
                            SvgPicture.asset('assets/svg/ach_season.svg', width: 34),
                            const SizedBox(width: 10),
                            Expanded(child: Text(L('الموسم ${season['n']}: ${season['done']} من ${season['need']} تحديات، وينتهي ${day((season['ends'] as num).toInt(), year: false)}', 'Season ${season['n']}: ${season['done']} of ${season['need']} challenges, ends ${day((season['ends'] as num).toInt(), year: false)}'), style: ts(13, c: C.text2))),
                          ])),
                  ],
                  Section(L('الميداليات', 'Medals')),
                  if (list.isEmpty && seasons.isEmpty) Padding(padding: const EdgeInsets.all(20), child: Text(L('لا توجد إنجازات بعد.', 'No achievements yet.'), style: ts(14, c: C.mute))),
                  Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      child: GridView(
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 130, mainAxisExtent: 128),
                          children: [
                            for (final x in [...seasons, ...list])
                              InkWell(
                                  borderRadius: BorderRadius.circular(16),
                                  onTap: () => show('${x['id']}', {...x, if (_season('${x['id']}')) 'got': true}),
                                  child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                                    !mine || x['got'] == true || _season('${x['id']}') ? SvgPicture.asset(achAsset('${x['id']}'), width: 64) : Locked(SvgPicture.asset(achAsset('${x['id']}'), width: 64)),
                                    const SizedBox(height: 6),
                                    Text(achName('${x['id']}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, w: 600)),
                                    Text(mine && x['got'] != true && x['have'] != null ? '${nf(x['have'] as num)}/${nf(x['need'] as num)}' : '${x['rare']}%', textDirection: TextDirection.ltr, style: ts(11, c: C.mute)),
                                  ]))
                          ])),
                  Section(L('التروفيات', 'Trophies')),
                  Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      child: GridView(shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 110, mainAxisExtent: 116), children: [
                        for (final t in jList(user.trophies['list']))
                          Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                            TrophyIcon((t['level'] as num).toInt(), size: 60, locked: t['got'] != true),
                            const SizedBox(height: 6),
                            Text(trophyName((t['level'] as num).toInt()), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, w: 600, c: t['got'] == true ? C.text : C.mute)),
                          ])
                      ])),
                ]));
          }));
}

import 'dart:async';
import 'dart:math' as math;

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

const _tiers = {'bronze': (Color(0xFFD08A4E), 'برونزي', 'Bronze'), 'silver': (Color(0xFFC3CCD8), 'فضي', 'Silver'), 'gold': (Color(0xFFFFC93C), 'ذهبي', 'Gold'), 'legend': (Color(0xFFB06BFF), 'أسطوري', 'Legend')};

/// The steps of the same road: after one is earned, the next one shows how far it still is.
const _roads = [
  ['first_post', 'posts_10', 'posts_50', 'posts_200'],
  ['likes_100', 'likes_1000'],
  ['views_1000', 'views_10000'],
  ['fans_10', 'fans_100'],
  ['streak_7', 'streak_30'],
  ['invite_1', 'invite_10'],
];

/// What to do for it, in plain words.
String _how(String id) {
  if (_season(id)) return L('أكمل التحديات الأسبوعية الموجودة أعلى صفحة الإنجازات. كل تحدٍّ مكتمل يُحسب للموسم الحالي.', 'Finish the weekly challenges at the top of the achievements page. Each one you finish counts for this season.');
  final k = id.split('_').first;
  return switch (k) {
    'first' || 'posts' => L('كل مقطع تنشره في مجتمع Qumrh يُحسب، من الهاتف أو من الكمبيوتر.', 'Every clip you post to the Qumrh community counts, from the phone or the PC.'),
    'likes' => L('تُحسب الإعجابات على كل مقاطعك معًا. العناوين الواضحة والهاشتاجات تساعد الناس على إيجادها.', 'Likes on all your clips are added up. Clear titles and hashtags help people find them.'),
    'views' => L('تُحسب المشاهدات على كل مقاطعك معًا، مشاهدة واحدة لكل شخص.', 'Views on all your clips are added up, one per person.'),
    'games' => L('انشر مقاطع من ألعاب مختلفة، واختر اسم اللعبة عند النشر.', 'Post clips from different games, and pick the game’s name when you post.'),
    'fans' => L('يُحسب كل لاعب يتابعك الآن.', 'Every player who follows you right now counts.'),
    'talk' => L('يُحسب كل تعليق تكتبه على مقاطع الآخرين أو ترد به.', 'Every comment and reply you write counts.'),
    'montage' => L('من برنامج الكمبيوتر: اختر عدة مقاطع في المكتبة ثم أنشئ مونتاجًا.', 'On the PC: pick a few clips in the library and make a montage.'),
    'vertical' => L('من محرر الكمبيوتر: اختر الشكل الطولي ثم صدّر الفيديو.', 'In the PC editor: choose the vertical shape, then export.'),
    'editor' => L('افتح مقطعًا في محرر الكمبيوتر وعدّله ثم احفظه.', 'Open a clip in the PC editor, change something and save it.'),
    'streak' => L('العب وبرنامج Qumrh يعمل على الكمبيوتر كل يوم دون انقطاع. إذا فاتك يوم يبدأ العد من جديد.', 'Play with Qumrh running on your PC every day in a row. Miss a day and it starts over.'),
    'invite' => L('أرسل كود الدعوة إلى صديق، ويُحسب عندما ينشئ حسابًا ويدخله.', 'Send a friend your invite code; it counts once they sign up and enter it.'),
    'invited' => L('يُدخل كود صديقك خلال أول 7 أيام من إنشاء الحساب.', 'A friend’s code can be entered in the first 7 days of an account.'),
    _ => ''
  };
}

Widget _bar(num have, num need, Color c, {double h = 8}) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: need <= 0 ? 0 : (have / need).clamp(0, 1).toDouble()),
    duration: const Duration(milliseconds: 750),
    curve: Curves.easeOutCubic,
    builder: (_, v, _) => ClipRRect(borderRadius: BorderRadius.circular(h), child: LinearProgressIndicator(minHeight: h, value: v, color: c, backgroundColor: C.card3)));

/// The medal comes in with a turn.
class _Medal extends StatelessWidget {
  const _Medal(this.child, this.glow);
  final Widget child;
  final Color? glow;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 620),
      curve: Curves.easeOutBack,
      child: glow == null ? child : DecoratedBox(decoration: BoxDecoration(shape: BoxShape.circle, gradient: RadialGradient(colors: [glow!.withValues(alpha: .35), glow!.withValues(alpha: 0)])), child: Padding(padding: const EdgeInsets.all(22), child: child)),
      builder: (_, v, w) => Transform.scale(scale: .55 + .45 * v, child: Transform.rotate(angle: (v - 1) * 1.1, child: w)));
}

/// Everything about one achievement or trophy: what it is, how far you are, how to get there and what comes next.
Future<void> _sheet({required Widget medal, required bool got, required String name, required String desc, (Color, String, String)? tier, num have = 0, num need = 0, String how = '', int at = 0, num? rare, Widget? next, Widget Function(BuildContext)? foot}) => sheet<void>((c) => SingleChildScrollView(
    padding: const EdgeInsets.fromLTRB(20, 0, 20, 22),
    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Center(child: _Medal(got ? medal : Locked(medal), got ? tier?.$1 ?? C.a : null)),
      const SizedBox(height: 8),
      Text(name, textAlign: TextAlign.center, style: ts(21, w: 800)),
      const SizedBox(height: 4),
      Text(desc, textAlign: TextAlign.center, style: ts(14.5, c: C.text2, h: 1.5)),
      const SizedBox(height: 12),
      Wrap(alignment: WrapAlignment.center, spacing: 8, runSpacing: 8, children: [
        if (tier != null) _tag(L(tier.$2, tier.$3), tier.$1),
        if (got) _tag(at > 1 ? L('حصلت عليه في ${day(at)}', 'Earned on ${day(at)}') : L('حصلت عليه', 'Earned'), C.ok),
        if (rare != null) _tag(rare > 0 ? L('لدى $rare% من اللاعبين', '$rare% of players have it') : L('لم يحصل عليه أحد بعد', 'Nobody has it yet'), C.text2),
      ]),
      if (!got && need > 0) ...[
        const SizedBox(height: 20),
        Row(children: [
          Expanded(child: Text(L('وصلت إلى', 'You are at'), style: ts(13.5, w: 600, c: C.text2))),
          Text('${nf(have)} / ${nf(need)}', textDirection: TextDirection.ltr, style: ts(15, w: 800)),
        ]),
        const SizedBox(height: 8),
        _bar(have, need, C.a, h: 10),
        const SizedBox(height: 7),
        Text(L('بقي ${nf(need - have)}', '${nf(need - have)} to go'), style: ts(13, w: 600, c: C.a)),
      ],
      if (!got && how.isNotEmpty) ...[
        const SizedBox(height: 16),
        Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: C.card2, borderRadius: BorderRadius.circular(16)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(L('كيف تحصل عليه', 'How to get it'), style: ts(13.5, w: 700)), const SizedBox(height: 4), Text(how, style: ts(13.5, c: C.text2, h: 1.6))])),
      ],
      if (next != null) ...[const SizedBox(height: 16), next],
      if (foot != null) ...[const SizedBox(height: 16), foot(c)],
    ])));

Widget _tag(String t, Color c) => Container(padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5), decoration: BoxDecoration(color: c.withValues(alpha: .14), borderRadius: BorderRadius.circular(20)), child: Text(t, style: ts(12, w: 600, c: c, h: 1.25)));

Widget _nextCard(Widget pic, String name, num have, num need, VoidCallback f) => PressInk(
    borderRadius: BorderRadius.circular(16),
    onTap: f,
    child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: C.card2, borderRadius: BorderRadius.circular(16)),
        child: Row(children: [
          Locked(pic),
          const SizedBox(width: 12),
          Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(L('التالي', 'Next'), style: ts(11.5, w: 600, c: C.mute)),
            Text(name, style: ts(14.5, w: 700)),
            const SizedBox(height: 7),
            _bar(have, need, C.a, h: 6),
          ])),
          const SizedBox(width: 12),
          Text('${nf(have)}/${nf(need)}', textDirection: TextDirection.ltr, style: ts(12.5, w: 700)),
        ])));

/// Achievements (with how rare each one is), this week's challenges, the season and the trophies. Everything opens.
class AchievementsScreen extends StatelessWidget {
  const AchievementsScreen({super.key, required this.user, required this.mine});
  final User user;
  final bool mine;

  Future<void> _trophy(int n, bool got, int at, num clips) async {
    final all = jList(user.trophies['list']), next = all.where((t) => t['got'] != true && (t['level'] as num) > n).firstOrNull;
    await _sheet(
        medal: TrophyIcon(n, size: 112),
        got: got,
        name: trophyName(n),
        desc: L(arN(n, 'تروفي أول مقطع تنشره', 'تروفي نشر مقطعين', 'مقاطع منشورة', 'مقطعًا منشورًا'), n == 1 ? 'For your first posted clip' : 'For $n posted clips'),
        have: clips.clamp(0, n),
        need: mine ? n : 0,
        at: at,
        how: mine ? L('كل مقطع تنشره يقربك منه، ويبقى التروفي معك حتى لو حذفت مقاطع لاحقًا.', 'Every clip you post counts, and you keep the trophy even if you delete clips later.') : '',
        next: !mine || !got || next == null
            ? null
            : Builder(
                builder: (c) => _nextCard(TrophyIcon((next['level'] as num).toInt(), size: 46), trophyName((next['level'] as num).toInt()), clips, next['level'] as num, () {
                      Navigator.pop(c);
                      unawaited(_trophy((next['level'] as num).toInt(), false, 0, clips));
                    })));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('الإنجازات', 'Achievements'))),
      body: Loader<J>(
          load: () async => mine ? await Api.get('/api/s/me/ach') : user.ach,
          builder: (context, r, reload) {
            final list = jList(r['list']), seasons = [for (final x in jList(r['seasons'])) {...x, 'got': true, 'tier': 'legend'}], week = r['week'] is Map ? Map<String, dynamic>.from(r['week'] as Map) : null, season = r['season'] is Map ? Map<String, dynamic>.from(r['season'] as Map) : null;
            final sc = Map<String, dynamic>.from((r['showcase'] as Map?) ?? {}), picked = [for (final x in (sc['ach'] as List? ?? [])) '$x'], by = {for (final x in list) '${x['id']}': x};
            final clips = (user.trophies['clips'] as num?) ?? user.posts, trs = jList(user.trophies['list']);
            bool has(J x) => !mine || x['got'] == true;
            double part(J x) => ((x['have'] as num?) ?? 0) / math.max(1, (x['need'] as num?) ?? 1);
            list.sort((a, b) => has(a) == has(b) ? part(b).compareTo(part(a)) : (has(a) ? -1 : 1));
            final near = mine ? [for (final x in list) if (!has(x) && part(x) > 0) x].take(3).toList() : <J>[];

            Future<void> show(String id, J x) async {
              final got = has(x), road = _roads.where((l) => l.contains(id)).firstOrNull ?? const <String>[];
              final nid = mine && got ? road.skip(road.indexOf(id) + 1).where((k) => by[k] != null && by[k]!['got'] != true).firstOrNull : null, n = nid == null ? null : by[nid];
              await _sheet(
                  medal: SvgPicture.asset(achAsset(id), width: 112),
                  got: got,
                  name: achName(id),
                  desc: achDesc(id, (x['need'] as num?) ?? 0),
                  tier: _tiers[_season(id) ? 'legend' : '${x['tier']}'],
                  have: (x['have'] as num?) ?? 0,
                  need: mine ? (x['need'] as num?) ?? 0 : 0,
                  how: mine ? _how(id) : '',
                  at: ((x['at'] as num?) ?? 0).toInt(),
                  rare: x['rare'] as num?,
                  next: n == null
                      ? null
                      : Builder(
                          builder: (c) => _nextCard(SvgPicture.asset(achAsset(nid!), width: 46), achName(nid), (n['have'] as num?) ?? 0, (n['need'] as num?) ?? 0, () {
                                Navigator.pop(c);
                                unawaited(show(nid, n));
                              })),
                  foot: mine && got
                      ? (c) => Btn(picked.contains(id) ? L('إزالة من أعلى ملفي', 'Remove from my profile') : L('عرض أعلى ملفي', 'Show on my profile'), wide: true, kind: picked.contains(id) ? 1 : 0, onTap: () async {
                            final n = picked.contains(id) ? [for (final x in picked) if (x != id) x] : [...picked, id];
                            if (n.length > 3) n.removeAt(0);
                            Navigator.pop(c);
                            await attempt(() => Api.put('/api/s/me/showcase', {'ach': n, 'post': sc['post'] ?? ''}), ok: L('تم', 'Done'));
                            await reload();
                          })
                      : null);
            }

            Future<void> challenge(J x) => _sheet(
                medal: Icon(Icons.bolt_rounded, size: 96, color: x['done'] == true ? C.ok : C.a),
                got: x['done'] == true,
                name: L('تحدي الأسبوع', 'Weekly challenge'),
                desc: chalMeta['${x['id']}'] == null ? '${x['id']}' : L(chalMeta['${x['id']}']![0], chalMeta['${x['id']}']![1]).replaceAll('{n}', '${x['need']}'),
                have: x['have'] as num,
                need: x['need'] as num,
                how: L('المكافأة ${x['xp']} نقطة، ويُحسب لشارة الموسم. تتغير التحديات في ${day((week!['ends'] as num).toInt(), year: false)}.', 'Worth ${x['xp']} points, and it counts for the season badge. New challenges on ${day((week['ends'] as num).toInt(), year: false)}.'));

            final got = [...list, ...seasons].where(has).length, gotT = trs.where((t) => t['got'] == true).length;
            return Pull(
                onRefresh: reload,
                child: ListView(padding: const EdgeInsets.only(bottom: 32), children: [
                  if (mine)
                    Padding(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
                        child: Row(children: [
                          for (final (i, x) in [(got, list.length + seasons.length, L('ميدالية', 'medals')), (gotT, trs.length, L('تروفي', 'trophies'))].indexed) ...[
                            if (i > 0) const SizedBox(width: 10),
                            Expanded(
                                child: Container(
                                    padding: const EdgeInsets.all(14),
                                    decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                      Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [Text('${x.$1}', style: ts(24, w: 800, h: 1.1)), Text(' / ${x.$2}', style: ts(13, w: 600, c: C.mute)), const Spacer(), Text(x.$3, style: ts(12.5, c: C.text2))]),
                                      const SizedBox(height: 9),
                                      _bar(x.$1, x.$2, C.a, h: 6),
                                    ])))
                          ]
                        ])),
                  if (near.isNotEmpty) ...[
                    Section(L('الأقرب إليك', 'Closest to you')),
                    for (final x in near)
                      Padding(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                          child: PressInk(
                              borderRadius: BorderRadius.circular(16),
                              onTap: () => show('${x['id']}', x),
                              child: Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                                  child: Row(children: [
                                    SvgPicture.asset(achAsset('${x['id']}'), width: 44),
                                    const SizedBox(width: 12),
                                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(achName('${x['id']}'), style: ts(14, w: 700)), Text(achDesc('${x['id']}', x['need'] as num), style: ts(12.5, c: C.text2)), const SizedBox(height: 7), _bar(x['have'] as num, x['need'] as num, C.a, h: 6)])),
                                    const SizedBox(width: 12),
                                    Text('${nf(x['have'] as num)}/${nf(x['need'] as num)}', textDirection: TextDirection.ltr, style: ts(12.5, w: 700)),
                                  ])))),
                  ],
                  if (week != null) ...[
                    Section(L('تحديات الأسبوع', 'This week’s challenges')),
                    for (final x in jList(week['list']))
                      Padding(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                          child: PressInk(
                              borderRadius: BorderRadius.circular(16),
                              onTap: () => challenge(x),
                              child: Container(
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                                  child: Row(children: [
                                    Icon(x['done'] == true ? Icons.check_circle_rounded : Icons.bolt_rounded, color: x['done'] == true ? C.ok : C.gold, size: 26),
                                    const SizedBox(width: 12),
                                    Expanded(
                                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                      Text(chalMeta['${x['id']}'] == null ? '${x['id']}' : L(chalMeta['${x['id']}']![0], chalMeta['${x['id']}']![1]).replaceAll('{n}', '${x['need']}'), style: ts(14, w: 600)),
                                      const SizedBox(height: 7),
                                      _bar(x['have'] as num, x['need'] as num, x['done'] == true ? C.ok : C.a, h: 6),
                                    ])),
                                    const SizedBox(width: 12),
                                    Column(children: [Text('${x['have']}/${x['need']}', textDirection: TextDirection.ltr, style: ts(13, w: 600)), Text('+${x['xp']}', textDirection: TextDirection.ltr, style: ts(12, w: 600, c: C.gold))]),
                                  ])))),
                    if (season != null)
                      Padding(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
                          child: PressInk(
                              borderRadius: BorderRadius.circular(16),
                              onTap: () => _sheet(
                                  medal: SvgPicture.asset('assets/svg/ach_season.svg', width: 112),
                                  got: season['got'] == true,
                                  tier: _tiers['legend'],
                                  name: L('شارة الموسم ${season['n']}', 'Season ${season['n']} badge'),
                                  desc: L('أكمل ${season['need']} تحديات أسبوعية قبل ${day((season['ends'] as num).toInt(), year: false)}', 'Finish ${season['need']} weekly challenges before ${day((season['ends'] as num).toInt(), year: false)}'),
                                  have: math.min(season['done'] as num, season['need'] as num),
                                  need: season['need'] as num,
                                  how: _how('${season['id']}')),
                              child: Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                                  child: Row(children: [
                                    SvgPicture.asset('assets/svg/ach_season.svg', width: 44),
                                    const SizedBox(width: 12),
                                    Expanded(
                                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                      Text(L('الموسم ${season['n']}', 'Season ${season['n']}'), style: ts(14, w: 700)),
                                      Text(L('ينتهي ${day((season['ends'] as num).toInt(), year: false)}', 'Ends ${day((season['ends'] as num).toInt(), year: false)}'), style: ts(12.5, c: C.text2)),
                                      const SizedBox(height: 7),
                                      _bar(season['done'] as num, season['need'] as num, const Color(0xFFB06BFF), h: 6),
                                    ])),
                                    const SizedBox(width: 12),
                                    Text('${math.min(season['done'] as num, season['need'] as num)}/${season['need']}', textDirection: TextDirection.ltr, style: ts(13, w: 700)),
                                  ])))),
                  ],
                  Section(L('الميداليات', 'Medals')),
                  if (list.isEmpty && seasons.isEmpty) Padding(padding: const EdgeInsets.all(20), child: Text(L('لا توجد إنجازات بعد.', 'No achievements yet.'), style: ts(14, c: C.mute))),
                  Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      child: GridView(
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 130, mainAxisExtent: 132),
                          children: [
                            for (final x in [...seasons, ...list])
                              PressInk(
                                  scale: .92,
                                  borderRadius: BorderRadius.circular(16),
                                  onTap: () => show('${x['id']}', x),
                                  child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                                    has(x) ? SvgPicture.asset(achAsset('${x['id']}'), width: 64) : Locked(SvgPicture.asset(achAsset('${x['id']}'), width: 64)),
                                    const SizedBox(height: 6),
                                    Text(achName('${x['id']}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, w: 600)),
                                    if (!has(x) && x['have'] != null) Padding(padding: const EdgeInsets.fromLTRB(22, 5, 22, 0), child: _bar(x['have'] as num, x['need'] as num, C.a, h: 4)) else Text('${x['rare']}%', textDirection: TextDirection.ltr, style: ts(11, c: C.mute)),
                                  ]))
                          ])),
                  if (trs.isNotEmpty) ...[
                    Section(L('التروفيات', 'Trophies')),
                    Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        child: GridView(shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 110, mainAxisExtent: 116), children: [
                          for (final t in trs)
                            PressInk(
                                scale: .92,
                                borderRadius: BorderRadius.circular(16),
                                onTap: () => _trophy((t['level'] as num).toInt(), t['got'] == true, ((t['at'] as num?) ?? 0).toInt(), clips),
                                child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                                  TrophyIcon((t['level'] as num).toInt(), size: 60, locked: t['got'] != true),
                                  const SizedBox(height: 6),
                                  Text(trophyName((t['level'] as num).toInt()), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, w: 600, c: t['got'] == true ? C.text : C.mute)),
                                ]))
                        ])),
                  ],
                ]));
          }));
}

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../core/app_state.dart';
import '../core/models.dart';
import 'kit.dart';
import 'theme.dart';

/// The steps of the Pro mark: Arabic, English, colour. The months of each are in [User.tiers].
const _steps = {
  'rec': ('تسجيل', 'Rec', Color(0xFFFF5B3A)),
  'clip': ('لقطة', 'Clip', Color(0xFFFFC93C)),
  'replay': ('إعادة', 'Replay', Color(0xFF8FE04A)),
  'spotlight': ('سبوتلايت', 'Spotlight', Color(0xFF38C8FF)),
  'montage': ('مونتاج', 'Montage', Color(0xFF9A6BFF)),
  'director': ('المخرج', 'Director', Color(0xFFFF4FB8)),
  'legend': ('أسطورة', 'Legend', Color(0xFFE0AA2A)),
  'timeless': ('خالد', 'Timeless', Color(0xFFB07BFF)),
};
String tierName(String k) => L(_steps[k]!.$1, _steps[k]!.$2);
Color tierColor(String k) => _steps[k]!.$3;

const _month = 30.44 * 864e5;

/// How long is left, in whole months (a part of one counts as one).
String _left(double m) {
  final n = m.ceil().clamp(1, 99);
  return L(n == 1 ? 'شهر واحد' : n == 2 ? 'شهران' : n <= 10 ? '$n أشهر' : '$n شهرًا', '$n month${n > 1 ? 's' : ''}');
}

/// How long it has been, in full months.
String _been(double m) {
  final n = m.floor();
  if (n < 1) return L('أقل من شهر', 'under a month');
  return L(n == 1 ? 'شهر' : n == 2 ? 'شهران' : n <= 10 ? '$n أشهر' : '$n شهرًا', '$n month${n > 1 ? 's' : ''}');
}

String _after(int m) => switch (m) {
      0 => L('من اليوم الأول', 'From day one'),
      2 => L('بعد شهرين', 'After 2 months'),
      4 => L('بعد 4 أشهر', 'After 4 months'),
      8 => L('بعد 8 أشهر', 'After 8 months'),
      12 => L('بعد سنة', 'After a year'),
      18 => L('بعد سنة ونصف', 'After a year and a half'),
      30 => L('بعد سنتين ونصف', 'After two and a half years'),
      48 => L('بعد 4 سنوات', 'After 4 years'),
      _ => L('بعد $m شهرًا', 'After $m months')
    };

class ProGem extends StatelessWidget {
  const ProGem(this.tier, {super.key, this.size = 20, this.locked = false});
  final String tier;
  final double size;
  final bool locked;
  @override
  Widget build(BuildContext context) {
    final w = SvgPicture.asset('assets/svg/pro_$tier.svg', width: size, height: size);
    return locked ? Opacity(opacity: .35, child: w) : w;
  }
}

/// Where a Pro mark stands: the step, the way to the next one.
class ProProgress {
  ProProgress(User u) : tier = u.proTier, since = u.proSince;
  final String tier;
  final int since;
  late final int step = User.tiers.indexWhere((x) => x.$1 == tier);
  late final double months = since > 0 ? (DateTime.now().millisecondsSinceEpoch - since) / _month : 0;
  (String, int)? get next => step + 1 < User.tiers.length ? User.tiers[step + 1] : null;
  double get part {
    final n = next, from = User.tiers[step].$2;
    return n == null ? 1 : ((months - from) / (n.$2 - from)).clamp(.03, 1);
  }

  /// The bar and the line under it.
  Widget bar() {
    final n = next;
    if (n == null) return Text(L('هذا أعلى شكل للعلامة', 'This is the highest mark'), style: ts(13, c: C.text2));
    return Column(mainAxisSize: MainAxisSize.min, children: [
      TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: part),
          duration: const Duration(milliseconds: 700),
          curve: Curves.easeOutCubic,
          builder: (_, v, _) => ClipRRect(borderRadius: BorderRadius.circular(6), child: LinearProgressIndicator(minHeight: 9, value: v, color: tierColor(tier), backgroundColor: C.card3))),
      const SizedBox(height: 8),
      Text(since > 0 && months < n.$2 ? L('${_remain(n.$2 - months)} على «${tierName(n.$1)}»', '${_left(n.$2 - months)} to ${tierName(n.$1)}') : L('التالية: ${tierName(n.$1)}', 'Next: ${tierName(n.$1)}'), textAlign: TextAlign.center, style: ts(13, c: C.text2)),
    ]);
  }
}

String _remain(double m) => '${m.ceil() > 2 && m.ceil() < 11 ? 'بقيت' : 'بقي'} ${_left(m)}';

/// A Pro mark was pressed: its step, since when, the way to the next one and all the steps, like the level.
Future<void> proSheet(User u) async {
  if (!u.pro) return;
  final p = ProProgress(u);
  await sheet<void>((_) => SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        ProGem(p.tier, size: 88),
        const SizedBox(height: 10),
        Text('Qumrh Pro', style: ts(13, w: 600, c: C.mute)),
        Text(tierName(p.tier), style: ts(22, w: 700, c: tierColor(p.tier))),
        if (p.since > 0) Text(L('مشترك منذ ${day(p.since)} · ${_been(p.months)}', 'Pro since ${day(p.since)} · ${_been(p.months)}'), textAlign: TextAlign.center, style: ts(13, c: C.text2)),
        const SizedBox(height: 16),
        p.bar(),
        const SizedBox(height: 18),
        Align(alignment: AlignmentDirectional.centerStart, child: Text(L('العلامة تتطور مع مدة الاشتراك', 'The mark grows with the time on Pro'), style: ts(14, w: 700))),
        const SizedBox(height: 6),
        for (final (i, t) in User.tiers.indexed)
          Container(
              margin: const EdgeInsets.only(top: 4),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(color: i == p.step ? tierColor(t.$1).withValues(alpha: .13) : null, borderRadius: BorderRadius.circular(14)),
              child: Row(children: [
                ProGem(t.$1, size: 34, locked: i > p.step),
                const SizedBox(width: 13),
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(tierName(t.$1), style: ts(14.5, w: 600, c: i > p.step ? C.text2 : C.text)), Text(_after(t.$2), style: ts(12, c: C.mute))])),
                if (i <= p.step)
                  Row(children: [
                    if (i > 0 && p.since > 0 && p.months >= t.$2) Padding(padding: const EdgeInsetsDirectional.only(end: 7), child: Text(day((p.since + t.$2 * _month).round()), style: ts(12, c: C.mute))),
                    Icon(Icons.check_circle_rounded, size: 19, color: tierColor(t.$1)),
                  ])
                else if (p.since > 0)
                  Text(L(_remain(t.$2 - p.months), '${_left(t.$2 - p.months)} left'), style: ts(12, c: C.mute)),
              ])),
      ])));
}

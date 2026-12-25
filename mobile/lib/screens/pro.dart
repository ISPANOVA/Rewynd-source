import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../ui/kit.dart';
import '../ui/pro_mark.dart';
import '../ui/theme.dart';
import 'auth.dart';

/// The App Store does not allow a code that switches features on inside an app.
bool get _ios => !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;

class ProScreen extends StatelessWidget {
  const ProScreen({super.key});

  Future<void> _code() async {
    if (!needAccount()) return;
    final c = await askText(L('كود Pro', 'Pro code'), hint: 'QUMRH-…', max: 32, ltr: true, yes: L('تفعيل', 'Use it'));
    if (c == null) return;
    await attempt(() async {
      final r = await Api.post('/api/s/pro/redeem', {'code': c});
      await app.refreshMe();
      toast(r['life'] == true ? L('أصبح لديك Pro مدى الحياة!', 'You now have Pro for life!') : L('تفعّل Pro لمدة ${r['days']} يومًا!', 'Pro is on for ${r['days']} days!'));
    });
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final me = app.me, on = me?.proOn ?? false, i = me?.proInfo ?? {};
        final perks = [
          (Icons.cloud_rounded, L('100 جيجابايت سحابية', '100 GB of cloud'), L('مقاطعك بجودتها الكاملة، حتى والكمبيوتر مغلق', 'Your clips in full quality, even while the PC is off')),
          (Icons.high_quality_rounded, L('نشر بالجودة الكاملة', 'Posts in full quality'), L('حتى 4K، بلا حد 40 ميجابايت', 'Up to 4K, without the 40 MB limit')),
          (Icons.gif_box_rounded, L('صورة وغلاف متحركان', 'Moving picture and cover'), L('GIF على ملفك', 'GIFs on your profile')),
          (Icons.workspace_premium_rounded, L('كل الإطارات وتأثيرات الاسم', 'Every frame and name effect'), L('مفتوحة من أول يوم', 'Open from day one')),
          (Icons.military_tech_rounded, L('علامة Pro تتطور معك', 'A Pro mark that grows'), L('يتغير شكلها كلما طالت مدة اشتراكك', 'Its shape changes the longer you stay')),
        ];
        return Scaffold(
            appBar: AppBar(title: const Text('Qumrh Pro')),
            body: ListView(padding: const EdgeInsets.fromLTRB(16, 8, 16, 32), children: [
              Center(child: Tap(onTap: on ? () => proSheet(me!) : null, child: ProGem(on ? me!.proTier : 'timeless', size: 96))),
              const SizedBox(height: 14),
              Text(on ? L('أنت مشترك في Pro', 'You’re on Pro') : L('المزيد من Qumrh', 'More of Qumrh'), textAlign: TextAlign.center, style: ts(23, w: 700)),
              if (on)
                Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Text(i['life'] == true ? L('مدى الحياة', 'For life') : L('حتى ${day((i['until'] as num).toInt())}', 'Until ${day((i['until'] as num).toInt())}'), textAlign: TextAlign.center, style: ts(14, c: C.text2))),
              if (on) ...[
                const SizedBox(height: 16),
                Tap(onTap: () => proSheet(me), scale: .98, child: Container(padding: const EdgeInsets.fromLTRB(16, 13, 16, 13), decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(18)), child: Column(children: [
                  Row(children: [Expanded(child: Text(L('علامتك الآن: ${tierName(me!.proTier)}', 'Your mark: ${tierName(me.proTier)}'), style: ts(14.5, w: 600))), const Icon(Icons.chevron_right_rounded, color: C.mute)]),
                  const SizedBox(height: 10),
                  ProProgress(me).bar(),
                ]))),
              ],
              const SizedBox(height: 20),
              Container(
                  decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(18)),
                  child: Column(children: [
                    for (final p in perks)
                      Padding(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12), child: Row(children: [Icon(p.$1, color: C.a, size: 26), const SizedBox(width: 14), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(p.$2, style: ts(15, w: 600)), Text(p.$3, style: ts(13, c: C.text2))]))]))
                  ])),
              const SizedBox(height: 18),
              if (!on) ...[
              Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(_ios ? L('إذا كان حسابك مشتركًا فستجد مزايا Pro هنا تلقائيًا.', 'If your account has Pro, it works here by itself.') : L('لا يمكن الاشتراك من داخل تطبيق الهاتف. إذا كان حسابك مشتركًا فستجد مزايا Pro هنا تلقائيًا.', 'You can’t subscribe inside the phone app. If your account has Pro, it works here by itself.'), textAlign: TextAlign.center, style: ts(13.5, c: C.text2, h: 1.6))),
              if (!_ios) Btn(L('لدي كود', 'I have a code'), wide: true, icon: Icons.redeem_rounded, onTap: _code),
              ],
            ]));
      });
}

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/shop.dart';
import '../ui/kit.dart';
import '../ui/pro_mark.dart';
import '../ui/theme.dart';
import 'auth.dart';

/// The App Store does not allow a code that switches features on inside an app.
bool get _ios => Shop.ios;

class ProScreen extends StatefulWidget {
  const ProScreen({super.key});
  @override
  State<ProScreen> createState() => _ProScreenState();
}

class _ProScreenState extends State<ProScreen> {
  String _plan = 'yearly';
  bool _looking = false;

  @override
  void initState() {
    super.initState();
    if (!(app.me?.proOn ?? false) && shop.plans.isEmpty) unawaited(shop.load());
  }

  Future<void> _buy() async {
    if (!needAccount()) return;
    final p = shop.plans.where((x) => x.id == _plan).firstOrNull ?? shop.plans.firstOrNull;
    if (p != null) await shop.buy(p);
  }

  Future<void> _restore() async {
    if (!needAccount()) return;
    setState(() => _looking = true);
    final n = await shop.restore();
    if (!mounted) return;
    setState(() => _looking = false);
    toast(n > 0 ? L('رجع اشتراكك ✨', 'Your subscription is back ✨') : L('لا يوجد اشتراك على حساب ${Shop.ios ? 'Apple' : 'Google'} هذا.', 'There is no subscription on this ${Shop.ios ? 'Apple' : 'Google'} account.'));
  }

  static String _trial(int d) => d == 7 ? L('أول أسبوع مجاني', 'First week free') : L('أول $d يوم مجانًا', 'First $d days free');

  /// The two ways to pay, with the store's prices.
  List<Widget> _plans() {
    if (shop.plans.isEmpty) {
      return [
        SizedBox(
            height: 92,
            child: Center(
                child: shop.loading
                    ? CircularProgressIndicator(color: C.a, strokeWidth: 2.6)
                    : Column(mainAxisSize: MainAxisSize.min, children: [
                        Text(L('لم نتمكن من عرض الأسعار من ${Shop.store}.', '${Shop.store} did not send the prices.'), textAlign: TextAlign.center, style: ts(13.5, c: C.text2)),
                        const SizedBox(height: 10),
                        Btn(L('حاول مرة أخرى', 'Try again'), kind: 1, small: true, onTap: shop.load),
                      ])))
      ];
    }
    final now = shop.plans.where((x) => x.id == _plan).firstOrNull ?? shop.plans.first;
    return [
      Row(children: [
        for (final (i, p) in shop.plans.indexed) ...[
          if (i > 0) const SizedBox(width: 10),
          Expanded(
              child: Semantics(
                  selected: p.id == now.id,
                  child: Tap(
                      onTap: () => setState(() => _plan = p.id),
                      scale: .98,
                      child: AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
                          decoration: BoxDecoration(color: C.card, borderRadius: leaf(22), border: Border.all(color: p.id == now.id ? C.a : C.line, width: 2)),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(p.id == 'yearly' ? L('سنوي', 'Yearly') : L('شهري', 'Monthly'), style: ts(14, w: 600, c: C.text2)),
                            const SizedBox(height: 4),
                            FittedBox(fit: BoxFit.scaleDown, alignment: AlignmentDirectional.centerStart, child: Text(iso(p.price), style: ts(20, w: 700))),
                            Text(p.id == 'yearly' ? L('كل سنة', 'every year') : L('كل شهر', 'every month'), style: ts(12.5, c: C.mute)),
                          ])))))
        ]
      ]),
      const SizedBox(height: 14),
      Btn(now.trialDays > 0 ? L('ابدأ التجربة المجانية', 'Start the free trial') : L('اشترك الآن', 'Subscribe'), wide: true, icon: Icons.workspace_premium_rounded, busy: shop.busy, onTap: _buy),
      const SizedBox(height: 10),
      Text(
          '${now.trialDays > 0 ? L('${_trial(now.trialDays)}، وبعدها ${iso(now.price)} ${now.id == 'yearly' ? 'كل سنة' : 'كل شهر'}.', '${_trial(now.trialDays)}, then ${now.price} ${now.id == 'yearly' ? 'every year' : 'every month'}.') : L('${iso(now.price)} ${now.id == 'yearly' ? 'كل سنة' : 'كل شهر'}.', '${now.price} ${now.id == 'yearly' ? 'every year' : 'every month'}.')} ${(Shop.ios ? L('يتجدد وحده إلى أن تلغيه، وتقدر تلغيه في أي وقت من إعدادات الآيفون ← حسابك ← الاشتراكات، قبل موعد التجديد بـ 24 ساعة على الأقل.', 'It renews by itself until you cancel, any time, in your iPhone’s Settings → your name → Subscriptions, at least 24 hours before it renews.') : L('يتجدد وحده إلى أن تلغيه، وتقدر تلغيه في أي وقت من Google Play.', 'It renews by itself until you cancel, any time, in Google Play.'))}',
          textAlign: TextAlign.center,
          style: ts(12.5, c: C.text2, h: 1.6)),
      const SizedBox(height: 14),
    ];
  }

  Future<void> _code() async {
    if (!needAccount()) return;
    final c = await askText(L('كود Pro', 'Pro code'), hint: 'QUMRH-…', max: 32, ltr: true, yes: L('تفعيل', 'Use it'));
    if (c == null) return;
    await attempt(() async {
      final r = await Api.post('/api/s/pro/redeem', {'code': c});
      await app.refreshMe();
      toast(r['life'] == true ? L('أصبح عندك Pro مدى الحياة!', 'You now have Pro for life!') : L('تفعّل Pro لمدة ${r['days']} يومًا!', 'Pro is on for ${r['days']} days!'));
    });
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: Listenable.merge([app, shop]),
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
                Tap(onTap: () => proSheet(me), scale: .98, child: Container(padding: const EdgeInsets.fromLTRB(16, 13, 16, 13), decoration: BoxDecoration(color: C.card, borderRadius: leaf(24)), child: Column(children: [
                  Row(children: [Expanded(child: Text(L('علامتك الآن: ${tierName(me!.proTier)}', 'Your mark: ${tierName(me.proTier)}'), style: ts(14.5, w: 600))), Icon(Icons.chevron_right_rounded, color: C.mute)]),
                  const SizedBox(height: 10),
                  ProProgress(me).bar(),
                ]))),
              ],
              const SizedBox(height: 20),
              Container(
                  decoration: BoxDecoration(color: C.card, borderRadius: leaf(24)),
                  child: Column(children: [
                    for (final p in perks)
                      Padding(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12), child: Row(children: [Icon(p.$1, color: C.ink, size: 26), const SizedBox(width: 14), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(p.$2, style: ts(15, w: 600)), Text(p.$3, style: ts(13, c: C.text2))]))]))
                  ])),
              const SizedBox(height: 18),
              if (on && Shop.ios && i['src'] == 'apple')
                Btn(L('إدارة الاشتراك', 'Manage subscription'), wide: true, kind: 1, icon: Icons.open_in_new_rounded, onTap: () => launchUrl(Uri.parse('https://apps.apple.com/account/subscriptions'), mode: LaunchMode.externalApplication)),
              if (on && Shop.here && !Shop.ios && i['src'] == 'play')
                Btn(L('إدارة الاشتراك', 'Manage subscription'), wide: true, kind: 1, icon: Icons.open_in_new_rounded, onTap: () => launchUrl(Uri.parse('https://play.google.com/store/account/subscriptions?sku=${Shop.product}&package=com.qumrh.app'), mode: LaunchMode.externalApplication)),
              if (!on) ...[
              if (Shop.here && i['off'] != true) ..._plans(),
              Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(_ios ? L('إذا كان حسابك مشتركًا فستجد مزايا Pro هنا تلقائيًا.', 'If your account has Pro, it works here by itself.') : L('إذا كنت مشتركًا من الكمبيوتر فستجد Pro هنا على نفس الحساب.', 'If you subscribed on your PC, Pro is here too on the same account.'), textAlign: TextAlign.center, style: ts(13.5, c: C.text2, h: 1.6))),
              if (!_ios) Btn(L('عندي كود', 'I have a code'), wide: true, kind: Shop.here ? 1 : 0, icon: Icons.redeem_rounded, onTap: _code),
              if (Shop.here) Padding(padding: const EdgeInsets.only(top: 6), child: Btn(L('استرجاع اشتراكي', 'Restore my subscription'), wide: true, kind: 2, busy: _looking, onTap: _restore)),
              // the stores want both pages one tap away from where one pays
              if (Shop.here)
                Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  for (final (t, u) in [(L('الشروط', 'Terms'), 'terms'), (L('الخصوصية', 'Privacy'), 'privacy')]) TextButton(onPressed: () => launchUrl(Uri.parse('https://qumrh.com/$u'), mode: LaunchMode.inAppBrowserView), child: Text(t, style: ts(13, c: C.text2))),
                ]),
              ],
            ]));
      });
}

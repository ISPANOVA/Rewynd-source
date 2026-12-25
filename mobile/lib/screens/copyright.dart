import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../ui/kit.dart';
import '../ui/rich.dart';
import '../ui/theme.dart';
import 'auth.dart';
import 'support.dart';

const _mail = 'support@qumrh.com';

/// Copyright, inside the app: what is allowed, how to ask for something to be removed, and what the player can answer.
class CopyrightScreen extends StatelessWidget {
  const CopyrightScreen({super.key});

  Widget _h(String t) => Padding(padding: const EdgeInsets.only(top: 22, bottom: 6), child: Text(t, style: ts(17, w: 700)));
  Widget _p(String t) => Text(t, style: ts(14, c: C.text2, h: 1.7));
  Widget _li(String t) => Padding(
      padding: const EdgeInsets.only(top: 7),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Container(margin: const EdgeInsets.only(top: 9), width: 6, height: 6, decoration: const BoxDecoration(color: C.a, shape: BoxShape.circle)), const SizedBox(width: 11), Expanded(child: _p(t))]));

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('حقوق النشر (DMCA)', 'Copyright (DMCA)'))),
      body: ListView(padding: EdgeInsets.fromLTRB(20, 4, 20, 24 + MediaQuery.paddingOf(context).bottom), children: [
        _p(L('نحترم حقوق أصحاب الأعمال، ونطلب من كل من ينشر في Qumrh أن يحترمها. إذا وجدت عملك منشورًا هنا دون إذنك، أخبرنا وسنزيله.', 'We respect the rights of people who make things, and everyone who posts on Qumrh has to as well. If your work is posted here without your permission, tell us and we will take it down.')),
        const SizedBox(height: 16),
        Btn(L('الإبلاغ عن انتهاك حقوق نشر', 'Report a copyright problem'), icon: Icons.copyright_rounded, wide: true, onTap: () {
          if (needAccount()) push<void>(const CopyrightForm());
        }),
        const SizedBox(height: 8),
        Btn(_mail, icon: Icons.mail_rounded, wide: true, kind: 1, onTap: () => openUrl('mailto:$_mail?subject=${Uri.encodeComponent('Copyright notice (DMCA)')}')),
        _h(L('ما الذي يحق لك نشره', 'What you may post')),
        _li(L('مقاطع سجّلتها بنفسك من لعبك، وفق قواعد صاحب اللعبة.', 'Clips you recorded yourself from your own play, within the rules of the game’s owner.')),
        _li(L('لا تنشر مقاطع لاعبين آخرين أو أفلامًا أو بثًّا أو موسيقى لا تملك حق نشرها.', 'Not other players’ clips, films, broadcasts or music you have no right to post.')),
        _h(L('ما نحتاجه في البلاغ', 'What a notice needs')),
        _li(L('وصف العمل الأصلي، ورابطه إن وُجد.', 'What the original work is, with a link to it if there is one.')),
        _li(L('رابط المقطع أو الملف الشخصي في Qumrh.', 'The link of the clip or profile on Qumrh.')),
        _li(L('اسمك الكامل وبريد إلكتروني نتواصل معك عليه.', 'Your full name and an e-mail we can reach you at.')),
        _li(L('إقرار بأنك تعتقد بحسن نية أن الاستخدام غير مصرح به من صاحب الحق أو وكيله أو القانون.', 'A statement that you believe in good faith the use is not allowed by the owner, its agent or the law.')),
        _li(L('إقرار بأن المعلومات صحيحة، وأنك صاحب الحق أو مفوّض عنه، تحت طائلة عقوبة شهادة الزور.', 'A statement, under penalty of perjury, that the information is accurate and you are the owner or act for the owner.')),
        _li(L('توقيعك: كتابة اسمك الكامل تكفي.', 'Your signature: typing your full name is enough.')),
        _h(L('ماذا يحدث بعد ذلك', 'What happens next')),
        _p(L('يراجع الفريق البلاغ، ويزيل المقطع إذا كان مكتملًا، ويخبر من نشره بالسبب. البلاغ الكاذب عمدًا قد يحمّلك مسؤولية قانونية.', 'The team reviews the notice, takes the clip down if the notice is complete, and tells the person who posted it why. A knowingly false notice can make you legally responsible.')),
        _h(L('إذا أُزيل مقطعك بالخطأ', 'If your clip was removed by mistake')),
        _p(L('أرسل اعتراضًا من الزر نفسه أو بالبريد: رابط المقطع المحذوف، واسمك وبريدك، وسبب اعتقادك أنه أُزيل بالخطأ، وإقرار بصحة ذلك تحت طائلة عقوبة شهادة الزور، وتوقيعك. نرسل الاعتراض إلى مقدّم البلاغ، وقد نعيد المقطع إن لم يلجأ إلى القضاء.', 'Send a counter-notice with the same button or by e-mail: the link of the removed clip, your name and e-mail, why you believe it was a mistake, a statement under penalty of perjury that this is true, and your signature. We pass it to the person who sent the notice, and may put the clip back if they do not go to court.')),
        _h(L('تكرار الانتهاك', 'Repeat infringement')),
        _p(L('نغلق حسابات من يكررون نشر أعمال غيرهم.', 'We close the accounts of people who keep posting work that is not theirs.')),
        _h(L('أسماء الألعاب وصورها', 'Game names and pictures')),
        _p(L('أسماء الألعاب وشعاراتها وصورها ملك لأصحابها، وتظهر هنا للتعريف باللعبة فقط. Qumrh ليس تابعًا لهم ولا مدعومًا منهم.', 'Game names, logos and pictures belong to their owners and only show here to tell which game a clip is from. Qumrh is not affiliated with or endorsed by them.')),
        const SizedBox(height: 20),
        Text(L('آخر تحديث: 25 ديسمبر 2026', 'Last updated: 25 December 2026'), style: ts(12, c: C.mute)),
      ]));
}

class CopyrightForm extends StatefulWidget {
  const CopyrightForm({super.key, this.link = ''});
  final String link;
  @override
  State<CopyrightForm> createState() => _CopyrightFormState();
}

class _CopyrightFormState extends State<CopyrightForm> {
  bool _busy = false, _good = false, _true = false, _counter = false;
  late final _link = TextEditingController(text: widget.link);
  final _work = TextEditingController(), _name = TextEditingController(), _mailC = TextEditingController();

  @override
  void dispose() {
    for (final x in [_link, _work, _name, _mailC]) {
      x.dispose();
    }
    super.dispose();
  }

  bool get _ok => _link.text.trim().isNotEmpty && _work.text.trim().length > 9 && _name.text.trim().length > 3 && RegExp(r'^[^\s@]+@[^\s@]+\.[a-z]{2,}$', caseSensitive: false).hasMatch(_mailC.text.trim()) && _true && (_counter || _good);

  Future<void> _send() async {
    setState(() => _busy = true);
    String? id;
    await attempt(() async {
      final v = kIsWeb ? '' : (await PackageInfo.fromPlatform()).version;
      id = '${(await Api.post('/api/s/tickets', {
            'kind': 'copyright',
            'subject': _counter ? L('اعتراض على إزالة مقطع', 'Copyright counter-notice') : L('بلاغ حقوق نشر', 'Copyright notice'),
            'body': [
              '${L('الرابط في Qumrh', 'Link on Qumrh')}: ${_link.text.trim()}',
              '${_counter ? L('سبب الاعتراض', 'Why it was a mistake') : L('العمل الأصلي', 'Original work')}: ${_work.text.trim()}',
              '${L('الاسم', 'Name')}: ${_name.text.trim()}',
              '${L('البريد', 'E-mail')}: ${_mailC.text.trim()}',
              if (!_counter) '✓ ${_goodText()}',
              '✓ ${_trueText()}',
              '${L('التوقيع', 'Signature')}: ${_name.text.trim()}',
            ].join('\n'),
            'info': {'lang': app.lang, 'version': 'phone $v', 'os': kIsWeb ? 'web' : Platform.operatingSystem}
          }))['id']}';
    });
    if (!mounted) return;
    setState(() => _busy = false);
    if (id != null) {
      Navigator.pop(context);
      await push<void>(TicketScreen(id: id!));
    }
  }

  String _goodText() => L('أعتقد بحسن نية أن هذا الاستخدام غير مصرح به من صاحب الحق أو وكيله أو القانون.', 'I believe in good faith that this use is not allowed by the copyright owner, its agent or the law.');
  String _trueText() => _counter
      ? L('أقر، تحت طائلة عقوبة شهادة الزور، بأن المقطع أُزيل بالخطأ وأن ما كتبته صحيح.', 'I state, under penalty of perjury, that the clip was removed by mistake and what I wrote is true.')
      : L('أقر، تحت طائلة عقوبة شهادة الزور، بأن المعلومات صحيحة وأنني صاحب الحق أو مفوّض عنه.', 'I state, under penalty of perjury, that this information is accurate and that I own the right or act for its owner.');

  Widget _check(bool v, String t, ValueChanged<bool> f) => PressInk(
      onTap: () => f(!v),
      child: Padding(padding: const EdgeInsets.symmetric(vertical: 6), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Checkbox(value: v, activeColor: C.a, checkColor: C.onA, onChanged: (x) => f(x ?? false)), Expanded(child: Padding(padding: const EdgeInsets.only(top: 11), child: Text(t, style: ts(13, c: C.text2, h: 1.55))))])));

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('بلاغ حقوق نشر', 'Copyright notice'))),
      body: ListView(padding: EdgeInsets.fromLTRB(16, 4, 16, 24 + MediaQuery.paddingOf(context).bottom), children: [
        Seg<bool>(value: _counter, onChanged: (v) => setState(() => _counter = v), items: [(false, L('إزالة عملي', 'Remove my work')), (true, L('إعادة مقطعي', 'Restore my clip'))]),
        const SizedBox(height: 16),
        TextField(controller: _link, textDirection: TextDirection.ltr, autocorrect: false, keyboardType: TextInputType.url, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: L('رابط المقطع في Qumrh', 'Link of the clip on Qumrh'))),
        const SizedBox(height: 10),
        TextField(controller: _work, minLines: 4, maxLines: 8, maxLength: 2000, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: _counter ? L('لماذا أُزيل بالخطأ؟', 'Why was it a mistake?') : L('ما العمل الأصلي؟ أضف رابطه إن وُجد', 'What is the original work? Add its link if there is one'))),
        const SizedBox(height: 4),
        TextField(controller: _name, maxLength: 80, buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: L('اسمك الكامل (وهو توقيعك)', 'Your full name (this is your signature)'))),
        const SizedBox(height: 10),
        TextField(controller: _mailC, textDirection: TextDirection.ltr, keyboardType: TextInputType.emailAddress, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: L('بريدك الإلكتروني', 'Your e-mail'))),
        const SizedBox(height: 8),
        if (!_counter) _check(_good, _goodText(), (v) => setState(() => _good = v)),
        _check(_true, _trueText(), (v) => setState(() => _true = v)),
        const SizedBox(height: 14),
        Btn(L('إرسال إلى الفريق', 'Send to the team'), wide: true, busy: _busy, onTap: _ok ? _send : null),
      ]));
}

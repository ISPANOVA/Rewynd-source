import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../core/phone.dart';
import '../ui/kit.dart';
import '../ui/rich.dart' show openUrl;
import '../ui/theme.dart';

/// This version was stopped: the only thing left to do in it is to get the new one.
class UpdateScreen extends StatelessWidget {
  const UpdateScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      body: SafeArea(
          child: Padding(
              padding: const EdgeInsets.all(28),
              child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                const Logo(size: 92),
                const SizedBox(height: 26),
                Text(L('حدّث Qumrh للمتابعة', 'Update Qumrh to go on'), textAlign: TextAlign.center, style: ts(24, w: 700)),
                const SizedBox(height: 8),
                Text(phone.text(app.ar).isNotEmpty ? phone.text(app.ar) : L('هذا الإصدار توقف. حسابك ومقاطعك كما هي.', 'This version has stopped. Your account and clips are as you left them.'), textAlign: TextAlign.center, style: ts(15, c: C.text2, h: 1.6)),
                const SizedBox(height: 26),
                if (phone.store.isNotEmpty) Btn(L('تحديث الآن', 'Update now'), wide: true, icon: Icons.download_rounded, onTap: () => openUrl(phone.store)),
                const SizedBox(height: 10),
                Btn(L('فحص مرة أخرى', 'Check again'), wide: true, kind: 1, onTap: phone.load),
              ]))));
}

/// The update message over whatever is open: once for each one. True = take me to the store.
Future<bool> updateNote({required String version, required String text}) async =>
    await sheet<bool>((c) => Padding(
        padding: const EdgeInsets.fromLTRB(22, 4, 22, 18),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Center(child: Logo(size: 66)),
          const SizedBox(height: 16),
          Text(L('تحديث جديد لـ Qumrh', 'A new Qumrh update'), textAlign: TextAlign.center, style: ts(21, w: 700)),
          const SizedBox(height: 4),
          Text(L('الإصدار ${iso(version)}', 'Version $version'), textAlign: TextAlign.center, style: ts(13, c: C.mute)),
          const SizedBox(height: 12),
          ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 260),
              child: SingleChildScrollView(child: Text(text.isNotEmpty ? text : L('حدّث التطبيق لتحصل على آخر المزايا والإصلاحات.', 'Update to get the newest features and fixes.'), textAlign: TextAlign.center, style: ts(15, c: C.text2, h: 1.65)))),
          const SizedBox(height: 20),
          Btn(L('تحديث الآن', 'Update now'), wide: true, icon: Icons.download_rounded, onTap: () => Navigator.pop(c, true)),
          const SizedBox(height: 8),
          Btn(L('لاحقًا', 'Later'), wide: true, kind: 1, onTap: () => Navigator.pop(c, false)),
        ]))) ??
    false;

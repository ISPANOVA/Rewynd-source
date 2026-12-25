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
                Text(L('هذا الإصدار لم يعد يعمل. حسابك ومقاطعك كما هي.', 'This version no longer works. Your account and clips are as you left them.'), textAlign: TextAlign.center, style: ts(15, c: C.text2, h: 1.6)),
                const SizedBox(height: 26),
                if (phone.store.isNotEmpty) Btn(L('تحديث الآن', 'Update now'), wide: true, icon: Icons.download_rounded, onTap: () => openUrl(phone.store)),
                const SizedBox(height: 10),
                Btn(L('فحص مرة أخرى', 'Check again'), wide: true, kind: 1, onTap: phone.load),
              ]))));
}

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'auth.dart';

/// The first time: the logo winds back into place, then two choices.
class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});
  @override
  State<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends State<WelcomeScreen> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500))..forward();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  Widget _in(double from, Widget w) => AnimatedBuilder(
      animation: _c,
      builder: (_, child) {
        final v = Curves.easeOutCubic.transform(((_c.value - from) / (1 - from)).clamp(0, 1));
        return Opacity(opacity: v, child: Transform.translate(offset: Offset(0, 22 * (1 - v)), child: child));
      },
      child: w);

  @override
  Widget build(BuildContext context) => Scaffold(
      body: Stack(children: [
        Positioned(top: -150, right: -130, child: Opacity(opacity: .07, child: Logo(size: 460, color: C.a))),
        SafeArea(
            child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 10, 24, 20),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(onPressed: () => app.set('lang', app.ar ? 'en' : 'ar'), child: Text(app.ar ? 'English' : 'العربية', style: ts(14, w: 600, c: C.text2)))),
                  const Spacer(flex: 2),
                  AnimatedBuilder(
                      animation: _c,
                      builder: (_, child) => Align(alignment: AlignmentDirectional.centerStart, child: Transform.rotate(angle: (1 - Curves.easeOutQuart.transform(_c.value)) * math.pi * 5, child: child)),
                      child: const Logo(size: 92)),
                  const SizedBox(height: 30),
                  _in(.35, Text(L('لحظاتك،\nفي جيبك.', 'Your moments,\nin your pocket.'), style: ts(38, w: 800, h: 1.25))),
                  const SizedBox(height: 14),
                  _in(.5, Text(L('كل ما سجّلته على الكمبيوتر معك. شاهده وانشره من أي مكان.', 'Everything you recorded on your PC, with you. Watch it and post it from anywhere.'), style: ts(16, c: C.text2, h: 1.65))),
                  const Spacer(flex: 3),
                  _in(
                      .6,
                      Btn(L('تسجيل الدخول أو حساب جديد', 'Sign in or create an account'), wide: true, onTap: () {
                        app.set('onboarded', true);
                        WidgetsBinding.instance.addPostFrameCallback((_) => push<void>(const SignInScreen(), full: true));
                      })),
                  const SizedBox(height: 10),
                  _in(.7, Btn(L('تصفّح أولًا', 'Look around first'), kind: 1, wide: true, onTap: () => app.set('onboarded', true))),
                ]))),
      ]));
}

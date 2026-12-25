// How smooth scrolling is: the home list and the full-screen clips are swiped like a hand does it, and every frame's time is noted.
// Run in profile mode against tool/perf_srv.py (see tool/perf.sh).
import 'dart:async';
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:qumrh/core/api.dart';
import 'package:qumrh/core/app_state.dart';
import 'package:qumrh/core/models.dart';
import 'package:qumrh/screens/home.dart';
import 'package:qumrh/screens/post_screen.dart';
import 'package:qumrh/ui/kit.dart';
import 'package:qumrh/ui/theme.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized().framePolicy = LiveTestWidgetsFlutterBindingFramePolicy.fullyLive;

  Future<void> measure(WidgetTester t, String name, Widget page, {required int swipes, required double by, required int rest}) async {
    await t.pumpWidget(MaterialApp(navigatorKey: navKey, scaffoldMessengerKey: snackKey, theme: buildTheme(), home: Directionality(textDirection: TextDirection.rtl, child: Scaffold(body: page))));
    await Future<void>.delayed(const Duration(seconds: 7));
    final l = <FrameTiming>[];
    void note(List<FrameTiming> x) => l.addAll(x);
    SchedulerBinding.instance.addTimingsCallback(note);
    final s = t.view.physicalSize / t.view.devicePixelRatio;
    for (var i = 0; i < swipes; i++) {
      await t.timedDragFrom(Offset(s.width * .5, s.height * .72), Offset(0, -s.height * by), const Duration(milliseconds: 180));
      await Future<void>.delayed(Duration(milliseconds: rest));
    }
    await Future<void>.delayed(const Duration(seconds: 1));
    SchedulerBinding.instance.removeTimingsCallback(note);
    String p(List<int> v) {
      v.sort();
      double at(double q) => v[(v.length * q).floor().clamp(0, v.length - 1)] / 1000;
      return 'middle ${at(.5).toStringAsFixed(1)} ms, 90% ${at(.9).toStringAsFixed(1)}, 99% ${at(.99).toStringAsFixed(1)}, worst ${at(1).toStringAsFixed(1)}, over 16 ms ${v.where((x) => x > 16600).length}, over 32 ms ${v.where((x) => x > 32000).length}';
    }

    // ignore: avoid_print
    print('RESULT $name: ${l.length} frames | work: ${p([for (final f in l) f.buildDuration.inMicroseconds])} | drawing: ${p([for (final f in l) f.rasterDuration.inMicroseconds])}');
  }

  testWidgets('scrolling', (t) async {
    await app.load();
    final shown = ValueNotifier(true);
    await measure(t, 'home list', HomeScreen(shown: shown), swipes: 16, by: .5, rest: 900);
    shown.value = false;
    final posts = Post.list((await Api.get('/api/s/feed'))['posts']);
    await measure(t, 'full screen clips', ReelsScreen(posts: posts), swipes: 14, by: .45, rest: 1300);
  }, timeout: const Timeout(Duration(minutes: 6)));
}

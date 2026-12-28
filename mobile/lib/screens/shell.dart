import 'dart:async';

import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../core/live.dart';
import '../core/mine.dart';
import '../core/models.dart';
import '../ui/bar.dart';
import '../ui/outbar.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'auth.dart';
import 'create.dart';
import 'explore.dart';
import 'home.dart';
import 'library.dart';
import 'messages.dart';
import 'notifications.dart';
import 'post_screen.dart';
import 'pro.dart';
import 'profile.dart';
import 'remote.dart' show pcSaveNow;

/// A notice that arrived through Firebase was touched: straight to what it is about.
void openPush(Map<String, dynamic> d) {
  if (!app.signedIn) return;
  final g = '${d['group'] ?? ''}', k = '${d['kind'] ?? ''}', post = '${d['post'] ?? ''}', user = '${d['user'] ?? ''}';
  if (g == 'dm') {
    if (user.isEmpty) return openFromNotice('dm');
    unawaited(push<void>(ChatScreen(user: User({'handle': user, 'name': user}))));
  } else if (g == 'pc') {
    toLibrary.value++;
  } else if (k == 'proend') {
    unawaited(push<void>(const ProScreen()));
  } else if (k == 'follow' || k == 'faccept') {
    unawaited(push<void>(ProfileScreen(handle: user)));
  } else if (post.isNotEmpty && k != 'ticket') {
    unawaited(push<void>(PostScreen(id: post, comments: const ['comment', 'reply', 'mention'].contains(k))));
  } else {
    openFromNotice('notes');
  }
}

/// Goes up when the library should be shown (a clip arrived from the PC).
final toLibrary = ValueNotifier<int>(0);

void openFromNotice(String w) {
  if (!app.signedIn) return;
  if (w == 'dm') unawaited(push<void>(const MessagesScreen()));
  if (w == 'notes') unawaited(push<void>(const NotificationsScreen()));
}

/// The five places of the app, with the bar under them.
class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _i = 0;
  final _homeOn = ValueNotifier(true);
  final _home = GlobalKey<HomeScreenState>(), _me = GlobalKey<ProfileScreenState>(), _library = GlobalKey<LibraryScreenState>();

  void _lib() {
    navKey.currentState?.popUntil((r) => r.isFirst);
    if (_i != 3) {
      _go(3);
    } else {
      unawaited(_library.currentState?.load());
    }
  }

  @override
  void initState() {
    super.initState();
    toLibrary.addListener(_lib);
    live.addListener(_hint);
  }

  @override
  void dispose() {
    toLibrary.removeListener(_lib);
    live.removeListener(_hint);
    _homeOn.dispose();
    super.dispose();
  }

  Future<void> _new() async {
    app.bump();
    _homeOn.value = false;
    await createStart();
    if (mounted) _homeOn.value = _i == 0;
  }

  /// The mark was held: the last minute is saved on the PC, from any place of the app.
  Future<void> _keep() async {
    app.bump();
    await pcSaveNow();
  }

  /// Said once, the first time a PC is there to hear it.
  void _hint() {
    if (live.pcs.isEmpty || app.prefs.getBool('holdHint') == true) return;
    live.removeListener(_hint);
    unawaited(app.prefs.setBool('holdHint', true));
    Timer(const Duration(seconds: 4), () {
      if (mounted) toast(L('اضغط مطولًا على شعار Qumrh في الأسفل لحفظ آخر دقيقة على الكمبيوتر.', 'Hold the Qumrh mark below to save the last minute on your PC.'));
    });
  }

  void _go(int i) {
    if (i == 2) return unawaited(_new());
    app.tick();
    if (mine.picked != null) mine.pickMode(false);
    if (i == _i) {
      if (i == 0) _home.currentState?.top();
      if (i == 4) unawaited(_me.currentState?.reload());
      if (i == 3) unawaited(_library.currentState?.load());
      return;
    }
    if (i == 4 && !needAccount()) return setState(() {});
    setState(() => _i = i);
    _homeOn.value = i == 0;
  }

  Widget _page(int i) => switch (i) {
        0 => HomeScreen(key: _home, shown: _homeOn),
        1 => const ExploreScreen(),
        3 => LibraryScreen(key: _library),
        4 => app.me == null ? const Rewinding() : ProfileScreen(key: _me, handle: app.me!.handle, root: true),
        _ => const SizedBox.shrink()
      };

  @override
  Widget build(BuildContext context) => PopScope(
      canPop: _i == 0,
      onPopInvokedWithResult: (done, _) {
        if (done) return;
        if (mine.picked != null) {
          mine.pickMode(false);
        } else {
          _go(0);
        }
      },
      child: Scaffold(
          extendBody: true, // the bar floats over the page
          body: Places(index: _i, count: 5, page: _page),
          bottomNavigationBar: Column(mainAxisSize: MainAxisSize.min, children: [OutBar(), ListenableBuilder(
              listenable: app,
              builder: (_, _) => QBar(index: _i, onTap: _go, onHold: _keep, items: [
                    BarItem(L('الرئيسية', 'Home'), icon: BarIcon.home),
                    BarItem(L('استكشف', 'Explore'), icon: BarIcon.find),
                    BarItem(L('منشور جديد', 'New post'), icon: BarIcon.add),
                    BarItem(L('مكتبتي', 'Library'), icon: BarIcon.clips),
                    BarItem(L('ملفي', 'Me'),
                        face: (on) => app.me == null
                            ? Icon(on ? Icons.person_rounded : Icons.person_outline_rounded, size: 27, color: on ? C.text : C.mute)
                            : AnimatedContainer(
                                duration: Duration(milliseconds: 200),
                                padding: EdgeInsets.all(2),
                                decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: on ? C.text : Colors.transparent, width: 2)),
                                child: Avatar(app.me, size: 28, frame: ''))),
                  ]))])));
}

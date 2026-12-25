import 'dart:async';

import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'auth.dart';
import 'create.dart';
import 'explore.dart';
import 'home.dart';
import 'library.dart';
import 'messages.dart';
import 'notifications.dart';
import 'profile.dart';

void openFromNotice(String w) {
  if (!app.signedIn) return;
  if (w == 'dm') unawaited(push<void>(const MessagesScreen()));
  if (w == 'notes') unawaited(push<void>(const NotificationsScreen()));
}

/// The five places of the app.
class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _i = 0;
  final _homeOn = ValueNotifier(true);
  final _home = GlobalKey<HomeScreenState>(), _me = GlobalKey<ProfileScreenState>(), _lib = GlobalKey<LibraryScreenState>();
  final Set<int> _built = {0};

  @override
  void dispose() {
    _homeOn.dispose();
    super.dispose();
  }

  void _go(int i) {
    app.tick();
    if (i == _i) {
      if (i == 0) _home.currentState?.top();
      if (i == 4) unawaited(_me.currentState?.reload());
      if (i == 3) unawaited(_lib.currentState?.load());
      return;
    }
    if (i == 4 && !needAccount()) return;
    setState(() {
      _i = i;
      _built.add(i);
    });
    _homeOn.value = i == 0;
  }

  Widget _page(int i) => switch (i) {
        0 => HomeScreen(key: _home, shown: _homeOn),
        1 => const ExploreScreen(),
        3 => LibraryScreen(key: _lib),
        4 => app.me == null ? const Rewinding() : ProfileScreen(key: _me, handle: app.me!.handle, root: true),
        _ => const SizedBox.shrink()
      };

  @override
  Widget build(BuildContext context) => PopScope(
      canPop: _i == 0,
      onPopInvokedWithResult: (done, _) {
        if (!done) _go(0);
      },
      child: Scaffold(
          body: IndexedStack(index: _i, children: [for (var i = 0; i < 5; i++) TickerMode(enabled: i == _i, child: _built.contains(i) ? _page(i) : const SizedBox.shrink())]),
          bottomNavigationBar: Container(
              decoration: BoxDecoration(color: C.bg, border: const Border(top: BorderSide(color: C.line))),
              child: SafeArea(
                  top: false,
                  child: SizedBox(
                      height: 60,
                      child: Row(children: [
                        _tab(0, Icons.home_rounded, Icons.home_outlined, L('الرئيسية', 'Home')),
                        _tab(1, Icons.explore_rounded, Icons.explore_outlined, L('استكشف', 'Explore')),
                        Expanded(
                            child: Semantics(
                                button: true,
                                label: L('منشور جديد', 'New post'),
                                child: GestureDetector(
                                    behavior: HitTestBehavior.opaque,
                                    onTap: () async {
                                      app.bump();
                                      _homeOn.value = false;
                                      await createStart();
                                      if (mounted) _homeOn.value = _i == 0;
                                    },
                                    child: Center(
                                        child: Container(
                                            width: 48,
                                            height: 44,
                                            decoration: BoxDecoration(color: C.a, borderRadius: const BorderRadiusDirectional.only(topStart: Radius.circular(22), topEnd: Radius.circular(22), bottomStart: Radius.circular(22), bottomEnd: Radius.circular(5))),
                                            child: Icon(Icons.add_rounded, size: 28, color: C.onA)))))),
                        _tab(3, Icons.video_library_rounded, Icons.video_library_outlined, L('مكتبتي', 'Library')),
                        Expanded(
                            child: Semantics(
                                button: true,
                                label: L('ملفي', 'Me'),
                                child: InkResponse(
                                    onTap: () => _go(4),
                                    child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                                      if (app.me == null) Icon(Icons.person_outline_rounded, size: 25, color: _i == 4 ? C.text : C.mute) else SizedBox.square(dimension: 25, child: DecoratedBox(position: DecorationPosition.foreground, decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: _i == 4 ? C.a : Colors.transparent, width: 2)), child: Avatar(app.me, size: 25, frame: ''))),
                                      const SizedBox(height: 3),
                                      Text(L('ملفي', 'Me'), textScaler: TextScaler.noScaling, style: ts(10.5, w: _i == 4 ? 700 : 500, c: _i == 4 ? C.text : C.mute)),
                                    ])))),
                      ]))))));

  Widget _tab(int i, IconData on, IconData off, String t) => Expanded(
      child: Semantics(
          button: true,
          selected: i == _i,
          child: InkResponse(
              onTap: () => _go(i),
              child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                Icon(i == _i ? on : off, size: 25, color: i == _i ? C.text : C.mute),
                const SizedBox(height: 3),
                Text(t, textScaler: TextScaler.noScaling, style: ts(10.5, w: i == _i ? 700 : 500, c: i == _i ? C.text : C.mute)),
              ]))));
}

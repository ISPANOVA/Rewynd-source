import 'dart:async';

import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../ui/dock.dart';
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

/// The five places of the app, with the floating bar over them.
class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _i = 0;
  bool _folded = false;
  double _run = 0;
  final _homeOn = ValueNotifier(true);
  final _home = GlobalKey<HomeScreenState>(), _me = GlobalKey<ProfileScreenState>(), _lib = GlobalKey<LibraryScreenState>();

  @override
  void dispose() {
    _homeOn.dispose();
    super.dispose();
  }

  void _fold(bool v) {
    if (v != _folded && mounted) setState(() => _folded = v);
  }

  /// Down a page: the bar folds once the finger has gone a little way in one run; up again, or back at the top, it opens.
  bool _scrolled(ScrollNotification n) {
    if (n.metrics.axis != Axis.vertical) return false;
    if (n is ScrollUpdateNotification) {
      final d = n.scrollDelta ?? 0;
      if (n.metrics.pixels <= n.metrics.minScrollExtent + 8) {
        _run = 0;
        _fold(false);
        return false;
      }
      if (d != 0 && d.sign != _run.sign) _run = 0;
      _run += d;
      if (_run > 34) _fold(true);
      if (_run < -34) _fold(false);
    }
    return false;
  }

  Future<void> _new() async {
    app.bump();
    _homeOn.value = false;
    await createStart();
    if (mounted) _homeOn.value = _i == 0;
  }

  void _go(int i) {
    if (i == 2) return unawaited(_new());
    app.tick();
    _run = 0;
    if (i == _i) {
      _fold(false);
      if (i == 0) _home.currentState?.top();
      if (i == 4) unawaited(_me.currentState?.reload());
      if (i == 3) unawaited(_lib.currentState?.load());
      return;
    }
    if (i == 4 && !needAccount()) return setState(() {});
    setState(() {
      _i = i;
      _folded = false;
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
          extendBody: true,
          body: NotificationListener<ScrollNotification>(onNotification: _scrolled, child: Places(index: _i, count: 5, page: _page)),
          bottomNavigationBar: RepaintBoundary(
              child: Dock(index: _i, folded: _folded, onTap: _go, onUnfold: () => _fold(false), items: [
            DockItem(L('الرئيسية', 'Home'), on: Icons.home_rounded, off: Icons.home_outlined),
            DockItem(L('استكشف', 'Explore'), on: Icons.explore_rounded, off: Icons.explore_outlined),
            DockItem(L('منشور جديد', 'New post'),
                face: (near) => Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                        color: near ? Colors.transparent : const Color(0xFF34301F),
                        borderRadius: const BorderRadiusDirectional.only(topStart: Radius.circular(20), topEnd: Radius.circular(20), bottomStart: Radius.circular(20), bottomEnd: Radius.circular(5))),
                    child: Icon(Icons.add_rounded, size: 26, color: near ? C.onA : C.a))),
            DockItem(L('مكتبتي', 'Library'), on: Icons.video_library_rounded, off: Icons.video_library_outlined),
            DockItem(L('ملفي', 'Me'),
                face: (near) => app.me == null
                    ? Icon(near ? Icons.person_rounded : Icons.person_outline_rounded, size: 25, color: near ? C.onA : C.text2)
                    : DecoratedBox(
                        position: DecorationPosition.foreground,
                        decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: near ? C.onA : Colors.transparent, width: 2)),
                        child: Avatar(app.me, size: 28, frame: ''))),
          ]))));
}

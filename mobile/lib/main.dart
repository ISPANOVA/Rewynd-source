import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'core/app_state.dart';
import 'core/background.dart';
import 'core/edit.dart' show tidyTemp;
import 'core/incoming.dart';
import 'screens/auth.dart';
import 'screens/shell.dart';
import 'screens/create.dart';
import 'ui/kit.dart';
import 'ui/rich.dart';
import 'ui/stage.dart';
import 'ui/theme.dart';

Future<void> main() async {
  QumrhBinding.ensure();
  PaintingBinding.instance.imageCache.maximumSizeBytes = 60 << 20; // pictures in memory: 60 MB at most
  await app.load();
  unawaited(SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge));
  unawaited(SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]));
  runApp(const QumrhApp());
}

class QumrhApp extends StatefulWidget {
  const QumrhApp({super.key});
  @override
  State<QumrhApp> createState() => _QumrhAppState();
}

class _QumrhAppState extends State<QumrhApp> with WidgetsBindingObserver {
  StreamSubscription<Uri>? _links;
  bool _asked = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    app.addListener(_notes);
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_after()));
  }

  Future<void> _after() async {
    Background.onTap = (w) => openFromNotice(w);
    await Background.start();
    _notes();
    if (kIsWeb) return;
    unawaited(tidyTemp());
    // links (qumrh://p/…) and videos sent here from another app
    _links = AppLinks().uriLinkStream.listen((u) {
      if (u.scheme == 'file') {
        unawaited(openEditor([u.toFilePath()]));
      } else {
        openInside(u);
      }
    }, onError: (_) {});
    Incoming.listen((files) => unawaited(openEditor(files)));
  }

  /// Signed in and wants notices: ask the phone once, then keep checking.
  void _notes() {
    if (_asked || !app.signedIn || !app.notify) return;
    _asked = true;
    unawaited(Background.on(ask: !(app.prefs.getBool('askedNotify') ?? false)));
    unawaited(app.prefs.setBool('askedNotify', true));
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    app.paused = s != AppLifecycleState.resumed;
    if (!app.paused) unawaited(app.counts());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    app.removeListener(_notes);
    unawaited(_links?.cancel());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) => MaterialApp(
          title: 'Qumrh',
          debugShowCheckedModeBanner: false,
          navigatorKey: navKey,
          scaffoldMessengerKey: snackKey,
          theme: buildTheme(),
          locale: Locale(app.lang),
          supportedLocales: const [Locale('ar'), Locale('en')],
          localizationsDelegates: const [GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
          // the app's own motion setting decides, not the phone's (see QumrhBinding)
          builder: (c, w) => MediaQuery(
              data: MediaQuery.of(c).copyWith(disableAnimations: app.calm),
              child: MediaQuery.withClampedTextScaling(maxScaleFactor: 1.3, child: Launch(key: launchKey, atStart: app.signedIn, child: w!))),
          home: app.signedIn || app.guest ? Shell(key: ValueKey('${app.lang}${app.me?.id ?? ''}')) : const SignInScreen(root: true)));
}

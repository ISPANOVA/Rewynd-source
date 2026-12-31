import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'core/app_state.dart';
import 'core/background.dart';
import 'core/clipcache.dart';
import 'core/crash.dart';
import 'core/drafts.dart';
import 'core/edit.dart' show tidyTemp;
import 'core/incoming.dart';
import 'core/live.dart';
import 'core/outbox.dart';
import 'core/phone.dart';
import 'core/push.dart';
import 'core/shop.dart';
import 'screens/activate.dart';
import 'screens/auth.dart';
import 'screens/shell.dart';
import 'screens/create.dart';
import 'screens/settings.dart' show useInvite;
import 'screens/update.dart';
import 'ui/kit.dart';
import 'ui/rich.dart';
import 'ui/stage.dart';
import 'ui/theme.dart';

Future<void> main() async {
  QumrhBinding.ensure();
  PaintingBinding.instance.imageCache.maximumSizeBytes = 60 << 20; // pictures in memory: 60 MB at most
  await app.load();
  unawaited(ClipCache.start());
  Crash.start();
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
  DateTime _looked = DateTime.now();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    app.addListener(_notes);
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_after()));
  }

  Future<void> _after() async {
    Background.onTap = (w) => openFromNotice(w);
    Push.onTap = openPush;
    app.leaving = Push.stop;
    app.ended = (banned) {
      navKey.currentState?.popUntil((r) => r.isFirst);
      unawaited(Push.over());
      if (banned && !kIsWeb) unawaited(outbox.drop());
    };
    app.proTurned = (on) => toast(on ? L('فُعّل Qumrh Pro على حسابك ✨', 'Qumrh Pro is on for your account ✨') : L('انتهى Qumrh Pro على حسابك', 'Qumrh Pro is off for your account'));
    Activation.start();
    phone.addListener(_gate);
    await phone.load();
    await Background.start();
    _notes();
    if (kIsWeb) return;
    await outbox.start();
    await drafts.load(); // before the temporary folder is tidied: an edit the phone cut short still has its videos there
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

  String _for = ''; // the account (and language) this phone gets notices for

  /// Signed in and wants notices: ask the phone once, then this phone is told (or, without Firebase, checks now and then).
  void _notes() {
    if (!app.signedIn) {
      _for = '';
      return;
    }
    final k = '${app.me?.id ?? ''}${app.lang}';
    if (!app.notify || app.me == null || k == _for) return;
    if (_for.isNotEmpty) outbox.names();
    _for = k;
    unawaited(Push.sync(ask: !(app.prefs.getBool('askedNotify') ?? false)));
    unawaited(app.prefs.setBool('askedNotify', true));
    unawaited(outbox.check());
    unawaited(useInvite());
    unawaited(shop.look());
  }

  bool _was = false;

  /// A newer version is out: the owner's message is said once for each one, or (when the update is a must) nothing else opens.
  void _gate() {
    if (phone.stopped) {
      _was = true;
      navKey.currentState?.popUntil((r) => r.isFirst);
      return setState(() {});
    }
    if (_was) setState(() {}); // the update is no longer a must
    _was = false;
    if (!phone.newer || phone.store.isEmpty || app.prefs.getString('saidNew') == phone.said) return;
    unawaited(app.prefs.setString('saidNew', phone.said));
    Future<void>.delayed(const Duration(milliseconds: 1600), () async {
      if (mounted && await updateNote(version: phone.latest, text: phone.text(app.ar))) await openUrl(phone.store);
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    app.paused = s != AppLifecycleState.resumed;
    if (s == AppLifecycleState.paused) live.rest();
    if (!app.paused) {
      if (app.signedIn) live.start();
      unawaited(app.counts());
      unawaited(outbox.check());
      if (DateTime.now().difference(_looked).inHours >= 3) {
        _looked = DateTime.now();
        unawaited(phone.load());
      }
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    app.removeListener(_notes);
    phone.removeListener(_gate);
    unawaited(_links?.cancel());
    super.dispose();
  }

  /// The look changed: every open page is drawn again in the new colours.
  void _shade() {
    final light = (app.signedIn || app.guest) && (app.look == 'light' || (app.look == 'auto' && WidgetsBinding.instance.platformDispatcher.platformBrightness == Brightness.light));
    if (!C.use(light)) return;
    _theme = buildTheme();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      void again(Element e) {
        e.markNeedsBuild();
        if (e is RenderObjectElement) e.renderObject.markNeedsPaint();
        e.visitChildren(again);
      }

      WidgetsBinding.instance.rootElement?.visitChildren(again);
    });
  }

  ThemeData _theme = buildTheme();

  @override
  void didChangePlatformBrightness() {
    if (app.look == 'auto' && mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        _shade();
        return MaterialApp(
          title: 'Qumrh',
          debugShowCheckedModeBanner: false,
          navigatorKey: navKey,
          scaffoldMessengerKey: snackKey,
          theme: _theme,
          themeAnimationStyle: AnimationStyle.noAnimation,
          locale: Locale(app.lang),
          supportedLocales: const [Locale('ar'), Locale('en')],
          localizationsDelegates: const [GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
          // the app's own motion setting decides, not the phone's (see QumrhBinding)
          builder: (c, w) => MediaQuery(
              data: MediaQuery.of(c).copyWith(disableAnimations: app.calm),
              child: MediaQuery.withClampedTextScaling(maxScaleFactor: 1.3, child: AnnotatedRegion<SystemUiOverlayStyle>(value: bars(!C.light), child: Launch(key: launchKey, atStart: app.signedIn, child: w!)))),
          home: phone.stopped ? const UpdateScreen() : app.signedIn || app.guest ? Shell(key: ValueKey('${app.lang}${app.me?.id ?? ''}')) : const SignInScreen(root: true));
      });
}

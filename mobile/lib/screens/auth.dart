import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';
import 'package:google_sign_in_platform_interface/google_sign_in_platform_interface.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/phone.dart';
import '../ui/kit.dart';
import '../ui/rich.dart' show openUrl;
import '../ui/stage.dart';
import '../ui/theme.dart';

const _google = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/></svg>';

/// True when there is an account; otherwise it opens the sign-in page.
bool needAccount() {
  if (app.signedIn) return true;
  unawaited(push<void>(const SignInScreen(), full: true));
  return false;
}

/// Discord (and Google on the iPhone) sign in on their own page, in a sheet over the app that closes by itself when it is done.
/// Our server then hands over the account for this one sign-in's secret number.
Future<String?> sheetSignIn(String url, String state) async {
  try {
    await FlutterWebAuth2.authenticate(url: url, callbackUrlScheme: 'qumrh-auth', options: const FlutterWebAuth2Options(preferEphemeral: false));
  } on PlatformException catch (_) {
    // closed by hand, or by the phone: the sign-in may still have gone through, so the server is asked once more below
  }
  for (var i = 0; i < 4; i++) {
    try {
      final r = await Api.get('/auth/poll', query: {'s': state});
      if (r['linked'] == true) return 'linked';
      if (r['token'] != null) return '${r['token']}';
    } on ApiError catch (e) {
      if (e.status == 404) return null;
    }
    await Future<void>.delayed(const Duration(milliseconds: 500));
  }
  return null;
}

/// Android's own account picker, inside the app: no web page. Null = closed by the player; throws when the phone can't show it.
Future<J?> googleInside() async {
  final id = '${(await Api.get('/api/s/providers'))['googleApp'] ?? ''}';
  if (id.isEmpty) throw StateError('off');
  final g = GoogleSignInPlatform.instance, t = DateTime.now();
  await g.init(InitParameters(serverClientId: id));
  final AuthenticationResults r;
  try {
    r = await g.authenticate(const AuthenticateParameters());
  } on GoogleSignInException catch (e) {
    // "cancelled" within a moment is the phone saying it can't, not the player
    if (e.code == GoogleSignInExceptionCode.canceled && DateTime.now().difference(t).inMilliseconds > 1500) return null;
    throw StateError(e.code.name);
  }
  final note = r.authenticationTokens.idToken;
  if (note == null) throw StateError('no note');
  return Api.post('/api/s/google', {'idToken': note});
}

/// The iPhone's own Apple sheet. Null = closed by the player. With an account open, it links Apple to that account.
Future<J?> appleInside() async {
  final nonce = Api.randomState();
  final AuthorizationCredentialAppleID c;
  try {
    c = await SignInWithApple.getAppleIDCredential(scopes: [AppleIDAuthorizationScopes.email, AppleIDAuthorizationScopes.fullName], nonce: '${sha256.convert(utf8.encode(nonce))}');
  } on SignInWithAppleAuthorizationException catch (e) {
    if (e.code == AuthorizationErrorCode.canceled) return null;
    throw ApiError('apple refused', 401);
  }
  return Api.post('/api/s/apple', {'idToken': c.identityToken, 'nonce': nonce, 'code': c.authorizationCode, 'name': [c.givenName, c.familyName].whereType<String>().join(' ')});
}

/// The code that gets an account back when the password is lost. It is shown once.
Future<void> recoverySheet(String code) => sheet<void>((c) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
    child: Column(mainAxisSize: MainAxisSize.min, children: [
      Icon(Icons.key_rounded, size: 44, color: C.ink),
      const SizedBox(height: 10),
      Text(L('احتفظ بكود الاسترجاع', 'Keep your recovery code'), textAlign: TextAlign.center, style: ts(20, w: 700)),
      const SizedBox(height: 6),
      Text(L('إذا نسيت كلمة المرور فهذا الكود يعيد إليك حسابك. احفظه في مكان آمن، فلن يظهر مرة أخرى.', 'If you forget your password, this code gets your account back. Keep it somewhere safe; it won’t be shown again.'), textAlign: TextAlign.center, style: ts(14, c: C.text2, h: 1.6)),
      const SizedBox(height: 16),
      Tap(
          onTap: () => copy(code),
          child: Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 10),
              decoration: BoxDecoration(color: C.a.withValues(alpha: .1), borderRadius: BorderRadius.circular(16), border: Border.all(color: C.a.withValues(alpha: .4))),
              child: FittedBox(fit: BoxFit.scaleDown, child: Text(code, textDirection: TextDirection.ltr, style: ts(26, w: 800, c: C.a).copyWith(letterSpacing: 2))))),
      const SizedBox(height: 16),
      Row(children: [
        Expanded(child: Btn(L('نسخ', 'Copy'), wide: true, kind: 1, icon: Icons.copy_rounded, onTap: () => copy(code))),
        const SizedBox(width: 10),
        Expanded(child: Btn(L('حفظته', 'I saved it'), wide: true, onTap: () => Navigator.pop(c))),
      ]),
    ])));

/// The way in, the same as on the PC: the logo waits in the dark; pull its two arrows back and let go, time rewinds like a tape and
/// the card plays into place. Pulling again changes between signing in and a new account. From inside the app the card is already there.
class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key, this.root = false});

  /// The first screen of the app (nobody is signed in), not a page over it.
  final bool root;
  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> with TickerProviderStateMixin {
  bool _new = false, _busy = false, _show = false, _mail = true, _goog = true, _discord = true, _agree = false;
  String _wait = '', _err = '';
  J? _verify;
  bool _lost = false; // the card for a forgotten password
  bool get _deep => _verify != null || _lost;
  void _up() => _change(() {
        _verify = null;
        _lost = false;
      });
  Timer? _tick;
  int _left = 0;
  final _h = TextEditingController(), _p = TextEditingController(), _e = TextEditingController(), _n = TextEditingController(), _c = TextEditingController();
  late final _inv = TextEditingController(text: app.prefs.getString('invite'));

  // ---- the stage ----
  late final _pull = AnimationController.unbounded(vsync: this); // the arrows, 0 … 1
  late final _call = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500)); // "pull me"
  late final _rw = AnimationController(vsync: this, duration: const Duration(milliseconds: 1150)); // the rewind
  late final _place = AnimationController(vsync: this, duration: const Duration(milliseconds: 620)); // the logo goes up, the card comes in
  late final _pieces = AnimationController(vsync: this, duration: const Duration(milliseconds: 1050));
  late final _swap = AnimationController(vsync: this, duration: const Duration(milliseconds: 620)); // the card's tape glitch
  late final _bye = AnimationController(vsync: this, duration: const Duration(milliseconds: 460)); // signed in: the card leaves, the logo comes back
  late final _shake = AnimationController(vsync: this, duration: const Duration(milliseconds: 420));
  late final _stage = Listenable.merge([_pull, _call, _rw, _place, _bye, _sc]);
  final _sc = ScrollController();
  bool _lit = false, _held = false, _armed = false, _small = false;
  double _raw = 0, _tape = 1000;
  static const _need = .46;

  void _open({bool quick = false}) {
    if (_lit) return;
    setState(() => _lit = true);
    _call.stop();
    _tape = 60 * (12 + math.Random().nextInt(40)) + math.Random().nextInt(60).toDouble();
    unawaited(_rw.forward(from: 0));
    Future<void>.delayed(Duration(milliseconds: quick || app.calm ? 120 : 760), () {
      if (!mounted) return;
      app.bump();
      unawaited(_place.forward());
      Future<void>.delayed(Duration(milliseconds: app.calm ? 0 : 240), () {
        if (!mounted) return;
        setState(() => _small = true);
        unawaited(_pieces.forward(from: 0));
      });
    });
  }

  void _grab(double dx) {
    if (_rw.isAnimating || _busy) return;
    if (!_held) {
      app.tick();
      _raw = 0;
      setState(() => _held = true);
    }
    _raw = math.max(0, _raw + dx);
    _pull.value = 1 - math.exp(-_raw / 130); // harder to pull the further it goes
    final a = _pull.value >= _need;
    if (a != _armed) {
      _armed = a;
      a ? app.bump() : app.tick();
    }
  }

  void _letGo() {
    if (!_held) return;
    final fire = _armed;
    setState(() => _held = _armed = false);
    if (!fire) {
      final nudge = _pull.value < .06;
      unawaited(nudge ? _pull.animateTo(.16, duration: const Duration(milliseconds: 180), curve: Curves.easeOut).then((_) => _pull.animateTo(0, duration: const Duration(milliseconds: 380), curve: Curves.easeOutBack)) : _pull.animateTo(0, duration: const Duration(milliseconds: 420), curve: Curves.easeOutBack));
      return;
    }
    unawaited(_pull.animateTo(0, duration: const Duration(milliseconds: 140), curve: Curves.easeInCubic).then((_) {
      if (!mounted) return;
      app.bump();
      _lit ? _change(() => _new = !_new) : _open();
    }));
  }

  /// Another content for the card, with a short glitch of the tape around it.
  void _change(VoidCallback f) {
    FocusManager.instance.primaryFocus?.unfocus();
    if (app.calm) return setState(f);
    unawaited(_rw.forward(from: .45));
    unawaited(_swap.forward(from: 0));
    Future<void>.delayed(const Duration(milliseconds: 230), () {
      if (mounted) {
        setState(() {
          f();
          _err = '';
        });
      }
    });
  }

  @override
  void initState() {
    super.initState();
    _err = app.why;
    if (widget.root && _err.isEmpty) {
      unawaited(_call.repeat());
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) => Future<void>.delayed(const Duration(milliseconds: 260), () {
            if (mounted) _open(quick: true);
          }));
    }
    unawaited(Api.get('/api/s/providers').then((r) {
      if (mounted) {
        setState(() {
          _goog = r['google'] == true;
          _discord = r['discord'] == true;
        });
      }
    }, onError: (_) {}));
    unawaited(Api.get('/api/s/mailon').then((r) {
      if (mounted) setState(() => _mail = r['on'] == true);
    }, onError: (_) {}));
  }

  @override
  void dispose() {
    _tick?.cancel();
    for (final x in [_h, _p, _e, _n, _c, _inv]) {
      x.dispose();
    }
    for (final x in [_pull, _call, _rw, _place, _pieces, _swap, _bye, _shake]) {
      x.dispose();
    }
    _sc.dispose();
    super.dispose();
  }

  /// Signed in: the card leaves, the logo comes back to the middle and says hello, and it opens into the app.
  Future<void> _done(String token, {String recovery = ''}) async {
    FocusManager.instance.primaryFocus?.unfocus();
    if (_sc.hasClients && _sc.offset > 0) unawaited(_sc.animateTo(0, duration: const Duration(milliseconds: 200), curve: Curves.easeOut));
    await app.keepToken(token);
    if (mounted && !app.calm) await _bye.forward();
    launchKey.currentState?.hello(app.me?.name ?? '');
    app.enter();
    navKey.currentState?.popUntil((r) => r.isFirst);
    if (app.calm) toast(L('أهلًا ${app.me?.name ?? ''}', 'Welcome ${app.me?.name ?? ''}'));
    if (recovery.isNotEmpty) unawaited(Future<void>.delayed(Duration(milliseconds: app.calm ? 500 : 2600), () => recoverySheet(recovery)));
  }

  Future<void> _go(Future<J> Function() f) async {
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _err = '';
    });
    try {
      final r = await f();
      if (r['verify'] == true) {
        _change(() => _verify = r);
        _countdown(55);
        if (r['mailError'] == true) _err = friendly(ApiError('mail', 502));
      } else if (r['token'] != null) {
        await _done('${r['token']}', recovery: '${r['recovery'] ?? ''}');
        return;
      }
    } catch (e) {
      _err = friendly(e);
      if (mounted) unawaited(_shake.forward(from: 0));
      if (e is ApiError && e.code == 'banned' && '${e.body['reason'] ?? ''}'.isNotEmpty) _err += ' (${e.body['reason']})';
    }
    if (mounted) setState(() => _busy = false);
  }

  void _countdown(int s) {
    _left = s;
    _tick?.cancel();
    _tick = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted || --_left <= 0) t.cancel();
      if (mounted) setState(() {});
    });
  }

  Future<void> _provider(String k) async {
    if (_wait.isNotEmpty) return;
    setState(() {
      _wait = k;
      _err = '';
    });
    String? t;
    try {
      var page = true;
      if (k == 'apple') {
        final r = await appleInside();
        page = false;
        if (r != null) t = '${r['token']}';
      }
      if (k == 'google' && !kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
        try {
          final r = await googleInside();
          page = false;
          if (r != null) t = '${r['token']}';
        } on ApiError {
          rethrow;
        } catch (_) {} // no Google services on this phone: the page does it
      }
      if (page) {
        final s = 'qapp${Api.randomState()}';
        t = await sheetSignIn('$kBase/auth/$k/start?s=$s', s);
      }
    } catch (e) {
      _err = friendly(e);
    }
    if (t != null && t != 'linked') {
      await _done(t);
      return;
    }
    if (mounted) setState(() => _wait = '');
  }

  Widget _prov(String k, String name, Color bg, Color fg, IconData i) => Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Press(
          child: Material(
          color: bg,
          borderRadius: BorderRadius.circular(14),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
              onTap: () => _provider(k),
              child: SizedBox(
                  height: 50,
                  child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                    if (_wait == k) SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2.2, color: fg)) else if (k == 'google') SvgPicture.string(_google, width: 19) else Icon(i, color: fg, size: 22),
                    const SizedBox(width: 10),
                    Text(L('المتابعة باستخدام $name', 'Continue with $name'), style: ts(15, w: 600, c: fg)),
                  ]))))));

  @override
  Widget build(BuildContext context) {
    final box = MediaQuery.sizeOf(context), pad = MediaQuery.viewPaddingOf(context), topY = pad.top + 100;
    return PopScope(
        canPop: !_deep,
        onPopInvokedWithResult: (done, _) {
          if (!done) _up();
        },
        child: Scaffold(
            backgroundColor: C.bg,
            body: Stack(children: [
              Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(gradient: RadialGradient(center: Alignment(0, -.2), radius: 1.1, colors: [C.light ? const Color(0xFFF6EFD9) : const Color(0xFF191813), C.bg])))),
              // the card
              if (_small)
                Positioned.fill(
                    child: AnimatedBuilder(
                        animation: Listenable.merge([_swap, _shake, _bye]),
                        builder: (_, card) {
                          final g = _swap.isAnimating ? _swap.value : 1.0, out = Curves.easeInCubic.transform(_bye.value), first = g < .37;
                          final dx = first ? [-12.0, 16.0, -5.0][(g / .125).floor().clamp(0, 2)] : 10 * (1 - Curves.easeOutCubic.transform(((g - .37) / .63).clamp(0, 1)));
                          final skew = g >= 1 ? 0.0 : first ? [.07, -.1, .05][(g / .125).floor().clamp(0, 2)] : -.05 * (1 - (g - .37) / .63);
                          return Opacity(
                              opacity: ((1 - out) * (g >= 1 ? 1 : first ? .85 : .3 + .7 * (g - .37) / .63)).clamp(0, 1),
                              child: Transform(
                                  transform: Matrix4.translationValues((g >= 1 ? 0 : dx) - 46 * out + math.sin(_shake.value * math.pi * 5) * 8 * (1 - _shake.value), 0, 0)..multiply(Matrix4.skewX(skew)),
                                  child: card));
                        },
                        child: SingleChildScrollView(
                            controller: _sc,
                            padding: EdgeInsets.fromLTRB(20, topY + 74, 20, 24 + pad.bottom),
                            child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 440), child: AutofillGroup(child: _verify != null ? _code() : _lost ? _reset() : _form())))))),
              // the logo
              AnimatedBuilder(
                  animation: _stage,
                  builder: (context, _) {
                    final up = Curves.easeInOutCubic.transform(_place.value) * (1 - Curves.easeInOutCubic.transform(_bye.value));
                    final size = _bye.value > 0 ? 150 + (92 - 150) * up : math.min(box.width * .56, 230.0) * (1 - up) + 92 * up;
                    final y = box.height * (.44 + .06 * Curves.easeInOutCubic.transform(_bye.value)) * (1 - up) + topY * up - (_sc.hasClients ? _sc.offset : 0) * up;
                    final raw = _rw.value, rw = Curves.easeInOutCubic.transform(raw), on = _rw.isAnimating ? math.sin(raw * math.pi).clamp(0.0, 1.0) : 0.0, light = _lit ? Curves.easeOut.transform((raw * 3).clamp(0, 1)) : 0.0;
                    final beat = _lit || _held ? 0.0 : (math.sin(_call.value * math.pi * 2) + 1) / 2;
                    return Positioned(
                        left: box.width / 2 - size * .75,
                        top: y - size * .75,
                        width: size * 1.5,
                        height: size * 1.5,
                        child: Semantics(
                            button: true,
                            label: _lit ? null : L('اسحب السهمين لفتح تسجيل الدخول', 'Pull the arrows to open sign-in'),
                            onTap: _lit ? null : _open,
                            child: GestureDetector(
                                behavior: HitTestBehavior.opaque,
                                onHorizontalDragStart: (_) => _grab(0),
                                onHorizontalDragUpdate: (d) => _grab(d.delta.dx * 256 / size),
                                onHorizontalDragEnd: (_) => _letGo(),
                                onHorizontalDragCancel: _letGo,
                                onTap: () {
                                  if (_held || _rw.isAnimating) return;
                                  _armed = false;
                                  _held = true;
                                  _letGo();
                                },
                                child: Center(
                                    child: Transform.translate(
                                        offset: on > .15 ? Offset(((raw * 60).floor().isEven ? 2.5 : -2.5) * on, 0) : Offset.zero,
                                        child: SizedBox.square(
                                            dimension: size,
                                            child: CustomPaint(
                                                painter: MarkPainter(
                                                    pull: _pull.value, held: _held, lit: light, glow: beat, spin: -2 * rw, dial: -.44 * _pull.value - 3 * rw, split: on))))))));
                  }),
              // the words under the logo, before it is pulled
              Positioned(
                  left: 24,
                  right: 24,
                  top: box.height * .44 + math.min(box.width * .56, 230) * .74 + 6,
                  child: AnimatedOpacity(
                      opacity: _lit ? 0 : 1,
                      duration: const Duration(milliseconds: 160),
                      child: IgnorePointer(
                          ignoring: _lit,
                          child: Column(children: [
                            AnimatedBuilder(
                                animation: _pull,
                                builder: (_, _) => Text(_pull.value > .005 ? '-00:00:${(_pull.value * 59).round().toString().padLeft(2, '0')}' : '00:00:00',
                                    textDirection: TextDirection.ltr, style: ts(14, w: 700, c: _held ? C.ink : C.mute.withValues(alpha: .6)).copyWith(letterSpacing: 2.4, fontFeatures: const [FontFeature.tabularFigures()]))),
                            const SizedBox(height: 14),
                            Row(mainAxisAlignment: MainAxisAlignment.center, textDirection: TextDirection.ltr, children: [
                              Flexible(child: Text(L('اسحب السهمين للخلف ثم اتركهما', 'Pull the arrows back, then let go'), textAlign: TextAlign.center, style: ts(15.5, w: 600, c: Colors.white70))),
                              const SizedBox(width: 8),
                              AnimatedBuilder(
                                  animation: _call,
                                  builder: (_, _) => Row(children: [
                                        for (var i = 0; i < 3; i++) Opacity(opacity: (.2 + .8 * math.max(0, math.sin((_call.value - i * .12) * math.pi * 2))).clamp(0, 1), child: Text('›', style: ts(22, w: 700, c: C.a, h: 1)))
                                      ])),
                            ]),
                            const SizedBox(height: 10),
                            TextButton(onPressed: _open, child: Text(L('أو اضغط هنا للدخول', 'or tap here to continue'), style: ts(13.5, c: Colors.white54).copyWith(decoration: TextDecoration.underline, decorationColor: Colors.white30))),
                          ])))),
              Positioned.fill(
                  child: IgnorePointer(
                      child: AnimatedBuilder(
                          animation: _rw,
                          builder: (_, _) {
                            final on = _rw.isAnimating ? math.sin(_rw.value * math.pi).clamp(0.0, 1.0) : 0.0;
                            return on <= 0
                                ? const SizedBox.shrink()
                                : Stack(fit: StackFit.expand, children: [
                                    CustomPaint(painter: TapePainter(_rw.value * 1.15, on)),
                                    Osd(play: _rw.value > .8, time: tapeTime(_tape * math.pow(1 - _rw.value, 2.2)), on: _rw.value > .8 ? 1 : on),
                                  ]);
                          }))),
              // the corners
              PositionedDirectional(
                  top: pad.top + 6,
                  start: 8,
                  child: widget.root && !_deep
                      ? const SizedBox.shrink()
                      : RoundBtn(!_deep ? Icons.close_rounded : Icons.arrow_back_rounded, size: 46, tip: L('رجوع', 'Back'), onTap: () => _deep ? _up() : Navigator.pop(context))),
              PositionedDirectional(top: pad.top + 10, end: 12, child: Btn(app.ar ? 'English' : 'العربية', small: true, kind: 1, onTap: () => app.set('lang', app.ar ? 'en' : 'ar'))),
              if (widget.root)
                Positioned(
                    left: 0,
                    right: 0,
                    bottom: pad.bottom + 10,
                    child: AnimatedOpacity(
                        opacity: _lit ? 0 : 1,
                        duration: const Duration(milliseconds: 160),
                        child: IgnorePointer(ignoring: _lit, child: Center(child: TextButton(onPressed: app.lookAround, child: Text(L('تصفّح المقاطع بدون حساب', 'Look around without an account'), style: ts(13.5, w: 600, c: C.text2))))))),
            ])));
  }

  /// The card's pieces come in one after another.
  Widget _card(List<Widget> l) => Container(
      padding: const EdgeInsets.fromLTRB(18, 20, 18, 14),
      decoration: BoxDecoration(color: C.card, borderRadius: leaf(30), border: Border.all(color: C.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [for (final (i, w) in l.indexed) Pieces(t: _pieces, i: i, dx: app.ar ? -30 : 30, child: w)]));

  Widget _form() => _card([
        Text(_new ? L('أنشئ حسابك في Qumrh', 'Create your Qumrh account') : L('سجّل الدخول إلى Qumrh', 'Sign in to Qumrh'), textAlign: TextAlign.center, style: ts(22, w: 700)),
        Padding(padding: const EdgeInsets.only(top: 6, bottom: 18), child: Text(L('الحساب نفسه الذي تستخدمه في برنامج الكمبيوتر.', 'The same account you use on your PC.'), textAlign: TextAlign.center, style: ts(13.5, c: C.text2))),
        if (_goog) _prov('google', 'Google', Colors.white, const Color(0xFF1F1F1F), Icons.g_mobiledata_rounded),
        if (_apple) _prov('apple', 'Apple', Colors.white, Colors.black, Icons.apple),
        if (_discord) _prov('discord', 'Discord', const Color(0xFF5865F2), Colors.white, Icons.discord),
        if (_goog || _discord || _apple)
          Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(children: [Expanded(child: Divider(color: C.line2)), Padding(padding: const EdgeInsets.symmetric(horizontal: 12), child: Text(L('أو', 'or'), style: ts(13, c: C.mute))), Expanded(child: Divider(color: C.line2))])),
        Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Seg<bool>(value: _new, onChanged: (v) => v == _new ? null : _change(() => _new = v), items: [(false, L('تسجيل الدخول', 'Sign in')), (true, L('حساب جديد', 'New account'))])),
        if (_new) ...[
          TextField(controller: _n, maxLength: 40, buildCounter: _noCount, decoration: InputDecoration(hintText: L('الاسم الظاهر', 'Display name'))),
          const SizedBox(height: 10),
        ],
        TextField(controller: _h, autocorrect: false, enableSuggestions: false, textDirection: TextDirection.ltr, autofillHints: const [AutofillHints.username], decoration: InputDecoration(hintText: L('اسم المستخدم', 'Username')), textInputAction: TextInputAction.next),
        if (_new && _mail) ...[
          const SizedBox(height: 10),
          TextField(controller: _e, textDirection: TextDirection.ltr, keyboardType: TextInputType.emailAddress, autofillHints: const [AutofillHints.email], decoration: InputDecoration(hintText: L('البريد الإلكتروني', 'E-mail')), textInputAction: TextInputAction.next),
        ],
        const SizedBox(height: 10),
        TextField(
            controller: _p,
            obscureText: !_show,
            textDirection: TextDirection.ltr,
            autofillHints: [_new ? AutofillHints.newPassword : AutofillHints.password],
            onSubmitted: (_) => _submit(),
            decoration: InputDecoration(
                hintText: L('كلمة المرور', 'Password'), suffixIcon: IconButton(tooltip: L('إظهار', 'Show'), icon: Icon(_show ? Icons.visibility_off_rounded : Icons.visibility_rounded, color: C.mute, size: 21), onPressed: () => setState(() => _show = !_show)))),
        if (_new) ...[
          const SizedBox(height: 10),
          TextField(
              controller: _inv,
              autocorrect: false,
              enableSuggestions: false,
              textCapitalization: TextCapitalization.characters,
              textDirection: TextDirection.ltr,
              maxLength: 12,
              buildCounter: _noCount,
              onChanged: _invite,
              decoration: InputDecoration(hintText: L('كود دعوة من صديق (اختياري)', 'A friend’s invite code (optional)'), prefixIcon: Icon(Icons.card_giftcard_rounded, color: C.mute, size: 20))),
        ],
        if (_new)
          PressInk(
              onTap: () => setState(() => _agree = !_agree),
              child: Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Row(children: [
                    Checkbox(value: _agree, activeColor: C.a, checkColor: C.onA, onChanged: (v) => setState(() => _agree = v ?? false)),
                    Expanded(child: Text(L('أوافق على الشروط وسياسة الخصوصية', 'I accept the Terms and the Privacy Policy'), style: ts(13, c: C.text2))),
                  ]))),
        if (_err.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_err, textAlign: TextAlign.center, style: ts(13.5, w: 500, c: C.bad))),
        const SizedBox(height: 16),
        Btn(_new ? L('إنشاء الحساب', 'Create account') : L('دخول', 'Sign in'), wide: true, busy: _busy, onTap: _new && !_agree ? null : _submit),
        if (!_new) TextButton(onPressed: () => _change(() => _lost = true), child: Text(L('نسيت كلمة المرور؟', 'Forgot your password?'), style: ts(13.5, w: 600, c: C.a))),
        const SizedBox(height: 6),
        if (!_new) Text(L('بالمتابعة فأنت توافق على الشروط وسياسة الخصوصية.', 'By continuing you accept the Terms and the Privacy Policy.'), textAlign: TextAlign.center, style: ts(11.5, c: C.mute, h: 1.5)),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          TextButton(onPressed: () => openUrl(site('/terms')), child: Text(L('الشروط', 'Terms'), style: ts(12.5, c: C.mute))),
          TextButton(onPressed: () => openUrl(site('/privacy')), child: Text(L('الخصوصية', 'Privacy'), style: ts(12.5, c: C.mute))),
        ]),
        Text(L('اسحب السهمين في الشعار للتبديل بين الدخول وإنشاء حساب.', 'Pull the logo’s arrows to change between signing in and a new account.'), textAlign: TextAlign.center, style: ts(11.5, c: C.mute, h: 1.5)),
      ]);

  /// Kept until there is an account to use it for, whichever way it is made (also with Google or Discord).
  void _invite(String v) {
    final c = v.trim().toUpperCase();
    unawaited(c.isEmpty ? app.prefs.remove('invite') : app.prefs.setString('invite', c));
    unawaited(app.prefs.setBool('inviteTyped', c.isNotEmpty));
  }

  void _submit() {
    if (_busy) return;
    unawaited(_go(() => _new
        ? Api.post('/api/s/register', {'handle': _h.text.trim().toLowerCase(), 'password': _p.text, 'name': _n.text.trim(), if (_mail) 'email': _e.text.trim()})
        : Api.post('/api/s/login', {'handle': _h.text.trim(), 'password': _p.text})));
  }

  bool get _apple => phone.apple && !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;

  /// A forgotten password: the username, the recovery code (or the one sent by e-mail) and a new password.
  Widget _reset() => _card([
        Text(L('كلمة مرور جديدة', 'A new password'), textAlign: TextAlign.center, style: ts(22, w: 700)),
        Padding(
            padding: const EdgeInsets.only(top: 6, bottom: 18),
            child: Text(_mail ? L('اكتب كود الاسترجاع الذي ظهر لك عند إنشاء الحساب، أو اطلب كودًا على بريدك.', 'Type the recovery code you got when you made the account, or ask for a code by e-mail.') : L('اكتب كود الاسترجاع الذي ظهر لك عند إنشاء الحساب.', 'Type the recovery code you got when you made the account.'), textAlign: TextAlign.center, style: ts(13.5, c: C.text2, h: 1.6))),
        TextField(controller: _h, autocorrect: false, enableSuggestions: false, textDirection: TextDirection.ltr, decoration: InputDecoration(hintText: L('اسم المستخدم', 'Username'))),
        const SizedBox(height: 10),
        TextField(controller: _c, autocorrect: false, enableSuggestions: false, textCapitalization: TextCapitalization.characters, maxLength: 20, buildCounter: _noCount, textDirection: TextDirection.ltr, decoration: InputDecoration(hintText: L('كود الاسترجاع', 'Recovery code'))),
        const SizedBox(height: 10),
        TextField(controller: _p, obscureText: !_show, textDirection: TextDirection.ltr, autofillHints: const [AutofillHints.newPassword], decoration: InputDecoration(hintText: L('كلمة المرور الجديدة (8 أحرف على الأقل)', 'New password (at least 8 characters)'), suffixIcon: IconButton(tooltip: L('إظهار', 'Show'), icon: Icon(_show ? Icons.visibility_off_rounded : Icons.visibility_rounded, color: C.mute, size: 21), onPressed: () => setState(() => _show = !_show)))),
        if (_err.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_err, textAlign: TextAlign.center, style: ts(13.5, w: 500, c: C.bad))),
        const SizedBox(height: 16),
        Btn(L('حفظ والدخول', 'Save and sign in'), wide: true, busy: _busy, onTap: () {
          if (_busy) return;
          if (_h.text.trim().isEmpty || _c.text.trim().isEmpty || _p.text.length < 8) return setState(() => _err = _p.text.length < 8 && _c.text.trim().isNotEmpty ? friendly(ApiError('password', 400)) : L('اكتب اسم المستخدم والكود وكلمة المرور الجديدة.', 'Type the username, the code and the new password.'));
          unawaited(_go(() => Api.post('/api/s/reset', {'handle': _h.text.trim(), 'code': _c.text.trim(), 'password': _p.text})));
        }),
        if (_mail)
          TextButton(
              onPressed: _left > 0
                  ? null
                  : () async {
                      if (_h.text.trim().isEmpty) return setState(() => _err = L('اكتب اسم المستخدم أولًا.', 'Type your username first.'));
                      if (await attempt(() => Api.post('/api/s/forgot', {'handle': _h.text.trim()}), ok: L('إن كان للحساب بريد مسجّل فسيصل الكود خلال دقيقة', 'If the account has an e-mail, the code arrives within a minute'))) _countdown(55);
                    },
              child: Text(_left > 0 ? L('إرسال كود جديد بعد $_left ث', 'Send a new code in $_left s') : L('أرسل كودًا إلى بريدي', 'Send a code to my e-mail'), style: ts(14, w: 600, c: _left > 0 ? C.mute : C.a))),
        Padding(
            padding: const EdgeInsets.only(top: 14, bottom: 4),
            child: Text(L('ليس معك الكود؟ ارجع وادخل بحساب Google أو Discord إن كان مربوطًا، ثم غيّر كلمة المرور من الإعدادات. وإلا فراسلنا على support@qumrh.com', 'No code? Go back and sign in with Google or Discord if they are linked, then change the password in the settings. Otherwise write to support@qumrh.com'), textAlign: TextAlign.center, style: ts(12.5, c: C.mute, h: 1.7))),
      ]);

  Widget _code() => _card([
        Icon(Icons.mark_email_read_rounded, size: 46, color: C.ink),
        const SizedBox(height: 12),
        Text(L('افحص بريدك', 'Check your e-mail'), textAlign: TextAlign.center, style: ts(23, w: 700)),
        const SizedBox(height: 6),
        Text(L('أرسلنا رمزًا من 6 أرقام إلى\n${_verify!['email']}', 'We sent a 6-digit code to\n${_verify!['email']}'), textAlign: TextAlign.center, style: ts(14, c: C.text2, h: 1.6)),
        const SizedBox(height: 22),
        TextField(
            controller: _c,
            autofocus: true,
            maxLength: 6,
            keyboardType: TextInputType.number,
            textAlign: TextAlign.center,
            textDirection: TextDirection.ltr,
            autofillHints: const [AutofillHints.oneTimeCode],
            style: ts(28, w: 700).copyWith(letterSpacing: 10),
            buildCounter: _noCount,
            onChanged: (v) {
              if (v.length == 6) _confirm();
            }),
        if (_err.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_err, textAlign: TextAlign.center, style: ts(13.5, w: 500, c: C.bad))),
        const SizedBox(height: 16),
        Btn(L('تأكيد', 'Confirm'), wide: true, busy: _busy, onTap: _confirm),
        TextButton(
            onPressed: _left > 0
                ? null
                : () => attempt(() async {
                      await Api.post('/api/s/verify/resend', {'handle': _verify!['handle']});
                      _countdown(55);
                    }, ok: L('أُرسل رمز جديد', 'A new code was sent')),
            child: Text(_left > 0 ? L('إرسال رمز جديد بعد $_left ث', 'Send a new code in $_left s') : L('إرسال رمز جديد', 'Send a new code'), style: ts(14, w: 600, c: _left > 0 ? C.mute : C.a))),
      ]);

  void _confirm() {
    if (_busy || _c.text.length != 6) return;
    unawaited(_go(() => Api.post('/api/s/verify', {'handle': _verify!['handle'], 'code': _c.text})));
  }
}

Widget? _noCount(BuildContext c, {required int currentLength, required bool isFocused, required int? maxLength}) => null;

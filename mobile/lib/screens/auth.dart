import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';
import 'package:google_sign_in_platform_interface/google_sign_in_platform_interface.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/app_state.dart';

import '../ui/kit.dart';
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

class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key});
  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> {
  bool _new = false, _busy = false, _show = false, _mail = true, _goog = true, _discord = true, _agree = false;
  String _wait = '', _err = '';
  J? _verify;
  Timer? _tick;
  int _left = 0;
  final _h = TextEditingController(), _p = TextEditingController(), _e = TextEditingController(), _n = TextEditingController(), _c = TextEditingController();

  @override
  void initState() {
    super.initState();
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
    for (final x in [_h, _p, _e, _n, _c]) {
      x.dispose();
    }
    super.dispose();
  }

  Future<void> _done(String token) async {
    await app.signIn(token);
    if (!mounted) return;
    Navigator.of(context).popUntil((r) => r.isFirst);
    toast(L('أهلًا ${app.me?.name ?? ''}', 'Welcome ${app.me?.name ?? ''}'));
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
        _verify = r;
        _countdown(55);
        if (r['mailError'] == true) _err = friendly(ApiError('mail', 502));
      } else if (r['token'] != null) {
        await _done('${r['token']}');
        return;
      }
    } catch (e) {
      _err = friendly(e);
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
                  ])))));

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(leading: _verify == null ? CloseButton(onPressed: () => Navigator.pop(context)) : BackButton(onPressed: () => setState(() => _verify = null))),
      body: Center(
          child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 32),
              child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 440), child: AutofillGroup(child: _verify == null ? _form() : _code())))));

  Widget _form() => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const Center(child: Logo(size: 64)),
        const SizedBox(height: 18),
        Text(_new ? L('أنشئ حسابك في Qumrh', 'Create your Qumrh account') : L('سجّل الدخول إلى Qumrh', 'Sign in to Qumrh'), textAlign: TextAlign.center, style: ts(23, w: 700)),
        const SizedBox(height: 6),
        Text(L('الحساب نفسه الذي تستخدمه في برنامج الكمبيوتر.', 'The same account you use on your PC.'), textAlign: TextAlign.center, style: ts(14, c: C.text2)),
        const SizedBox(height: 26),
        if (_goog) _prov('google', 'Google', Colors.white, const Color(0xFF1F1F1F), Icons.g_mobiledata_rounded),
        if (_discord) _prov('discord', 'Discord', const Color(0xFF5865F2), Colors.white, Icons.discord),
        if (_goog || _discord)
          Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(children: [const Expanded(child: Divider(color: C.line2)), Padding(padding: const EdgeInsets.symmetric(horizontal: 12), child: Text(L('أو', 'or'), style: ts(13, c: C.mute))), const Expanded(child: Divider(color: C.line2))])),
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
        if (_new)
          InkWell(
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
        const SizedBox(height: 6),
        TextButton(
            onPressed: () => setState(() {
                  _new = !_new;
                  _err = '';
                }),
            child: Text(_new ? L('لديك حساب؟ سجّل الدخول', 'Have an account? Sign in') : L('ليس لديك حساب؟ أنشئ واحدًا', 'No account? Create one'), style: ts(14, w: 600, c: C.a))),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          TextButton(onPressed: () => launchUrl(Uri.parse('$kBase/terms')), child: Text(L('الشروط', 'Terms'), style: ts(12.5, c: C.mute))),
          TextButton(onPressed: () => launchUrl(Uri.parse('$kBase/privacy')), child: Text(L('الخصوصية', 'Privacy'), style: ts(12.5, c: C.mute))),
        ]),
      ]);

  void _submit() {
    if (_busy) return;
    unawaited(_go(() => _new
        ? Api.post('/api/s/register', {'handle': _h.text.trim().toLowerCase(), 'password': _p.text, 'name': _n.text.trim(), if (_mail) 'email': _e.text.trim()})
        : Api.post('/api/s/login', {'handle': _h.text.trim(), 'password': _p.text})));
  }

  Widget _code() => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Icon(Icons.mark_email_read_rounded, size: 60, color: C.a),
        const SizedBox(height: 16),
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

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../ui/kit.dart';
import '../ui/rich.dart';
import '../ui/theme.dart';
import 'auth.dart';

/// Activating the account: a code by e-mail, or linking Google / Discord, or a ready message sent from one's own e-mail
/// (that way needs no code and has no daily limit). The server says who still has to do it (me.activate).
class Activation {
  Activation._();
  static bool _open = false;
  static String _asked = '';

  static void start() {
    Api.onActivate = () => unawaited(show());
    app.addListener(_look);
    _look();
  }

  /// Asked once each time the app opens (and for every new sign-in), after the app itself is on the screen.
  static void _look() {
    final me = app.me;
    if (me == null || !me.needsActivation || _asked == me.id) return;
    _asked = me.id;
    unawaited(Future<void>.delayed(const Duration(milliseconds: 3200), () async {
      for (var i = 0; i < 600 && navKey.currentState?.canPop() == true; i++) {
        await Future<void>.delayed(const Duration(seconds: 1)); // another page or a sheet is open: when it closes
      }
      if (app.me?.needsActivation == true) await show();
    }));
  }

  static Future<void> show() async {
    if (_open || app.me == null) return;
    _open = true;
    try {
      await push<void>(const ActivateScreen(), full: true);
    } finally {
      _open = false;
    }
  }
}

/// True when the account may post; otherwise the activation page opens.
bool isActive() {
  if (app.me?.needsActivation != true) return true;
  unawaited(Activation.show());
  return false;
}

enum _At { load, mail, code, self }

class ActivateScreen extends StatefulWidget {
  const ActivateScreen({super.key});
  @override
  State<ActivateScreen> createState() => _ActivateScreenState();
}

class _ActivateScreenState extends State<ActivateScreen> with WidgetsBindingObserver {
  final _e = TextEditingController(), _c = TextEditingController();
  _At _at = _At.load;
  bool _busy = false, _codes = true, _full = false, _goog = false, _disc = false, _sent = false;
  String _err = '', _to = '', _link = '';
  int _left = 0;
  J? _mail;
  Timer? _tick, _poll;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(_load());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _tick?.cancel();
    _poll?.cancel();
    _e.dispose();
    _c.dispose();
    super.dispose();
  }

  /// Back from the mail app: ask at once.
  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.resumed && (_at == _At.code || _at == _At.self)) unawaited(_check());
  }

  Future<void> _load() async {
    try {
      unawaited(Api.get('/api/s/providers').then((r) {
        if (mounted) {
          setState(() {
            _goog = r['google'] == true;
            _disc = r['discord'] == true;
          });
        }
      }, onError: (_) {}));
      final r = await Api.get('/api/s/me/mail');
      if (!mounted) return;
      if (r['need'] != true) return _done(null);
      _codes = r['codes'] == true;
      _to = '${r['sentTo'] ?? ''}';
      _e.text = '${r['email'] ?? ''}';
      if (!_codes) return _self();
      if (_to.isNotEmpty) return _code((r['wait'] as num?)?.toInt() ?? 0);
      setState(() => _at = _At.mail);
    } catch (e) {
      if (mounted) setState(() => _err = friendly(e));
    }
  }

  void _done(J? me) {
    if (me != null) {
      app.setMe(me);
    } else {
      unawaited(app.refreshMe());
    }
    if (mounted) Navigator.of(context).pop();
    toast(L('تم تفعيل حسابك', 'Your account is active'));
  }

  Future<void> _check() async {
    try {
      final r = await Api.get('/api/s/me/mail');
      if (mounted && r['need'] != true) _done(null);
    } catch (_) {}
  }

  void _watch(int s) {
    _poll?.cancel();
    _poll = Timer.periodic(Duration(seconds: s), (_) {
      if (!app.paused) unawaited(_check());
    });
  }

  void _count(int s) {
    _tick?.cancel();
    final end = DateTime.now().add(Duration(seconds: s));
    void step() {
      final n = (end.difference(DateTime.now()).inMilliseconds / 1000).ceil();
      if (mounted) setState(() => _left = n < 0 ? 0 : n);
      if (n <= 0) _tick?.cancel();
    }

    step();
    if (_left > 0) _tick = Timer.periodic(const Duration(seconds: 1), (_) => step());
  }

  Future<void> _run(Future<void> Function() f) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _err = '';
    });
    try {
      await f();
    } catch (e) {
      if (e is ApiError && e.code == 'mail full') {
        _full = true;
        _self();
      } else {
        _err = friendly(e);
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _send() => _run(() async {
        final m = _e.text.trim();
        if (!RegExp(r'^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$').hasMatch(m)) throw ApiError('email', 400);
        final r = await Api.post('/api/s/me/mail', {'email': m, 'lang': app.lang});
        if (r['already'] == true) return _done(Map<String, dynamic>.from(r['me'] as Map));
        _to = m;
        if (mounted) _code((r['wait'] as num?)?.toInt() ?? 55);
      });

  void _code(int wait) {
    _c.clear();
    setState(() => _at = _At.code);
    _count(wait);
    _watch(6);
  }

  Future<void> _confirm() => _run(() async {
        try {
          final r = await Api.post('/api/s/me/mail/confirm', {'code': _c.text});
          _done(Map<String, dynamic>.from(r['me'] as Map));
        } catch (_) {
          _c.clear();
          rethrow;
        }
      });

  void _self() {
    _tick?.cancel();
    setState(() {
      _at = _At.self;
      _err = '';
    });
    unawaited(Api.post('/api/s/me/mail/self', {'lang': app.lang}).then((r) {
      if (!mounted) return;
      if (r['already'] == true) return _done(null);
      setState(() => _mail = r);
    }, onError: (Object e) {
      if (mounted) setState(() => _err = friendly(e));
    }));
  }

  Future<void> _open() async {
    final m = _mail;
    if (m == null) return;
    final q = Uri.encodeComponent;
    setState(() => _sent = true);
    _watch(5);
    try {
      await openUrl('mailto:${m['to']}?subject=${q('${m['subject']}')}&body=${q('${m['body']}')}');
    } catch (_) {
      if (mounted) setState(() => _err = L('لا يوجد تطبيق بريد. انسخ الرسالة وأرسلها من أي بريد.', 'No mail app here. Copy the message and send it from any e-mail.'));
    }
  }

  Future<void> _join(String k) async {
    if (_link.isNotEmpty) return;
    setState(() {
      _link = k;
      _err = '';
    });
    try {
      final r = await Api.post('/api/s/link', {'provider': k, 'app': true});
      if (await sheetSignIn('${r['url']}', '${r['state']}') == 'linked') return _done(null);
      _err = L('لم يكتمل الربط. حاول مرة ثانية.', 'Linking did not finish. Try again.');
    } catch (e) {
      _err = friendly(e);
    }
    if (mounted) setState(() => _link = '');
  }

  Widget _head(IconData i, String h, String s) => Column(children: [
        Container(width: 84, height: 84, decoration: BoxDecoration(color: C.a, borderRadius: leaf(42, .3)), child: Icon(i, size: 38, color: const Color(0xFF17120A))),
        const SizedBox(height: 20),
        Text(h, textAlign: TextAlign.center, style: ts(26, w: 800, h: 1.3)),
        const SizedBox(height: 6),
        Text(s, textAlign: TextAlign.center, style: ts(15, c: C.text2, h: 1.65)),
        const SizedBox(height: 24),
      ]);

  Widget get _error => AnimatedSize(duration: const Duration(milliseconds: 180), child: _err.isEmpty ? const SizedBox(width: double.infinity) : Padding(padding: const EdgeInsets.only(top: 12), child: Semantics(liveRegion: true, child: Text(_err, textAlign: TextAlign.center, style: ts(14, w: 500, c: C.bad)))));

  Widget _alt(String s, VoidCallback f) => TextButton(onPressed: f, child: Text(s, textAlign: TextAlign.center, style: ts(14, w: 600, c: C.a)));

  List<Widget> get _links => !_goog && !_disc
      ? []
      : [
          Padding(padding: const EdgeInsets.fromLTRB(0, 22, 0, 12), child: Text(L('أو اربط حسابك ويتفعّل مباشرة', 'or link an account and you’re done'), textAlign: TextAlign.center, style: ts(13.5, c: C.mute))),
          Row(children: [
            if (_goog) Expanded(child: Btn('Google', icon: Icons.g_mobiledata_rounded, kind: 1, wide: true, busy: _link == 'google', onTap: () => _join('google'))),
            if (_goog && _disc) const SizedBox(width: 10),
            if (_disc) Expanded(child: Btn('Discord', icon: Icons.discord, kind: 1, wide: true, busy: _link == 'discord', onTap: () => _join('discord'))),
          ]),
        ];

  List<Widget> _body() => switch (_at) {
        _At.load => [const SizedBox(height: 120), if (_err.isEmpty) const Center(child: Rewinding()) else ...[_error, const SizedBox(height: 14), Btn(L('حاول مرة ثانية', 'Try again'), kind: 1, onTap: () {
            setState(() => _err = '');
            unawaited(_load());
          })]],
        _At.mail => [
            _head(Icons.mail_rounded, L('فعّل حسابك', 'Activate your account'), L('خطوة واحدة، وبعدها تقدر تنشر وتعلّق وتتابع.', 'One step, then you can post, comment and follow.')),
            TextField(controller: _e, autofocus: true, keyboardType: TextInputType.emailAddress, textDirection: TextDirection.ltr, autocorrect: false, enableSuggestions: false, autofillHints: const [AutofillHints.email], textInputAction: TextInputAction.send, onSubmitted: (_) => _send(), decoration: InputDecoration(hintText: L('بريدك الإلكتروني', 'Your e-mail'))),
            _error,
            const SizedBox(height: 14),
            Btn(L('إرسال الرمز', 'Send the code'), wide: true, busy: _busy, onTap: _send),
            ..._links,
            const SizedBox(height: 10),
            _alt(L('التفعيل من بريدك بدون رمز', 'Activate from your own e-mail, no code'), _self),
          ],
        _At.code => [
            _head(Icons.mark_email_read_rounded, L('افتح بريدك', 'Check your e-mail'), L('اكتب الرمز المكوّن من 6 أرقام المرسل إلى\n\u2068$_to\u2069', 'Type the 6-digit code we sent to\n$_to')),
            TextField(
                controller: _c,
                autofocus: true,
                maxLength: 6,
                keyboardType: TextInputType.number,
                inputFormatters: [
                  TextInputFormatter.withFunction((_, n) => n.copyWith(text: n.text.replaceAllMapped(RegExp('[٠-٩]'), (m) => '${m[0]!.codeUnitAt(0) - 1632}'))),
                  FilteringTextInputFormatter.digitsOnly,
                ],
                textAlign: TextAlign.center,
                textDirection: TextDirection.ltr,
                autofillHints: const [AutofillHints.oneTimeCode],
                style: ts(30, w: 700).copyWith(letterSpacing: 10),
                buildCounter: (_, {required currentLength, required isFocused, required maxLength}) => null,
                onChanged: (v) {
                  if (v.length == 6) unawaited(_confirm());
                }),
            _error,
            const SizedBox(height: 14),
            Btn(L('تفعيل', 'Activate'), wide: true, busy: _busy, onTap: () {
              if (_c.text.length == 6) unawaited(_confirm());
            }),
            const SizedBox(height: 4),
            Wrap(alignment: WrapAlignment.spaceBetween, children: [
              TextButton(
                  onPressed: _left > 0 ? null : () => _e.text.trim().isEmpty ? setState(() => _at = _At.mail) : _send(),
                  child: Text(_left > 0 ? L('رمز جديد بعد $_left ث', 'New code in $_left s') : L('إرسال رمز جديد', 'Send a new code'), style: ts(14, w: 600, c: _left > 0 ? C.mute : C.a))),
              _alt(L('تغيير البريد', 'Change e-mail'), () => setState(() {
                    _at = _At.mail;
                    _err = '';
                  })),
            ]),
            Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text(L('لم يصل؟ افتح مجلد الرسائل غير المرغوبة (Spam).', 'Can’t find it? Look in your Spam folder.'), textAlign: TextAlign.center, style: ts(13, c: C.mute))),
            _alt(L('التفعيل من بريدك بدون رمز', 'Activate from your own e-mail, no code'), _self),
          ],
        _At.self => [
            _head(Icons.forward_to_inbox_rounded, L('التفعيل من بريدك', 'Activate by e-mail'), _full ? L('انتهت رموز اليوم. فعّل حسابك الآن من بريدك: افتح الرسالة الجاهزة واضغط إرسال.', 'Codes are used up for today. Activate from your own e-mail now: open the ready message and press send.') : L('افتح الرسالة الجاهزة واضغط إرسال، ويتفعّل حسابك خلال دقيقة.', 'Open the ready message and press send. Your account is active within a minute.')),
            Btn(L('فتح الرسالة الجاهزة', 'Open the ready message'), icon: Icons.send_rounded, wide: true, busy: _mail == null && _err.isEmpty, onTap: _open),
            if (_mail != null) ...[
              const SizedBox(height: 10),
              Btn(L('نسخ العنوان والرسالة', 'Copy the address and message'), icon: Icons.copy_rounded, wide: true, kind: 1, onTap: () {
                copy('${_mail!['to']}\n${_mail!['subject']}');
                setState(() => _sent = true);
                _watch(5);
              }),
            ],
            _error,
            if (_sent) Padding(padding: const EdgeInsets.only(top: 18), child: Text(L('في انتظار رسالتك…', 'Waiting for your message…'), textAlign: TextAlign.center, style: ts(14.5, c: C.text2))),
            if (!_codes) ..._links,
            if (_codes) Padding(padding: const EdgeInsets.only(top: 8), child: _alt(L('رجوع', 'Back'), () => setState(() {
                  _at = _At.mail;
                  _err = '';
                  _full = false;
                }))),
          ],
      };

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(leading: IconButton(tooltip: L('إغلاق', 'Close'), icon: const Icon(Icons.close_rounded), onPressed: () => Navigator.pop(context))),
      body: SafeArea(
          child: Center(
              child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(22, 8, 22, 28),
                  child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 440),
                      child: Column(key: ValueKey(_at), crossAxisAlignment: CrossAxisAlignment.stretch, children: _body()))))));
}

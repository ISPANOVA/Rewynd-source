import 'dart:async';

import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform, kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/clipcache.dart';
import '../core/mine.dart' show mine;
import '../core/models.dart';
import '../core/phone.dart';
import '../core/push.dart';
import '../core/share.dart';
import '../ui/kit.dart';
import '../ui/rich.dart';
import '../ui/theme.dart';
import 'admin.dart';
import 'activate.dart';
import 'auth.dart';
import 'copyright.dart';
import 'edit_profile.dart';
import 'library.dart' show LibraryScreen, pcMenu;
import 'lists.dart';
import 'notifications.dart';
import 'privacy.dart';
import 'pro.dart';
import 'support.dart';

/// A page of settings: it follows what changes while it is open.
class SettingsPage extends StatelessWidget {
  const SettingsPage(this.title, this.rows, {super.key});
  final String Function() title;
  final List<Widget> Function(BuildContext c) rows;
  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) => Scaffold(appBar: AppBar(title: Text(title())), body: ListView(padding: const EdgeInsets.only(top: 6, bottom: 40), children: rows(context))));
}

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  Widget _sw(IconData i, String t, String key, bool v, {String? sub, void Function(bool)? after}) => Tile(i, t,
      sub: sub,
      trailing: QSwitch(
          value: v,
          onChanged: (x) {
            app.set(key, x);
            after?.call(x);
          }),
      onTap: () {
        app.set(key, !v);
        after?.call(!v);
      });

  Widget _to(IconData i, String Function() t, List<Widget> Function(BuildContext c) rows, {String? sub, String? value}) => Tile(i, t(), sub: sub, value: value, onTap: () => push<void>(SettingsPage(t, rows)));

  static String _lookName(String k) => switch (k) { 'light' => L('فاتح', 'Light'), 'auto' => L('مثل الهاتف', 'Automatic'), _ => L('داكن', 'Dark') };

  // ---- the pages ----
  List<Widget> _account(BuildContext context) {
    final me = app.me;
    if (me == null) return [];
    return [
      if (me.needsActivation) Padding(padding: const EdgeInsets.only(bottom: 14), child: Group([Tile(Icons.mail_rounded, L('تفعيل الحساب', 'Activate account'), sub: L('حتى تقدر تنشر وتعلّق وتتابع', 'To post, comment and follow'), color: C.a, onTap: () => unawaited(Activation.show()))])),
      Group([
        Tile(Icons.key_rounded, L('كلمة المرور', 'Password'), onTap: () => push<void>(const PasswordScreen())),
        Tile(Icons.link_rounded, L('طرق الدخول', 'Ways to sign in'), value: [for (final i in me.identities) if (i['provider'] != 'local') '${i['provider']}'[0].toUpperCase() + '${i['provider']}'.substring(1)].join(L('، ', ', ')), onTap: () => push<void>(const LinksScreen())),
        Tile(Icons.verified_rounded, L('توثيق الحساب', 'Verified account'), onTap: () => _verify(me)),
      ]),
      const SizedBox(height: 14),
      if (!me.owner) Group([Tile(Icons.delete_forever_rounded, L('حذف الحساب', 'Delete account'), color: C.bad, onTap: () => _delete(me))]),
    ];
  }

  List<Widget> _privacy(BuildContext context) {
    final me = app.me;
    if (me == null) return [];
    return [
      Group([
        Tile(Icons.lock_rounded, L('حساب خاص', 'Private account'), sub: L('لا يرى مقاطعك إلا من توافق عليه', 'Only people you accept see your clips'), trailing: QSwitch(value: me.private, onChanged: (v) => _private(v)), onTap: () => _private(!me.private)),
        if (me.private) Tile(Icons.person_add_rounded, L('طلبات المتابعة', 'Follow requests'), value: me.requests > 0 ? '${me.requests}' : null, onTap: () => push<void>(const RequestsScreen())),
        Tile(Icons.visibility_off_rounded, L('ما يظهر في ملفي', 'What my profile shows'), sub: L('أخفِ من تتابعهم وإعادات النشر وإنجازاتك', 'Hide who you follow, your reposts and achievements'), onTap: () => push<void>(const ProfilePrivacy())),
        Tile(Icons.block_rounded, L('المحظورون والمكتومون', 'Blocked and muted'), onTap: () => push<void>(const BlocksScreen())),
      ]),
    ];
  }

  List<Widget> _appearance(BuildContext context) => [
        Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 4),
            child: Row(children: [
              for (final (i, k) in ['dark', 'light', 'auto'].indexed) ...[if (i > 0) const SizedBox(width: 10), Expanded(child: _LookCard(k, _lookName(k)))],
            ])),
        const SizedBox(height: 14),
        Group([
          Tile(Icons.translate_rounded, L('اللغة', 'Language'), value: app.ar ? 'العربية' : 'English', onTap: () => menu([for (final l in [('ar', 'العربية'), ('en', 'English')]) Act(app.lang == l.$1 ? Icons.check_circle_rounded : Icons.circle_outlined, l.$2, () => app.set('lang', l.$1))])),
          _sw(Icons.motion_photos_off_rounded, L('تقليل الحركة', 'Less motion'), 'calm', app.calm, sub: L('يوقف حركات التطبيق والانتقالات', 'Turns off the app’s animations and transitions')),
          _sw(Icons.vibration_rounded, L('اهتزاز خفيف عند اللمس', 'Light vibration on touch'), 'haptics', app.haptics),
        ]),
      ];

  List<Widget> _notices(BuildContext context) => [
        Group([
          _sw(Icons.notifications_active_rounded, L('نبّهني وأنا خارج التطبيق', 'Tell me when the app is closed'), 'notify', app.notify, sub: Push.on ? L('تصل الإشعارات فور حدوثها', 'Notices come the moment something happens') : L('يفحص كل فترة، فقد يتأخر الإشعار قليلًا', 'Checks every now and then, so a notice may come a little late'), after: (v) => unawaited(v ? Push.sync(ask: true) : Push.stop())),
          if (Push.on && app.notify) Tile(Icons.tune_rounded, L('ما يصلني', 'What I get'), sub: L('الرسائل والتفاعل والمتابعون ومقاطع الكمبيوتر', 'Messages, activity, followers and PC clips'), onTap: () => push<void>(const NoticeKinds())),
        ]),
      ];

  List<Widget> _playback(BuildContext context) => [
        Group([
          _sw(Icons.play_circle_rounded, L('تشغيل تلقائي في القوائم', 'Play by itself in lists'), 'autoplay', app.autoplay),
          _sw(Icons.repeat_rounded, L('تكرار المقطع', 'Loop clips'), 'loop', app.loop),
          _sw(Icons.data_saver_on_rounded, L('توفير البيانات', 'Data saver'), 'dataSaver', app.dataSaver, sub: L('لا يحمّل الفيديو إلا عندما تفتحه', 'Loads a video only when you open it')),
        ]),
        Group(title: L('المساحة', 'Space'), [
          Tile(Icons.cleaning_services_rounded, L('مسح الملفات المؤقتة', 'Clear temporary files'), sub: L('الصور والمقاطع التي شاهدتها، ولا يُحذف شيء من مقاطعك', 'Pictures and clips you watched. None of your own clips is deleted'), onTap: () async {
            await DefaultCacheManager().emptyCache();
            await ClipCache.clear();
            PaintingBinding.instance.imageCache.clear();
            toast(L('تم المسح', 'Cleared'));
          }),
        ]),
      ];

  List<Widget> _about(BuildContext context) => [
        Group([
          Tile(Icons.description_rounded, L('الشروط', 'Terms'), onTap: () => openUrl(site('/terms'))),
          Tile(Icons.privacy_tip_rounded, L('سياسة الخصوصية', 'Privacy Policy'), onTap: () => openUrl(site('/privacy'))),
          Tile(Icons.copyright_rounded, L('حقوق النشر (DMCA)', 'Copyright (DMCA)'), onTap: () => push<void>(const CopyrightScreen())),
        ]),
        const SizedBox(height: 14),
        Group([
          _sw(Icons.bug_report_rounded, L('إرسال تقارير الأخطاء', 'Send error reports'), 'reports', app.reports, sub: L('تساعدنا على إصلاح الأعطال، دون مقاطعك أو رسائلك', 'They help us fix problems. Never your clips or messages')),
          Tile(Icons.computer_rounded, L('حمّل Qumrh للكمبيوتر', 'Get Qumrh for PC'), onTap: () => openUrl(site('/'))),
        ]),
        const SizedBox(height: 28),
        Center(child: Opacity(opacity: .5, child: Logo(size: 34, color: C.text))),
        const SizedBox(height: 8),
        FutureBuilder(future: PackageInfo.fromPlatform(), builder: (_, s) => Text('Qumrh ${s.data?.version ?? ''}', textAlign: TextAlign.center, style: ts(12.5, c: C.mute))),
      ];

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final me = app.me;
        if (me != null && !mine.known) unawaited(Future.microtask(mine.open));
        return Scaffold(
            appBar: AppBar(title: Words(L('الإعدادات', 'Settings'), style: ts(26, w: 800, h: 1.3))),
            body: ListView(padding: const EdgeInsets.only(bottom: 40), children: [
              if (me != null) ...[
                Padding(
                    padding: const EdgeInsets.fromLTRB(14, 6, 14, 14),
                    child: Material(
                        color: C.card,
                        borderRadius: leaf(28),
                        clipBehavior: Clip.antiAlias,
                        child: PressInk(
                            onTap: () => push<void>(const EditProfileScreen()),
                            child: Padding(
                                padding: const EdgeInsets.all(18),
                                child: Row(children: [
                                  Avatar(me, size: 64),
                                  const SizedBox(width: 13),
                                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameText(me, size: 19, weight: 700), Text(L('تعديل الملف', 'Edit profile'), style: ts(13, c: C.mute))])),
                                  Icon(Icons.chevron_right_rounded, color: C.mute),
                                ]))))),
                if (me.staff)
                  Group([Tile(Icons.shield_rounded, me.owner ? L('لوحة التحكم', 'Control panel') : L('لوحة الإدارة', 'Staff panel'), sub: L('التذاكر والبلاغات والحسابات', 'Tickets, reports and accounts'), onTap: () => push<void>(const AdminScreen()))]),
                if (me.staff) const SizedBox(height: 14),
                Group([
                  ListenableBuilder(listenable: mine, builder: (_, _) => Tile(Icons.computer_rounded, L('كمبيوترك', 'Your PC'), value: mine.current == null ? L('غير مربوط', 'Not connected') : iso('${mine.current!['name']}'), onTap: () => mine.pcs.isEmpty ? push<void>(Scaffold(appBar: AppBar(title: Text(L('كمبيوترك', 'Your PC'))), body: const LibraryScreen())) : pcMenu())),
                  Tile(Icons.workspace_premium_rounded, 'Qumrh Pro', value: me.proOn ? L('مفعّل', 'On') : null, onTap: () => push<void>(const ProScreen())),
                  Tile(Icons.card_giftcard_rounded, L('ادعُ أصدقاءك', 'Invite friends'), sub: L('أسبوع Pro لك ولكل صديق', 'A Pro week for you and each friend'), onTap: () => push<void>(const InviteScreen())),
                  Tile(Icons.bookmark_rounded, L('المحفوظات', 'Saved'), onTap: () => push<void>(const SavedScreen())),
                ]),
                const SizedBox(height: 14),
              ],
              Group([
                if (me != null) _to(Icons.person_rounded, () => L('الحساب والدخول', 'Account and sign-in'), _account),
                if (me != null) _to(Icons.lock_rounded, () => L('الخصوصية', 'Privacy'), _privacy, value: me.requests > 0 ? '${me.requests}' : me.private ? L('خاص', 'Private') : null),
                _to(Icons.notifications_rounded, () => L('الإشعارات', 'Notifications'), _notices, value: app.notify ? null : L('متوقفة', 'Off')),
                _to(Icons.palette_rounded, () => L('المظهر واللغة', 'Look and language'), _appearance, value: _lookName(app.look)),
                _to(Icons.play_circle_rounded, () => L('التشغيل والبيانات', 'Playback and data'), _playback),
              ]),
              const SizedBox(height: 14),
              Group([
                Tile(Icons.support_agent_rounded, L('تواصل مع الفريق', 'Contact the team'), onTap: () {
                  if (needAccount()) push<void>(const SupportScreen());
                }),
                _to(Icons.info_rounded, () => L('حول Qumrh', 'About Qumrh'), _about),
              ]),
              if (me != null) ...[
                const SizedBox(height: 14),
                Group([
                  Tile(Icons.logout_rounded, L('تسجيل الخروج', 'Sign out'), color: C.bad, trailing: const SizedBox.shrink(), onTap: () async {
                    if (!await ask(L('تسجيل الخروج؟', 'Sign out?'), yes: L('خروج', 'Sign out'), danger: true)) return;
                    await app.signOut();
                    navKey.currentState!.popUntil((r) => r.isFirst);
                  }),
                ]),
              ],
            ]));
      });

  Future<void> _private(bool v) async {
    if (!v && !await ask(L('جعل الحساب عامًا؟', 'Make the account public?'), sub: L('كل من ينتظر موافقتك سيصبح متابعًا، ومقاطعك التي كانت عامة ستعود عامة.', 'Everyone waiting for you becomes a follower, and clips that were public become public again.'), yes: L('نعم', 'Yes'))) return;
    await attempt(() async => app.setMe(Map<String, dynamic>.from((await Api.patch('/api/s/me', {'private': v}))['me'] as Map)), ok: v ? L('حسابك خاص الآن', 'Your account is private now') : L('حسابك عام الآن', 'Your account is public now'));
  }

  Future<void> _verify(Me me) async {
    if (me.verified) return toast(L('حسابك موثّق بالفعل.', 'Your account is already verified.'));
    J? r;
    if (!await attempt(() async => r = await Api.get('/api/s/me/verify'))) return;
    if (r?['req'] is Map && (r!['req'] as Map)['status'] == 'wait') return toast(L('طلبك قيد المراجعة.', 'Your request is being reviewed.'));
    final t = await askText(L('طلب توثيق الحساب', 'Ask for verification'), sub: L('اكتب لنا من أنت، مع روابط قنواتك إن وجدت.', 'Tell us who you are, with links to your channels if you have any.'), max: 500, lines: 4, yes: L('إرسال الطلب', 'Send request'));
    if (t != null) await attempt(() => Api.post('/api/s/me/verify', {'note': t}), ok: L('أُرسل طلبك إلى الفريق', 'Your request was sent to the team'));
  }

  Future<void> _delete(Me me) async {
    final t = await askText(L('حذف الحساب نهائيًا', 'Delete the account for good'), sub: L('تُحذف مقاطعك وتعليقاتك ورسائلك وكل ما في حسابك، ولا يمكن استعادتها. اكتب اسم المستخدم «${me.handle}» للتأكيد.', 'Your clips, comments, messages and everything in the account are deleted and can’t be brought back. Type your username “${me.handle}” to confirm.'), ltr: true, max: 40, yes: L('حذف الحساب', 'Delete account'));
    if (t == null) return;
    if (t.replaceFirst('@', '') != me.handle) return toast(L('اسم المستخدم غير مطابق.', 'The username doesn’t match.'), bad: true);
    if (await attempt(() => Api.del('/api/s/me'))) {
      await app.signOut();
      navKey.currentState!.popUntil((r) => r.isFirst);
      toast(L('حُذف حسابك', 'Your account was deleted'));
    }
  }
}

/// A small picture of the app in one of its looks.
class _LookCard extends StatelessWidget {
  const _LookCard(this.k, this.name);
  final String k, name;
  @override
  Widget build(BuildContext context) {
    final on = app.look == k;
    Widget half(bool l) {
      final bg = l ? const Color(0xFFE6E7EA) : const Color(0xFF000000), card = l ? const Color(0xFFF6F7F9) : const Color(0xFF1B1B1F), w = l ? const Color(0xFF2B2D31) : const Color(0xFFF2F3F5);
      Widget bar(double x, Color c, [double h = 5]) => Container(height: h, width: x, margin: const EdgeInsets.only(bottom: 5), decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(4)));
      return Container(
          color: bg,
          padding: const EdgeInsets.all(10),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            bar(30, w),
            Container(height: 38, margin: const EdgeInsets.only(bottom: 6), decoration: BoxDecoration(color: card, borderRadius: BorderRadius.circular(8))),
            bar(44, w.withValues(alpha: .55), 4),
            const Spacer(),
            bar(26, C.sun, 9),
          ]));
    }

    return Semantics(
        button: true,
        selected: on,
        label: name,
        child: Tap(
            onTap: () {
              app.tick();
              app.set('look', k);
            },
            child: Column(children: [
              AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  height: 118,
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(borderRadius: leaf(22), border: Border.all(color: on ? C.a : C.line2, width: on ? 2.4 : 1)),
                  child: ClipRRect(borderRadius: leaf(18), child: k == 'auto' ? Row(children: [Expanded(child: half(false)), Expanded(child: half(true))]) : half(k == 'light'))),
              const SizedBox(height: 7),
              Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                if (on) Padding(padding: const EdgeInsetsDirectional.only(end: 4), child: Icon(Icons.check_circle_rounded, size: 15, color: C.ink)),
                Flexible(child: Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, w: on ? 700 : 500))),
              ]),
            ])));
  }
}

class PasswordScreen extends StatefulWidget {
  const PasswordScreen({super.key});
  @override
  State<PasswordScreen> createState() => _PasswordScreenState();
}

class _PasswordScreenState extends State<PasswordScreen> {
  final _o = TextEditingController(), _n = TextEditingController();
  bool _busy = false;
  bool get _has => app.me?.identities.any((i) => i['provider'] == 'local') ?? false;

  /// A new recovery code: the old one stops working.
  Future<void> _newCode() async {
    if (_o.text.isEmpty) return toast(L('اكتب كلمة المرور الحالية أولًا.', 'Type your current password first.'), bad: true);
    J? r;
    if (await attempt(() async => r = await Api.post('/api/s/recovery', {'password': _o.text}))) await recoverySheet('${r!['code']}');
  }
  @override
  void dispose() {
    _o.dispose();
    _n.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('كلمة المرور', 'Password'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text(_has ? L('اكتب كلمة المرور الحالية ثم الجديدة.', 'Type your current password, then the new one.') : L('أضف كلمة مرور لتدخل باسم المستخدم أيضًا.', 'Add a password to sign in with your username too.'), style: ts(14, c: C.text2, h: 1.6)),
        const SizedBox(height: 14),
        if (_has) ...[TextField(controller: _o, obscureText: true, textDirection: TextDirection.ltr, decoration: InputDecoration(hintText: L('الحالية', 'Current'))),
          Padding(padding: const EdgeInsets.fromLTRB(4, 7, 4, 12), child: Text(L('نسيتها؟ سجّل الخروج، ثم ادخل بحساب Google أو Discord المربوط، واترك هذه الخانة فارغة.', 'Forgot it? Sign out, sign in with your linked Google or Discord account, and leave this empty.'), style: ts(12, c: C.mute, h: 1.6))),
        ],
        TextField(controller: _n, obscureText: true, textDirection: TextDirection.ltr, decoration: InputDecoration(hintText: L('الجديدة (8 أحرف على الأقل)', 'New (at least 8 characters)'))),
        const SizedBox(height: 16),
        Btn(L('حفظ', 'Save'), wide: true, busy: _busy, onTap: () async {
          setState(() => _busy = true);
          var code = '';
          final ok = await attempt(() async {
            final r = await Api.post('/api/s/password', {'old': _o.text, 'password': _n.text});
            code = '${r['recovery'] ?? ''}';
            app.setMe(Map<String, dynamic>.from(r['me'] as Map));
          }, ok: L('تغيّرت كلمة المرور', 'Password changed'));
          if (!mounted) return;
          setState(() => _busy = false);
          if (ok && context.mounted) Navigator.pop(context);
          if (code.isNotEmpty) await recoverySheet(code);
        }),
        if (_has) Padding(padding: const EdgeInsets.only(top: 10), child: Btn(L('كود استرجاع جديد', 'New recovery code'), wide: true, kind: 1, icon: Icons.key_rounded, onTap: _newCode)),
      ]));
}

class LinksScreen extends StatefulWidget {
  const LinksScreen({super.key});
  @override
  State<LinksScreen> createState() => _LinksScreenState();
}

class _LinksScreenState extends State<LinksScreen> {
  String _busy = '';
  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) => Scaffold(
          appBar: AppBar(title: Text(L('طرق الدخول', 'Ways to sign in'))),
          body: ListView(children: [
            Group([
              for (final p in [('discord', 'Discord', Icons.discord), ('google', 'Google', Icons.g_mobiledata_rounded), if ((phone.apple && !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) || (app.me?.identities.any((x) => x['provider'] == 'apple') ?? false)) ('apple', 'Apple', Icons.apple)])
                () {
                  final i = app.me?.identities.where((x) => x['provider'] == p.$1).firstOrNull;
                  return Tile(p.$3, p.$2, sub: i == null ? null : '${i['email']}', trailing: Btn(i == null ? L('ربط', 'Link') : L('إلغاء', 'Remove'), small: true, kind: 1, busy: _busy == p.$1, onTap: () async {
                    if (i != null) {
                      if (!await ask(L('إلغاء ربط ${p.$2}؟', 'Remove ${p.$2}?'), yes: L('إلغاء الربط', 'Remove'), danger: true)) return;
                      if (await attempt(() => Api.del('/api/s/link/${p.$1}'))) await app.refreshMe();
                      return;
                    }
                    setState(() => _busy = p.$1);
                    await attempt(() async {
                      if (p.$1 == 'apple') {
                        final r = await appleInside();
                        if (r?['linked'] == true) toast(L('تم الربط', 'Linked'));
                        await app.refreshMe();
                        return;
                      }
                      final r = await Api.post('/api/s/link', {'provider': p.$1, 'app': true});
                      final x = await sheetSignIn('${r['url']}', '${r['state']}');
                      if (x == 'linked') toast(L('تم الربط', 'Linked'));
                      await app.refreshMe();
                    });
                    if (mounted) setState(() => _busy = '');
                  }));
                }()
            ]),
          ])));
}

class BlocksScreen extends StatelessWidget {
  const BlocksScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('المحظورون والمكتومون', 'Blocked and muted'))),
      body: Loader<List<J>>(
          load: () async => jList((await Api.get('/api/s/me/blocks'))['list']),
          builder: (_, l, reload) => l.isEmpty
              ? Empty(icon: Icons.sentiment_satisfied_rounded, title: L('لا أحد هنا', 'Nobody here'))
              : ListView(children: [
                  for (final x in l)
                    UserRow(User(Map<String, dynamic>.from(x['user'] as Map)), trailing: Btn(x['kind'] == 'block' ? L('إلغاء الحظر', 'Unblock') : L('إلغاء الكتم', 'Unmute'), small: true, kind: 1, onTap: () async {
                      if (await attempt(() => Api.del('/api/s/users/${(x['user'] as Map)['id']}/${x['kind']}'))) await reload();
                    }))
                ])));
}

/// Which notices reach this phone.
class NoticeKinds extends StatefulWidget {
  const NoticeKinds({super.key});
  @override
  State<NoticeKinds> createState() => _NoticeKindsState();
}

class _NoticeKindsState extends State<NoticeKinds> {
  late final Set<String> _off = Push.off.toSet();
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('ما يصلني', 'What I get'))),
      body: ListView(padding: const EdgeInsets.only(top: 8), children: [
        Group([
          for (final g in [
            ('dm', Icons.chat_bubble_rounded, L('الرسائل', 'Messages')),
            ('act', Icons.favorite_rounded, L('الإعجابات والتعليقات', 'Likes and comments')),
            ('fol', Icons.person_add_rounded, L('المتابعون', 'Followers')),
            ('pc', Icons.computer_rounded, L('مقطع جديد من الكمبيوتر', 'A new clip from my PC')),
            ('team', Icons.workspace_premium_rounded, L('الإنجازات ورد الفريق', 'Achievements and the team’s answers')),
          ])
            Tile(g.$2, g.$3, trailing: QSwitch(value: !_off.contains(g.$1), onChanged: (v) {
              setState(() => v ? _off.remove(g.$1) : _off.add(g.$1));
              unawaited(app.prefs.setStringList('pushOff', _off.toList()).then((_) => Push.sync()));
            })),
        ]),
      ]));
}

/// An invite link was opened before: once there is an account young enough to use it, it asks and uses it.
Future<void> useInvite() async {
  final c = app.prefs.getString('invite') ?? '', typed = app.prefs.getBool('inviteTyped') ?? false, me = app.me;
  if (!app.signedIn || me == null) return;
  await app.prefs.remove('invite');
  await app.prefs.remove('inviteTyped');
  if (typed && c.isNotEmpty) {
    // written on the "new account" card: used right away
    await Future<void>.delayed(const Duration(milliseconds: 2600)); // after the welcome
    await _useCode(c);
    return;
  }
  if (c.isEmpty) {
    // a new account made with Google or Discord never saw that card: it is asked once
    final k = 'invAsked:${me.id}';
    if (DateTime.now().millisecondsSinceEpoch - me.created > 3600000 || app.prefs.getBool(k) == true) return;
    await app.prefs.setBool(k, true);
    try {
      if ((await Api.get('/api/s/me/invite'))['canEnter'] != true) return;
      await Future<void>.delayed(const Duration(milliseconds: 3200));
      final t = await askText(L('هل دعاك صديق؟', 'Did a friend invite you?'), sub: L('اكتب كوده ليحصل كل منكما على أسبوع Pro. وتجد هذه الخانة لاحقًا في الإعدادات، ادعُ أصدقاءك.', 'Type their code and you both get a Pro week. You can also do it later in Settings, Invite friends.'), max: 12, ltr: true, yes: L('استخدام الكود', 'Use the code'));
      if (t != null) await _useCode(t);
    } catch (_) {}
    return;
  }
  try {
    final r = await Api.get('/api/s/me/invite');
    if (r['canEnter'] != true || r['code'] == c) return;
    final u = await Api.get('/api/s/invite/$c');
    await Future<void>.delayed(const Duration(milliseconds: 2800)); // after the welcome
    if (!await ask(L('دعاك ${iso('${u['name']}')} إلى Qumrh', '${u['name']} invited you to Qumrh'), sub: L('استخدم كوده ليحصل كل منكما على أسبوع Pro.', 'Use the code and you both get a Pro week.'), yes: L('استخدام الكود', 'Use the code'))) return;
    await _useCode(c);
  } catch (_) {}
}

Future<bool> _useCode(String c) async {
  final ok = await attempt(() => Api.post('/api/s/me/invite', {'code': c}), ok: L('تفعّل الكود، ولكل منكما هدية!', 'Code used. You both got your gift!'));
  if (ok) await app.refreshMe();
  return ok;
}

class InviteScreen extends StatelessWidget {
  const InviteScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('ادعُ أصدقاءك', 'Invite friends'))),
      body: Loader<J>(
          load: () => Api.get('/api/s/me/invite'),
          builder: (_, r, reload) => ListView(padding: const EdgeInsets.all(16), children: [
                Container(
                    padding: const EdgeInsets.symmetric(vertical: 30, horizontal: 20),
                    decoration: BoxDecoration(color: C.a, borderRadius: const BorderRadius.only(topLeft: Radius.circular(40), topRight: Radius.circular(40), bottomLeft: Radius.circular(40), bottomRight: Radius.circular(8))),
                    child: Column(children: [
                      Text(L('كودك', 'Your code'), style: ts(14, w: 600, c: C.onA)),
                      const SizedBox(height: 6),
                      Tap(onTap: () => copy('${r['code']}'), child: Text('${r['code']}', style: ts(38, w: 800, c: C.onA, h: 1.1).copyWith(letterSpacing: 6))),
                      const SizedBox(height: 10),
                      Text(L('عندما يسجل صديقك بهذا الكود، يحصل كل منكما على أسبوع Pro و${r['xp']} نقطة.', 'When a friend joins with it, you both get a Pro week and ${r['xp']} points.'), textAlign: TextAlign.center, style: ts(14, w: 500, c: C.onA, h: 1.6)),
                    ])),
                const SizedBox(height: 14),
                Row(children: [
                  Expanded(child: Btn(L('نسخ الرابط', 'Copy link'), kind: 1, wide: true, icon: Icons.link_rounded, onTap: () => copy('${r['link']}', L('تم نسخ الرابط', 'Link copied')))),
                  const SizedBox(width: 10),
                  Expanded(child: Btn(L('مشاركة', 'Share'), wide: true, icon: Icons.ios_share_rounded, onTap: () => shareText(L('تعال معي على Qumrh! استخدم كودي ${r['code']} لنحصل على أسبوع Pro:\n${r['link']}', 'Join me on Qumrh! Use my code ${r['code']} and we both get a Pro week:\n${r['link']}')))),
                ]),
                const SizedBox(height: 20),
                Text(L('أصدقاء انضموا: ${r['count']}', 'Friends who joined: ${r['count']}'), textAlign: TextAlign.center, style: ts(15, w: 600)),
                Text(L('أسابيع Pro لأول ${r['proMax']} أصدقاء', 'Pro weeks for your first ${r['proMax']} friends'), textAlign: TextAlign.center, style: ts(13, c: C.mute)),
                if (r['canEnter'] == true) ...[
                  const SizedBox(height: 22),
                  Btn(L('لدي كود من صديق', 'I have a friend’s code'), kind: 2, wide: true, onTap: () async {
                    final c = await askText(L('كود صديقك', 'Your friend’s code'), max: 12, ltr: true, yes: L('تفعيل', 'Use it'));
                    if (c == null) return;
                    if (await _useCode(c)) await reload();
                  }),
                ] else if (r['invitedBy'] is Map) Padding(padding: const EdgeInsets.only(top: 16), child: Text(L('انضممت بدعوة من ${(r['invitedBy'] as Map)['name']}', 'You joined with an invite from ${(r['invitedBy'] as Map)['name']}'), textAlign: TextAlign.center, style: ts(13, c: C.mute))),
              ])));
}

void hidekb() => unawaited(SystemChannels.textInput.invokeMethod<void>('TextInput.hide'));

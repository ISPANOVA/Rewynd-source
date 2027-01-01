import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'achievements.dart';
import 'admin.dart';
import 'edit_profile.dart' show frameNames;
import 'profile.dart';

/// Names of what an account may be allowed to do.
final Map<String, List<String>> _perm = {
  'view_stats': ['مشاهدة الإحصائيات', 'See the numbers', 'صفحة نظرة عامة', 'The Overview page'],
  'manage_reports': ['إدارة البلاغات', 'Handle reports', 'يحذف أو يتجاهل ما أُبلغ عنه', 'Remove or dismiss what was reported'],
  'manage_posts': ['إدارة الفيديوهات', 'Manage clips', 'يعدّل ويحذف فيديوهات الناس', 'Edit and remove people’s clips'],
  'manage_tickets': ['الرد على التذاكر', 'Answer tickets', 'التذاكر والردود الجاهزة', 'Tickets and ready replies'],
  'edit_users': ['تعديل الحسابات', 'Edit accounts', 'الاسم والنبذة والصورة والتاريخ', 'Name, bio, picture and date'],
  'change_handles': ['تغيير أسماء المستخدمين', 'Change usernames', 'يغيّر اسم المستخدم لأي حساب', 'Change any account’s username'],
  'verify_users': ['التوثيق', 'Verify accounts', 'يضع العلامة الزرقاء أو يزيلها', 'Give or remove the blue check'],
  'ban_users': ['الحظر', 'Ban', 'يحظر ويلغي الحظر', 'Ban and unban'],
  'delete_users': ['حذف الحسابات', 'Delete accounts', 'حذف نهائي مع كل محتواه', 'For good, with everything in it'],
  'signout_users': ['إنهاء الجلسات', 'Sign people out', 'يخرج حسابًا من كل الأجهزة', 'Sign an account out everywhere'],
  'view_emails': ['رؤية البريد', 'See e-mails', 'بريد الحسابات وأصحاب التذاكر', 'E-mails of accounts and ticket owners'],
  'manage_settings': ['الإعلانات والإشراف', 'Announcements and moderation', 'فلتر الكلمات والإعلانات', 'The word filter and announcements'],
  'view_logs': ['مشاهدة السجل', 'See the logs', 'كل ما حدث: دخول، تسجيل، تعديلات', 'Everything that happened: sign-ins, sign-ups, changes'],
  'handle_anytime': ['تغيير اسم مستخدمه في أي وقت', 'Change own username any time', 'بدون انتظار 14 يومًا', 'Without the 14-day wait'],
  'handle_any': ['اسم مستخدم بأي حروف', 'Any username', 'عربي، حرف واحد، أرقام…', 'Arabic, one letter, numbers…'],
  'no_daily_limit': ['نشر بلا حد يومي', 'No daily post limit', 'أكثر من 15 فيديو في اليوم', 'More than 15 clips a day'],
  'long_clips': ['فيديوهات أطول', 'Longer clips', 'ينشر حتى 3 دقائق', 'Post up to 3 minutes'],
  'delete_comments': ['حذف التعليقات', 'Delete comments', 'يحذف أي تعليق من صفحة المقطع نفسها', 'Remove any comment right from the clip page'],
};

/// Types, waits a moment, then asks the server.
class UserSearch extends StatefulWidget {
  const UserSearch({super.key, required this.builder, this.all = false});
  final Widget Function(User u, Future<void> Function() reload) builder;

  /// Shows every account while nothing is typed.
  final bool all;
  @override
  State<UserSearch> createState() => _UserSearchState();
}

class _UserSearchState extends State<UserSearch> {
  String _q = '';
  List<User>? _l;
  Object? _e;
  Timer? _t;

  @override
  void initState() {
    super.initState();
    if (widget.all) unawaited(_load());
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    final q = _q;
    if (q.isEmpty && !widget.all) return setState(() => _l = null);
    try {
      final r = [for (final u in jList((await adm('users${q.isEmpty ? '' : '?q=${Uri.encodeQueryComponent(q)}'}'))['users'])) User(u)];
      if (mounted && q == _q) {
        setState(() {
          _l = r;
          _e = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _e = e);
    }
  }

  @override
  Widget build(BuildContext context) => Column(children: [
        Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
            child: TextField(
                autocorrect: false,
                decoration: InputDecoration(prefixIcon: Icon(Icons.search_rounded, color: C.mute), hintText: L('اسم أو اسم مستخدم أو بريد', 'Name, username or e-mail')),
                onChanged: (v) {
                  _q = v.trim();
                  _t?.cancel();
                  _t = Timer(const Duration(milliseconds: 280), () => unawaited(_load()));
                })),
        Expanded(
            child: _e != null && _l == null
                ? Failed(_e!, () => unawaited(_load()))
                : _l == null
                    ? (widget.all ? const Rewinding() : Center(child: Text(L('ابحث عن الحساب', 'Search for the account'), style: ts(14, c: C.mute))))
                    : _l!.isEmpty
                        ? nothing(Icons.person_search_rounded, L('لا يوجد حساب بهذا الاسم', 'No account matches'))
                        : Pull(
                            onRefresh: _load,
                            child: ListView.builder(
                                physics: const AlwaysScrollableScrollPhysics(),
                                keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                                padding: EdgeInsets.only(bottom: 24 + MediaQuery.paddingOf(context).bottom),
                                itemCount: _l!.length,
                                itemBuilder: (_, i) => widget.builder(_l![i], _load)))),
      ]);
}

class AdminUsers extends StatelessWidget {
  const AdminUsers({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('الحسابات', 'Accounts')), actions: [if (isOwner) Padding(padding: const EdgeInsetsDirectional.only(end: 12), child: Btn(L('صلاحيات الفريق', 'Team permissions'), small: true, kind: 1, icon: Icons.key_rounded, onTap: () => push<void>(const PermsScreen())))]),
      body: UserSearch(all: true, builder: (u, reload) => _UserBox(u, reload)));
}

class _UserBox extends StatelessWidget {
  const _UserBox(this.u, this.reload);
  final User u;
  final Future<void> Function() reload;

  bool get _boss => u.j['owner'] == true;
  bool get _locked => _boss && !isOwner;

  Future<void> _menu() => menu([
        Act(Icons.person_rounded, L('فتح الملف الشخصي', 'Open profile'), () => push<void>(ProfileScreen(handle: u.handle))),
        if (can('manage_posts')) Act(Icons.movie_rounded, L('فيديوهاته', 'Their clips'), () => push<void>(AdminClips(of: u))),
        if (!_locked && (['edit_users', 'change_handles', 'verify_users'].any(can) || isOwner))
          Act(Icons.edit_rounded, L('تعديل الحساب', 'Edit the account'), () async {
            await push<void>(EditUser(u));
            await reload();
          }),
        if (isOwner && !_boss)
          Act(Icons.key_rounded, L('الصلاحيات', 'Permissions'), () async {
            await push<void>(PermsScreen(user: u));
            await reload();
          }),
        if (isOwner) Act(Icons.workspace_premium_rounded, 'Qumrh Pro', () => proSheet(u)),
        if (isOwner) Act(Icons.military_tech_rounded, L('المستوى والإنجازات', 'Level and achievements'), () => push<void>(BadgesScreen(u))),
        if (isOwner && u.id != app.me?.id)
          Act(Icons.key_rounded, L('كود استرجاع لمرة واحدة', 'One-time recovery code'), () async {
            if (!await ask(L('إنشاء كود لهذا الحساب؟', 'Make a code for this account?'), sub: L('من معه الكود يستطيع تغيير كلمة المرور والدخول. أرسله لصاحب الحساب فقط بعد أن تتأكد منه. يعمل لمدة يوم.', 'Whoever has it can set a new password and get in. Send it only to the account’s owner, once you are sure who it is. It works for a day.'), yes: L('إنشاء الكود', 'Make the code'))) return;
            J? r;
            if (await attempt(() async => r = await adm('users/${u.id}/reset', 'POST'))) unawaited(copy('${r!['code']}', L('نُسخ الكود: ${iso('${r!['code']}')}', 'Copied: ${r!['code']}')));
          }),
        if (!_locked && can('signout_users'))
          Act(Icons.logout_rounded, L('إخراجه من كل الأجهزة', 'Sign out everywhere'), () async {
            if (!await ask(L('إخراج @${iso(u.handle)} من كل الأجهزة؟', 'Sign @${u.handle} out everywhere?'), yes: L('إخراج', 'Sign out'))) return;
            await attempt(() => adm('users/${u.id}/signout', 'POST'), ok: L('تم', 'Done'));
          }),
        if (!_boss && can('ban_users'))
          u.j['banned'] == true
              ? Act(Icons.lock_open_rounded, L('إلغاء الحظر', 'Unban'), () async {
                  if (await attempt(() => adm('users/${u.id}/ban', 'DELETE'), ok: L('أُلغي الحظر', 'Unbanned'))) await reload();
                }, sub: '${u.j['banReason'] ?? ''}'.isEmpty ? null : '${u.j['banReason']}')
              : Act(Icons.block_rounded, L('حظر', 'Ban'), () => banSheet(u, reload), danger: true),
        if (!_boss && can('delete_users'))
          Act(Icons.delete_forever_rounded, L('حذف الحساب', 'Delete account'), () async {
            final t = await askText(L('حذف حساب @${iso(u.handle)} نهائيًا', 'Delete @${u.handle} for good'), sub: L('يُحذف مع كل فيديوهاته وتعليقاته ولا يمكن استعادته. اكتب اسم المستخدم للتأكيد.', 'Everything goes with it: clips, comments. It can’t be brought back. Type the username to confirm.'), ltr: true, max: 40, yes: L('حذف', 'Delete'));
            if (t == null) return;
            if (t.replaceFirst('@', '') != u.handle) return toast(L('اسم المستخدم غير مطابق.', 'The username doesn’t match.'), bad: true);
            if (await attempt(() => adm('users/${u.id}', 'DELETE'), ok: L('حُذف الحساب', 'Account deleted'))) await reload();
          }, danger: true),
      ], title: iso('@${u.handle}'));

  @override
  Widget build(BuildContext context) => Box(
      onTap: _menu,
      pad: 12,
      Row(children: [
        Avatar(u, size: 44),
        const SizedBox(width: 12),
        Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [Flexible(child: NameText(u, size: 14.5)), if (u.j['banned'] == true) Padding(padding: const EdgeInsetsDirectional.only(start: 6), child: Chip2(L('محظور', 'Banned'), c: C.bad)), if (_boss) Padding(padding: const EdgeInsetsDirectional.only(start: 6), child: Chip2(L('المالك', 'Owner'), c: C.a))]),
          Text('${iso('@${u.handle}')} · ${u.j['provider']}${(u.j['perms'] as List? ?? []).isEmpty ? '' : ' · ${L('صلاحيات', 'permissions')} ${(u.j['perms'] as List).length}'}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, c: C.mute)),
          if ('${u.j['email'] ?? ''}'.isNotEmpty) Text('${u.j['email']}', textDirection: TextDirection.ltr, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, c: C.mute)),
          Text(L('${u.posts} فيديو · ${nf(u.followers ?? 0)} متابع · ${iso(size(n(u.j['bytes'])))} · انضم ${day(u.created)}', '${u.posts} clips · ${nf(u.followers ?? 0)} followers · ${size(n(u.j['bytes']))} · joined ${day(u.created)}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, c: C.text2)),
        ])),
        Icon(Icons.more_vert_rounded, size: 20, color: C.mute),
      ]));
}

Future<void> banSheet(User u, Future<void> Function() after) async {
  final t = TextEditingController();
  var purge = false;
  final go = await sheet<bool>((c) => StatefulBuilder(
      builder: (c, set) => SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(L('حظر @${iso(u.handle)}', 'Ban @${u.handle}'), style: ts(18, w: 700)),
            Padding(padding: const EdgeInsets.only(top: 6, bottom: 14), child: Text(L('يخرج فورًا من كل أجهزته، وتُحذف كل فيديوهاته من Qumrh نهائيًا ولا تعود حتى لو أُلغي الحظر. ولن يستطيع الدخول مرة أخرى بالحساب أو البريد نفسه. الملفات على أجهزته لا تُمس.', 'They are signed out of every device at once and all their videos are deleted from Qumrh for good, even if you unban later. They can’t sign in again with the same account or email. Files on their own devices are not touched.'), style: ts(13.5, c: C.text2, h: 1.6))),
            TextField(controller: t, maxLength: 200, decoration: InputDecoration(hintText: L('السبب (يظهر له عند محاولة الدخول)', 'Reason (shown when they try to sign in)'))),
            Tile(Icons.delete_sweep_rounded, L('حذف تعليقاته وحسابه نفسه أيضًا', 'Also delete their comments and the account itself'), trailing: QSwitch(value: purge, onChanged: (v) => set(() => purge = v)), onTap: () => set(() => purge = !purge)),
            const SizedBox(height: 12),
            Btn(purge ? L('حظر وحذف كل شيء', 'Ban and delete everything') : L('حظر', 'Ban'), kind: 3, wide: true, onTap: () => Navigator.pop(c, true)),
          ]))));
  if (go == true && await attempt(() => adm('users/${u.id}/ban', 'POST', {'reason': t.text.trim(), 'purge': purge}), ok: L('تم الحظر', 'Banned'))) await after();
}

class EditUser extends StatefulWidget {
  const EditUser(this.u, {super.key});
  final User u;
  @override
  State<EditUser> createState() => _EditUserState();
}

class _EditUserState extends State<EditUser> {
  late final User u = widget.u;
  late final _h = TextEditingController(text: u.handle), _n = TextEditingController(text: '${u.j['name'] ?? ''}'), _e = TextEditingController(text: '${u.j['email'] ?? ''}'), _b = TextEditingController();
  late bool _v = u.verified;
  late String _role = u.role;
  late int _made = u.created;
  late final Set<String> _fr = {for (final x in (u.j['frames'] as List? ?? [])) '$x'};
  bool _busy = false;

  @override
  void dispose() {
    for (final x in [_h, _n, _e, _b]) {
      x.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final b = <String, dynamic>{
      if (can('change_handles') && _h.text.trim() != u.handle) 'handle': _h.text.trim(),
      if (can('edit_users')) ...{
        if (_n.text.trim() != '${u.j['name'] ?? ''}') 'name': _n.text.trim(),
        if (can('view_emails') && _e.text.trim() != '${u.j['email'] ?? ''}') 'email': _e.text.trim(),
        if (_b.text.trim().isNotEmpty) 'bio': _b.text.trim(),
        if (_made != u.created) 'created': _made,
      },
      if (can('verify_users') && _v != u.verified) 'verified': _v,
      if (isOwner && _role != u.role) 'role': _role,
      if (isOwner) 'frames': _fr.toList(),
    };
    setState(() => _busy = true);
    final ok = await attempt(() async {
      try {
        await adm('users/${u.id}', 'PATCH', b);
      } on ApiError catch (e) {
        if (e.status == 409) throw ApiError('handle taken', 409);
        rethrow;
      }
    }, ok: L('تم الحفظ', 'Saved'));
    if (!mounted) return;
    setState(() => _busy = false);
    if (ok) {
      if (u.id == app.me?.id) unawaited(app.refreshMe());
      Navigator.pop(context);
    }
  }

  Widget _f(String t, Widget w) => Padding(padding: const EdgeInsets.only(bottom: 14), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Padding(padding: const EdgeInsets.only(bottom: 7), child: Text(t, style: ts(13, w: 600, c: C.text2))), w]));

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('تعديل الحساب', 'Edit account')), actions: [Padding(padding: const EdgeInsetsDirectional.only(end: 12), child: Btn(L('حفظ', 'Save'), small: true, busy: _busy, onTap: _save))]),
      body: ListView(padding: EdgeInsets.fromLTRB(16, 4, 16, 28 + MediaQuery.paddingOf(context).bottom), children: [
        Row(children: [Avatar(u, size: 54), const SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameText(u, size: 16), Text(iso('@${u.handle}'), style: ts(13, c: C.mute))]))]),
        const SizedBox(height: 18),
        if (can('change_handles')) _f(L('اسم المستخدم', 'Username'), TextField(controller: _h, maxLength: 30, autocorrect: false, decoration: InputDecoration(prefixText: '@', helperText: L('أي شيء: عربي أو إنجليزي أو حرف واحد أو رقم', 'Anything: Arabic, English, one letter or a number'), helperStyle: ts(12, c: C.mute)))),
        if (can('edit_users')) ...[
          _f(L('الاسم الظاهر', 'Display name'), TextField(controller: _n, maxLength: 40)),
          if (can('view_emails')) _f(L('البريد', 'E-mail'), TextField(controller: _e, textDirection: TextDirection.ltr, keyboardType: TextInputType.emailAddress)),
          _f(L('النبذة', 'About'), TextField(controller: _b, maxLength: 160, decoration: InputDecoration(hintText: L('اتركها فارغة لعدم التغيير', 'Leave empty to keep it')))),
          _f(
              L('تاريخ الانضمام', 'Joined on'),
              Btn(day(_made), kind: 1, wide: true, icon: Icons.event_rounded, onTap: () async {
                final old = DateTime.fromMillisecondsSinceEpoch(_made), first = DateTime(1900), d = await showDatePicker(context: context, initialDate: old.isBefore(first) ? first : old, firstDate: first, lastDate: DateTime(2100));
                if (d != null) setState(() => _made = DateTime(d.year, d.month, d.day, 12).millisecondsSinceEpoch);
              })),
        ],
        if (can('verify_users')) Container(margin: const EdgeInsets.only(bottom: 14), decoration: BoxDecoration(color: C.card, borderRadius: leaf(22)), child: Tile(Icons.verified_rounded, L('حساب موثّق', 'Verified'), trailing: QSwitch(value: _v, onChanged: (v) => setState(() => _v = v)), onTap: () => setState(() => _v = !_v))),
        if (isOwner) ...[
          _f(L('الشارة', 'Badge'), Seg<String>(value: _role, onChanged: (v) => setState(() => _role = v), items: [('', L('بدون', 'None')), ('team', L('فريق Qumrh', 'Qumrh team')), ('dev', L('المطوّر', 'Developer'))])),
          _f(
              L('إطارات هدية', 'Gift frames'),
              Wrap(spacing: 8, runSpacing: 8, children: [
                for (final f in frameNames.entries)
                  Tap(
                      onTap: () => setState(() => _fr.contains(f.key) ? _fr.remove(f.key) : _fr.add(f.key)),
                      child: Container(width: 78, padding: const EdgeInsets.symmetric(vertical: 8), decoration: BoxDecoration(color: C.card, borderRadius: leaf(20), border: Border.all(color: _fr.contains(f.key) ? C.a : Colors.transparent, width: 1.6)), child: Column(children: [Avatar(u, size: 44, frame: f.key), const SizedBox(height: 5), Text(L(f.value[0], f.value[1]), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5))])))
              ])),
        ],
        if (can('edit_users'))
          Row(children: [
            for (final k in [('avatar', L('حذف الصورة', 'Remove picture')), ('banner', L('حذف الغلاف', 'Remove cover'))]) ...[
              Expanded(
                  child: Btn(k.$2, kind: 3, wide: true, small: true, onTap: () async {
                if (await ask('${k.$2}؟'.replaceFirst('؟', app.ar ? '؟' : '?'), yes: k.$2, danger: true)) await attempt(() => adm('users/${u.id}', 'PATCH', {k.$1: ''}), ok: L('تم', 'Done'));
              })),
              if (k.$1 == 'avatar') const SizedBox(width: 10),
            ]
          ]),
      ]));
}

/// The owner's switches for one account, or (without an account) for everyone with the Team rank.
class PermsScreen extends StatefulWidget {
  const PermsScreen({super.key, this.user});
  final User? user;
  @override
  State<PermsScreen> createState() => _PermsScreenState();
}

class _PermsScreenState extends State<PermsScreen> {
  Set<String>? _on;
  bool _busy = false;
  String get _path => widget.user == null ? 'role/team/perms' : 'users/${widget.user!.id}/perms';

  @override
  Widget build(BuildContext context) => AdminPage(widget.user == null ? L('صلاحيات فريق Qumrh', 'Qumrh Team permissions') : L('صلاحيات @${iso(widget.user!.handle)}', 'Permissions of @${widget.user!.handle}'),
      sub: widget.user == null
          ? L('كل من يحمل رتبة فريق Qumrh يأخذ هذه الصلاحيات تلقائيًا.', 'Everyone with the Qumrh Team rank gets these on their own.')
          : L('أنت وحدك تتحكم في الصلاحيات. هي منفصلة عن الشارة، ولا يستطيع أحد تعديل حسابك.', 'Only you control permissions. They are apart from the badge, and nobody can change your account.'),
      actions: [
        Padding(
            padding: const EdgeInsetsDirectional.only(end: 12),
            child: Btn(L('حفظ', 'Save'), small: true, busy: _busy, onTap: _on == null
                ? null
                : () async {
                    setState(() => _busy = true);
                    final ok = await attempt(() => adm(_path, 'PUT', {'perms': _on!.toList()}), ok: L('حُفظت الصلاحيات', 'Permissions saved'));
                    if (!mounted) return;
                    setState(() => _busy = false);
                    if (ok && context.mounted) Navigator.pop(context);
                  }))
      ],
      load: () async {
        final r = await Future.wait([adm('perms'), adm(_path)]);
        _on = {for (final x in (r[1]['perms'] as List? ?? [])) '$x'};
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) setState(() {});
        });
        return {'all': r[0]['perms'], 'role': r[1]['rolePerms'] ?? const []};
      },
      builder: (_, r, _) {
        final role = {for (final x in (r['role'] as List)) '$x'}, all = jList(r['all']);
        return [
          for (final k in [('panel', L('في لوحة الإدارة', 'In the staff panel')), ('mod', L('في المجتمع', 'In the community')), ('self', L('لحسابه هو', 'For their own account'))])
            Group(title: k.$2, [
              for (final p in all)
                if (p['kind'] == k.$1)
                  () {
                    final key = '${p['key']}', from = role.contains(key), on = from || (_on?.contains(key) ?? false), t = _perm[key];
                    void flip() => setState(() => on ? _on!.remove(key) : _on!.add(key));
                    return Tile(on ? Icons.check_circle_rounded : Icons.circle_outlined, t == null ? key : L(t[0], t[1]),
                        sub: from ? L('من رتبة فريق Qumrh', 'From the Qumrh Team rank') : t == null ? null : L(t[2], t[3]), trailing: QSwitch(value: on, onChanged: from ? null : (_) => flip()), onTap: from ? null : flip);
                  }()
            ]),
        ];
      });
}

// ---------------- Pro ----------------
Future<void> proSheet(User u, [Future<void> Function()? after]) async {
  J cur = {};
  if (!await attempt(() async => cur = await adm('users/${u.id}/pro'))) return;
  final src = {'store': L('اشتراك من الكمبيوتر', 'PC subscription'), 'play': L('اشتراك من Google Play', 'Google Play subscription'), 'apple': L('اشتراك من App Store', 'App Store subscription'), 'gift': L('هدية', 'gift'), 'code': L('كود', 'code')}['${cur['src']}'];
  String until(Object? t) => n(t) >= DateTime.utc(9000).millisecondsSinceEpoch ? L('مدى الحياة', 'for life') : day(n(t));
  Future<void> give(BuildContext c, J b, String ok) async {
    Navigator.pop(c);
    if (await attempt(() => adm('users/${u.id}/pro', 'POST', b), ok: ok)) await after?.call();
  }

  await sheet<void>((c) => SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('Qumrh Pro · ${iso('@${u.handle}')}', style: ts(18, w: 700)),
        Padding(padding: const EdgeInsets.only(top: 5, bottom: 16), child: Text(cur['off'] == true ? L('Pro متوقف على هذا الحساب.', 'Pro is switched off for this account.') : cur['active'] == true ? L('لديه Pro حتى ${until(cur['until'])}${src == null ? '' : ' · $src'}', 'Has Pro until ${until(cur['until'])}${src == null ? '' : ' · $src'}') : L('ليس مشتركًا في Pro الآن.', 'Not Pro right now.'), style: ts(13.5, c: C.text2))),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final d in [1, 7, 30, 90, 365]) Btn(L('+${iso(d)} يوم', '+$d days'), small: true, kind: 1, onTap: () => give(c, {'days': d}, L('تم التفعيل', 'Done'))),
          Btn(L('مدة أخرى', 'Another length'), small: true, kind: 1, onTap: () async {
            final t = await askText(L('كم يومًا؟', 'How many days?'), type: TextInputType.number, max: 4, yes: L('تفعيل', 'Give')), d = int.tryParse(t ?? '');
            if (d != null && d > 0 && c.mounted) await give(c, {'days': d}, L('تم التفعيل', 'Done'));
          }),
          Btn(L('مدى الحياة', 'For life'), small: true, onTap: () => give(c, {'life': true}, L('تم: Pro مدى الحياة', 'Done: Pro for life'))),
        ]),
        const SizedBox(height: 18),
        if (cur['off'] == true)
          Btn(L('إلغاء المنع', 'Lift the block'), kind: 1, wide: true, onTap: () => give(c, {'remove': true}, L('تم', 'Done')))
        else ...[
          if (cur['active'] == true) Btn(L('إزالة Pro', 'Remove Pro'), kind: 3, wide: true, onTap: () async {
            if (await ask(L('إزالة Pro الآن؟', 'Remove Pro now?'), sub: L('يعود حسابًا مجانيًا، ويستطيع الاشتراك أو استخدام كود.', 'They become a free account and can subscribe or use a code.'), yes: L('إزالة', 'Remove'), danger: true) && c.mounted) await give(c, {'remove': true}, L('أُزيل Pro', 'Pro removed'));
          }),
          const SizedBox(height: 8),
          Btn(L('منعه من Pro', 'Block Pro'), kind: 3, wide: true, onTap: () async {
            if (await ask(L('منع Pro على هذا الحساب؟', 'Block Pro for this account?'), sub: L('يتوقف فورًا حتى لو كان مشتركًا من المتجر، ولا يعود بكود ولا من المتجر حتى تلغي المنع.', 'It stops at once even with a Store subscription, and no code or purchase brings it back until you lift the block.'), yes: L('منع', 'Block'), danger: true) && c.mounted) await give(c, {'off': true}, L('توقف Pro على الحساب', 'Pro switched off'));
          }),
        ],
      ])));
}

class AdminPro extends StatelessWidget {
  const AdminPro({super.key});
  @override
  Widget build(BuildContext context) => AdminPage('Qumrh Pro',
      sub: L('امنح Pro لأي حساب أو أوقفه، وأنشئ أكوادًا بالمدة التي تحددها. يصل أي تغيير إلى تطبيق الشخص خلال ثوانٍ.', 'Give Pro to any account or switch it off, and make codes for any length. Every change reaches the player’s app within seconds.'),
      load: () async {
        final r = await Future.wait([adm('pro/codes'), adm('pro/early')]);
        return {...r[0], 'early': r[1]['on']};
      },
      builder: (_, r, reload) {
        final p = Map<String, dynamic>.from(r['pro'] as Map);
        String dur(num d) => d < 0 ? L('مدى الحياة', 'Lifetime') : d < 1 ? L('${(d * 24).round()} ساعة', '${(d * 24).round()} h') : L('${iso(d % 1 == 0 ? d.toInt() : d)} يوم', '${d % 1 == 0 ? d.toInt() : d} days');
        return [
          Padding(
              padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
              child: Row(children: [
                for (final (i, x) in [(L('الآن', 'Now'), p['all']), (L('المتجر', 'Store'), p['store']), (L('هدايا', 'Gifts'), p['gift']), (L('أكواد', 'Codes'), p['code'])].indexed) ...[
                  if (i > 0) const SizedBox(width: 8),
                  Expanded(child: Container(padding: const EdgeInsets.symmetric(vertical: 11), decoration: BoxDecoration(color: C.card, borderRadius: leaf(20)), child: Column(children: [Text('${n(x.$2)}', style: ts(18, w: 800)), Text(x.$1, style: ts(11.5, c: C.mute))])))
                ]
              ])),
          Padding(
              padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
              child: Row(children: [
                Expanded(child: Btn(L('أكواد جديدة', 'New codes'), wide: true, icon: Icons.add_rounded, onTap: () async {
                  if (await push<bool>(const NewCodes()) == true) await reload();
                })),
                const SizedBox(width: 8),
                Expanded(child: Btn(L('منح حساب', 'Give Pro'), wide: true, kind: 1, icon: Icons.person_search_rounded, onTap: () => push<void>(Scaffold(appBar: AppBar(title: const Text('Qumrh Pro')), body: UserSearch(builder: (u, _) => UserPick(u, () => proSheet(u, reload))))))),
              ])),
          Group([
            Tile(Icons.auto_awesome_rounded, L('إطار «من الأوائل» للمشتركين الجدد', 'The “Early one” frame for new members'),
                sub: L('كل من يبدأ Pro يحصل عليه ويبقى معه دائمًا', 'Anyone who starts Pro gets it and keeps it for good'),
                trailing: QSwitch(value: r['early'] == true, onChanged: (v) async {
                  if (await attempt(() => adm('pro/early', 'POST', {'on': v}))) await reload();
                })),
          ]),
          Section(L('الأكواد', 'Codes')),
          if (jList(r['codes']).isEmpty) nothing(Icons.password_rounded, L('لا توجد أكواد بعد', 'No codes yet')),
          for (final c in jList(r['codes']))
            () {
              final off = c['active'] == 0 || c['active'] == false, out = n(c['expires']) > 0 && n(c['expires']) < DateTime.now().millisecondsSinceEpoch, full = n(c['uses']) > 0 && n(c['used']) >= n(c['uses']);
              final st = off ? L('متوقف', 'Off') : out ? L('انتهى', 'Expired') : full ? L('استُخدم بالكامل', 'Used up') : '';
              return Box(
                  onTap: () => menu([
                        Act(Icons.copy_rounded, L('نسخ الكود', 'Copy the code'), () => copy('${c['code']}')),
                        if (n(c['used']) > 0) Act(Icons.group_rounded, L('من استخدمه', 'Who used it'), () => push<void>(CodeUsers('${c['code']}'))),
                        if (!off)
                          Act(Icons.power_settings_new_rounded, L('إيقاف الكود', 'Switch off'), () async {
                            if (!await ask(L('إيقاف هذا الكود؟', 'Switch this code off?'), sub: L('من فعّلوه من قبل يبقون في Pro.', 'People who already used it keep their Pro.'), yes: L('إيقاف', 'Switch off'), danger: true)) return;
                            if (await attempt(() => adm('pro/codes/${Uri.encodeComponent('${c['code']}')}', 'DELETE'))) await reload();
                          }, danger: true),
                      ], title: '${c['code']}'),
                  Opacity(
                      opacity: st.isEmpty ? 1 : .55,
                      child: Row(children: [
                        Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(iso('${c['code']}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(15, w: 700)),
                          Text('${dur(c['days'] as num)} · ${iso('${c['used']}/${n(c['uses']) > 0 ? c['uses'] : '∞'}')}${n(c['expires']) > 0 ? ' · ${L('حتى', 'until')} ${day(n(c['expires']))}' : ''}', style: ts(12.5, c: C.text2)),
                          if ('${c['note'] ?? ''}'.isNotEmpty) Text('${c['note']}', style: ts(12.5, c: C.mute)),
                        ])),
                        if (st.isNotEmpty) Chip2(st),
                        const SizedBox(width: 6),
                        Icon(Icons.more_vert_rounded, size: 20, color: C.mute),
                      ])));
            }()
        ];
      });
}

class UserPick extends StatelessWidget {
  const UserPick(this.u, this.f, {super.key});
  final User u;
  final VoidCallback f;
  @override
  Widget build(BuildContext context) => Box(onTap: f, pad: 10, Row(children: [Avatar(u, size: 42), const SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameText(u, size: 14.5), Text(iso('@${u.handle}'), style: ts(12.5, c: C.mute))])), Icon(Icons.chevron_right_rounded, color: C.mute)]));
}

class CodeUsers extends StatelessWidget {
  const CodeUsers(this.code, {super.key});
  final String code;
  @override
  Widget build(BuildContext context) => AdminPage(code, load: () => adm('pro/codes/${Uri.encodeComponent(code)}'), builder: (_, r, _) {
        final l = jList(r['users']);
        return [
          for (final x in l)
            Box(
                pad: 10,
                onTap: '${x['handle'] ?? ''}'.isEmpty ? null : () => push<void>(ProfileScreen(handle: '${x['handle']}')),
                Row(children: [Avatar(User(x), size: 42), const SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('${x['name'] ?? L('حساب محذوف', 'Deleted account')}', style: ts(14.5, w: 600)), Text(when(x['created']), style: ts(12.5, c: C.mute))]))]))
        ];
      });
}

class NewCodes extends StatefulWidget {
  const NewCodes({super.key});
  @override
  State<NewCodes> createState() => _NewCodesState();
}

class _NewCodesState extends State<NewCodes> {
  final _len = TextEditingController(text: '30'), _uses = TextEditingController(text: '1'), _many = TextEditingController(text: '1'), _code = TextEditingController(), _note = TextEditingController();
  double _unit = 1;
  int _exp = 0;
  bool _busy = false;
  List<String> _made = [];

  @override
  void dispose() {
    for (final x in [_len, _uses, _many, _code, _note]) {
      x.dispose();
    }
    super.dispose();
  }

  Widget _f(String t, Widget w, [String? hint]) => Padding(padding: const EdgeInsets.only(bottom: 14), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(t, style: ts(13, w: 600, c: C.text2)), if (hint != null) Text(hint, style: ts(12, c: C.mute)), const SizedBox(height: 7), w]));

  Future<void> _go() async {
    final d = _unit < 0 ? -1.0 : (double.tryParse(_len.text) ?? 0) * _unit;
    if (d == 0) return toast(L('اكتب المدة', 'Enter the length'), bad: true);
    setState(() => _busy = true);
    await attempt(() async {
      try {
        final r = await adm('pro/codes', 'POST', {'days': _unit < 0 ? -1 : (d * 1000).round() / 1000, 'uses': int.tryParse(_uses.text) ?? 1, 'count': int.tryParse(_many.text) ?? 1, 'expires': _exp, 'note': _note.text.trim(), 'code': _code.text.trim()});
        _made = [for (final x in r['codes'] as List) '$x'];
      } on ApiError catch (e) {
        if (e.code == 'code exists') return toast(L('هذا الكود موجود من قبل', 'That code already exists'), bad: true);
        rethrow;
      }
    });
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) => PopScope(
      canPop: false,
      onPopInvokedWithResult: (done, _) {
        if (!done) Navigator.of(context).pop(_made.isNotEmpty);
      },
      child: Scaffold(
          appBar: AppBar(title: Text(L('أكواد جديدة', 'New codes'))),
          body: ListView(padding: EdgeInsets.fromLTRB(16, 4, 16, 28 + MediaQuery.paddingOf(context).bottom), children: [
            if (_made.isNotEmpty)
              Container(
                  margin: const EdgeInsets.only(bottom: 18),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(color: C.a.withValues(alpha: .13), borderRadius: BorderRadius.circular(18)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Text(L('الأكواد جاهزة (${_made.length})', 'Your codes are ready (${_made.length})'), style: ts(15, w: 700)),
                    const SizedBox(height: 8),
                    SelectableText(_made.take(30).join('\n'), textDirection: TextDirection.ltr, style: ts(15, w: 600, h: 1.7)),
                    if (_made.length > 30) Text('… +${_made.length - 30}', textDirection: TextDirection.ltr, style: ts(13, c: C.mute)),
                    const SizedBox(height: 10),
                    Btn(L('نسخ الكل', 'Copy all'), icon: Icons.copy_rounded, wide: true, onTap: () => copy(_made.join('\n'))),
                  ])),
            _f(L('مدة Pro', 'Pro length'), Column(children: [
              Seg<double>(value: _unit, onChanged: (v) => setState(() => _unit = v), items: [(1 / 24, L('ساعة', 'Hours')), (1, L('يوم', 'Days')), (30, L('شهر', 'Months')), (-1, L('للأبد', 'Life'))]),
              if (_unit > 0) Padding(padding: const EdgeInsets.only(top: 8), child: TextField(controller: _len, keyboardType: TextInputType.number)),
            ])),
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: _f(L('عدد مرات التفعيل', 'Uses per code'), TextField(controller: _uses, keyboardType: TextInputType.number), L('0 = بلا حد', '0 = no limit'))),
              const SizedBox(width: 10),
              Expanded(child: _f(L('عدد الأكواد', 'How many codes'), TextField(controller: _many, keyboardType: TextInputType.number), L('حتى 200', 'Up to 200'))),
            ]),
            _f(L('كود من اختيارك (اختياري)', 'Your own code (optional)'), TextField(controller: _code, maxLength: 32, autocorrect: false, decoration: const InputDecoration(hintText: 'QUMRH2026'))),
            _f(
                L('صالح حتى (اختياري)', 'Usable until (optional)'),
                Btn(_exp == 0 ? L('بلا نهاية', 'No end') : day(_exp), kind: 1, wide: true, icon: Icons.event_rounded, onTap: () async {
                  final d = await showDatePicker(context: context, initialDate: DateTime.now().add(const Duration(days: 30)), firstDate: DateTime.now(), lastDate: DateTime(2100));
                  setState(() => _exp = d == null ? 0 : DateTime(d.year, d.month, d.day, 23, 59, 59).millisecondsSinceEpoch);
                })),
            _f(L('ملاحظة (لك فقط)', 'Note (only for you)'), TextField(controller: _note, maxLength: 80)),
            Btn(L('إنشاء', 'Make'), wide: true, busy: _busy, onTap: _go),
          ])));
}

// ---------------- levels, achievements, trophies ----------------
class AdminLevels extends StatelessWidget {
  const AdminLevels({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('المستويات والإنجازات', 'Levels and achievements'))),
      body: Column(children: [
        Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 12), child: Text(L('غيّر مستوى أي حساب، وامنحه أي إنجاز أو تروفي أو أزله منه. ما تزيله لا يعود تلقائيًا.', 'Change any account’s level, and give or take away any achievement or trophy. What you take away does not come back by itself.'), style: ts(13, c: C.mute, h: 1.6))),
        if (app.me != null) UserPick(app.me!, () => push<void>(BadgesScreen(app.me!))),
        Expanded(child: UserSearch(builder: (u, _) => UserPick(u, () => push<void>(BadgesScreen(u))))),
      ]));
}

class BadgesScreen extends StatefulWidget {
  const BadgesScreen(this.u, {super.key});
  final User u;
  @override
  State<BadgesScreen> createState() => _BadgesScreenState();
}

class _BadgesScreenState extends State<BadgesScreen> {
  J? _r;
  Object? _e;
  final Set<String> _a = {};
  final Set<int> _t = {};
  final _lv = TextEditingController();
  String _tier = '';
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _lv.dispose();
    super.dispose();
  }

  void _read(J r) {
    _r = r;
    _a
      ..clear()
      ..addAll([for (final x in [...jList(r['ach']), ...jList(r['seasons'])]) if (x['got'] == true) '${x['id']}']);
    _t
      ..clear()
      ..addAll([for (final x in jList(r['trophies'])) if (x['got'] == true) n(x['level'])]);
    _lv.text = '${(r['level'] as Map)['level']}';
    _tier = '${r['proTier'] ?? ''}';
  }

  Future<void> _load() async {
    try {
      final r = await adm('users/${widget.u.id}/badges');
      if (mounted) setState(() => _read(r));
    } catch (e) {
      if (mounted) setState(() => _e = e);
    }
  }

  Future<void> _save(J b) async {
    setState(() => _busy = true);
    await attempt(() async {
      _read(await adm('users/${widget.u.id}/badges', 'POST', b));
      if (_r!['own'] == true) await app.refreshMe();
    }, ok: L('تم الحفظ', 'Saved'));
    if (mounted) setState(() => _busy = false);
  }

  int get _level => (int.tryParse(_lv.text) ?? 1).clamp(1, 999);

  Widget _tile(Widget pic, String name, bool on, VoidCallback f) => Tap(
      onTap: () {
        app.tick();
        setState(f);
      },
      child: Container(
          decoration: BoxDecoration(color: C.card, borderRadius: leaf(20), border: Border.all(color: on ? C.a : Colors.transparent, width: 1.6)),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [on ? pic : Locked(pic), const SizedBox(height: 5), Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11, c: on ? C.text : C.mute)))])));

  @override
  Widget build(BuildContext context) {
    final r = _r;
    if (r == null) return Scaffold(appBar: AppBar(), body: _e != null ? Failed(_e!, _load) : const Rewinding());
    final own = r['own'] == true, ach = [...jList(r['ach']), ...jList(r['seasons'])], tr = jList(r['trophies']);
    const grid = SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 100, mainAxisExtent: 92, crossAxisSpacing: 8, mainAxisSpacing: 8);
    Widget all(List<Object> keys, Set<Object> set) => TextButton(onPressed: () => setState(() => set.length == keys.length ? set.clear() : set.addAll(keys)), child: Text(set.length == keys.length ? L('إزالة الكل', 'None') : L('الكل', 'All'), style: ts(13, w: 600, c: C.a)));
    return Scaffold(
        appBar: AppBar(title: Text(iso('@${widget.u.handle}')), actions: [Padding(padding: const EdgeInsetsDirectional.only(end: 12), child: Btn(L('حفظ', 'Save'), small: true, busy: _busy, onTap: () => _save({'lv': _level, 'ach': _a.toList(), 'tr': _t.toList(), if (own) 'proTier': _tier})))]),
        body: ListView(padding: EdgeInsets.fromLTRB(16, 4, 16, 28 + MediaQuery.paddingOf(context).bottom), children: [
          Row(children: [
            LevelBadge(_level, size: 54),
            const SizedBox(width: 14),
            Expanded(child: TextField(controller: _lv, keyboardType: TextInputType.number, onChanged: (_) => setState(() {}), decoration: InputDecoration(labelText: L('المستوى (1 إلى 999)', 'Level (1 to 999)')))),
            const SizedBox(width: 8),
            for (final d in [-1, 1, 10]) Padding(padding: const EdgeInsetsDirectional.only(start: 4), child: Btn(d > 0 ? '+$d' : '−1', small: true, kind: 1, onTap: () => setState(() => _lv.text = '${(_level + d).clamp(1, 999)}'))),
          ]),
          Padding(padding: const EdgeInsets.only(top: 8), child: Text(own ? L('مستواك الحقيقي ${r['realLv']} يبقى محفوظًا.', 'Your real level ${r['realLv']} stays kept.') : L('تبدأ النقاط من بداية المستوى.', 'Points start at the beginning of the level.'), style: ts(12.5, c: C.mute))),
          const SizedBox(height: 12),
          Btn(L('الحد الأقصى في كل شيء', 'Max everything'), icon: Icons.military_tech_rounded, wide: true, onTap: () async {
            if (own || await ask(L('منح @${iso(widget.u.handle)} الحد الأقصى في كل شيء؟', 'Give @${widget.u.handle} the top of everything?'), yes: L('منح', 'Give'))) await _save({'max': true});
          }),
          if (own && (_level != n(r['realLv']) || _tier.isNotEmpty)) Padding(padding: const EdgeInsets.only(top: 8), child: Btn(L('العودة إلى مستواي الحقيقي (${r['realLv']})', 'Back to my real level (${r['realLv']})'), kind: 1, wide: true, onTap: () => _save({'lv': r['realLv'], 'proTier': ''}))),
          if (own) ...[
            const SizedBox(height: 18),
            Text(L('علامة Pro', 'Pro mark'), style: ts(15, w: 700)),
            const SizedBox(height: 8),
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (final k in ['', ...[for (final x in (r['tiers'] as List? ?? [])) '$x']])
                Tap(onTap: () => setState(() => _tier = k), child: Container(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9), decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(12), border: Border.all(color: _tier == k ? C.a : Colors.transparent, width: 1.6)), child: k.isEmpty ? Text(L('حسب المدة', 'By time'), style: ts(13)) : SvgPicture.asset('assets/svg/pro_$k.svg', width: 22, height: 22)))
            ]),
          ],
          const SizedBox(height: 14),
          Row(children: [Expanded(child: Text(L('الإنجازات ${_a.length}/${ach.length}', 'Achievements ${_a.length}/${ach.length}'), style: ts(15, w: 700))), all([for (final x in ach) '${x['id']}'], _a)]),
          GridView(shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), gridDelegate: grid, children: [
            for (final x in ach) _tile(SvgPicture.asset(achAsset('${x['id']}'), width: 42), achName('${x['id']}'), _a.contains('${x['id']}'), () => _a.contains('${x['id']}') ? _a.remove('${x['id']}') : _a.add('${x['id']}'))
          ]),
          const SizedBox(height: 14),
          Row(children: [Expanded(child: Text(L('التروفيات ${_t.length}/${tr.length}', 'Trophies ${_t.length}/${tr.length}'), style: ts(15, w: 700))), all([for (final x in tr) n(x['level'])], _t)]),
          GridView(shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), gridDelegate: grid, children: [
            for (final x in tr) _tile(TrophyIcon(n(x['level']), size: 42), trophyName(n(x['level'])), _t.contains(n(x['level'])), () => _t.contains(n(x['level'])) ? _t.remove(n(x['level'])) : _t.add(n(x['level'])))
          ]),
        ]));
  }
}

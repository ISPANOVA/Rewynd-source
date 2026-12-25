import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'admin_people.dart';
import 'admin_system.dart';
import 'post_screen.dart';
import 'profile.dart';

/// The control panel: everything for the owner, and for the team only the pages the owner opened for them.
/// The buttons follow the account's permissions, and the server checks every request again.
Future<J> adm(String path, [String method = 'GET', J? body]) {
  final p = '/api/s/admin/$path';
  return switch (method) { 'POST' => Api.post(p, body ?? {}), 'PUT' => Api.put(p, body ?? {}), 'PATCH' => Api.patch(p, body ?? {}), 'DELETE' => Api.del(p), _ => Api.get(p) };
}

bool can(String k) => app.me?.can(k) ?? false;
bool get isOwner => app.me?.owner ?? false;
User userOf(Object? j) => User(j is Map ? Map<String, dynamic>.from(j) : {});
int n(Object? v) => (v as num?)?.toInt() ?? 0;
String when(Object? t) => '${day(n(t))}، ${hm(n(t))}'.replaceFirst('،', app.ar ? '،' : ',');

const _userPerms = ['edit_users', 'change_handles', 'verify_users', 'ban_users', 'delete_users', 'signout_users'];

/// One page of the panel: a title, what it loads, and how it shows.
class AdminPage extends StatelessWidget {
  const AdminPage(this.title, {super.key, required this.load, required this.builder, this.sub, this.actions, this.top});
  final String title;
  final String? sub;
  final Widget? top;
  final Future<J> Function() load;
  final List<Widget> Function(BuildContext, J, Future<void> Function() reload) builder;
  final List<Widget>? actions;
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(title), actions: actions),
      body: Column(children: [
        ?top,
        Expanded(
            child: Loader<J>(
                load: load,
                builder: (c, r, reload) {
                  final l = builder(c, r, reload);
                  return Pull(
                      onRefresh: reload,
                      child: ListView.builder(
                          physics: const AlwaysScrollableScrollPhysics(),
                          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                          padding: EdgeInsets.only(bottom: 28 + MediaQuery.paddingOf(c).bottom),
                          itemCount: l.length + 1,
                          itemBuilder: (_, i) => i == 0 ? (sub == null ? const SizedBox(height: 4) : Padding(padding: const EdgeInsets.fromLTRB(20, 2, 20, 12), child: Text(sub!, style: ts(13, c: C.mute, h: 1.6)))) : l[i - 1]));
                })),
      ]));
}

class Box extends StatelessWidget {
  const Box(this.child, {super.key, this.onTap, this.pad = 14});
  final Widget child;
  final VoidCallback? onTap;
  final double pad;
  @override
  Widget build(BuildContext context) => Padding(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
      child: Press(
          on: onTap != null,
          scale: .975,
          child: Material(color: C.card, borderRadius: BorderRadius.circular(16), clipBehavior: Clip.antiAlias, child: InkWell(onTap: onTap, child: Padding(padding: EdgeInsets.all(pad), child: SizedBox(width: double.infinity, child: child))))));
}

class Chip2 extends StatelessWidget {
  const Chip2(this.t, {super.key, this.c = C.text2});
  final String t;
  final Color c;
  @override
  Widget build(BuildContext context) => Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3), decoration: BoxDecoration(color: c.withValues(alpha: .15), borderRadius: BorderRadius.circular(8)), child: Text(t, style: ts(11.5, w: 600, c: c, h: 1.3)));
}

Widget nothing(IconData i, String t) => Empty(icon: i, title: t);

class AdminScreen extends StatefulWidget {
  const AdminScreen({super.key});
  @override
  State<AdminScreen> createState() => _AdminScreenState();
}

class _AdminScreenState extends State<AdminScreen> {
  int _tk = 0, _rp = 0, _vf = 0;

  @override
  void initState() {
    super.initState();
    unawaited(app.refreshMe()); // the permissions may have changed since the app opened
    unawaited(_count());
  }

  Future<void> _count() async {
    Future<void> one(bool ok, Future<void> Function() f) async {
      if (!ok) return;
      try {
        await f();
      } catch (_) {}
    }

    await Future.wait([
      one(can('manage_tickets'), () async => _tk = n(((await adm('tickets?status=open'))['counts'] as Map)['open'])),
      one(can('view_stats'), () async => _rp = n(((await adm('stats'))['totals'] as Map)['openReports'])),
      one(can('verify_users'), () async => _vf = jList((await adm('verify'))['list']).length),
    ]);
    if (mounted) setState(() {});
  }

  Widget _t(IconData i, String t, Widget page, {int badge = 0, String? sub}) => Tile(i, t,
      sub: sub,
      trailing: Row(mainAxisSize: MainAxisSize.min, children: [
        if (badge > 0) Container(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2), decoration: BoxDecoration(color: C.a, borderRadius: BorderRadius.circular(10)), child: Text('$badge', style: ts(12, w: 700, c: C.onA))),
        const Icon(Icons.chevron_right_rounded, size: 20, color: C.mute),
      ]),
      onTap: () async {
        await push<void>(page);
        if (mounted) unawaited(_count());
      });

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final me = app.me;
        if (me == null) return const Scaffold(body: Rewinding());
        Widget? group(String title, List<Widget> l) => l.isEmpty ? null : Group(title: title, l);
        final groups = [
          group(L('الدعم', 'Support'), [if (can('manage_tickets')) _t(Icons.confirmation_number_rounded, L('التذاكر', 'Tickets'), const AdminTickets(), badge: _tk)]),
          group(L('الإشراف', 'Moderation'), [
            if (can('manage_reports')) _t(Icons.flag_rounded, L('البلاغات', 'Reports'), const AdminReports(), badge: _rp),
            if (can('verify_users')) _t(Icons.verified_rounded, L('طلبات التوثيق', 'Verification'), const AdminVerify(), badge: _vf),
            if (can('manage_posts')) _t(Icons.movie_rounded, L('الفيديوهات', 'Clips'), const AdminClips()),
            if (can('ban_users')) _t(Icons.block_rounded, L('المحظورون', 'Banned'), const AdminBans()),
          ]),
          group(L('المجتمع', 'Community'), [
            if (_userPerms.any(can)) _t(Icons.group_rounded, L('الحسابات', 'Accounts'), const AdminUsers()),
            if (isOwner) _t(Icons.military_tech_rounded, L('المستويات والإنجازات', 'Levels and achievements'), const AdminLevels()),
            if (isOwner) _t(Icons.workspace_premium_rounded, 'Qumrh Pro', const AdminPro()),
            if (can('manage_settings')) _t(Icons.campaign_rounded, L('الإعلانات والإشراف', 'Announcements and moderation'), const AdminCommunity()),
          ]),
          group(L('النظام', 'System'), [
            if (can('view_logs')) _t(Icons.receipt_long_rounded, L('السجل', 'Logs'), const AdminLog()),
            if (isOwner) _t(Icons.warning_rounded, L('الأعطال', 'Crashes'), const AdminCrashes()),
            if (isOwner) _t(Icons.upload_rounded, L('التحديثات', 'Updates'), const AdminUpdates()),
            if (isOwner) _t(Icons.link_rounded, L('روابط المشاركة', 'Share links'), const AdminLinks()),
          ]),
        ].nonNulls;
        return Scaffold(
            appBar: AppBar(title: Text(me.owner ? L('لوحة التحكم', 'Control panel') : L('لوحة الإدارة', 'Staff panel'))),
            body: Pull(
                onRefresh: _count,
                child: ListView(padding: EdgeInsets.only(bottom: 28 + MediaQuery.paddingOf(context).bottom), children: [
                  if (can('view_stats')) const _Numbers(),
                  for (final (i, g) in groups.indexed) Rise(i: i, child: g),
                  if (!me.staff) nothing(Icons.lock_rounded, L('لا توجد صلاحيات على هذا الحساب', 'This account has no permissions')),
                ])));
      });
}

// ---------------- the numbers ----------------
class _Numbers extends StatelessWidget {
  const _Numbers();
  @override
  Widget build(BuildContext context) => Loader<J>(
      load: () => adm('stats'),
      builder: (context, s, _) {
        final t = Map<String, dynamic>.from(s['totals'] as Map);
        Widget k(String a, Object? b, String c) => Expanded(
            child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(14)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(a, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12, c: C.mute)), Text(nf(n(b)), style: ts(21, w: 800, h: 1.35)), Text(c, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, c: C.text2))])));
        return Padding(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 0),
            child: Column(children: [
              Row(children: [k(L('نشطون اليوم', 'Active today'), s['activeToday'], L('${nf(n(s['active7']))} هذا الأسبوع', '${nf(n(s['active7']))} this week')), const SizedBox(width: 8), k(L('الحسابات', 'Accounts'), t['users'], L('${nf(n(s['usersToday']))} جديد اليوم', '${nf(n(s['usersToday']))} new today'))]),
              const SizedBox(height: 8),
              Row(children: [k(L('الفيديوهات', 'Clips'), t['posts'], L('${nf(n(s['postsToday']))} اليوم', '${nf(n(s['postsToday']))} today')), const SizedBox(width: 8), k(L('المشاهدات', 'Views'), t['views'], L('${nf(n(t['likes']))} إعجاب · ${nf(n(t['comments']))} تعليق', '${nf(n(t['likes']))} likes · ${nf(n(t['comments']))} comments'))]),
              const SizedBox(height: 8),
              Press(
                  scale: .975,
                  child: Material(
                      color: C.card,
                      borderRadius: BorderRadius.circular(14),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                          onTap: () => push<void>(const AdminOverview()),
                          child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Row(children: [
                                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(L('لاعبون نشطون يوميًا (14 يومًا)', 'Daily active players (14 days)'), style: ts(12, c: C.mute)), const SizedBox(height: 8), Bars([for (final x in (s['dailyActive'] as List? ?? [])) n(x)], n(s['dailyStart']), h: 46)])),
                                const Icon(Icons.chevron_right_rounded, color: C.mute),
                              ]))))),
            ]));
      });
}

/// Fourteen days as bars; hold a finger on one to read it.
class Bars extends StatefulWidget {
  const Bars(this.v, this.start, {super.key, this.h = 90});
  final List<int> v;
  final int start;
  final double h;
  @override
  State<Bars> createState() => _BarsState();
}

class _BarsState extends State<Bars> {
  int _on = -1;
  @override
  Widget build(BuildContext context) {
    final mx = widget.v.fold(1, math.max);
    return Directionality(
        textDirection: TextDirection.ltr,
        child: Column(children: [
          LayoutBuilder(builder: (_, box) {
            void at(double x) => setState(() => _on = (x / box.maxWidth * widget.v.length).floor().clamp(0, widget.v.length - 1));
            return GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTapDown: widget.h < 60 ? null : (d) => at(d.localPosition.dx),
                onHorizontalDragUpdate: widget.h < 60 ? null : (d) => at(d.localPosition.dx),
                child: SizedBox(
                    height: widget.h,
                    child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                      for (final (i, x) in widget.v.indexed)
                        Expanded(child: Container(margin: const EdgeInsets.symmetric(horizontal: 1.5), height: math.max(3, widget.h * x / mx), decoration: BoxDecoration(color: _on == i ? Colors.white : x == 0 ? C.card3 : C.a, borderRadius: const BorderRadius.vertical(top: Radius.circular(3)))))
                    ])));
          }),
          if (widget.h >= 60)
            Padding(
                padding: const EdgeInsets.only(top: 6),
                child: _on >= 0
                    ? Text('${day(widget.start + _on * 86400000, year: false)} · ${widget.v[_on]}', style: ts(12, w: 700))
                    : Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [for (final i in [0, widget.v.length - 1]) Text(day(widget.start + i * 86400000, year: false), style: ts(11.5, c: C.mute))])),
        ]));
  }
}

class AdminOverview extends StatelessWidget {
  const AdminOverview({super.key});
  @override
  Widget build(BuildContext context) => AdminPage(L('نظرة عامة', 'Overview'), load: () => adm('stats'), builder: (_, s, _) {
        final t = Map<String, dynamic>.from(s['totals'] as Map);
        Widget chart(String a, Object? l, Object? start, [int? sum]) {
          final v = [for (final x in (l as List? ?? [])) n(x)];
          return Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Row(children: [Expanded(child: Text(a, style: ts(13.5, w: 600))), Text(nf(sum ?? v.fold(0, (a, b) => a + b)), style: ts(17, w: 800))]), const SizedBox(height: 12), Bars(v, n(start))]));
        }

        final used = n(t['bytes']) / math.max(1, n(t['capBytes']));
        return [
          chart(L('لاعبون نشطون يوميًا', 'Daily active players'), s['dailyActive'], s['dailyStart'], n(s['active7'])),
          chart(L('فيديوهات منشورة يوميًا', 'Clips posted per day'), s['newPosts'], s['start']),
          chart(L('حسابات جديدة', 'New accounts'), s['newUsers'], s['start']),
          Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(L('المساحة', 'Storage'), style: ts(13.5, w: 600)),
            const SizedBox(height: 10),
            ClipRRect(borderRadius: BorderRadius.circular(5), child: LinearProgressIndicator(minHeight: 8, value: used.clamp(0, 1).toDouble(), color: used > .85 ? C.bad : C.a, backgroundColor: C.card3)),
            const SizedBox(height: 8),
            Text(L('${iso(size(n(t['bytes'])))} من ${iso(size(n(t['capBytes'])))}. عند الامتلاء تُحذف الفيديوهات الأقدم والأقل مشاهدة.', '${size(n(t['bytes']))} of ${size(n(t['capBytes']))}. When full, the oldest, least-watched clips go first.'), style: ts(12.5, c: C.text2, h: 1.5)),
          ])),
          Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(L('أكثر الألعاب تسجيلًا', 'Most recorded games'), style: ts(13.5, w: 600)),
            for (final g in jList(s['games2'] ?? s['games']))
              Padding(padding: const EdgeInsets.only(top: 10), child: Row(children: [Expanded(child: Text(iso('${g['game']}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13.5))), Text(L('${g['n']} فيديو · ${g['players'] ?? 0} لاعب', '${g['n']} clips · ${g['players'] ?? 0} players'), style: ts(12, c: C.mute))])),
          ])),
          Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(L('أكثر استهلاكًا للمساحة', 'Using the most space'), style: ts(13.5, w: 600)),
            for (final u in jList(s['heavy']))
              Padding(padding: const EdgeInsets.only(top: 10), child: Tap(onTap: () => push<void>(ProfileScreen(handle: '${u['handle']}')), child: Row(children: [Expanded(child: Text(iso('@${u['handle']}'), style: ts(13.5))), Text('${u['posts']} · ${size(n(u['bytes']))}', textDirection: TextDirection.ltr, style: ts(12, c: C.mute))]))),
          ])),
        ];
      });
}

// ---------------- tickets ----------------
String ticketKind(String k) => switch (k) {
      'bug' => L('مشكلة', 'Problem'),
      'recording' => L('التسجيل', 'Recording'),
      'account' => L('الحساب', 'Account'),
      'community' => L('المجتمع', 'Community'),
      'idea' => L('اقتراح', 'Idea'),
      'logs' => L('سجلات', 'Logs'),
      'copyright' => L('حقوق نشر', 'Copyright'),
      'email' => L('بريد', 'E-mail'),
      _ => L('أخرى', 'Other')
    };

class AdminTickets extends StatefulWidget {
  const AdminTickets({super.key});
  @override
  State<AdminTickets> createState() => _AdminTicketsState();
}

class _AdminTicketsState extends State<AdminTickets> {
  String _st = 'open', _q = '';
  J _counts = {};
  @override
  Widget build(BuildContext context) => AdminPage(L('التذاكر', 'Tickets'),
      key: ValueKey(_st),
      actions: [RoundBtn(Icons.quickreply_rounded, size: 46, color: C.text2, tip: L('الردود الجاهزة', 'Ready replies'), onTap: () => push<void>(const CannedScreen()))],
      top: Column(children: [
        Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
            child: Seg<String>(value: _st, onChanged: (v) => setState(() => _st = v), items: [
              for (final k in [('open', L('مفتوحة', 'Open')), ('answered', L('تم الرد', 'Answered')), ('closed', L('مغلقة', 'Closed'))]) (k.$1, '${k.$2}${n(_counts[k.$1]) > 0 ? ' ${n(_counts[k.$1])}' : ''}')
            ])),
        Padding(padding: const EdgeInsets.fromLTRB(12, 0, 12, 8), child: TextField(onChanged: (v) => setState(() => _q = v.trim().toLowerCase()), decoration: InputDecoration(isDense: true, prefixIcon: const Icon(Icons.search_rounded, color: C.mute), hintText: L('العنوان أو اللاعب أو الرقم', 'Subject, player or number')))),
      ]),
      load: () async {
        final r = await adm('tickets?status=$_st');
        _counts = Map<String, dynamic>.from(r['counts'] as Map);
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) setState(() {});
        });
        return r;
      },
      builder: (_, r, reload) {
        final l = [
          for (final x in jList(r['tickets']))
            if (_q.isEmpty || '${x['subject']} ${userOf(x['user']).handle} ${userOf(x['user']).j['name']} ${x['email']} ${x['id']}'.toLowerCase().contains(_q)) x
        ];
        if (l.isEmpty) return [nothing(Icons.confirmation_number_rounded, L('لا توجد تذاكر هنا', 'No tickets here'))];
        return [
          for (final x in l)
            () {
              final u = userOf(x['user']);
              return Box(
                  onTap: () async {
                    await push<void>(StaffTicket(id: '${x['id']}'));
                    await reload();
                  },
                  Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Avatar(u, size: 40),
                    const SizedBox(width: 12),
                    Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [Expanded(child: Text('${x['subject']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(14.5, w: 700))), Text(ago(n(x['updated'])), style: ts(11.5, c: C.mute))]),
                      Text('${x['last']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(13, c: C.text2, h: 1.45)),
                      const SizedBox(height: 7),
                      Wrap(spacing: 6, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [Chip2(ticketKind('${x['kind']}'), c: C.a), if (x['logs'] == true) Chip2(L('سجلات', 'Logs')), Text(iso(u.handle.isEmpty ? '${x['email']}' : '@${u.handle}'), style: ts(12, c: C.mute))]),
                    ])),
                  ]));
            }()
        ];
      });
}

class StaffTicket extends StatefulWidget {
  const StaffTicket({super.key, required this.id});
  final String id;
  @override
  State<StaffTicket> createState() => _StaffTicketState();
}

class _StaffTicketState extends State<StaffTicket> {
  J? _r;
  Object? _e;
  bool _busy = false, _close = false;
  List<J> _canned = [];
  Timer? _w;
  final _t = TextEditingController();

  @override
  void initState() {
    super.initState();
    unawaited(_load());
    unawaited(adm('canned').then((r) {
      if (mounted) setState(() => _canned = jList(r['replies']));
    }, onError: (_) {}));
    _w = Timer.periodic(const Duration(seconds: 20), (_) {
      if (!app.paused) unawaited(_load());
    });
  }

  @override
  void dispose() {
    _w?.cancel();
    _t.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final r = await adm('tickets/${widget.id}');
      if (mounted) setState(() => _r = r);
    } catch (e) {
      if (mounted && _r == null) setState(() => _e = e);
    }
  }

  J get _tk => Map<String, dynamic>.from(_r!['ticket'] as Map);

  Future<void> _send() async {
    final b = _t.text.trim();
    if (b.isEmpty || _busy) return;
    setState(() => _busy = true);
    if (await attempt(() => adm('tickets/${widget.id}/reply', 'POST', {'body': b, 'status': _close ? 'closed' : 'answered'}))) {
      _t.clear();
      await _load();
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _pic() async {
    final f = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 1800, imageQuality: 85);
    if (f == null) return;
    setState(() => _busy = true);
    final b = await f.readAsBytes();
    if (await attempt(() => Api.sendBytes('PUT', '/api/s/admin/tickets/${widget.id}/image', b, type: 'image/jpeg'))) await _load();
    if (mounted) setState(() => _busy = false);
  }

  /// Puts a ready answer in the box, in the player's language, with their name.
  Future<void> _ready() async {
    final info = Map<String, dynamic>.from((_tk['info'] as Map?) ?? {}), said = '${_tk['subject']} ${[for (final m in jList(_r!['messages'])) if (m['staff'] != true) m['body']].join(' ')}';
    final en = info['lang'] == 'en' || (info['lang'] != 'ar' && !RegExp(r'[\u0600-\u06FF]').hasMatch(said)), u = userOf(_tk['user']);
    String two(J c, String k) => en ? ('${c['${k}_en'] ?? ''}'.isEmpty ? '${c[k] ?? ''}' : '${c['${k}_en']}') : ('${c[k] ?? ''}'.isEmpty ? '${c['${k}_en'] ?? ''}' : '${c[k]}');
    await menu([
      for (final c in _canned)
        Act(Icons.quickreply_rounded, two(c, 'title'), () {
          final add = two(c, 'body').replaceAll('{name}', u.name), old = _t.text.trim();
          _t.text = old.isEmpty ? add : '$old\n\n$add';
        }),
      Act(Icons.edit_rounded, L('تعديل القائمة', 'Edit the list'), () async {
        await push<void>(const CannedScreen());
        final r = await adm('canned');
        if (mounted) setState(() => _canned = jList(r['replies']));
      }),
    ], title: L('الردود الجاهزة', 'Ready replies'));
  }

  Future<void> _info() async {
    final t = _tk, u = userOf(t['user']), i = Map<String, dynamic>.from((t['info'] as Map?) ?? {});
    final rows = [
      ('Qumrh', i['version']),
      (L('اللغة', 'Language'), i['lang'] == 'en' ? 'English' : i['lang'] == 'ar' ? 'العربية' : null),
      (L('النظام', 'System'), i['os']),
      (L('كارت الشاشة', 'Graphics'), i['gpu']),
      (L('التسجيل', 'Recording'), i['mode']),
      (L('الترميز', 'Encoder'), i['encoder']),
      (L('البريد', 'E-mail'), '${u.j['email'] ?? ''}'.isEmpty ? null : u.j['email']),
      (L('عضو منذ', 'Member since'), u.created == 0 ? null : day(u.created)),
      (L('رقم التذكرة', 'Ticket number'), '#${t['id']}'),
    ];
    await sheet<void>((c) => SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(children: [
          if (u.handle.isNotEmpty) ListTile(contentPadding: EdgeInsets.zero, leading: Avatar(u, size: 46), title: NameText(u, size: 15), subtitle: Text(iso('@${u.handle}'), style: ts(12.5, c: C.mute)), trailing: Btn(L('الملف', 'Profile'), small: true, kind: 1, onTap: () {
            Navigator.pop(c);
            unawaited(push<void>(ProfileScreen(handle: u.handle)));
          })),
          for (final r in rows)
            if (r.$2 != null && '${r.$2}'.isNotEmpty) Padding(padding: const EdgeInsets.symmetric(vertical: 7), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [SizedBox(width: 110, child: Text(r.$1, style: ts(13, c: C.mute))), Expanded(child: SelectableText('${r.$2}', style: ts(13.5, w: 500)))])),
          if (t['logs'] == true) Padding(padding: const EdgeInsets.only(top: 8), child: Btn(L('عرض السجلات', 'View logs'), wide: true, kind: 1, onTap: () {
            Navigator.pop(c);
            unawaited(push<void>(LogText(title: '#${t['id']}', load: () => Api.text('/api/s/admin/tickets/${widget.id}/logs'))));
          })),
        ])));
  }

  @override
  Widget build(BuildContext context) {
    if (_r == null) return Scaffold(appBar: AppBar(), body: _e != null ? Failed(_e!, _load) : const Rewinding());
    final t = _tk, m = jList(_r!['messages']).reversed.toList(), st = '${t['status']}', closed = st == 'closed';
    return Scaffold(
        appBar: AppBar(title: Text('${t['subject']}', maxLines: 1, overflow: TextOverflow.ellipsis), actions: [
          RoundBtn(Icons.info_outline_rounded, size: 46, color: C.text2, tip: L('معلومات', 'Details'), onTap: _info),
          TextButton(
              onPressed: () async {
                if (await attempt(() => adm('tickets/${widget.id}/reply', 'POST', {'status': closed ? 'open' : 'closed'}))) await _load();
              },
              child: Text(closed ? L('إعادة فتح', 'Reopen') : L('إغلاق', 'Close'), style: ts(14, w: 600, c: C.a))),
        ]),
        body: Column(children: [
          Expanded(
              child: ListView.builder(
                  reverse: true,
                  padding: const EdgeInsets.all(12),
                  itemCount: m.length,
                  itemBuilder: (_, i) {
                    final x = m[i], staff = x['staff'] == true, u = userOf(x['user']);
                    return Align(
                        alignment: staff ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
                        child: Container(
                            margin: const EdgeInsets.only(bottom: 10),
                            constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .82),
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                            decoration: BoxDecoration(color: staff ? Color.alphaBlend(C.a.withValues(alpha: .22), C.card) : C.card2, borderRadius: BorderRadius.circular(18)),
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(u.name.isEmpty ? L('فريق Qumrh', 'Qumrh Team') : iso(u.name), style: ts(12, w: 700, c: staff ? C.a : C.text2)),
                              if ('${x['img']}'.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: ClipRRect(borderRadius: BorderRadius.circular(12), child: Pic('${x['img']}', width: 230))) else SelectableText('${x['body']}', style: ts(14, h: 1.6)),
                              Text(when(x['created']), style: ts(11, c: C.mute)),
                            ])));
                  })),
          Container(
              decoration: const BoxDecoration(color: C.card, border: Border(top: BorderSide(color: C.line))),
              padding: EdgeInsets.fromLTRB(8, 6, 8, 8 + MediaQuery.paddingOf(context).bottom),
              child: Column(children: [
                Row(children: [
                  Btn(L('رد جاهز', 'Ready reply'), small: true, kind: 1, icon: Icons.quickreply_rounded, onTap: _ready),
                  const Spacer(),
                  Text(L('أغلقها بعد الرد', 'Close after replying'), style: ts(12.5, c: C.text2)),
                  Switch(value: _close, onChanged: (v) => setState(() => _close = v)),
                ]),
                Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  RoundBtn(Icons.image_rounded, color: C.text2, size: 46, tip: L('صورة', 'Picture'), onTap: _busy ? null : _pic),
                  Expanded(child: TextField(controller: _t, minLines: 1, maxLines: 8, maxLength: 4000, buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null, decoration: InputDecoration(hintText: L('اكتب ردك…', 'Write your answer…')))),
                  const SizedBox(width: 6),
                  RoundBtn(_busy ? Icons.more_horiz_rounded : Icons.send_rounded, size: 46, bg: C.a, color: C.onA, tip: L('إرسال', 'Send'), onTap: _send),
                ]),
              ])),
        ]));
  }
}

class LogText extends StatelessWidget {
  const LogText({super.key, required this.title, required this.load});
  final String title;
  final Future<String> Function() load;
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Loader<String>(
          load: load,
          builder: (_, t, _) {
            final l = t.split('\n');
            return Column(children: [
              Padding(padding: const EdgeInsets.fromLTRB(12, 0, 12, 8), child: Btn(L('نسخ الكل', 'Copy all'), kind: 1, wide: true, small: true, icon: Icons.copy_rounded, onTap: () => copy(t))),
              Expanded(child: Directionality(textDirection: TextDirection.ltr, child: ListView.builder(reverse: true, padding: const EdgeInsets.all(12), itemCount: l.length, itemBuilder: (_, i) => Text(l[l.length - 1 - i], style: const TextStyle(fontFamily: 'monospace', fontSize: 11, height: 1.5, color: C.text2))))),
            ]);
          }));
}

class CannedScreen extends StatelessWidget {
  const CannedScreen({super.key});
  @override
  Widget build(BuildContext context) => AdminPage(L('الردود الجاهزة', 'Ready replies'),
      sub: L('تظهر لكل الفريق عند الرد على التذاكر. اكتب {name} ليُستبدل باسم اللاعب.', 'Shown to the whole team when answering tickets. Write {name} to put in the player’s name.'),
      load: () => adm('canned'),
      builder: (_, r, reload) {
        final l = jList(r['replies']);
        Future<void> save(List<J> x) async {
          if (await attempt(() => adm('canned', 'PUT', {'replies': x}), ok: L('تم الحفظ', 'Saved'))) await reload();
        }

        Future<void> edit(int i) async {
          final c = i < 0 ? <String, dynamic>{'id': ''} : {...l[i]};
          final f = {for (final k in ['title', 'body', 'title_en', 'body_en']) k: TextEditingController(text: '${c[k] ?? ''}')};
          final ok = await push<bool>(Builder(
              builder: (context) => Scaffold(
                  appBar: AppBar(title: Text(i < 0 ? L('رد جديد', 'New reply') : L('تعديل الرد', 'Edit reply')), actions: [Padding(padding: const EdgeInsetsDirectional.only(end: 12), child: Btn(L('حفظ', 'Save'), small: true, onTap: () => Navigator.pop(context, true)))]),
                  body: ListView(padding: const EdgeInsets.all(16), children: [
                    for (final (t, a, b) in [('العربية', 'title', 'body'), ('English', 'title_en', 'body_en')]) ...[
                      Padding(padding: const EdgeInsets.only(bottom: 8, top: 6), child: Text(t, style: ts(13.5, w: 700, c: C.text2))),
                      TextField(controller: f[a], maxLength: 40, decoration: InputDecoration(hintText: L('العنوان', 'Title'))),
                      const SizedBox(height: 6),
                      TextField(controller: f[b], maxLength: 2000, minLines: 4, maxLines: 10, decoration: InputDecoration(hintText: L('نص الرد', 'The answer'))),
                    ],
                    if (i >= 0) Btn(L('حذف الرد', 'Delete this reply'), kind: 3, wide: true, onTap: () => Navigator.pop(context, false)),
                  ]))));
          if (ok == null) return;
          final x = {...c, for (final e in f.entries) e.key: e.value.text};
          await save(ok ? (i < 0 ? [...l, x] : [for (final (k, y) in l.indexed) k == i ? x : y]) : [for (final (k, y) in l.indexed) if (k != i) y]);
        }

        return [
          Padding(padding: const EdgeInsets.fromLTRB(12, 0, 12, 12), child: Btn(L('رد جديد', 'New reply'), icon: Icons.add_rounded, wide: true, onTap: () => edit(-1))),
          for (final (i, c) in l.indexed) Box(onTap: () => edit(i), Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(L('${c['title'] ?? c['title_en']}', '${c['title_en'] ?? c['title']}'), style: ts(14.5, w: 700)), Text(L('${c['body'] ?? ''}', '${c['body_en'] ?? ''}'), maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(13, c: C.text2, h: 1.5))])),
        ];
      });
}

// ---------------- reports ----------------
class AdminReports extends StatefulWidget {
  const AdminReports({super.key});
  @override
  State<AdminReports> createState() => _AdminReportsState();
}

class _AdminReportsState extends State<AdminReports> {
  String _st = 'open';
  @override
  Widget build(BuildContext context) => AdminPage(L('البلاغات', 'Reports'),
      key: ValueKey(_st),
      sub: L('«حذف» يزيل المحتوى ويغلق كل البلاغات عنه، و«تجاهل» يغلقها فقط.', '“Remove” deletes the content and closes every report about it; “Dismiss” only closes them.'),
      top: Padding(padding: const EdgeInsets.fromLTRB(12, 0, 12, 10), child: Seg<String>(value: _st, onChanged: (v) => setState(() => _st = v), items: [('open', L('مفتوحة', 'Open')), ('done', L('مغلقة', 'Closed'))])),
      load: () => adm('reports?status=$_st'),
      builder: (_, r, reload) {
        final l = jList(r['reports']);
        if (l.isEmpty) return [nothing(Icons.flag_rounded, _st == 'open' ? L('لا توجد بلاغات مفتوحة', 'No open reports') : L('لا توجد بلاغات مغلقة', 'No closed reports'))];
        return [
          for (final x in l)
            () {
              final o = userOf(x['owner']), kind = '${x['kind']}', gone = x['gone'] == true;
              return Box(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  if ('${x['thumb'] ?? ''}'.isNotEmpty)
                    Padding(padding: const EdgeInsetsDirectional.only(end: 12), child: Tap(onTap: () => push<void>(PostScreen(id: '${x['post']}')), child: ClipRRect(borderRadius: BorderRadius.circular(10), child: Stack(alignment: Alignment.center, children: [Pic('${x['thumb']}', width: 116, height: 68, cacheW: 300), const Icon(Icons.play_circle_rounded, color: Colors.white, size: 28)])))),
                  Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Wrap(spacing: 6, runSpacing: 5, children: [Chip2(switch (kind) { 'post' => L('فيديو', 'Clip'), 'comment' => L('تعليق', 'Comment'), _ => L('حساب', 'Account') }, c: C.a), if (n(x['count']) > 1) Chip2(L('${x['count']} بلاغات', '${x['count']} reports'), c: C.bad), if (gone) Chip2(L('محذوف', 'Removed'))]),
                    if (o.handle.isNotEmpty) Tap(onTap: () => push<void>(ProfileScreen(handle: o.handle)), child: Padding(padding: const EdgeInsets.only(top: 6), child: Text(iso('@${o.handle}'), style: ts(13.5, w: 700)))),
                    if ('${x['postTitle'] ?? ''}'.isNotEmpty) Text('${x['postTitle']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(13, c: C.text2)),
                  ])),
                ]),
                if (kind == 'comment' && '${x['comment'] ?? ''}'.isNotEmpty) Container(width: double.infinity, margin: const EdgeInsets.only(top: 10), padding: const EdgeInsets.all(10), decoration: BoxDecoration(color: C.card2, borderRadius: BorderRadius.circular(10)), child: Text('${x['comment']}', style: ts(13.5, h: 1.5))),
                const SizedBox(height: 9),
                Text('${x['reason'] ?? '—'}', style: ts(13.5, w: 600)),
                Text('${L('من', 'by')} ${iso('@${x['by']}')} · ${when(x['created'])}', style: ts(12, c: C.mute)),
                if (x['status'] == 'open')
                  Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: Wrap(spacing: 8, runSpacing: 8, children: [
                        if (kind != 'user' && !gone)
                          Btn(L('حذف', 'Remove'), small: true, kind: 3, onTap: () async {
                            if (!await ask(L('حذف هذا المحتوى نهائيًا؟', 'Delete this content for good?'), yes: L('حذف', 'Delete'), danger: true)) return;
                            if (await attempt(() => adm('reports/${x['id']}', 'POST', {'action': 'remove'}), ok: L('تم الحذف', 'Removed'))) await reload();
                          }),
                        if (o.id.isNotEmpty && isOwner) Btn(L('حظر صاحبه', 'Ban owner'), small: true, kind: 3, onTap: () => banSheet(o, reload)),
                        Btn(L('تجاهل', 'Dismiss'), small: true, kind: 1, onTap: () async {
                          if (await attempt(() => adm('reports/${x['id']}', 'POST', {'action': 'dismiss'}))) await reload();
                        }),
                      ])),
              ]));
            }()
        ];
      });
}

// ---------------- verification ----------------
class AdminVerify extends StatelessWidget {
  const AdminVerify({super.key});
  @override
  Widget build(BuildContext context) => AdminPage(L('طلبات التوثيق', 'Verification requests'),
      sub: L('القبول يوثّق الحساب فورًا ويصله إشعار، والرفض يسمح له بالطلب مرة أخرى بعد أسبوع.', 'Accepting verifies the account right away and tells them; refusing lets them ask again a week later.'),
      load: () => adm('verify'),
      builder: (_, r, reload) {
        final l = jList(r['list']);
        if (l.isEmpty) return [nothing(Icons.verified_rounded, L('لا توجد طلبات الآن', 'No requests right now'))];
        Future<void> go(J x, bool ok) async {
          if (await attempt(() => adm('verify/${x['uid']}', 'POST', {'ok': ok}), ok: ok ? L('تم التوثيق', 'Verified') : L('تم الرفض', 'Refused'))) await reload();
        }

        return [
          for (final x in l)
            () {
              final u = userOf(x['user']);
              return Box(
                  onTap: () => push<void>(ProfileScreen(handle: u.handle)),
                  Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [Avatar(u, size: 46), const SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [NameText(u, size: 14.5), Text('${iso('@${u.handle}')} · ${L('${x['posts']} مقاطع', '${x['posts']} clips')} · ${L('${x['followers']} متابعون', '${x['followers']} followers')}', style: ts(12, c: C.mute))]))]),
                    if ('${x['note'] ?? ''}'.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 10), child: Text('${x['note']}', style: ts(13.5, c: C.text2, h: 1.6))),
                    const SizedBox(height: 12),
                    Row(children: [Btn(L('توثيق', 'Verify'), small: true, onTap: () => go(x, true)), const SizedBox(width: 8), Btn(L('رفض', 'Refuse'), small: true, kind: 3, onTap: () => go(x, false)), const Spacer(), Text(day(n(x['created'])), style: ts(12, c: C.mute))]),
                  ]));
            }()
        ];
      });
}

// ---------------- clips ----------------
class AdminClips extends StatelessWidget {
  const AdminClips({super.key, this.of});
  final User? of;
  @override
  Widget build(BuildContext context) => AdminPage(of == null ? L('الفيديوهات', 'Clips') : L('فيديوهات @${iso(of!.handle)}', 'Clips by @${of!.handle}'),
      sub: of == null ? L('أحدث 200 فيديو من كل الحسابات', 'The latest 200 clips from every account') : null,
      load: () => adm(of == null ? 'posts' : 'users/${of!.id}/posts'),
      builder: (_, r, reload) {
        final l = jList(r['posts']);
        if (l.isEmpty) return [nothing(Icons.movie_rounded, L('لا توجد فيديوهات', 'No clips'))];
        Future<void> more(J x) => menu([
              Act(Icons.play_circle_rounded, L('فتح', 'Open'), () => push<void>(PostScreen(id: '${x['id']}'))),
              Act(Icons.edit_rounded, L('تعديل العنوان', 'Edit the title'), () async {
                final t = await askText(L('العنوان', 'Title'), initial: '${x['title']}', max: 120, allowEmpty: true);
                if (t != null && await attempt(() => adm('posts/${x['id']}', 'PATCH', {'title': t}), ok: L('تم الحفظ', 'Saved'))) await reload();
              }),
              Act(Icons.sports_esports_rounded, L('تعديل اللعبة', 'Edit the game'), () async {
                final t = await askText(L('اللعبة', 'Game'), initial: '${x['game']}', max: 60, allowEmpty: true);
                if (t != null && await attempt(() => adm('posts/${x['id']}', 'PATCH', {'game': t}), ok: L('تم الحفظ', 'Saved'))) await reload();
              }),
              Act(Icons.delete_outline_rounded, L('حذف', 'Delete'), () async {
                if (!await ask(L('حذف هذا الفيديو نهائيًا؟', 'Delete this clip for good?'), yes: L('حذف', 'Delete'), danger: true)) return;
                if (await attempt(() => adm('posts/${x['id']}', 'DELETE'), ok: L('تم الحذف', 'Deleted'))) await reload();
              }, danger: true),
            ], title: '${x['title']}'.isEmpty ? '${x['game']}' : '${x['title']}');
        return [
          for (final x in l)
            Box(
                pad: 10,
                onTap: () => more(x),
                Row(children: [
                  ClipRRect(borderRadius: BorderRadius.circular(10), child: Pic('${x['thumb']}', width: 116, height: 66, cacheW: 300)),
                  const SizedBox(width: 12),
                  Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('${x['title']}'.isEmpty ? iso('${x['game']}') : tidy('${x['title']}'), maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(13.5, w: 600, h: 1.4)),
                    Text('${iso('@${userOf(x['user']).handle}')} · ${ago(n(x['created']))}', style: ts(12, c: C.mute)),
                    Text(L('${nf(n(x['views']))} مشاهدة · ${iso(size(n(x['size'])))}', '${nf(n(x['views']))} views · ${size(n(x['size']))}'), style: ts(12, c: C.mute)),
                  ])),
                  const Icon(Icons.more_vert_rounded, size: 20, color: C.mute),
                ]))
        ];
      });
}

class AdminBans extends StatelessWidget {
  const AdminBans({super.key});
  @override
  Widget build(BuildContext context) => AdminPage(L('المحظورون', 'Banned'),
      sub: L('يشمل الحسابات المحظورة التي حُذفت.', 'Includes banned accounts that were deleted.'),
      load: () => adm('bans'),
      builder: (_, r, reload) {
        final l = jList(r['bans']);
        if (l.isEmpty) return [nothing(Icons.block_rounded, L('لا يوجد محظورون', 'Nobody is banned'))];
        return [
          for (final b in l)
            Box(Row(children: [
              Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${b['handle'] ?? ''}'.isEmpty ? L('حساب محذوف', 'Deleted account') : iso('@${b['handle']}'), style: ts(14.5, w: 700)),
                Text('${b['reason'] ?? ''}'.isEmpty ? '—' : '${b['reason']}', style: ts(13, c: C.text2)),
                Text('${b['provider']}${'${b['email'] ?? ''}'.isEmpty || !can('view_emails') ? '' : ' · ${b['email']}'} · ${day(n(b['created']))}', style: ts(12, c: C.mute)),
              ])),
              Btn(L('إلغاء الحظر', 'Unban'), small: true, kind: 1, onTap: () async {
                if (await attempt(() => '${b['uid'] ?? ''}'.isNotEmpty ? adm('users/${b['uid']}/ban', 'DELETE') : adm('bans/${b['provider']}/${b['pid']}', 'DELETE'), ok: L('أُلغي الحظر', 'Unbanned'))) await reload();
              }),
            ]))
        ];
      });
}

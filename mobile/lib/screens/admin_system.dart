import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/rich.dart' show openUrl;
import '../ui/theme.dart';
import 'admin.dart';
import 'profile.dart';
import 'update.dart';

/// The owner's own requests (updates and share links): only the owner's pages call these.
Future<J> _own(String path, [String method = 'GET', J? body]) => switch (method) { 'POST' => Api.post('/api/admin/$path', body ?? {}), 'DELETE' => Api.del('/api/admin/$path'), _ => Api.get('/api/admin/$path') };

// ---------------- announcement and word filter ----------------
class AdminCommunity extends StatefulWidget {
  const AdminCommunity({super.key});
  @override
  State<AdminCommunity> createState() => _AdminCommunityState();
}

class _AdminCommunityState extends State<AdminCommunity> {
  final _t = TextEditingController(), _l = TextEditingController(), _n = TextEditingController();
  final _ph = {for (final k in ['ar', 'en', 'latest', 'android', 'ios']) k: TextEditingController()};
  J _flags = {};
  String _k = 'info';
  bool get _upd => '${(_flags['phone'] as Map?)?['latest'] ?? ''}'.isNotEmpty;
  bool _on = true, _live = false, _ready = false, _must = false, _links = false;

  @override
  void dispose() {
    for (final x in [_t, _l, _n, ..._ph.values]) {
      x.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AdminPage(L('الإعلانات والإشراف', 'Announcements and moderation'), load: () async {
        final r = await adm('settings'), a = r['announce'] is Map ? Map<String, dynamic>.from(r['announce'] as Map) : null;
        if (!_ready) {
          _ready = true;
          _t.text = '${a?['text'] ?? ''}';
          _l.text = '${a?['link'] ?? ''}';
          _k = '${a?['kind'] ?? 'info'}';
          _n.text = '${r['perMinute'] ?? 5}';
          _must = '${(r['phone'] as Map?)?['min'] ?? ''}'.isNotEmpty;
        }
        _on = r['filter'] == true;
        _live = a != null;
        _flags = r;
        final ph = Map<String, dynamic>.from(r['phone'] as Map? ?? {});
        for (final e in _ph.entries) {
          if (e.value.text.isEmpty) e.value.text = '${ph[e.key] ?? ''}';
          if (e.key == 'android' && e.value.text.isEmpty) e.value.text = 'https://play.google.com/store/apps/details?id=com.qumrh.app';
        }
        return r;
      }, builder: (_, _, reload) => [
            Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Row(children: [Expanded(child: Text(L('إعلان للجميع', 'Announcement for everyone'), style: ts(15.5, w: 700))), if (_live) Chip2(L('منشور الآن', 'Live now'), c: C.ok)]),
              const SizedBox(height: 4),
              Text(L('يظهر أعلى التطبيق عند كل المستخدمين حتى يغلقه كل منهم.', 'Shows at the top of the app for everyone until each person closes it.'), style: ts(12.5, c: C.mute, h: 1.5)),
              const SizedBox(height: 12),
              TextField(controller: _t, maxLength: 400, minLines: 2, maxLines: 6, decoration: InputDecoration(hintText: L('نص الإعلان', 'The announcement'))),
              const SizedBox(height: 8),
              Seg<String>(value: _k, onChanged: (v) => setState(() => _k = v), items: [('info', L('معلومة', 'Info')), ('update', L('تحديث', 'Update')), ('event', L('حدث', 'Event')), ('warn', L('تنبيه', 'Alert'))]),
              const SizedBox(height: 8),
              TextField(controller: _l, textDirection: TextDirection.ltr, autocorrect: false, keyboardType: TextInputType.url, decoration: InputDecoration(hintText: L('رابط (اختياري) https://', 'Link (optional) https://'))),
              const SizedBox(height: 12),
              Btn(_live ? L('تحديث الإعلان', 'Update it') : L('نشر الإعلان', 'Publish'), wide: true, onTap: () async {
                final t = _t.text.trim(), l = _l.text.trim();
                if (t.isEmpty) return toast(L('اكتب نص الإعلان', 'Type the announcement'), bad: true);
                if (l.isNotEmpty && !l.startsWith('https://')) return toast(L('الرابط يجب أن يبدأ بـ https://', 'The link must start with https://'), bad: true);
                if (!await ask(L('نشر الإعلان للجميع؟', 'Show this to everyone?'), sub: t, yes: L('نشر', 'Publish'))) return;
                if (await attempt(() => adm('settings', 'POST', {'announce': {'text': t, 'kind': _k, 'link': l}}), ok: L('نُشر الإعلان', 'Published'))) await reload();
              }),
              if (_live) Padding(padding: const EdgeInsets.only(top: 8), child: Btn(L('إزالة الإعلان', 'Remove it'), kind: 3, wide: true, onTap: () async {
                if (await attempt(() => adm('settings', 'POST', {'announce': null}), ok: L('أُزيل الإعلان', 'Removed'))) await reload();
              })),
            ])),
            if (app.me?.owner ?? false)
              Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(children: [Expanded(child: Text(L('رسالة تحديث تطبيق الهاتف', 'Phone app update message'), style: ts(15.5, w: 700))), if (_upd) Chip2(L('منشورة الآن', 'Live now'), c: C.ok)]),
                const SizedBox(height: 4),
                Text(L('تظهر عند فتح التطبيق لكل من معه إصدار أقدم من الإصدار الجديد.', 'Shows when the app opens, to everyone on a version older than the new one.'), style: ts(12.5, c: C.mute, h: 1.5)),
                const SizedBox(height: 12),
                TextField(controller: _ph['latest'], textDirection: TextDirection.ltr, autocorrect: false, keyboardType: TextInputType.text, decoration: InputDecoration(labelText: L('الإصدار الجديد، مثل 1.0.2', 'The new version, like 1.0.2'), isDense: true)),
                const SizedBox(height: 10),
                Seg<bool>(value: _must, onChanged: (v) => setState(() => _must = v), items: [(false, L('اختياري', 'Optional')), (true, L('إجباري', 'Required'))]),
                Padding(padding: const EdgeInsets.fromLTRB(4, 8, 4, 10), child: Text(_must ? L('التطبيق لا يفتح عند أصحاب الإصدارات القديمة حتى يحدّثوه.', 'Older versions don’t open until they are updated.') : L('تظهر مرة واحدة فقط، ومعها زر «لاحقًا».', 'Shows only once, with a “Later” button.'), style: ts(12.5, c: _must ? C.bad : C.text2, h: 1.5))),
                TextField(controller: _ph['ar'], maxLength: 400, minLines: 2, maxLines: 6, textDirection: TextDirection.rtl, decoration: InputDecoration(labelText: L('الرسالة بالعربي (اختياري)', 'The message in Arabic (optional)'), alignLabelWithHint: true)),
                TextField(controller: _ph['en'], maxLength: 400, minLines: 2, maxLines: 6, textDirection: TextDirection.ltr, decoration: InputDecoration(labelText: L('الرسالة بالإنجليزي (اختياري)', 'The message in English (optional)'), alignLabelWithHint: true)),
                if (_links)
                  for (final (k, h) in [('android', L('رابط التحميل لأندرويد', 'Android download link')), ('ios', L('رابط التحميل للآيفون', 'iPhone download link'))])
                    Padding(padding: const EdgeInsets.only(bottom: 8), child: TextField(controller: _ph[k], textDirection: TextDirection.ltr, autocorrect: false, decoration: InputDecoration(labelText: h, isDense: true)))
                else
                  Align(alignment: AlignmentDirectional.centerStart, child: Btn(L('روابط التحميل', 'Download links'), small: true, kind: 1, icon: Icons.link_rounded, onTap: () => setState(() => _links = true))),
                const SizedBox(height: 10),
                Row(children: [
                  Expanded(child: Btn(L('معاينة', 'Preview'), wide: true, kind: 1, onTap: () {
                    final v = _ph['latest']!.text.trim(), a = _ph[app.ar ? 'ar' : 'en']!.text.trim(), b = _ph[app.ar ? 'en' : 'ar']!.text.trim();
                    unawaited(updateNote(version: v.isEmpty ? '1.0.2' : v, text: a.isNotEmpty ? a : b));
                  })),
                  const SizedBox(width: 8),
                  Expanded(child: Btn(L('نشر', 'Publish'), wide: true, onTap: () async {
                    final v = _ph['latest']!.text.trim();
                    if (!RegExp(r'^\d{1,3}(\.\d{1,3}){1,3}$').hasMatch(v)) return toast(L('اكتب رقم الإصدار الجديد، مثل 1.0.2', 'Type the new version number, like 1.0.2'), bad: true);
                    if (!await ask(_must ? L('إجبار الجميع على الإصدار $v؟', 'Make everyone update to $v?') : L('نشر رسالة التحديث؟', 'Publish the update message?'), sub: _must ? L('تأكد أن الإصدار متوفر في المتجر أولًا، لأن التطبيق لن يفتح بدونه.', 'Make sure it is in the store first: the app won’t open without it.') : L('تظهر مرة واحدة لكل من معه إصدار أقدم من $v.', 'Shows once to everyone on a version older than $v.'), yes: L('نشر', 'Publish'), danger: _must)) return;
                    if (await attempt(() => adm('settings', 'POST', {'phone': {for (final e in _ph.entries) e.key: e.value.text.trim(), 'must': _must}}), ok: L('نُشرت الرسالة', 'Published'))) await reload();
                  })),
                ]),
                if (_upd) Padding(padding: const EdgeInsets.only(top: 8), child: Btn(L('إيقاف الرسالة', 'Stop the message'), kind: 3, wide: true, onTap: () async {
                  if (await attempt(() => adm('settings', 'POST', {'phone': {'android': _ph['android']!.text.trim(), 'ios': _ph['ios']!.text.trim()}}), ok: L('توقفت الرسالة', 'Stopped'))) {
                    for (final k in ['latest', 'ar', 'en']) {
                      _ph[k]!.clear();
                    }
                    _must = false;
                    await reload();
                  }
                })),
                Padding(padding: const EdgeInsets.only(top: 10), child: Text([for (final (k, n) in [('pushOn', L('الإشعارات الفورية', 'Push notices')), ('appleOn', L('الدخول بحساب Apple', 'Apple sign-in')), ('mailOn', L('الإرسال بالبريد', 'E-mail'))]) '${_flags[k] == true ? '✓' : '✕'} $n'].join('   '), style: ts(12.5, c: C.text2))),
              ])),
            if ((app.me?.owner ?? false) && _flags['activation'] != null)
              Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Text(L('تفعيل الحسابات', 'Account activation'), style: ts(15.5, w: 700)),
                const SizedBox(height: 4),
                Text(L('كل حساب بكلمة مرور يؤكد بريده قبل النشر والتعليق. حسابات Google وDiscord مفعّلة دائمًا.', 'Every password account confirms its e-mail before posting or commenting. Google and Discord accounts are always active.'), style: ts(13, c: C.text2, h: 1.6)),
                const SizedBox(height: 12),
                Seg<String>(value: '${_flags['activation']}', onChanged: (v) async {
                  if (v == 'all' && !await ask(L('تشغيل التفعيل لكل الحسابات؟', 'Turn activation on for every account?'), yes: L('تشغيل', 'Turn on'))) return;
                  if (await attempt(() => adm('settings', 'POST', {'activation': v}), ok: L('تم الحفظ', 'Saved'))) await reload();
                }, items: [('off', L('لا أحد', 'Nobody')), ('me', L('حسابي فقط', 'Only me')), ('all', L('الكل', 'Everyone'))]),
              ])),
            Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(L('التعليقات', 'Comments'), style: ts(15.5, w: 700)),
              Row(children: [
                Expanded(child: Padding(padding: const EdgeInsets.symmetric(vertical: 10), child: Text(L('إخفاء الكلام السيئ تلقائيًا في التعليقات والعناوين', 'Hide bad words by itself in comments and titles'), style: ts(13.5, c: C.text2, h: 1.5)))),
                QSwitch(value: _on, onChanged: (v) async {
                  if (await attempt(() => adm('settings', 'POST', {'filter': v}))) await reload();
                }),
              ]),
              Text(L('أقصى عدد تعليقات للشخص في الدقيقة', 'Most comments per person per minute'), style: ts(13, w: 600, c: C.text2)),
              const SizedBox(height: 7),
              Row(children: [
                Expanded(child: TextField(controller: _n, keyboardType: TextInputType.number)),
                const SizedBox(width: 8),
                Btn(L('حفظ', 'Save'), onTap: () => attempt(() => adm('settings', 'POST', {'perMinute': int.tryParse(_n.text) ?? 5}), ok: L('تم الحفظ', 'Saved'))),
              ]),
            ])),
          ]);
}

// ---------------- the log ----------------
String _act(String a) => switch (a) {
      'verify.ask' => L('طلب توثيق', 'Asked for verification'),
      'admin.comment.delete' => L('حذف تعليق (إشراف)', 'Deleted a comment (moderation)'),
      'login' => L('دخول', 'Signed in'),
      'login.fail' => L('محاولة دخول فاشلة', 'Failed sign-in'),
      'signup' => L('حساب جديد', 'New account'),
      'post' => L('نشر فيديو', 'Posted a clip'),
      'handle' => L('غيّر اسم المستخدم', 'Changed username'),
      'private' => L('غيّر خصوصية الحساب', 'Changed account privacy'),
      'activate' => L('تفعيل الحساب', 'Activated the account'),
      'account.delete' => L('حذف حسابه', 'Deleted own account'),
      'admin.post' => L('إجراء من اللوحة', 'Panel action'),
      'admin.patch' || 'admin.put' => L('تعديل من اللوحة', 'Panel change'),
      'admin.delete' => L('حذف من اللوحة', 'Panel removal'),
      _ => a
    };

class AdminLog extends StatefulWidget {
  const AdminLog({super.key});
  @override
  State<AdminLog> createState() => _AdminLogState();
}

class _AdminLogState extends State<AdminLog> {
  String _f = '', _q = '';
  List<J>? _l;
  Object? _e;
  bool _end = false, _busy = false;
  Timer? _t;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  Future<void> _load({bool more = false}) async {
    if (_busy && more) return;
    _busy = true;
    final f = _f, q = _q, before = more && _l!.isNotEmpty ? '&before=${_l!.last['at']}' : '';
    try {
      final r = jList((await adm('logs?q=${Uri.encodeQueryComponent(q)}&action=$f$before'))['logs']);
      if (mounted && f == _f && q == _q) {
        setState(() {
          _l = more ? [..._l!, ...r] : r;
          _end = r.length < 150;
          _e = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _e = e);
    }
    _busy = false;
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('السجل', 'Logs'))),
      body: Column(children: [
        Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
            child: TextField(
                autocorrect: false,
                decoration: InputDecoration(prefixIcon: Icon(Icons.search_rounded, color: C.mute), hintText: isOwner ? L('اسم مستخدم أو كلمة أو IP', 'Username, word or IP') : L('اسم مستخدم أو كلمة', 'Username or word')),
                onChanged: (v) {
                  _q = v.trim();
                  _t?.cancel();
                  _t = Timer(const Duration(milliseconds: 320), () => unawaited(_load()));
                })),
        Seg<String>(
            scroll: true,
            value: _f,
            onChanged: (v) {
              setState(() {
                _f = v;
                _l = null;
              });
              unawaited(_load());
            },
            items: [('', L('الكل', 'All')), ('login', L('الدخول', 'Sign-ins')), ('signup', L('حسابات جديدة', 'New accounts')), ('admin', L('اللوحة', 'Panel')), ('post', L('النشر', 'Posts'))]),
        const SizedBox(height: 8),
        Expanded(
            child: _l == null
                ? (_e != null ? Failed(_e!, () => unawaited(_load())) : const Rewinding())
                : _l!.isEmpty
                    ? nothing(Icons.receipt_long_rounded, L('لا يوجد شيء هنا', 'Nothing here'))
                    : NotificationListener<ScrollNotification>(
                        onNotification: (x) {
                          if (x.metrics.extentAfter < 500 && !_end && !_busy) unawaited(_load(more: true));
                          return false;
                        },
                        child: Pull(
                            onRefresh: _load,
                            child: ListView.builder(
                                physics: const AlwaysScrollableScrollPhysics(),
                                padding: EdgeInsets.only(bottom: 24 + MediaQuery.paddingOf(context).bottom),
                                itemCount: _l!.length,
                                itemBuilder: (_, i) {
                                  final x = _l![i], u = x['actor'] is Map ? userOf(x['actor']) : null, bad = '${x['action']}'.contains('fail'), adminDo = '${x['action']}'.startsWith('admin');
                                  final to = '${x['targetHandle'] ?? ''}'.isNotEmpty && x['target'] != u?.id ? '→ ${iso('@${x['targetHandle']}')} ' : '';
                                  final what = '${x['detail'] ?? ''}'.isEmpty ? '${x['target'] ?? ''}' : adminDo ? '${x['target']} ${x['detail']}' : '${x['detail']}';
                                  return Box(
                                      pad: 11,
                                      onTap: u == null || u.handle.isEmpty ? null : () => push<void>(ProfileScreen(handle: u.handle)),
                                      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                        if (u != null) Avatar(u, size: 34) else SizedBox(width: 34, child: Icon(Icons.public_rounded, color: C.mute)),
                                        const SizedBox(width: 11),
                                        Expanded(
                                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                          Text('${u == null ? L('زائر', 'Visitor') : iso('@${u.handle}')} · ${_act('${x['action']}')}', style: ts(13.5, w: 600, c: bad ? C.bad : C.text)),
                                          if ('$to$what'.trim().isNotEmpty) Text('$to${iso(what)}', maxLines: 3, overflow: TextOverflow.ellipsis, style: ts(12.5, c: C.text2, h: 1.45)),
                                          Text('${when(x['at'])}${'${x['ip'] ?? ''}'.isEmpty ? '' : ' · ${iso('${x['ip']}')}'}', style: ts(11.5, c: C.mute)),
                                        ])),
                                      ]));
                                })))),
      ]));
}

// ---------------- crashes ----------------
class AdminCrashes extends StatelessWidget {
  const AdminCrashes({super.key});
  static String _k(String k) => switch (k) { 'phone' => L('تطبيق الهاتف', 'Phone app'), 'crash' => L('توقف البرنامج', 'App stopped'), 'engine' => L('محرك التسجيل', 'Recording engine'), 'save' => L('حفظ لقطة', 'Saving a clip'), 'export' => L('تصدير', 'Export'), 'renderer' => L('الشاشة', 'Window'), _ => L('أخرى', 'Other') };
  @override
  Widget build(BuildContext context) => AdminPage(L('الأعطال', 'Crashes'),
      sub: L('تقارير وافق اللاعبون على إرسالها في آخر 30 يومًا، مجمّعة حسب المشكلة.', 'Reports players agreed to send in the last 30 days, grouped by problem.'),
      load: () => adm('crashes'),
      builder: (_, r, reload) {
        final g = jList(r['groups']), l = jList(r['list']);
        if (g.isEmpty) return [nothing(Icons.check_circle_rounded, L('لا توجد أعطال', 'No crashes'))];
        J? latest(Object? sig) => l.where((x) => x['sig'] == sig).firstOrNull;
        return [
          for (final x in g)
            Box(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('${_k('${x['kind']}')} ×${x['n']}', style: ts(14.5, w: 700)),
              Text(L('${x['people']} شخص · الإصدار ${iso('${x['version']}')} · ${when(x['last'])}', '${x['people']} people · version ${x['version']} · ${when(x['last'])}'), style: ts(12, c: C.mute)),
              const SizedBox(height: 7),
              Text('${x['msg'] ?? ''}'.split('\n').first, textDirection: TextDirection.ltr, maxLines: 3, overflow: TextOverflow.ellipsis, style: ts(12.5, c: C.text2)),
              const SizedBox(height: 11),
              Row(children: [
                Btn(L('التفاصيل', 'Details'), small: true, kind: 1, onTap: () {
                  final d = latest(x['sig']);
                  if (d == null) return toast(L('لم تعد التفاصيل متاحة', 'The details are gone'), bad: true);
                  unawaited(push<void>(LogText(
                      title: _k('${x['kind']}'),
                      load: () async {
                        final c = Map<String, dynamic>.from((await adm('crashes/${d['id']}'))['crash'] as Map);
                        return '${c['msg']}\n\n${c['info'] ?? ''}\n\n${c['log'] ?? ''}';
                      })));
                }),
                const SizedBox(width: 8),
                Btn(L('تم الإصلاح', 'Fixed'), small: true, kind: 1, onTap: () async {
                  final d = latest(x['sig']);
                  if (d != null && await attempt(() => adm('crashes/${d['id']}', 'POST', {'status': 'done'}))) await reload();
                }),
              ]),
            ]))
        ];
      });
}

// ---------------- updates of the PC app from the site ----------------
class AdminUpdates extends StatefulWidget {
  const AdminUpdates({super.key});
  @override
  State<AdminUpdates> createState() => _AdminUpdatesState();
}

class _AdminUpdatesState extends State<AdminUpdates> {
  final _v = TextEditingController(), _u = TextEditingController(), _p = TextEditingController(), _ar = TextEditingController(), _en = TextEditingController(), _dl = TextEditingController();
  bool _must = false;

  @override
  void dispose() {
    for (final x in [_v, _u, _p, _ar, _en, _dl]) {
      x.dispose();
    }
    super.dispose();
  }

  Widget _f(TextEditingController c, String t, {bool ltr = true, int lines = 1}) => Padding(padding: const EdgeInsets.only(bottom: 10), child: TextField(controller: c, textDirection: ltr ? TextDirection.ltr : null, autocorrect: !ltr, minLines: lines, maxLines: lines == 1 ? 1 : 8, decoration: InputDecoration(labelText: t)));

  @override
  Widget build(BuildContext context) => AdminPage(L('التحديثات', 'Updates'),
      sub: L('نسخة الموقع من برنامج الكمبيوتر. نسخة المتجر تُحدَّث من متجر Microsoft.', 'The website version of the PC app. The Store version is updated by the Microsoft Store.'),
      load: () async {
        final r = await Future.wait([_own('stats'), _own('history'), adm('store/move')]);
        final u = r[0]['update'] is Map ? Map<String, dynamic>.from(r[0]['update'] as Map) : <String, dynamic>{}, no = Map<String, dynamic>.from((u['notes'] as Map?) ?? {});
        _v.text = '${u['version'] ?? ''}';
        _u.text = '${u['url'] ?? ''}';
        _p.text = '${u['patch'] ?? ''}';
        _ar.text = '${no['ar'] ?? ''}';
        _en.text = '${no['en'] ?? ''}';
        _must = u['mandatory'] == true;
        _dl.text = '${(r[0]['site'] as Map?)?['downloadUrl'] ?? ''}';
        return {'live': u.isNotEmpty, 'hist': r[1]['list'], 'move': r[2]};
      },
      builder: (_, r, reload) {
        final mv = Map<String, dynamic>.from(r['move'] as Map);
        return [
          Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            _f(_v, L('رقم الإصدار', 'Version')),
            _f(_u, L('رابط ملف التحديث', 'Installer link')),
            _f(_p, L('رابط التحديث الصغير (اختياري)', 'Small update link (optional)')),
            _f(_ar, L('ما الجديد (عربي)', 'What’s new (Arabic)'), ltr: false, lines: 3),
            _f(_en, L('ما الجديد (إنجليزي)', 'What’s new (English)'), lines: 3),
            StatefulBuilder(builder: (_, set) => Row(children: [Expanded(child: Text(L('تحديث إجباري', 'Required update'), style: ts(14))), QSwitch(value: _must, onChanged: (v) => set(() => _must = v))])),
            const SizedBox(height: 8),
            Btn(L('نشر التحديث', 'Publish update'), wide: true, onTap: () async {
              if (!await ask(L('نشر الإصدار ${iso(_v.text)} للجميع؟', 'Publish ${_v.text} to everyone?'), sub: L('يحمّله كل من يستخدم نسخة الموقع.', 'Everyone on the website version downloads it.'), yes: L('نشر', 'Publish'))) return;
              if (await attempt(() => _own('update', 'POST', {'version': _v.text.trim(), 'url': _u.text.trim(), 'patch': _p.text.trim(), 'notes_ar': _ar.text, 'notes_en': _en.text, 'mandatory': _must}), ok: L('نُشر التحديث', 'Update published'))) await reload();
            }),
            if (r['live'] == true)
              Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Btn(L('سحب التحديث المنشور', 'Withdraw the update'), kind: 3, wide: true, onTap: () async {
                    if (await ask(L('سحب التحديث المنشور؟', 'Withdraw the published update?'), yes: L('سحب', 'Withdraw'), danger: true) && await attempt(() => _own('update', 'DELETE'))) await reload();
                  })),
          ])),
          Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(L('نقل الجميع إلى متجر Microsoft', 'Move everyone to the Microsoft Store'), style: ts(15, w: 700)),
            const SizedBox(height: 4),
            Text(L('عند التفعيل تُقفل نسخة الموقع ويتوقف التسجيل فيها حتى يحمّل الشخص نسخة المتجر. نسختك أنت لا تُقفل.', 'When on, the website version locks and stops recording until the person gets the Store version. Your own copy never locks.'), style: ts(12.5, c: C.text2, h: 1.6)),
            const SizedBox(height: 6),
            Row(children: [
              Expanded(child: Text(mv['live'] == true ? L('Qumrh متاح على المتجر', 'Qumrh is live on the Store') : L('Qumrh غير ظاهر على المتجر بعد', 'Qumrh is not on the Store yet'), style: ts(13, w: 600, c: mv['live'] == true ? C.ok : C.mute))),
              QSwitch(value: mv['on'] == true, onChanged: (v) async {
                if (v && !await ask(L('قفل نسخة الموقع لدى الجميع؟', 'Lock the website version for everyone?'), sub: L('يتوقف التسجيل عندهم حتى ينتقلوا إلى المتجر.', 'Recording stops for them until they move to the Store.'), yes: L('قفل', 'Lock'), danger: true)) return;
                if (await attempt(() => adm('store/move', 'POST', {'on': v}))) await reload();
              }),
            ]),
          ])),
          Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(L('رابط التحميل في الموقع', 'Website download link'), style: ts(15, w: 700)),
            const SizedBox(height: 10),
            _f(_dl, L('فارغ = رابط آخر تحديث', 'Empty = the latest update’s link')),
            Btn(L('حفظ', 'Save'), kind: 1, wide: true, onTap: () => attempt(() => _own('site', 'POST', {'downloadUrl': _dl.text.trim()}), ok: L('تم الحفظ', 'Saved'))),
          ])),
          Section(L('سجل التحديثات', 'Update history')),
          for (final h in jList(r['hist'])) Box(pad: 12, Row(children: [Expanded(child: Text(iso('${h['version']}'), style: ts(14.5, w: 700))), Text(day(DateTime.tryParse('${h['date']}')?.millisecondsSinceEpoch ?? 0), style: ts(12.5, c: C.mute)), const SizedBox(width: 8), Chip2(h['mandatory'] == true ? L('إجباري', 'Required') : L('اختياري', 'Optional'), c: h['mandatory'] == true ? C.a : C.text2)])),
        ];
      });
}

// ---------------- share links ----------------
class AdminLinks extends StatefulWidget {
  const AdminLinks({super.key});
  @override
  State<AdminLinks> createState() => _AdminLinksState();
}

class _AdminLinksState extends State<AdminLinks> {
  final _c = {for (final k in ['ttlDays', 'maxMB', 'capGB', 'perIpDay']) k: TextEditingController()};
  bool _up = true;

  @override
  void dispose() {
    for (final x in _c.values) {
      x.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AdminPage(L('روابط المشاركة', 'Share links'), sub: L('الروابط المؤقتة التي يرسلها اللاعبون لأصدقائهم.', 'The temporary links players send their friends.'), load: () async {
        final r = await Future.wait([_own('stats'), _own('clips')]), l = Map<String, dynamic>.from(r[0]['limits'] as Map);
        for (final e in _c.entries) {
          e.value.text = '${l[e.key]}';
        }
        _up = l['uploads'] == true;
        return {...r[0], 'list': r[1]['list']};
      }, builder: (_, r, reload) => [
            Box(Text(L('${nf(n(r['clips']))} رابط نشط · ${iso(size(n(r['bytes'])))} · ${nf(n(r['views']))} مشاهدة', '${nf(n(r['clips']))} active links · ${size(n(r['bytes']))} · ${nf(n(r['views']))} views'), style: ts(14, w: 600))),
            Box(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(L('الحدود', 'Limits'), style: ts(15, w: 700)),
              const SizedBox(height: 12),
              for (final k in [('ttlDays', L('بقاء الرابط (أيام)', 'Link lifetime (days)')), ('maxMB', L('أقصى حجم (MB)', 'Max size (MB)')), ('capGB', L('أقصى مساحة (GB)', 'Total cap (GB)')), ('perIpDay', L('رفع لكل مستخدم يوميًا', 'Uploads per user per day'))])
                Padding(padding: const EdgeInsets.only(bottom: 10), child: TextField(controller: _c[k.$1], keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: InputDecoration(labelText: k.$2))),
              StatefulBuilder(builder: (_, set) => Row(children: [Expanded(child: Text(L('السماح بالرفع على خادم Qumrh', 'Allow uploads to the Qumrh server'), style: ts(13.5))), QSwitch(value: _up, onChanged: (v) => set(() => _up = v))])),
              const SizedBox(height: 8),
              Btn(L('حفظ الحدود', 'Save limits'), wide: true, onTap: () async {
                final b = {for (final e in _c.entries) e.key: num.tryParse(e.value.text)};
                if (b.values.any((x) => x == null || x <= 0)) return toast(L('اكتب أرقامًا صحيحة', 'Enter valid numbers'), bad: true);
                if (await attempt(() => _own('limits', 'POST', {...b, 'uploads': _up}), ok: L('حُفظت الحدود', 'Limits saved'))) await reload();
              }),
              const SizedBox(height: 8),
              Btn(L('حذف المنتهي الآن', 'Remove expired now'), kind: 1, wide: true, onTap: () => attempt(() async {
                    final x = await _own('cleanup', 'POST');
                    toast(L('حُذف ${x['removed']}', 'Removed ${x['removed']}'));
                    await reload();
                  })),
            ])),
            Section(L('الروابط الحالية', 'Current links')),
            for (final c in jList(r['list']))
              Box(
                  pad: 12,
                  onTap: () => menu([
                        Act(Icons.open_in_new_rounded, L('فتح', 'Open'), () => openUrl('$kBase/v/${c['id']}')),
                        Act(Icons.delete_outline_rounded, L('حذف', 'Delete'), () async {
                          if (await ask(L('حذف هذا الرابط؟', 'Delete this link?'), yes: L('حذف', 'Delete'), danger: true) && await attempt(() => _own('clip/${c['id']}', 'DELETE'))) await reload();
                        }, danger: true),
                      ]),
                  Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('${c['title'] ?? ''}'.isEmpty ? '${c['id']}' : '${c['title']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(14, w: 600)), Text('${iso(size(n(c['size'])))} · ${L('${nf(n(c['views']))} مشاهدة', '${nf(n(c['views']))} views')} · ${L('ينتهي', 'expires')} ${n(c['expires']) > 9e14 ? '∞' : day(n(c['expires']))}', style: ts(12.5, c: C.mute))])),
          ]);
}

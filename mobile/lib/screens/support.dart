import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';

String _status(String s) => switch (s) { 'closed' => L('مغلقة', 'Closed'), 'answered' => L('تم الرد', 'Answered'), _ => L('مفتوحة', 'Open') };
Color _color(String s) => switch (s) { 'closed' => C.mute, 'answered' => C.ok, _ => C.gold };

class SupportScreen extends StatelessWidget {
  const SupportScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('تواصل مع الفريق', 'Contact the team'))),
      body: Loader<List<J>>(
          load: () async => jList((await Api.get('/api/s/tickets'))['tickets']),
          builder: (_, l, reload) => Pull(
              onRefresh: reload,
              child: ListView(padding: const EdgeInsets.only(bottom: 30), children: [
                Padding(padding: const EdgeInsets.fromLTRB(16, 8, 16, 8), child: Text(L('اكتب مشكلتك أو فكرتك، ويرد عليك الفريق هنا، عادةً خلال 24 ساعة.', 'Tell us your problem or idea. The team answers here, usually within 24 hours.'), style: ts(14, c: C.text2, h: 1.6))),
                if (!l.any((t) => t['status'] != 'closed'))
                  Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                      child: Btn(L('تذكرة جديدة', 'New ticket'), wide: true, icon: Icons.add_rounded, onTap: () async {
                        final id = await push<String>(const NewTicketScreen());
                        await reload();
                        if (id != null) await push<void>(TicketScreen(id: id));
                      })),
                for (final t in l)
                  InkWell(
                      onTap: () async {
                        await push<void>(TicketScreen(id: '${t['id']}'));
                        await reload();
                      },
                      child: Container(
                          margin: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [Expanded(child: Text('${t['subject']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(15, w: 600))), Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3), decoration: BoxDecoration(color: _color('${t['status']}').withValues(alpha: .15), borderRadius: BorderRadius.circular(8)), child: Text(_status('${t['status']}'), style: ts(11.5, w: 600, c: _color('${t['status']}'))))]),
                            const SizedBox(height: 4),
                            Text('${t['last']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, c: C.text2)),
                            Text(ago((t['updated'] as num).toInt()), style: ts(12, c: C.mute)),
                          ]))),
              ]))));
}

class NewTicketScreen extends StatefulWidget {
  const NewTicketScreen({super.key});
  @override
  State<NewTicketScreen> createState() => _NewTicketScreenState();
}

class _NewTicketScreenState extends State<NewTicketScreen> {
  String _kind = 'bug';
  bool _busy = false;
  final _s = TextEditingController(), _b = TextEditingController();
  @override
  void dispose() {
    _s.dispose();
    _b.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(L('تذكرة جديدة', 'New ticket'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final k in [('bug', L('مشكلة', 'A problem')), ('account', L('حسابي', 'My account')), ('community', L('المجتمع', 'Community')), ('idea', L('فكرة', 'An idea')), ('other', L('شيء آخر', 'Something else'))])
            GestureDetector(onTap: () => setState(() => _kind = k.$1), child: Container(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9), decoration: BoxDecoration(color: _kind == k.$1 ? C.a : C.card2, borderRadius: BorderRadius.circular(11)), child: Text(k.$2, style: ts(13, w: 600, c: _kind == k.$1 ? C.onA : C.text))))
        ]),
        const SizedBox(height: 14),
        TextField(controller: _s, maxLength: 100, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: L('العنوان', 'Subject'))),
        const SizedBox(height: 8),
        TextField(controller: _b, maxLength: 4000, minLines: 6, maxLines: 12, onChanged: (_) => setState(() {}), decoration: InputDecoration(hintText: L('اشرح لنا ما حدث…', 'Tell us what happened…'))),
        const SizedBox(height: 10),
        Btn(L('إرسال', 'Send'), wide: true, busy: _busy, onTap: _s.text.trim().isEmpty || _b.text.trim().isEmpty
            ? null
            : () async {
                setState(() => _busy = true);
                String? id;
                await attempt(() async {
                  final v = await PackageInfo.fromPlatform();
                  try {
                    id = '${(await Api.post('/api/s/tickets', {'kind': _kind, 'subject': _s.text.trim(), 'body': _b.text.trim(), 'info': {'lang': app.lang, 'version': 'phone ${v.version}', 'os': kIsWeb ? 'web' : '${Platform.operatingSystem} ${Platform.operatingSystemVersion}'}}))['id']}';
                  } on ApiError catch (e) {
                    if (e.code != 'one open') rethrow;
                    id = '${e.body['id']}';
                  }
                });
                if (!mounted) return;
                setState(() => _busy = false);
                if (id != null && context.mounted) Navigator.pop(context, id);
              }),
      ]));
}

class TicketScreen extends StatefulWidget {
  const TicketScreen({super.key, required this.id});
  final String id;
  @override
  State<TicketScreen> createState() => _TicketScreenState();
}

class _TicketScreenState extends State<TicketScreen> {
  J? _r;
  Object? _e;
  bool _busy = false;
  Timer? _w;
  final _t = TextEditingController();

  @override
  void initState() {
    super.initState();
    unawaited(_load());
    _w = Timer.periodic(const Duration(seconds: 15), (_) {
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
      final r = await Api.get('/api/s/tickets/${widget.id}');
      if (mounted) setState(() => _r = r);
    } catch (e) {
      if (mounted && _r == null) setState(() => _e = e);
    }
  }

  Future<void> _send() async {
    final b = _t.text.trim();
    if (b.isEmpty || _busy) return;
    setState(() => _busy = true);
    if (await attempt(() => Api.post('/api/s/tickets/${widget.id}/messages', {'body': b}))) {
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
    if (await attempt(() => Api.sendBytes('PUT', '/api/s/tickets/${widget.id}/image', b, type: 'image/jpeg'))) await _load();
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = _r?['ticket'] as Map?, m = jList(_r?['messages']).reversed.toList(), closed = t?['status'] == 'closed';
    return Scaffold(
        appBar: AppBar(title: Text('${t?['subject'] ?? ''}', maxLines: 1), actions: [
          if (t != null && !closed)
            TextButton(
                onPressed: () async {
                  if (!await ask(L('إغلاق التذكرة؟', 'Close this ticket?'), yes: L('إغلاق', 'Close'))) return;
                  if (await attempt(() => Api.post('/api/s/tickets/${widget.id}', {'close': true}))) await _load();
                },
                child: Text(L('إغلاق', 'Close'), style: ts(14, w: 600, c: C.text2)))
        ]),
        body: _e != null
            ? Failed(_e!, _load)
            : _r == null
                ? const Rewinding()
                : Column(children: [
                    Expanded(
                        child: ListView.builder(
                            reverse: true,
                            padding: const EdgeInsets.all(12),
                            itemCount: m.length,
                            itemBuilder: (_, i) {
                              final x = m[i], staff = x['staff'] == true;
                              return Align(
                                  alignment: staff ? AlignmentDirectional.centerStart : AlignmentDirectional.centerEnd,
                                  child: Container(
                                      margin: const EdgeInsets.only(bottom: 10),
                                      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .8),
                                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                                      decoration: BoxDecoration(color: staff ? C.card2 : Color.alphaBlend(C.a.withValues(alpha: .28), C.card), borderRadius: BorderRadius.circular(18)),
                                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                        if (staff) Padding(padding: const EdgeInsets.only(bottom: 3), child: Row(mainAxisSize: MainAxisSize.min, children: [const Logo(size: 14), const SizedBox(width: 5), Text(L('فريق Qumrh', 'Qumrh Team'), style: ts(12, w: 700, c: C.a))])),
                                        if ('${x['img']}'.isNotEmpty) ClipRRect(borderRadius: BorderRadius.circular(12), child: Pic('${x['img']}', width: 220)) else SelectableText('${x['body']}', style: ts(14, h: 1.6)),
                                        Text(ago((x['created'] as num).toInt()), style: ts(11, c: C.mute)),
                                      ])));
                            })),
                    if (closed)
                      Container(width: double.infinity, padding: const EdgeInsets.fromLTRB(20, 14, 20, 24), color: C.card, child: Text(L('أُغلقت هذه التذكرة.', 'This ticket is closed.'), textAlign: TextAlign.center, style: ts(13.5, c: C.text2)))
                    else
                      Padding(
                          padding: EdgeInsets.fromLTRB(8, 8, 8, 8 + MediaQuery.paddingOf(context).bottom),
                          child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                            RoundBtn(Icons.image_rounded, color: C.text2, size: 46, tip: L('صورة', 'Picture'), onTap: _busy ? null : _pic),
                            Expanded(child: TextField(controller: _t, minLines: 1, maxLines: 5, decoration: InputDecoration(hintText: L('اكتب ردك…', 'Write your answer…')))),
                            const SizedBox(width: 6),
                            RoundBtn(_busy ? Icons.more_horiz_rounded : Icons.send_rounded, size: 46, bg: C.a, color: C.onA, tip: L('إرسال', 'Send'), onTap: _send),
                          ])),
                  ]));
  }
}

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'profile.dart';

const frameNames = {
  'ember': ['جمر', 'Ember', 'المستوى 5', 'Level 5'],
  'gold': ['ذهب', 'Gold', '10 مقاطع', '10 clips'],
  'neon': ['نيون', 'Neon', 'المستوى 10', 'Level 10'],
  'rewind': ['ترجيع', 'Rewind', '50 مقطعًا', '50 clips'],
  'aurora': ['شفق', 'Aurora', 'المستوى 20', 'Level 20'],
  'royal': ['ملكي', 'Royal', '100 مقطع', '100 clips'],
  'inferno': ['لهيب', 'Inferno', 'المستوى 35', 'Level 35'],
  'legend': ['أسطورة', 'Legend', '500 مقطع', '500 clips'],
  'staff': ['الفريق', 'Staff', 'فريق Qumrh', 'Qumrh team'],
  'founder': ['مؤسس', 'Founder', 'هدية', 'A gift'],
  'og': ['من الأوائل', 'Early one', 'هدية', 'A gift'],
};

class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});
  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  final _name = TextEditingController(text: app.me?.name), _bio = TextEditingController(text: app.me?.bio), _handle = TextEditingController(text: app.me?.handle);
  late final Map<String, TextEditingController> _links = {for (final k in linkNames.keys) k: TextEditingController(text: '${app.me?.links[k] ?? ''}')};
  late final Map<String, TextEditingController> _gids = {for (final k in gameIds.keys) k: TextEditingController(text: '${app.me?.gids[k] ?? ''}')};
  late String _frame = app.me?.frame ?? '', _nfx = app.me?.nfx ?? '', _accent = app.me?.accent ?? '';
  bool _busy = false;
  String _up = '';

  @override
  void dispose() {
    for (final c in [_name, _bio, _handle, ..._links.values, ..._gids.values]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _picture(String kind) async {
    await menu([
      Act(Icons.photo_library_rounded, L('من صور الهاتف', 'From the phone’s photos'), () async {
        final f = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: kind == 'avatar' ? 640 : 1600, maxHeight: kind == 'avatar' ? 640 : 900, imageQuality: 88);
        if (f == null) return;
        final b = await f.readAsBytes(), t = b.length > 3 && b[0] == 0x47 ? 'image/gif' : b.length > 3 && b[0] == 0x89 ? 'image/png' : b.length > 11 && b[8] == 0x57 ? 'image/webp' : 'image/jpeg';
        setState(() => _up = kind);
        await attempt(() async => app.setMe(Map<String, dynamic>.from((await Api.sendBytes('PUT', '/api/s/me/$kind', b, type: t))['me'] as Map)));
        if (mounted) setState(() => _up = '');
      }),
      Act(Icons.gif_box_rounded, L('صورة متحركة GIF', 'A moving picture (GIF)'), () async {
        if (!(app.me?.proOn ?? false)) {
          toast(L('الصور المتحركة لمشتركي Qumrh Pro.', 'Moving pictures are for Qumrh Pro.'), bad: true);
          return;
        }
        final u = await gifPicker();
        if (u == null) return;
        setState(() => _up = kind);
        await attempt(() async {
          final b = await Api.bytes(u);
          app.setMe(Map<String, dynamic>.from((await Api.sendBytes('PUT', '/api/s/me/$kind', b, type: 'image/gif'))['me'] as Map));
        });
        if (mounted) setState(() => _up = '');
      }, sub: 'Qumrh Pro'),
    ], title: kind == 'avatar' ? L('صورة الحساب', 'Profile picture') : L('صورة الغلاف', 'Cover picture'));
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    final me = app.me!;
    final ok = await attempt(() async {
      final b = <String, dynamic>{
        'name': _name.text.trim(),
        'bio': _bio.text.trim(),
        'accent': _accent,
        'frame': _frame,
        'links': {for (final e in _links.entries) if (e.value.text.trim().isNotEmpty) e.key: e.value.text.trim()},
        'gids': {for (final e in _gids.entries) if (e.value.text.trim().isNotEmpty) e.key: e.value.text.trim()},
        if (_handle.text.trim() != me.handle) 'handle': _handle.text.trim(),
      };
      final r = await Api.patch('/api/s/me', b);
      if (_nfx != me.nfx) {
        await Api.put('/api/s/me/nfx', {'fx': _nfx});
        (r['me'] as Map)['nfx'] = _nfx;
      }
      app.setMe(Map<String, dynamic>.from(r['me'] as Map));
    }, ok: L('حُفظ ملفك', 'Profile saved'));
    if (!mounted) return;
    setState(() => _busy = false);
    if (ok) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final me = app.me;
        if (me == null) return const Scaffold(body: Rewinding());
        final fx = {'': 0, 'glow': 10, 'gradient': 20, 'rainbow': 35};
        return Scaffold(
            appBar: AppBar(title: Text(L('تعديل الملف', 'Edit profile')), actions: [Padding(padding: const EdgeInsetsDirectional.only(end: 12), child: Btn(L('حفظ', 'Save'), small: true, busy: _busy, onTap: _save))]),
            body: ListView(padding: const EdgeInsets.only(bottom: 40), children: [
              SizedBox(
                  height: 196,
                  child: Stack(children: [
                    Positioned.fill(bottom: 46, child: GestureDetector(onTap: () => _picture('banner'), child: Stack(fit: StackFit.expand, children: [Pic(me.banner, fallback: Container(color: C.card2)), Container(color: Colors.black26, child: _up == 'banner' ? const Rewinding() : const Icon(Icons.photo_camera_rounded, color: Colors.white, size: 28))]))),
                    PositionedDirectional(
                        bottom: 0,
                        start: 16,
                        child: GestureDetector(
                            onTap: () => _picture('avatar'),
                            child: Stack(alignment: Alignment.center, children: [Container(padding: const EdgeInsets.all(4), decoration: BoxDecoration(color: C.bg, shape: BoxShape.circle), child: Avatar(me, size: 92, frame: _frame)), Container(width: 38, height: 38, decoration: const BoxDecoration(color: Colors.black54, shape: BoxShape.circle), child: _up == 'avatar' ? const Rewinding(size: 20) : const Icon(Icons.photo_camera_rounded, size: 20, color: Colors.white))]))),
                  ])),
              Padding(
                  padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    _lab(L('الاسم', 'Name')),
                    TextField(controller: _name, maxLength: 40),
                    _lab(L('اسم المستخدم', 'Username')),
                    TextField(controller: _handle, textDirection: TextDirection.ltr, autocorrect: false, maxLength: me.owner ? 30 : 20, decoration: InputDecoration(prefixText: '@', helperText: L('يمكن تغييره مرة كل 14 يومًا', 'Can be changed once every 14 days'), helperStyle: ts(12, c: C.mute))),
                    const SizedBox(height: 8),
                    _lab(L('نبذة', 'About')),
                    TextField(controller: _bio, maxLength: 160, minLines: 2, maxLines: 4),
                    _lab(L('إطار الصورة', 'Picture frame')),
                    SizedBox(
                        height: 104,
                        child: ListView(scrollDirection: Axis.horizontal, children: [
                          for (final f in ['', ...frameNames.keys.where((k) => me.framesOpen.contains(k) || !['staff', 'founder', 'og'].contains(k))])
                            () {
                              final open = f.isEmpty || me.framesOpen.contains(f);
                              return GestureDetector(
                                  onTap: () {
                                    if (!open) {
                                      toast(L('يفتح عند: ${frameNames[f]![2]}، أو مع Qumrh Pro', 'Opens at: ${frameNames[f]![3]}, or with Qumrh Pro'), bad: true);
                                      return;
                                    }
                                    app.tick();
                                    setState(() => _frame = f);
                                  },
                                  child: Container(
                                      width: 82,
                                      margin: const EdgeInsetsDirectional.only(end: 8),
                                      padding: const EdgeInsets.symmetric(vertical: 8),
                                      decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16), border: Border.all(color: _frame == f ? C.a : Colors.transparent, width: 1.6)),
                                      child: Column(children: [
                                        Opacity(opacity: open ? 1 : .4, child: Avatar(me, size: 54, frame: f)),
                                        const SizedBox(height: 5),
                                        Row(mainAxisAlignment: MainAxisAlignment.center, children: [if (!open) const Icon(Icons.lock_rounded, size: 11, color: C.mute), Flexible(child: Text(f.isEmpty ? L('بلا', 'None') : L(frameNames[f]![0], frameNames[f]![1]), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, w: 500)))]),
                                      ])));
                            }()
                        ])),
                    const SizedBox(height: 14),
                    _lab(L('تأثير الاسم', 'Name effect')),
                    Wrap(spacing: 8, runSpacing: 8, children: [
                      for (final e in fx.entries)
                        () {
                          final open = e.value == 0 || me.owner || me.proOn || ((me.level['level'] as num?) ?? 0) >= e.value;
                          return GestureDetector(
                              onTap: () => open ? setState(() => _nfx = e.key) : toast(L('يفتح عند المستوى ${e.value}، أو مع Qumrh Pro', 'Opens at level ${e.value}, or with Qumrh Pro'), bad: true),
                              child: Opacity(
                                  opacity: open ? 1 : .45,
                                  child: Container(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10), decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(12), border: Border.all(color: _nfx == e.key ? C.a : Colors.transparent, width: 1.6)), child: NameText(User({'name': me.name, 'nfx': e.key}), marks: false, size: 15))));
                        }()
                    ]),
                    const SizedBox(height: 18),
                    _lab(L('لون الملف', 'Profile colour')),
                    Wrap(spacing: 10, runSpacing: 10, children: [
                      for (final c in ['', '#ff5b3a', '#ffc93c', '#3fd18b', '#38bdf8', '#7c6cff', '#ff4fb8', '#e8e4da'])
                        GestureDetector(
                            onTap: () => setState(() => _accent = c),
                            child: Container(width: 38, height: 38, decoration: BoxDecoration(shape: BoxShape.circle, color: c.isEmpty ? C.card3 : Color(0xFF000000 | int.parse(c.substring(1), radix: 16)), border: Border.all(color: _accent == c ? Colors.white : Colors.transparent, width: 2.5)), child: c.isEmpty ? const Icon(Icons.block_rounded, size: 18, color: C.mute) : null))
                    ]),
                    const SizedBox(height: 18),
                    _lab(L('روابطك', 'Your links')),
                    for (final e in _links.entries) Padding(padding: const EdgeInsets.only(bottom: 9), child: TextField(controller: e.value, textDirection: TextDirection.ltr, keyboardType: TextInputType.url, autocorrect: false, decoration: InputDecoration(prefixIcon: Icon(linkIcons[e.key], size: 20, color: C.mute), hintText: linkNames[e.key]))),
                    const SizedBox(height: 10),
                    _lab(L('حساباتك في الألعاب', 'Your game accounts')),
                    for (final e in _gids.entries) Padding(padding: const EdgeInsets.only(bottom: 9), child: TextField(controller: e.value, textDirection: TextDirection.ltr, autocorrect: false, maxLength: 40, buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null, decoration: InputDecoration(prefixIcon: const Icon(Icons.sports_esports_rounded, size: 20, color: C.mute), hintText: gameIds[e.key]))),
                  ])),
            ]));
      });

  Widget _lab(String s) => Padding(padding: const EdgeInsets.only(bottom: 8, top: 2), child: Text(s, style: ts(13, w: 600, c: C.text2)));
}

/// Search for a GIF; returns its address.
Future<String?> gifPicker() => sheet<String>((_) => const _Gifs(), tall: true);

class _Gifs extends StatefulWidget {
  const _Gifs();
  @override
  State<_Gifs> createState() => _GifsState();
}

class _GifsState extends State<_Gifs> {
  List<J> _l = [];
  Object? _e;
  String _q = '';
  int _page = 1;
  bool _more = false, _busy = false;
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

  Future<void> _load({bool next = false}) async {
    if (_busy) return;
    _busy = true;
    final q = _q, page = next ? _page + 1 : 1;
    try {
      final r = await Api.get('/api/s/gifs', query: {'q': q, 'page': page, 'loc': app.ar ? 'ar' : 'us'});
      if (!mounted) return;
      setState(() {
        _page = page;
        _l = next ? [..._l, ...jList(r['items'])] : jList(r['items']);
        _more = r['more'] == true;
        _e = null;
      });
    } catch (e) {
      if (mounted) setState(() => _e = e);
    }
    _busy = false;
    if (mounted && q != _q) unawaited(_load());
  }

  @override
  Widget build(BuildContext context) => Column(children: [
        Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
            child: TextField(
                autofocus: true,
                decoration: InputDecoration(prefixIcon: const Icon(Icons.search_rounded, color: C.mute), hintText: L('ابحث عن GIF…', 'Search GIFs…')),
                onChanged: (v) {
                  _q = v.trim();
                  _t?.cancel();
                  _t = Timer(const Duration(milliseconds: 450), () => unawaited(_load()));
                })),
        Expanded(
            child: _e != null && _l.isEmpty
                ? Failed(_e!, () => unawaited(_load()))
                : _l.isEmpty
                    ? (_busy ? const Rewinding() : Empty(icon: Icons.gif_box_rounded, title: L('لا توجد نتائج', 'No results')))
                    : NotificationListener<ScrollNotification>(
                        onNotification: (n) {
                          if (n.metrics.extentAfter < 500 && _more) unawaited(_load(next: true));
                          return false;
                        },
                        child: GridView.builder(
                            padding: const EdgeInsets.all(12),
                            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, mainAxisSpacing: 8, crossAxisSpacing: 8, childAspectRatio: 1.3),
                            itemCount: _l.length,
                            itemBuilder: (c, i) => GestureDetector(onTap: () => Navigator.pop(c, '${_l[i]['url']}'), child: ClipRRect(borderRadius: BorderRadius.circular(12), child: Pic('${_l[i]['preview']}')))))),
      ]);
}

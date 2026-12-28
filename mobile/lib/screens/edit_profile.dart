import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/glow.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'pro.dart';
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

/// What stands behind the top of the profile: one of my clips (it plays there), a picture, or a moving picture.
enum TopKind { clip, picture, gif }

TopKind topKind(User u) => u.hero != 'cover' && u.pinned.isNotEmpty ? TopKind.clip : u.banner.isNotEmpty && app.prefs.getString('coverGif') == u.banner ? TopKind.gif : TopKind.picture;

void _setMe(J r) => app.setMe(Map<String, dynamic>.from(r['me'] as Map));

String _imageType(Uint8List b) => b.length > 3 && b[0] == 0x47 ? 'image/gif' : b.length > 3 && b[0] == 0x89 ? 'image/png' : b.length > 11 && b[8] == 0x57 ? 'image/webp' : 'image/jpeg';

/// A new picture for the account or the cover; answers whether it changed. A new cover is what is shown from then on, also when a clip is pinned.
Future<bool> putPicture(String kind, {required bool gif, void Function()? started}) async {
  final Uint8List b;
  if (gif) {
    if (!(app.me?.proOn ?? false)) {
      toast(L('الصور المتحركة لمشتركي Qumrh Pro.', 'Moving pictures are for Qumrh Pro.'), bad: true);
      unawaited(push<void>(const ProScreen()));
      return false;
    }
    final u = await gifPicker();
    if (u == null) return false;
    started?.call();
    try {
      b = Uint8List.fromList(await Api.bytes(u));
    } catch (e) {
      toast(friendly(e), bad: true);
      return false;
    }
  } else {
    final f = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: kind == 'avatar' ? 640 : 1600, maxHeight: kind == 'avatar' ? 640 : 900, imageQuality: 88);
    if (f == null) return false;
    started?.call();
    b = await f.readAsBytes();
  }
  final type = _imageType(b);
  return attempt(() async {
    _setMe(await Api.sendBytes('PUT', '/api/s/me/$kind', b, type: type));
    if (kind == 'banner') unawaited(app.prefs.setString('coverGif', type == 'image/gif' ? app.me!.banner : '')); // only to say here which kind it is
    if (kind == 'banner' && app.me?.hero != 'cover') _setMe(await Api.patch('/api/s/me', {'hero': 'cover'}));
  });
}

/// Picks one of my clips to play on top of my profile (it is pinned there).
Future<bool> pickTopClip() async {
  final List<Post> l;
  try {
    l = Post.list((await Api.get('/api/s/u/${Uri.encodeComponent(app.me!.handle)}'))['posts']).where((p) => p.created <= DateTime.now().millisecondsSinceEpoch).toList();
  } catch (e) {
    toast(friendly(e), bad: true);
    return false;
  }
  if (l.isEmpty) {
    toast(L('انشر مقطعًا أولًا، ثم اختره خلفية لملفك.', 'Post a clip first, then put it here.'));
    return false;
  }
  final id = await sheet<String>((c) => Column(children: [
        Padding(padding: const EdgeInsets.fromLTRB(16, 0, 16, 12), child: Text(L('المقطع الذي يعمل خلف ملفك', 'The clip that plays behind your profile'), style: ts(16, w: 700))),
        Expanded(
            child: GridView.builder(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 24),
                gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 200, mainAxisSpacing: 8, crossAxisSpacing: 8, childAspectRatio: 1.5),
                itemCount: l.length,
                itemBuilder: (_, i) => Tap(
                    label: l[i].title,
                    onTap: () => Navigator.pop(c, l[i].id),
                    child: ClipRRect(
                        borderRadius: BorderRadius.circular(14),
                        child: Stack(fit: StackFit.expand, children: [
                          Pic(l[i].thumb, cacheW: 480),
                          if (l[i].id == app.me?.pinned) DecoratedBox(decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), border: Border.all(color: C.a, width: 3))),
                        ])))))
      ]), tall: true);
  if (id == null) return false;
  return attempt(() async => _setMe(await Api.patch('/api/s/me', {'pinned': id, 'hero': ''})));
}

/// The three ways to fill the top of the profile, from anywhere; answers whether it changed.
Future<bool> topMenu({void Function()? started}) async {
  var did = false;
  final me = app.me!, now = topKind(me);
  await menu([
    Act(Icons.movie_rounded, L('مقطع من مقاطعي', 'One of my clips'), () async => did = await pickTopClip(), sub: L('يعمل خلف ملفك بلا صوت', 'It plays behind your profile, without sound')),
    Act(Icons.photo_library_rounded, L('صورة من الهاتف', 'A picture from the phone'), () async => did = await putPicture('banner', gif: false, started: started)),
    Act(Icons.gif_box_rounded, L('صورة متحركة GIF', 'A moving picture (GIF)'), () async => did = await putPicture('banner', gif: true, started: started), sub: 'Qumrh Pro'),
    if (now == TopKind.clip && me.banner.isNotEmpty) Act(Icons.undo_rounded, L('العودة إلى صورة الغلاف السابقة', 'Back to my cover picture'), () async => did = await attempt(() async => _setMe(await Api.patch('/api/s/me', {'hero': 'cover'})))),
  ], title: L('خلفية الملف', 'Behind your profile'));
  return did;
}

class EditProfileScreen extends StatefulWidget {
  const EditProfileScreen({super.key});
  @override
  State<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends State<EditProfileScreen> {
  final _name = TextEditingController(text: app.me?.name), _bio = TextEditingController(text: app.me?.bio), _handle = TextEditingController(text: app.me?.handle);
  late final Map<String, TextEditingController> _links = {for (final k in linkNames.keys) k: TextEditingController(text: '${app.me?.links[k] ?? ''}')};
  late final Map<String, TextEditingController> _gids = {for (final k in gameIds.keys) k: TextEditingController(text: '${app.me?.gids[k] ?? ''}')};
  late String _frame = app.me?.frame ?? '', _nfx = app.me?.nfx ?? '', _accent = app.me?.accent ?? '', _hero = app.me?.hero ?? '';
  Post? _pin;

  /// The picture on top as it will be, and with it the page's colour: this page shows every change at once.
  String get _top => _hero != 'cover' && _pin != null ? _pin!.thumb : app.me?.banner ?? '';

  @override
  void initState() {
    super.initState();
    _pinned();
  }

  void _pinned() {
    _hero = app.me?.hero ?? '';
    final id = app.me?.pinned ?? '';
    if (id != _pin?.id) _pin = null;
    if (id.isNotEmpty && _pin == null) {
      unawaited(Api.get('/api/s/posts/$id').then((r) {
        _pin = Post.of(r['post']);
        _look();
      }, onError: (_) {}));
    }
    _look();
  }

  /// What was chosen is saved at once and shown here.
  Future<void> _behind(Future<bool> Function() f) async {
    await f();
    if (!mounted) return;
    _up = '';
    _pinned();
  }

  void _started() {
    if (mounted) setState(() => _up = 'banner');
  }

  void _look() {
    if (mounted) setState(() {});
    unawaited(Glow.of(_top).then((g) {
      if (mounted && g != null) setState(() {});
    }));
  }
  bool _busy = false;
  String _up = '';

  @override
  void dispose() {
    for (final c in [_name, _bio, _handle, ..._links.values, ..._gids.values]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _avatar() => menu([
        for (final gif in [false, true])
          Act(gif ? Icons.gif_box_rounded : Icons.photo_library_rounded, gif ? L('صورة متحركة GIF', 'A moving picture (GIF)') : L('من صور الهاتف', 'From the phone’s photos'), () async {
            await putPicture('avatar', gif: gif, started: () {
              if (mounted) setState(() => _up = 'avatar');
            });
            if (mounted) setState(() => _up = '');
          }, sub: gif ? 'Qumrh Pro' : null)
      ], title: L('صورة الحساب', 'Profile picture'));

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
        final tint = Tint(hexColor(_accent) ?? Glow.now(_top)?.color ?? C.sun);
        final fx = {'': 0, 'glow': 10, 'gradient': 20, 'rainbow': 35, if (me.role == 'dev') 'dev': 0};
        return Scaffold(
            backgroundColor: tint.page,
            appBar: AppBar(backgroundColor: tint.top, title: Text(L('تعديل الملف', 'Edit profile')), actions: [Padding(padding: const EdgeInsetsDirectional.only(end: 12), child: Btn(L('حفظ', 'Save'), small: true, busy: _busy, onTap: _save))]),
            body: ListView(padding: const EdgeInsets.only(bottom: 40), children: [
              DecoratedBox(
                  decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [.6, 1], colors: [tint.top, tint.page])),
                  child: Column(children: [
                    SizedBox(
                        height: 216,
                        child: Stack(children: [
                          Positioned.fill(
                              bottom: 26,
                              child: Tap(
                                  scale: 1,
                                  onTap: () => _behind(() => topMenu(started: _started)),
                                  child: Stack(fit: StackFit.expand, children: [
                                    Pic(_top, cacheW: 1080, fallback: CoverPattern(tint.main)),
                                    DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [.2, .7, 1], colors: [const Color(0x33000000), tint.top.withValues(alpha: .5), tint.top]))),
                                    Align(
                                        alignment: const Alignment(0, -.45),
                                        child: _up == 'banner'
                                            ? const Rewinding()
                                            : Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
                                                decoration: BoxDecoration(color: const Color(0x80000000), borderRadius: BorderRadius.circular(20)),
                                                child: Row(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.photo_camera_rounded, color: Colors.white, size: 18), const SizedBox(width: 7), Text(L('تغيير الخلفية', 'Change the cover'), style: ts(13, w: 600, c: Colors.white))]))),
                                  ]))),
                          Positioned(
                              bottom: 0,
                              left: 0,
                              right: 0,
                              child: Center(
                                  child: Tap(
                                      onTap: _avatar,
                                      label: L('تغيير صورة الحساب', 'Change the profile picture'),
                                      child: Stack(alignment: Alignment.center, children: [
                                        Container(padding: const EdgeInsets.all(3), decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: tint.ink, width: 3)), child: Avatar(me, size: 92, frame: _frame)),
                                        Container(width: 84, height: 84, decoration: const BoxDecoration(color: Color(0x73000000), shape: BoxShape.circle), child: _up == 'avatar' ? const Rewinding(size: 24) : const Icon(Icons.photo_camera_rounded, size: 26, color: Colors.white)),
                                      ])))),
                        ])),
                    const SizedBox(height: 10),
                    // how the name stands on the page, in the chosen effect
                    ListenableBuilder(listenable: _name, builder: (_, _) => NameText(User({'name': _name.text.trim().isEmpty ? me.name : _name.text.trim(), 'nfx': _nfx}), marks: false, size: 21, weight: 800)),
                    const SizedBox(height: 14),
                    _kinds(me, tint),
                    const SizedBox(height: 18),
                    _colours(tint),
                    const SizedBox(height: 4),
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
                              return Tap(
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
                                        Row(mainAxisAlignment: MainAxisAlignment.center, children: [if (!open) Icon(Icons.lock_rounded, size: 11, color: C.mute), Flexible(child: Text(f.isEmpty ? L('بلا', 'None') : L(frameNames[f]![0], frameNames[f]![1]), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, w: 500)))]),
                                      ])));
                            }()
                        ])),
                    const SizedBox(height: 14),
                    _lab(L('تأثير الاسم', 'Name effect')),
                    Wrap(spacing: 8, runSpacing: 8, children: [
                      for (final e in fx.entries)
                        () {
                          final open = e.value == 0 || me.owner || me.proOn || ((me.level['level'] as num?) ?? 0) >= e.value;
                          return Tap(
                              onTap: () => open ? setState(() => _nfx = e.key) : toast(L('يفتح عند المستوى ${e.value}، أو مع Qumrh Pro', 'Opens at level ${e.value}, or with Qumrh Pro'), bad: true),
                              child: Opacity(
                                  opacity: open ? 1 : .45,
                                  child: Container(padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10), decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(12), border: Border.all(color: _nfx == e.key ? C.a : Colors.transparent, width: 1.6)), child: NameText(User({'name': me.name, 'nfx': e.key}), marks: false, size: 15))));
                        }()
                    ]),
                    const SizedBox(height: 18),
                    const SizedBox(height: 18),
                    _lab(L('روابطك', 'Your links')),
                    for (final e in _links.entries) Padding(padding: const EdgeInsets.only(bottom: 9), child: TextField(controller: e.value, textDirection: TextDirection.ltr, keyboardType: TextInputType.url, autocorrect: false, decoration: InputDecoration(prefixIcon: Icon(linkIcons[e.key], size: 20, color: C.mute), hintText: linkNames[e.key]))),
                    const SizedBox(height: 10),
                    _lab(L('حساباتك في الألعاب', 'Your game accounts')),
                    for (final e in _gids.entries) Padding(padding: const EdgeInsets.only(bottom: 9), child: TextField(controller: e.value, textDirection: TextDirection.ltr, autocorrect: false, maxLength: 40, buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null, decoration: InputDecoration(prefixIcon: Icon(Icons.sports_esports_rounded, size: 20, color: C.mute), hintText: gameIds[e.key]))),
                  ])),
            ]));
      });

  /// Clip, picture or GIF: the three side by side, the one in use lit.
  Widget _kinds(Me me, Tint tint) {
    final now = topKind(me);
    return Column(children: [
      Text(L('خلفية الملف', 'Behind your profile'), style: ts(13, w: 600, c: C.text2)),
      const SizedBox(height: 10),
      Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(children: [
            for (final (k, i, t, f) in [
              (TopKind.clip, Icons.movie_rounded, L('مقطع مثبت', 'A clip'), pickTopClip),
              (TopKind.picture, Icons.image_rounded, L('صورة', 'Picture'), () => putPicture('banner', gif: false, started: _started)),
              (TopKind.gif, Icons.gif_box_rounded, 'GIF', () => putPicture('banner', gif: true, started: _started)),
            ]) ...[
              if (k != TopKind.clip) const SizedBox(width: 9),
              Expanded(
                  child: Tap(
                      label: t,
                      onTap: () {
                        app.tick();
                        unawaited(_behind(f));
                      },
                      child: AnimatedContainer(
                          duration: const Duration(milliseconds: 180),
                          height: 70,
                          decoration: BoxDecoration(color: tint.piece, borderRadius: BorderRadius.circular(18), border: Border.all(color: now == k ? tint.ink : Colors.transparent, width: 2.2)),
                          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                            Icon(i, size: 24, color: now == k ? tint.ink : C.text),
                            const SizedBox(height: 4),
                            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                              Flexible(child: Text(t, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(12.5, w: 600, h: 1.25))),
                              if (k == TopKind.gif) ...[
                                const SizedBox(width: 6),
                                Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                                    decoration: BoxDecoration(color: C.sun, borderRadius: BorderRadius.circular(6)),
                                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                                      if (!me.proOn) const Padding(padding: EdgeInsetsDirectional.only(end: 2), child: Icon(Icons.lock_rounded, size: 9, color: C.onA)),
                                      Text('PRO', style: ts(9, w: 800, c: C.onA, h: 1.2)),
                                    ])),
                              ],
                            ]),
                          ]))))
            ]
          ])),
    ]);
  }

  /// The colour of the profile, chosen where it is seen: the whole page changes with it.
  Widget _colours(Tint tint) {
    const l = ['', '#ff5b3a', '#ff8a3d', '#ffc93c', '#a3e635', '#3fd18b', '#22d3ee', '#38bdf8', '#5b7cff', '#7c6cff', '#c26bff', '#ff4fb8', '#ff5d7a', '#e8e4da'];
    return Column(children: [
      Text(L('لون الملف', 'Profile colour'), style: ts(13, w: 600, c: C.text2)),
      const SizedBox(height: 10),
      SizedBox(
          height: 48,
          child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: l.length,
              separatorBuilder: (_, _) => const SizedBox(width: 9),
              itemBuilder: (_, i) {
                final c = l[i], on = _accent.toLowerCase() == c, col = hexColor(c) ?? Glow.now(_top)?.color ?? C.sun;
                return Tap(
                    scale: .86,
                    label: c.isEmpty ? L('لون تلقائي', 'Automatic colour') : c,
                    onTap: () {
                      app.tick();
                      setState(() => _accent = c);
                    },
                    child: AnimatedContainer(
                        duration: const Duration(milliseconds: 180),
                        width: c.isEmpty ? null : 44,
                        padding: EdgeInsets.all(on ? 4 : 2),
                        margin: const EdgeInsets.symmetric(vertical: 2),
                        decoration: BoxDecoration(borderRadius: BorderRadius.circular(24), border: Border.all(color: on ? C.text : Colors.transparent, width: 2.5)),
                        child: Container(
                            alignment: Alignment.center,
                            padding: EdgeInsets.symmetric(horizontal: c.isEmpty ? 12 : 0),
                            decoration: BoxDecoration(color: col, borderRadius: BorderRadius.circular(20)),
                            child: c.isEmpty ? Row(mainAxisSize: MainAxisSize.min, children: [Icon(Icons.auto_awesome_rounded, size: 15, color: col.computeLuminance() > .42 ? Colors.black : Colors.white), const SizedBox(width: 5), Text(L('تلقائي', 'Auto'), style: ts(12.5, w: 700, c: col.computeLuminance() > .42 ? Colors.black : Colors.white, h: 1.2))]) : null)));
              })),
    ]);
  }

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
                decoration: InputDecoration(prefixIcon: Icon(Icons.search_rounded, color: C.mute), hintText: L('ابحث عن GIF…', 'Search GIFs…')),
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
                            itemBuilder: (c, i) => Tap(onTap: () => Navigator.pop(c, '${_l[i]['url']}'), child: ClipRRect(borderRadius: BorderRadius.circular(12), child: Pic('${_l[i]['preview']}')))))),
      ]);
}

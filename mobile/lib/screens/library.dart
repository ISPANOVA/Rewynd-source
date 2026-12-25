import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/edit.dart';
import '../core/models.dart' show jList;
import '../core/share.dart';
import '../core/upload.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import '../ui/video.dart';
import 'auth.dart';
import 'compose.dart';
import 'create.dart';
import 'editor.dart';
import 'pro.dart';

// ---- videos made on this phone: kept in the app's own folder until you delete them ----
Future<Directory> _dir() async => Directory('${(await getApplicationDocumentsDirectory()).path}/videos').create(recursive: true);
List<J> _made() {
  try {
    return jList(jsonDecode(app.prefs.getString('made') ?? '[]'));
  } catch (_) {
    return [];
  }
}

Future<void> keepExport(String file, int ms, String title) async {
  if (kIsWeb) return;
  try {
    final d = await _dir(), n = 'q${DateTime.now().millisecondsSinceEpoch}';
    await File(file).copy('${d.path}/$n.mp4');
    final t = await Media.cover(file, ms ~/ 3);
    if (t != null) await File('${d.path}/$n.jpg').writeAsBytes(t);
    final l = _made()..insert(0, {'n': n, 'ms': ms, 'title': title.length > 60 ? title.substring(0, 60) : title, 'at': DateTime.now().millisecondsSinceEpoch, 'size': await File(file).length()});
    await app.prefs.setString('made', jsonEncode(l));
    madeChanged.value++;
  } catch (_) {}
}

final madeChanged = ValueNotifier<int>(0);

class LibraryScreen extends StatefulWidget {
  const LibraryScreen({super.key});
  @override
  State<LibraryScreen> createState() => LibraryScreenState();
}

class LibraryScreenState extends State<LibraryScreen> with AutomaticKeepAliveClientMixin {
  String _tab = 'pc';
  J? _cloud;
  Object? _e;
  String _path = '', _q = '', _sort = 'new';

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    _cloud = app.cached('cloud');
    if (!kIsWeb) unawaited(_dir().then((d) => mounted ? setState(() => _path = d.path) : null));
    unawaited(load());
  }

  Future<void> load() async {
    if (!app.signedIn) return;
    try {
      final r = await Api.get('/api/s/cloud');
      app.cache('cloud', r);
      if (mounted) {
        setState(() {
          _cloud = r;
          _e = null;
        });
      }
    } catch (e) {
      if (mounted && _cloud == null) setState(() => _e = e);
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return SafeArea(
        bottom: false,
        child: ListenableBuilder(
            listenable: Listenable.merge([app, madeChanged]),
            builder: (context, _) => Column(children: [
                  Padding(
                      padding: const EdgeInsetsDirectional.fromSTEB(16, 10, 10, 8),
                      child: Row(children: [
                        Expanded(child: Text(L('مكتبتي', 'My library'), style: ts(22, w: 800))),
                        Btn(L('مقطع جديد', 'New clip'), small: true, icon: Icons.add_rounded, onTap: () => createStart()),
                      ])),
                  Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: Seg<String>(value: _tab, onChanged: (v) => setState(() => _tab = v), items: [('pc', L('من الكمبيوتر', 'From my PC')), ('here', L('على الهاتف', 'On this phone'))])),
                  const SizedBox(height: 8),
                  Expanded(child: _tab == 'pc' ? _pc() : _here()),
                ])));
  }

  // ---- clips the PC put in the account's cloud ----
  Widget _pc() {
    if (!app.signedIn) return Empty(icon: Icons.cloud_rounded, title: L('مقاطع كمبيوترك هنا', 'Your PC clips, here'), sub: L('سجّل الدخول بالحساب نفسه لتجد مقاطعك السحابية.', 'Sign in with the same account to find your cloud clips.'), action: L('تسجيل الدخول', 'Sign in'), onAction: needAccount);
    final c = _cloud;
    if (c == null) return _e != null ? Failed(_e!, load) : const Rewinding();
    var l = [for (final x in jList(c['clips'])) if (_q.isEmpty || '${x['title']}'.toLowerCase().contains(_q)) x];
    switch (_sort) {
      case 'old':
        l = l.reversed.toList();
      case 'big':
        l.sort((a, b) => (b['size'] as num).compareTo(a['size'] as num));
      case 'long':
        l.sort((a, b) => (b['dur'] as num).compareTo(a['dur'] as num));
    }
    final used = (c['usedBytes'] as num?) ?? 0, all = (c['quotaBytes'] as num?) ?? 1, pro = c['pro'] == true;
    return Pull(
        onRefresh: load,
        child: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 28), children: [
          if (pro || l.isNotEmpty) ...[
            Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                child: Column(children: [
                  Row(children: [
                    Icon(Icons.cloud_rounded, color: C.a, size: 22),
                    const SizedBox(width: 10),
                    Expanded(child: Text(L('${iso(size(used))} من ${iso(size(all))}', '${size(used)} of ${size(all)}'), style: ts(14, w: 600))),
                    if (pro) TextButton.icon(onPressed: _upload, icon: const Icon(Icons.upload_rounded, size: 18), label: Text(L('رفع فيديو', 'Upload'), style: ts(13, w: 600, c: C.a))),
                  ]),
                  const SizedBox(height: 8),
                  ClipRRect(borderRadius: BorderRadius.circular(4), child: LinearProgressIndicator(minHeight: 6, value: (used / all).clamp(0, 1).toDouble(), color: C.a, backgroundColor: C.card3)),
                ])),
            const SizedBox(height: 10),
            Row(children: [
              Expanded(child: TextField(decoration: InputDecoration(isDense: true, prefixIcon: const Icon(Icons.search_rounded, color: C.mute, size: 20), hintText: L('ابحث في مقاطعك…', 'Search your clips…')), onChanged: (v) => setState(() => _q = v.trim().toLowerCase()))),
              RoundBtn(Icons.swap_vert_rounded, color: C.text2, tip: L('الترتيب', 'Sort'), onTap: () => menu([
                    for (final s in [('new', L('الأحدث', 'Newest')), ('old', L('الأقدم', 'Oldest')), ('long', L('الأطول', 'Longest')), ('big', L('الأكبر حجمًا', 'Biggest'))]) Act(_sort == s.$1 ? Icons.check_circle_rounded : Icons.circle_outlined, s.$2, () => setState(() => _sort = s.$1))
                  ])),
            ]),
            const SizedBox(height: 12),
          ],
          if (l.isEmpty && _q.isNotEmpty)
            Empty(icon: Icons.search_off_rounded, title: L('لا توجد نتائج', 'Nothing found'))
          else if (l.isEmpty)
            pro
                ? Empty(icon: Icons.cloud_upload_rounded, title: L('السحابة فارغة', 'Your cloud is empty'), sub: L('في برنامج الكمبيوتر، اختر «رفع إلى السحابة» على أي مقطع، فيظهر هنا بجودته الكاملة.', 'On your PC, pick “Upload to the cloud” on any clip and it shows up here in full quality.'))
                : Empty(icon: Icons.cloud_rounded, title: L('مقاطع كمبيوترك في جيبك', 'Your PC clips in your pocket'), sub: L('مع Qumrh Pro تصل مقاطعك إلى هنا بجودتها الكاملة، فتعدّلها وتنشرها من هاتفك.', 'With Qumrh Pro your clips arrive here in full quality, ready to edit and post from your phone.'), action: L('ما هو Pro؟', 'What is Pro?'), onAction: () => push<void>(const ProScreen()))
          else
            LayoutBuilder(
                builder: (_, b) => Wrap(spacing: 10, runSpacing: 14, children: [
                      for (final x in l)
                        SizedBox(
                            width: (b.maxWidth - 10 * ((b.maxWidth / 260).ceil() - 1)) / (b.maxWidth / 260).ceil(),
                            child: _card(Pic('${x['thumb']}', cacheW: 480, fallback: Container(color: C.card2, child: const Icon(Icons.movie_rounded, color: C.mute))), '${x['title']}'.isEmpty ? L('مقطع', 'Clip') : '${x['title']}', '${iso(size(x['size'] as num))} · ${iso(ago((x['created'] as num).toInt()))}', (x['dur'] as num?) ?? 0, () => _cloudClip(x)))
                    ])),
        ]));
  }

  Widget _card(Widget pic, String t, String s, num dur, VoidCallback f) => GestureDetector(
      onTap: f,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        AspectRatio(
            aspectRatio: 16 / 10,
            child: ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Stack(fit: StackFit.expand, children: [
                  pic,
                  if (dur > 0) PositionedDirectional(bottom: 7, end: 7, child: Container(padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3), decoration: BoxDecoration(color: Colors.black.withValues(alpha: .65), borderRadius: BorderRadius.circular(7)), child: Text(clock(dur), style: ts(11.5, w: 600, c: Colors.white)))),
                ]))),
        const SizedBox(height: 6),
        Text(t, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13, w: 600)),
        Text(s, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, c: C.mute)),
      ]));

  Future<void> _upload() async {
    final f = await ImagePicker().pickVideo(source: ImageSource.gallery);
    if (f == null) return;
    final t = await askText(L('اسم المقطع', 'Clip name'), max: 120, yes: L('رفع', 'Upload'));
    if (t == null) return;
    final id = await withProgress<String>(L('جاري الرفع إلى السحابة…', 'Uploading to your cloud…'), (on, c) => cloudUpload(f, t, on: on, cancel: c), sub: L('اترك التطبيق مفتوحًا', 'Keep the app open'));
    if (id != null) {
      toast(L('وصل المقطع إلى سحابتك', 'It’s in your cloud'));
      await load();
    }
  }

  Future<void> _cloudClip(J x) async {
    final t = '${x['title']}';
    await push<void>(ClipViewer(url: '${x['file']}', title: t, acts: [
      Act(Icons.public_rounded, L('نشر بالجودة الكاملة', 'Post in full quality'), () {
        if (((x['dur'] as num?) ?? 0) > (app.me?.longClips ?? false ? 185 : 65)) {
          toast(L('النشر حتى 65 ثانية. افتح المقطع في المحرر وقصّه أولًا.', 'Posts are up to 65 seconds. Open it in the editor and trim it first.'), bad: true);
          return;
        }
        push<void>(ComposeScreen(cloud: x, title: t));
      }),
      Act(Icons.content_cut_rounded, L('تعديل على الهاتف', 'Edit on the phone'), () async {
        final f = await fetchVideo('${x['file']}', 'cloud-${x['id']}');
        if (f != null) await openEditor([f], title: t);
      }),
      Act(Icons.link_rounded, L('نسخ الرابط', 'Copy link'), () => copy('${x['url']}', L('تم نسخ الرابط', 'Link copied'))),
      Act(Icons.ios_share_rounded, L('مشاركة الرابط', 'Share the link'), () => shareText('$t\n${x['url']}')),
      Act(Icons.download_rounded, L('حفظ في الهاتف', 'Save to the phone'), () => saveToGallery('${x['file']}', '${x['id']}')),
      Act(Icons.delete_outline_rounded, L('حذف من السحابة', 'Delete from the cloud'), () async {
        if (!await ask(L('حذف هذا المقطع من السحابة؟', 'Delete this clip from the cloud?'), sub: L('سيتوقف رابطه عن العمل، ولا يمكن استعادته من هنا.', 'Its link stops working and it can’t be brought back from here.'), yes: L('حذف', 'Delete'), danger: true)) return;
        if (await attempt(() => Api.del('/api/s/cloud/${x['id']}'), ok: L('حُذف', 'Deleted'))) {
          navKey.currentState!.pop();
          await load();
        }
      }, danger: true),
    ]));
  }

  // ---- made here ----
  Widget _here() {
    final l = _made();
    if (l.isEmpty) return Empty(icon: Icons.movie_creation_rounded, title: L('لا توجد فيديوهات هنا بعد', 'Nothing here yet'), sub: L('كل فيديو تصنعه في المحرر يبقى هنا.', 'Every video you make in the editor stays here.'), action: L('اختر فيديو من هاتفك', 'Pick a video from your phone'), onAction: () => createStart());
    return ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 28), children: [
      LayoutBuilder(
          builder: (_, b) => Wrap(spacing: 10, runSpacing: 14, children: [
                for (final x in l)
                  SizedBox(
                      width: (b.maxWidth - 10 * ((b.maxWidth / 260).ceil() - 1)) / (b.maxWidth / 260).ceil(),
                      child: _card(Image.file(File('$_path/${x['n']}.jpg'), fit: BoxFit.cover, cacheWidth: 480, errorBuilder: (_, _, _) => Container(color: C.card2, child: const Icon(Icons.movie_rounded, color: C.mute))), '${x['title']}'.isEmpty ? L('فيديو', 'Video') : '${x['title']}', '${iso(size(x['size'] as num))} · ${iso(ago((x['at'] as num).toInt()))}', (x['ms'] as num) / 1000, () => _mine(x)))
              ])),
    ]);
  }

  Future<void> _mine(J x) async {
    final f = '$_path/${x['n']}.mp4';
    await push<void>(ClipViewer(file: f, title: '${x['title']}', acts: [
      Act(Icons.public_rounded, L('نشر في Qumrh', 'Post on Qumrh'), () async {
        final m = await Media.of(f);
        await push<void>(ComposeScreen(project: Project()..parts = [Part(m)], title: '${x['title']}'));
      }),
      Act(Icons.content_cut_rounded, L('تعديل', 'Edit'), () => openEditor([f], title: '${x['title']}')),
      Act(Icons.download_rounded, L('حفظ في الهاتف', 'Save to the phone'), () async {
        if (await putInGallery(f)) toast(L('حُفظ في ألبوم Qumrh', 'Saved to the Qumrh album'));
      }),
      Act(Icons.ios_share_rounded, L('إرسال إلى تطبيق آخر', 'Send to another app'), () => shareFile(f)),
      Act(Icons.delete_outline_rounded, L('حذف', 'Delete'), () async {
        if (!await ask(L('حذف هذا الفيديو من التطبيق؟', 'Delete this video from the app?'), yes: L('حذف', 'Delete'), danger: true)) return;
        await app.prefs.setString('made', jsonEncode(_made()..removeWhere((y) => y['n'] == x['n'])));
        for (final e in ['mp4', 'jpg']) {
          unawaited(File('$_path/${x['n']}.$e').delete().then((_) {}, onError: (_) {}));
        }
        madeChanged.value++;
        navKey.currentState!.pop();
      }, danger: true),
    ]));
  }
}

/// A video on its own page with what you can do with it.
class ClipViewer extends StatefulWidget {
  const ClipViewer({super.key, this.url = '', this.file = '', required this.title, required this.acts});
  final String url, file, title;
  final List<Act> acts;
  @override
  State<ClipViewer> createState() => _ClipViewerState();
}

class _ClipViewerState extends State<ClipViewer> {
  late final _v = widget.file.isNotEmpty ? fileVideo(widget.file) : netVideo(widget.url);
  @override
  void initState() {
    super.initState();
    unawaited(() async {
      try {
        await _v.initialize();
        await _v.setLooping(true);
        await _v.play();
      } catch (_) {}
      if (mounted) setState(() {});
    }());
  }

  @override
  void dispose() {
    unawaited(_v.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text(widget.title, maxLines: 1), actions: [
        if (_v.value.isInitialized && _v.value.aspectRatio > 1) RoundBtn(Icons.screen_rotation_rounded, tip: L('ملء الشاشة', 'Full screen'), onTap: () => push<void>(FullscreenClip(_v, title: widget.title))),
        const SizedBox(width: 6),
      ]),
      body: ListView(children: [
        AspectRatio(aspectRatio: (_v.value.isInitialized ? _v.value.aspectRatio : 16 / 9).clamp(.75, 2.4), child: ColoredBox(color: Colors.black, child: Player(controller: _v))),
        const SizedBox(height: 14),
        Group([
          for (final a in widget.acts)
            Tile(a.icon, a.label, sub: a.sub, color: a.danger ? C.bad : null, trailing: const SizedBox.shrink(), onTap: () {
              unawaited(_v.pause());
              unawaited(Future.sync(a.run));
            })
        ]),
        const SizedBox(height: 24),
      ]));
}

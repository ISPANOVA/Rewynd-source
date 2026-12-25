import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart' show CancelToken;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:gal/gal.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../screens/auth.dart';
import '../screens/create.dart';
import '../screens/messages.dart';
import '../ui/kit.dart';
import '../ui/post_bits.dart';
import '../ui/theme.dart';
import 'api.dart';
import 'app_state.dart';
import 'models.dart';

Rect? _origin() {
  final s = MediaQuery.maybeSizeOf(navKey.currentContext!);
  return s == null ? null : Rect.fromCenter(center: Offset(s.width / 2, s.height - 60), width: 2, height: 2); // iPad needs a place for its share window
}

Future<void> shareText(String t) => SharePlus.instance.share(ShareParams(text: t, sharePositionOrigin: _origin()));
Future<void> shareFile(String path, {String? text}) => SharePlus.instance.share(ShareParams(files: [XFile(path, mimeType: 'video/mp4')], text: text, sharePositionOrigin: _origin()));

/// A window with a progress ring that can be cancelled.
Future<T?> withProgress<T>(String title, Future<T> Function(void Function(double) onP, CancelToken cancel) job, {String? sub, ValueNotifier<String>? say}) async {
  final p = ValueNotifier<double>(0), cancel = CancelToken();
  var open = true;
  unawaited(showDialog<void>(
      context: navKey.currentContext!,
      barrierDismissible: false,
      builder: (c) => PopScope(
          canPop: false,
          child: Dialog(
              child: Padding(
                  padding: const EdgeInsets.fromLTRB(24, 28, 24, 16),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    ValueListenableBuilder(
                        valueListenable: p,
                        builder: (_, v, _) => SizedBox.square(
                            dimension: 92,
                            child: Stack(fit: StackFit.expand, children: [
                              CircularProgressIndicator(value: v <= 0 ? null : v, strokeWidth: 6, color: C.a, backgroundColor: C.card3, strokeCap: StrokeCap.round),
                              Center(child: v <= 0 ? const Logo(size: 34) : Text('${(v * 100).round()}%', style: ts(18, w: 700))),
                            ]))),
                    const SizedBox(height: 18),
                    Text(title, textAlign: TextAlign.center, style: ts(16, w: 600)),
                    if (say != null) ValueListenableBuilder(valueListenable: say, builder: (_, t, _) => t.isEmpty ? const SizedBox.shrink() : Padding(padding: const EdgeInsets.only(top: 4), child: Text(t, textAlign: TextAlign.center, style: ts(13, c: C.mute)))),
                    if (sub != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(sub, textAlign: TextAlign.center, style: ts(13, c: C.mute))),
                    const SizedBox(height: 10),
                    TextButton(onPressed: () => cancel.cancel(), child: Text(L('إلغاء', 'Cancel'), style: ts(14, w: 600, c: C.text2))),
                  ]))))).then((_) => open = false));
  T? r;
  await attempt(() async => r = await job((v) => p.value = v.clamp(0, 1), cancel));
  if (open) navKey.currentState!.pop();
  return r;
}

Future<String> tmpFile(String name) async => '${(await getTemporaryDirectory()).path}/$name';

Future<bool> galleryOk() async {
  if (await Gal.hasPermission(toAlbum: true) || await Gal.requestPermission(toAlbum: true)) return true;
  toast(L('اسمح لـ Qumrh بالوصول إلى الصور من إعدادات الهاتف.', 'Allow Qumrh to use Photos in the phone’s settings.'), bad: true);
  return false;
}

Future<bool> putInGallery(String path) async {
  if (!await galleryOk()) return false;
  try {
    await Gal.putVideo(path, album: 'Qumrh');
    return true;
  } on GalException catch (e) {
    toast(e.type == GalExceptionType.notEnoughSpace ? L('لا توجد مساحة كافية على الهاتف.', 'Not enough space on the phone.') : L('تعذّر حفظ الفيديو.', 'The video could not be saved.'), bad: true);
    return false;
  }
}

Future<void> saveToGallery(String url, String name) async {
  if (kIsWeb) return;
  final path = await withProgress<String>(L('جاري تنزيل الفيديو…', 'Downloading the video…'), (on, c) async {
    final f = await tmpFile('qumrh-$name.mp4');
    await Api.download(url, f, onProgress: on, cancel: c);
    return f;
  });
  if (path == null) return;
  if (await putInGallery(path)) toast(L('حُفظ في ألبوم Qumrh', 'Saved to the Qumrh album'));
  unawaited(File(path).delete().then((_) {}, onError: (_) {}));
}

/// Where can a clip go: friends, other apps, Discord, the phone.
Future<void> shareSheet(Post p) async {
  final mine = p.user.id == app.me?.id, open = p.vis == 'public' || p.vis == 'unlisted';
  final text = '${p.title.isEmpty ? 'Qumrh' : p.title}\n${p.link}';
  Widget b(BuildContext c, IconData i, String t, Color col, FutureOr<void> Function() f) => SizedBox(
      width: 82,
      child: PressInk(
          borderRadius: BorderRadius.circular(16),
          onTap: () {
            Navigator.pop(c);
            unawaited(Future.sync(f));
          },
          child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Column(children: [
                Container(width: 54, height: 54, decoration: BoxDecoration(color: col, shape: BoxShape.circle), child: Icon(i, color: col.computeLuminance() > .45 ? Colors.black : Colors.white, size: 25)),
                const SizedBox(height: 7),
                Text(t, textAlign: TextAlign.center, maxLines: 2, style: ts(11.5, c: C.text2, h: 1.3)),
              ]))));
  await sheet<void>((c) => SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(12, 0, 12, 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(padding: const EdgeInsets.symmetric(horizontal: 8), child: Text(L('مشاركة', 'Share'), style: ts(18, w: 700))),
        if (!open) Padding(padding: const EdgeInsets.fromLTRB(8, 6, 8, 0), child: Text(L('هذا المقطع ليس للجميع، فقد لا يفتح الرابط عند غيرك.', 'This clip is not public, so the link may not open for others.'), style: ts(13, c: C.mute))),
        const SizedBox(height: 14),
        Wrap(children: [
          b(c, Icons.link_rounded, L('نسخ الرابط', 'Copy link'), C.card3, () => copy(p.link, L('تم نسخ الرابط', 'Link copied'))),
          b(c, Icons.send_rounded, L('رسالة لصديق', 'To a friend'), C.a, () async {
            if (needAccount()) await sendToFriend(p);
          }),
          b(c, Icons.ios_share_rounded, L('تطبيق آخر', 'Another app'), C.card3, () => shareText(text)),
          b(c, Icons.chat_rounded, 'WhatsApp', const Color(0xFF25D366), () => launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(text)}'), mode: LaunchMode.externalApplication)),
          b(c, Icons.forum_rounded, L('قناة Discord', 'Discord channel'), const Color(0xFF5865F2), () => toDiscord(p)),
          if (p.vis == 'public' && !mine) b(c, Icons.repeat_rounded, L('إعادة نشر', 'Repost'), C.card3, () => repost(p)),
          b(c, Icons.reply_rounded, L('رد بمقطع', 'Reply with a clip'), C.card3, () {
            if (needAccount()) unawaited(createStart(replyTo: p));
          }),
          if (mine && !kIsWeb)
            b(c, Icons.movie_rounded, L('الفيديو نفسه', 'The video itself'), C.card3, () async {
              final f = await withProgress<String>(L('جاري تجهيز الفيديو…', 'Getting the video ready…'), (on, k) async {
                final f = await tmpFile('qumrh-${p.id}.mp4');
                await Api.download(p.video, f, onProgress: on, cancel: k);
                return f;
              });
              if (f != null) await shareFile(f, text: p.title);
            }),
          if (mine && !kIsWeb) b(c, Icons.download_rounded, L('حفظ في الهاتف', 'Save to phone'), C.card3, () => saveToGallery(p.video, p.id)),
        ]),
      ])));
}

/// The Discord channels linked on the PC are kept with the account; a new one can be added here too.
Future<void> toDiscord(Post p) async {
  if (!needAccount()) return;
  List<J> hooks = [];
  if (!await attempt(() async => hooks = jList((await Api.get('/api/s/me/hooks'))['hooks']))) return;
  await menu([
    for (final h in hooks)
      Act(Icons.tag_rounded, '${h['name']}', () async {
        final ok = await Api.postOut('${h['url']}', {'content': '${p.title.isEmpty ? '' : '**${p.title.replaceAll('*', '')}**\n'}${p.link}', 'allowed_mentions': {'parse': <String>[]}});
        ok ? toast(L('أُرسل إلى ${h['name']}', 'Sent to ${h['name']}')) : toast(L('تعذّر الإرسال. ربما حُذفت القناة من Discord.', 'Could not send. The channel may have been removed in Discord.'), bad: true);
      }, sub: '${h['server'] ?? ''}'.isEmpty ? null : '${h['server']}'),
    Act(Icons.add_rounded, L('إضافة قناة', 'Add a channel'), () => addHook(hooks, then: () => toDiscord(p)), sub: L('برابط Webhook من إعدادات القناة', 'With a webhook link from the channel’s settings')),
  ], title: L('قنوات Discord', 'Discord channels'));
}

Future<void> addHook(List<J> hooks, {VoidCallback? then}) async {
  final u = await askText(L('رابط القناة', 'The channel’s link'), sub: L('في Discord: إعدادات القناة ← Integrations ← Webhooks ← New Webhook ← Copy Webhook URL.', 'In Discord: channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL.'), hint: 'https://discord.com/api/webhooks/…', max: 300, ltr: true, yes: L('إضافة', 'Add'), type: TextInputType.url);
  if (u == null) return;
  final n = await askText(L('اسم القناة', 'Channel name'), hint: 'clips', max: 80);
  if (n == null) return;
  await attempt(() async {
    final r = await Api.put('/api/s/me/hooks', {'hooks': [...hooks, {'name': n, 'url': u, 'server': ''}]});
    if (jList(r['hooks']).length <= hooks.length) {
      toast(L('رابط القناة غير صحيح.', 'That channel link is not right.'), bad: true);
    } else {
      toast(L('أُضيفت القناة', 'Channel added'));
      then?.call();
    }
  });
}

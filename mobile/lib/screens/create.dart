import 'dart:async';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../core/app_state.dart';
import '../core/edit.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import 'compose.dart';
import 'editor.dart';

/// The + button: where does the video come from?
Future<void> createStart({Post? replyTo}) async => menu([
      Act(Icons.content_cut_rounded, L('تعديل فيديو', 'Edit a video'), () async {
        final f = await ImagePicker().pickVideo(source: ImageSource.gallery);
        if (f != null) await openEditor([f.path], replyTo: replyTo);
      }, sub: L('قص، سرعة، نص، ألوان، موسيقى، وشكل طولي', 'Trim, speed, text, colours, music and a tall shape')),
      Act(Icons.bolt_rounded, L('مونتاج سريع', 'Quick montage'), () => _montage(replyTo), sub: L('اختر عدة مقاطع، ونأخذ آخر ثوانيها ونربطها بانتقالات', 'Pick a few clips; we take their last seconds and join them with transitions')),
      Act(Icons.publish_rounded, L('نشر فيديو كما هو', 'Post a video as it is'), () async {
        final f = await ImagePicker().pickVideo(source: ImageSource.gallery);
        if (f == null) return;
        await attempt(() async {
          final m = await Media.of(f.path), max = (app.me?.longClips ?? false) ? 185000 : 65000;
          if (m.ms > max) {
            toast(L('الفيديو أطول من 65 ثانية، فاختر الجزء الذي تريده.', 'The video is over 65 seconds, so pick the part you want.'));
            await openEditor([f.path], replyTo: replyTo);
          } else {
            await push<void>(ComposeScreen(project: Project()..parts = [Part(m)], replyTo: replyTo));
          }
        });
      }),
    ], title: replyTo == null ? L('مقطع جديد', 'New clip') : L('رد بمقطع على @${replyTo.user.handle}', 'Clip reply to @${replyTo.user.handle}'));

Future<void> openEditor(List<String> files, {Post? replyTo, String title = '', String game = ''}) async {
  Project? p;
  await attempt(() async => p = Project()..parts = [for (final f in files) Part(await Media.of(f))]);
  if (p != null) await push<void>(EditorScreen(project: p!, replyTo: replyTo, title: title, game: game));
}

/// In a game clip the moment is at the end, so each clip gives its last seconds.
Future<void> _montage(Post? replyTo) async {
  final l = await ImagePicker().pickMultiVideo(limit: 10);
  if (l.length < 2) {
    if (l.isNotEmpty) toast(L('اختر مقطعين على الأقل.', 'Pick at least two clips.'), bad: true);
    return;
  }
  Project? p;
  await attempt(() async {
    final ms = [for (final f in l) await Media.of(f.path)], each = (60000 ~/ ms.length).clamp(3000, 9000);
    p = Project()
      ..join = 'flash'
      ..parts = [for (final m in ms) Part(m, from: m.ms > each ? m.ms - each : 0)];
  });
  if (p != null) await push<void>(EditorScreen(project: p!, replyTo: replyTo, title: L('مونتاج', 'Montage')));
}

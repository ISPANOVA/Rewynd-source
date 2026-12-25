import 'dart:async';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../core/app_state.dart';
import '../core/drafts.dart';
import '../core/edit.dart';
import '../core/models.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'editor.dart';
import 'library.dart';

/// The + button: my clips, ready to post. A video from the phone is one button away.
Future<void> createStart({Post? replyTo}) => push<void>(NewClipScreen(replyTo: replyTo), full: true);

class NewClipScreen extends StatelessWidget {
  const NewClipScreen({super.key, this.replyTo});
  final Post? replyTo;

  Future<void> _video() async {
    final f = await ImagePicker().pickVideo(source: ImageSource.gallery);
    if (f != null) await postFile(f.path, replyTo: replyTo);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(
          leading: IconButton(tooltip: L('إغلاق', 'Close'), icon: const Icon(Icons.close_rounded), onPressed: () => Navigator.pop(context)),
          title: Text(replyTo == null ? L('منشور جديد', 'New post') : L('رد على @${iso(replyTo!.user.handle)}', 'Reply to @${replyTo!.user.handle}')),
          actions: [
            Padding(padding: const EdgeInsetsDirectional.only(end: 12), child: Center(child: Btn(L('فيديو من الهاتف', 'Phone video'), small: true, kind: 1, icon: Icons.photo_library_rounded, onTap: _video))),
          ]),
      body: SafeArea(top: false, child: MyClips(head: Text(L('اختر مقطعًا', 'Pick a clip'), style: ts(18, w: 700)), onPick: (c) => postClip(c, replyTo: replyTo))));
}

/// A draft picked up again where it was left.
Future<void> openDraft(Draft d) async {
  Project? p;
  await attempt(() async => p = await drafts.open(d.id));
  if (p != null) await push<void>(EditorScreen(project: p!, draft: d.id));
}

Future<void> openEditor(List<String> files, {Post? replyTo, String title = '', String game = ''}) async {
  Project? p;
  await attempt(() async => p = Project()..parts = [for (final f in files) Part(await Media.of(f))]);
  if (p != null) await push<void>(EditorScreen(project: p!, replyTo: replyTo, title: title, game: game));
}

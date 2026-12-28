import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/outbox.dart';
import '../screens/post_screen.dart';
import 'kit.dart';
import 'theme.dart';

/// The clip on its way, just above the bar at the bottom: how far it is, then "watch it", or what went wrong and a way to try again.
class OutBar extends StatelessWidget {
  const OutBar({super.key});

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: outbox,
      builder: (context, _) => AnimatedSize(
          duration: const Duration(milliseconds: 260),
          curve: Curves.easeOutCubic,
          alignment: Alignment.bottomCenter,
          child: outbox.list.isEmpty ? const SizedBox(width: double.infinity) : Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: Column(mainAxisSize: MainAxisSize.min, children: [for (final x in outbox.list.take(3)) _Row(x, key: ValueKey(x.id))]))));
}

class _Row extends StatelessWidget {
  const _Row(this.x, {super.key});
  final Out x;
  @override
  Widget build(BuildContext context) {
    final s = x.state, p = x.progress, pic = outbox.picOf(x);
    final (t, sub) = switch (s) {
      Sending.up => (p >= .995 ? L('لحظات ويُنشر…', 'Almost there…') : L('جاري النشر ${(p * 100).round()}%', 'Posting ${(p * 100).round()}%'), L('يكتمل حتى لو خرجت من التطبيق', 'It finishes even if you leave the app')),
      Sending.done => (x.later ? L('جُدول مقطعك', 'Your clip is scheduled') : L('نُشر مقطعك!', 'Your clip is up!'), x.title),
      Sending.fail => (L('لم يُنشر المقطع', 'Your clip was not posted'), friendly(ApiError(x.err, x.err == 'offline' ? 0 : 400))),
    };
    return Padding(
        padding: const EdgeInsets.fromLTRB(10, 6, 10, 2),
        child: Material(
            color: C.card2,
            borderRadius: BorderRadius.circular(14),
            clipBehavior: Clip.antiAlias,
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(8, 7, 4, 7),
                  child: Row(children: [
                    ClipRRect(borderRadius: BorderRadius.circular(8), child: SizedBox(width: 52, height: 38, child: Image.file(pic, fit: BoxFit.cover, cacheWidth: 160, errorBuilder: (_, _, _) => ColoredBox(color: C.card3, child: Icon(Icons.movie_rounded, size: 18, color: C.mute))))),
                    const SizedBox(width: 11),
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(t, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(13.5, w: 700, c: s == Sending.fail ? C.bad : C.text)),
                      if (sub.isNotEmpty) Text(sub, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(11.5, c: C.mute)),
                    ])),
                    if (s == Sending.done && !x.later)
                      Btn(L('شاهده', 'Watch'), small: true, onTap: () {
                        final id = x.post;
                        unawaited(outbox.remove(x));
                        unawaited(push<void>(PostScreen(id: id)));
                      }),
                    if (s == Sending.fail) Btn(L('مرة أخرى', 'Try again'), small: true, onTap: () => outbox.again(x)),
                    RoundBtn(Icons.close_rounded, size: 40, color: C.mute, tip: s == Sending.up ? L('إلغاء النشر', 'Cancel') : L('إخفاء', 'Hide'), onTap: () async {
                      if (s != Sending.done && !await ask(L('إلغاء نشر هذا المقطع؟', 'Cancel this post?'), yes: L('إلغاء النشر', 'Cancel it'), danger: true)) return;
                      await outbox.remove(x);
                    }),
                  ])),
              if (s == Sending.up) LinearProgressIndicator(minHeight: 3, value: p <= 0 ? null : p, color: C.a, backgroundColor: C.card3),
            ])));
  }
}

import 'dart:async';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../screens/auth.dart' show needAccount;
import '../screens/post_screen.dart';
import '../screens/profile.dart';
import '../screens/lists.dart';
import '../screens/settings.dart' show useInvite;
import 'kit.dart';
import 'theme.dart';

/// Opens an address: our own clips and profiles inside the app, everything else in the browser.
Future<void> openUrl(String url) async {
  final u = Uri.tryParse(url);
  if (u == null) return;
  if (!openInside(u)) await launchUrl(u, mode: LaunchMode.externalApplication);
}

bool openInside(Uri u) {
  if (u.scheme == 'qumrh' || u.host == Uri.parse(kBase).host || u.host == 'qumrh.com' || u.host == 'www.qumrh.com') {
    final s = [if (u.scheme == 'qumrh' && u.host.isNotEmpty && !u.host.contains('.')) u.host, ...u.pathSegments].where((x) => x.isNotEmpty).toList();
    if (s.isEmpty) return false;
    if (s[0] == 'p' && s.length > 1) {
      push<void>(PostScreen(id: s[1]));
      return true;
    }
    if (s[0] == 'u' && s.length > 1) {
      push<void>(ProfileScreen(handle: s[1]));
      return true;
    }
    if (s[0] == 'i' && s.length > 1 && RegExp(r'^[A-Za-z0-9]{4,12}$').hasMatch(s[1])) {
      // a friend's invite: kept until there is an account to use it with
      unawaited(app.prefs.setString('invite', s[1].toUpperCase()));
      if (needAccount()) unawaited(useInvite());
      return true;
    }
    if (s[0].startsWith('@')) {
      push<void>(ProfileScreen(handle: s[0].substring(1)));
      return true;
    }
    if (s[0] == 't' && s.length > 1 && u.queryParameters['k'] == null) {
      push<void>(TagScreen(tag: s[1]));
      return true;
    }
  }
  return false;
}

/// Text with working #hashtags, @players, links and times (0:12 jumps the clip there).
class Rich extends StatefulWidget {
  const Rich(this.text, {super.key, this.style, this.maxLines, this.onTime, this.lead});
  final String text;
  final TextStyle? style;
  final int? maxLines;
  final void Function(int seconds)? onTime;
  final InlineSpan? lead;
  @override
  State<Rich> createState() => _RichState();
}

class _RichState extends State<Rich> {
  final List<TapGestureRecognizer> _r = [];
  static final _re = RegExp(r'(https?://[^\s]+)|(#[\p{L}\p{N}_]{2,30})|(@[\p{L}\p{N}_.]{1,30})|((?<![\d:])(?:\d{1,2}:)?\d{1,2}:[0-5]\d(?![\d:]))', unicode: true);

  void _clear() {
    for (final x in _r) {
      x.dispose();
    }
    _r.clear();
  }

  @override
  void dispose() {
    _clear();
    super.dispose();
  }

  InlineSpan _link(String t, VoidCallback f, TextStyle st) {
    final g = TapGestureRecognizer()..onTap = f;
    _r.add(g);
    return TextSpan(text: '\u2068$t\u2069', recognizer: g, style: st.copyWith(color: (st.color ?? C.text).computeLuminance() > .75 ? C.sun : C.ink, fontWeight: FontWeight.w600, fontVariations: const [FontVariation('wght', 600)]));
  }

  @override
  Widget build(BuildContext context) {
    _clear();
    final st = widget.style ?? ts(14, h: 1.5), out = <InlineSpan>[?widget.lead];
    var at = 0;
    for (final m in _re.allMatches(widget.text)) {
      if (m.start > at) out.add(TextSpan(text: widget.text.substring(at, m.start)));
      final t = m[0]!;
      if (m[1] != null) {
        out.add(_link(t.replaceFirst(RegExp(r'^https?://(www\.)?'), ''), () => openUrl(t), st));
      } else if (m[2] != null) {
        out.add(_link(t, () => push<void>(TagScreen(tag: t.substring(1))), st));
      } else if (m[3] != null) {
        out.add(_link(t, () => push<void>(ProfileScreen(handle: t.substring(1).replaceFirst(RegExp(r'\.+$'), ''))), st));
      } else if (widget.onTime != null) {
        final p = t.split(':').map(int.parse).toList();
        out.add(_link(t, () => widget.onTime!(p.fold(0, (a, b) => a * 60 + b)), st));
      } else {
        out.add(TextSpan(text: t));
      }
      at = m.end;
    }
    if (at < widget.text.length) out.add(TextSpan(text: widget.text.substring(at)));
    final rtl = RegExp(r'[\u0590-\u08FF]').hasMatch(widget.text) || (app.ar && !RegExp('[A-Za-z]').hasMatch(widget.text));
    return Text.rich(TextSpan(children: out, style: st),
        maxLines: widget.maxLines, overflow: widget.maxLines == null ? null : TextOverflow.ellipsis, textDirection: rtl ? TextDirection.rtl : TextDirection.ltr, textAlign: app.ar ? TextAlign.right : TextAlign.left);
  }
}

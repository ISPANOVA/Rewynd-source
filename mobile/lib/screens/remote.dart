import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/live.dart';
import '../core/mine.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';

/// The phone as a remote for the PC: put it beside the keyboard, press the big button, and the last moments are saved over there.
class RemoteScreen extends StatefulWidget {
  const RemoteScreen({super.key});
  @override
  State<RemoteScreen> createState() => _RemoteScreenState();
}

class _RemoteScreenState extends State<RemoteScreen> with TickerProviderStateMixin {
  late final _spin = AnimationController(vsync: this, duration: const Duration(milliseconds: 900));
  Timer? _poll, _sec;
  J? _r;
  String _cmd = '', _act = '', _said = '';
  bool _bad = false, _busy = false, _old = false;
  final DateTime _since = DateTime.now();
  int _len = app.prefs.getInt('remoteLen') ?? 60, _skew = 0;
  Timer? _quiet;

  String get _pc => mine.pc.isNotEmpty ? mine.pc : '${_r?['id'] ?? (live.pcs.length == 1 ? live.pcs.keys.first : '')}';

  /// What the PC said last over the open line; an older Qumrh there answers the slower way.
  J? get _now => live.pcs[_pc];
  J get _st => _now != null && _now!.isNotEmpty ? _now! : Map<String, dynamic>.from(_r?['st'] as Map? ?? {});
  bool get _on => _now != null || _r?['online'] == true;
  bool get _replay => (_st['on'] as num? ?? 0) == 1;
  int get _rec => (_st['rec'] as num? ?? 0).toInt();

  @override
  void initState() {
    super.initState();
    unawaited(WakelockPlus.enable().then((_) {}, onError: (_) {}));
    live.addListener(_line);
    _h = live.heard.stream.listen(_heard);
    if (_now != null) live.say({'t': 'look', 'pc': _pc});
    unawaited(_look());
    _poll = Timer.periodic(const Duration(milliseconds: 1500), (_) {
      if (_now == null || (_cmd.isNotEmpty && !_over)) unawaited(_look());
    });
    _sec = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && _rec > 0) setState(() {});
    });
  }

  StreamSubscription<J>? _h;
  bool _over = false; // the order went over the open line
  Timer? _late;

  void _line() {
    if (mounted) setState(() {});
  }

  void _heard(J m) {
    if (!mounted || !_over || m['id'] != _cmd) return;
    if (m['t'] == 'got') {
      setState(() {
        if (_act == 'save') _say(L('حُفظت اللحظة، وجاري تجهيز المقطع…', 'Got it. Putting the clip together…'), keep: true);
      });
      _wait(120);
    } else if (m['t'] == 'done') {
      _late?.cancel();
      setState(() => _finish(m['ok'] == true, '${m['err'] ?? ''}'));
    }
  }

  void _wait(int s) {
    _late?.cancel();
    _late = Timer(Duration(seconds: s), () {
      if (mounted && _cmd.isNotEmpty) setState(() => _finish(false, 'late'));
    });
  }

  @override
  void dispose() {
    live.removeListener(_line);
    unawaited(_h?.cancel());
    _late?.cancel();
    _poll?.cancel();
    _sec?.cancel();
    _quiet?.cancel();
    _spin.dispose();
    unawaited(WakelockPlus.disable().then((_) {}, onError: (_) {}));
    super.dispose();
  }

  Future<void> _look() async {
    if (_busy || app.paused) return;
    _busy = true;
    try {
      final r = await Api.get('/api/s/pc/remote', query: {if (mine.pc.isNotEmpty) 'pc': mine.pc, if (_cmd.isNotEmpty) 'cmd': _cmd});
      if (!mounted) return;
      final c = r['cmd'];
      setState(() {
        _r = r;
        _skew = DateTime.now().millisecondsSinceEpoch - ((r['now'] as num?) ?? 0).toInt();
        if (_over) return;
        // the PC is there but never answers this page: its Qumrh is older than the remote
        _old = !_on && mine.online && DateTime.now().difference(_since).inSeconds > 45;
        if (c is Map && _cmd.isNotEmpty) {
          switch (c['state']) {
            case 'work':
              if (_act == 'save') _say(L('حُفظت اللحظة، وجاري تجهيز المقطع…', 'Got it. Putting the clip together…'), keep: true);
            case 'done':
              _finish(true, '');
            case 'fail':
              _finish(false, '${c['err']}');
            case 'late':
              _finish(false, 'late');
          }
        }
      });
    } catch (_) {
    } finally {
      _busy = false;
    }
  }

  void _say(String t, {bool bad = false, bool keep = false}) {
    _said = t;
    _bad = bad;
    _quiet?.cancel();
    if (!keep) {
      _quiet = Timer(const Duration(seconds: 5), () {
        if (mounted) setState(() => _said = '');
      });
    }
  }

  void _finish(bool ok, String err) {
    final a = _act;
    _cmd = _act = '';
    app.bump();
    if (ok) {
      if (a == 'save' || a == 'stop') unawaited(Future<void>.delayed(const Duration(seconds: 3), () => mine.load(cloudToo: false)));
      _say(switch (a) {
        'save' => L('حُفظ المقطع على الكمبيوتر', 'The clip is saved on your PC'),
        'shot' => L('حُفظت لقطة الشاشة', 'Screenshot saved'),
        'rec' => L('بدأ التسجيل', 'Recording'),
        'stop' => L('حُفظ التسجيل', 'The recording is saved'),
        'on' => L('الحفظ الفوري يعمل', 'Instant replay is on'),
        _ => L('توقف الحفظ الفوري', 'Instant replay is off')
      });
    } else {
      _say(
          switch (err) {
            'off' => L('التحكم من الهاتف متوقف في إعدادات البرنامج على الكمبيوتر.', 'Control from the phone is off in the PC app’s settings.'),
            'late' => L('لم يصل الأمر إلى الكمبيوتر. تأكد أن Qumrh مفتوح عليه.', 'The PC did not get it. Check that Qumrh is open there.'),
            'none' when a == 'save' => _replay ? L('لا جديد منذ آخر مقطع.', 'Nothing new since the last clip.') : L('الحفظ الفوري متوقف، فلا يوجد ما يُحفظ. شغّله أولًا.', 'Instant replay is off, so there is nothing to save. Turn it on first.'),
            _ => L('لم ينجح ذلك على الكمبيوتر.', 'That didn’t work on the PC.')
          },
          bad: true);
    }
  }

  Future<void> _do(String act, [int sec = 0]) async {
    if (_cmd.isNotEmpty || !_on) return;
    app.bump();
    final id = Live.id(), over = _now != null && live.say({'t': 'cmd', 'id': id, 'pc': _pc, 'act': act, 'sec': sec});
    setState(() {
      _act = act;
      _over = over;
      _cmd = over ? id : '…';
      if (!over) _say(L('جاري الإرسال…', 'Sending…'), keep: true);
    });
    if (act == 'save' && !app.calm) unawaited(_spin.forward(from: 0));
    if (over) return _wait(8);
    try {
      final r = await Api.post('/api/s/pc/cmd', {'pc': _pc, 'act': act, 'sec': sec});
      if (mounted) setState(() => _cmd = '${r['id']}');
    } catch (e) {
      if (mounted) {
        setState(() {
          _cmd = _act = '';
          _say(friendly(e), bad: true);
        });
      }
    }
  }

  String _name(int s) => s < 60 ? L('$s ثانية', '$s s') : s == 60 ? L('دقيقة', '1 min') : s == 120 ? L('دقيقتان', '2 min') : L(s ~/ 60 <= 10 ? '${s ~/ 60} دقائق' : '${s ~/ 60} دقيقة', '${s ~/ 60} min');

  @override
  Widget build(BuildContext context) {
    final buf = (_st['buf'] as num? ?? 600).toInt(), pcLens = [for (final x in (_st['len'] as List? ?? [])) (x as num).toInt()];
    final lens = ({15, 30, 60, ...pcLens}.where((x) => x <= buf).toList()..sort()).take(7).toList();
    if (_on && !lens.contains(_len)) _len = lens.contains(60) ? 60 : lens.last;
    final game = '${_st['game'] ?? ''}', busy = _cmd.isNotEmpty, can = _on && !busy;
    final secs = _rec > 0 ? math.max(0, (DateTime.now().millisecondsSinceEpoch - _skew - _rec) ~/ 1000) : 0;
    return Scaffold(
        appBar: AppBar(title: Text(L('التحكم بالكمبيوتر', 'PC remote'))),
        body: SafeArea(
            child: LayoutBuilder(
                builder: (context, box) => SingleChildScrollView(
                    child: ConstrainedBox(
                        constraints: BoxConstraints(minHeight: box.maxHeight),
                        child: Padding(
                            padding: const EdgeInsets.fromLTRB(16, 4, 16, 18),
                            child: Column(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                              // which PC, and what it is doing
                              Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                                  decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                                  child: Row(children: [
                                    Icon(Icons.computer_rounded, color: _on ? C.a : C.mute, size: 24),
                                    const SizedBox(width: 12),
                                    Expanded(
                                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                      Text(iso('${_r?['name'] ?? mine.current?['name'] ?? L('كمبيوترك', 'Your PC')}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(14.5, w: 700)),
                                      Row(children: [
                                        Container(width: 7, height: 7, decoration: BoxDecoration(shape: BoxShape.circle, color: _on ? C.ok : C.mute)),
                                        const SizedBox(width: 6),
                                        Expanded(
                                            child: Text(
                                                _on
                                                    ? game.isNotEmpty
                                                        ? L('تلعب ${iso(game)}', 'Playing $game')
                                                        : L('جاهز', 'Ready')
                                                    : _old
                                                        ? L('حدّث Qumrh على الكمبيوتر إلى 1.4.11 أو أحدث.', 'Update Qumrh on the PC to 1.4.11 or newer.')
                                                        : L('جاري الوصول إلى الكمبيوتر… تأكد أن Qumrh مفتوح عليه', 'Reaching your PC… make sure Qumrh is open there'),
                                                style: ts(12.5, c: C.mute)))
                                      ]),
                                    ])),
                                    if (!_on && !_old) const Rewinding(size: 24),
                                  ])),
                              // the button
                              Padding(
                                  padding: const EdgeInsets.symmetric(vertical: 22),
                                  child: Column(children: [
                                    Semantics(
                                        button: true,
                                        label: L('احفظ آخر ${_name(_len)}', 'Save the last ${_name(_len)}'),
                                        child: Press(
                                            scale: .93,
                                            on: can,
                                            child: GestureDetector(
                                                onTap: () => _do('save', _len),
                                                child: AnimatedOpacity(
                                                    duration: const Duration(milliseconds: 250),
                                                    opacity: _on ? 1 : .35,
                                                    child: AnimatedBuilder(
                                                        animation: _spin,
                                                        builder: (_, _) => SizedBox.square(
                                                            dimension: math.min(236, box.maxWidth * .62),
                                                            child: CustomPaint(painter: _DialPainter(Curves.easeInOutCubic.transform(_spin.value), busy && _act == 'save')))))))),
                                    const SizedBox(height: 16),
                                    Text(L('احفظ آخر ${_name(_len)}', 'Save the last ${_name(_len)}'), style: ts(20, w: 700)),
                                    SizedBox(
                                        height: 44,
                                        child: Center(
                                            child: AnimatedSwitcher(
                                                duration: const Duration(milliseconds: 200),
                                                child: Text(_said.isNotEmpty ? _said : (_on && !_replay ? L('الحفظ الفوري متوقف', 'Instant replay is off') : ''),
                                                    key: ValueKey('$_said$_replay'), textAlign: TextAlign.center, style: ts(13.5, w: 500, c: _bad && _said.isNotEmpty ? C.bad : C.text2))))),
                                    if (_on)
                                      Wrap(alignment: WrapAlignment.center, spacing: 8, runSpacing: 8, children: [
                                        for (final s in lens)
                                          Tap(
                                              onTap: () {
                                                app.tick();
                                                setState(() => _len = s);
                                                unawaited(app.prefs.setInt('remoteLen', s));
                                              },
                                              child: AnimatedContainer(
                                                  duration: const Duration(milliseconds: 160),
                                                  padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 9),
                                                  decoration: BoxDecoration(color: s == _len ? Colors.white : C.card2, borderRadius: BorderRadius.circular(20)),
                                                  child: Text(_name(s), style: ts(13, w: 600, c: s == _len ? Colors.black : C.text2))))
                                      ]),
                                  ])),
                              // the rest
                              Column(children: [
                                Row(children: [
                                  Expanded(
                                      child: Btn(_rec > 0 ? L('إيقاف · ${clock(secs)}', 'Stop · ${clock(secs)}') : L('تسجيل', 'Record'),
                                          wide: true, kind: _rec > 0 ? 3 : 1, busy: busy && (_act == 'rec' || _act == 'stop'), icon: _rec > 0 ? Icons.stop_rounded : Icons.fiber_manual_record_rounded, onTap: can ? () => _do(_rec > 0 ? 'stop' : 'rec') : null)),
                                  const SizedBox(width: 10),
                                  Expanded(child: Btn(L('لقطة شاشة', 'Screenshot'), wide: true, kind: 1, busy: busy && _act == 'shot', icon: Icons.photo_camera_rounded, onTap: can ? () => _do('shot') : null)),
                                ]),
                                const SizedBox(height: 10),
                                Container(
                                    decoration: BoxDecoration(color: C.card, borderRadius: BorderRadius.circular(16)),
                                    clipBehavior: Clip.antiAlias,
                                    child: Material(type: MaterialType.transparency, child: Tile(Icons.history_rounded, L('الحفظ الفوري', 'Instant replay'), sub: L('يحتفظ بآخر لحظات لعبك', 'Keeps your last moments ready'), trailing: Switch(value: _replay, onChanged: can ? (v) => _do(v ? 'on' : 'off') : null)))),
                              ]),
                            ])))))));
  }
}

/// The mark itself is the button; pressed, its dial winds back once.
class _DialPainter extends CustomPainter {
  _DialPainter(this.t, this.busy);
  final double t;
  final bool busy;
  @override
  void paint(Canvas c, Size s) {
    final o = s.center(Offset.zero), r = s.width / 2;
    for (var i = 0; i < 60; i++) {
      final a = i * math.pi / 30 - t * math.pi * 2, big = i % 5 == 0, d = Offset(math.sin(a), -math.cos(a));
      c.drawLine(o + d * (r * (big ? .9 : .93)), o + d * r, Paint()..color = (big ? C.a : const Color(0xFF55565C)).withValues(alpha: big ? .9 : .8)..strokeWidth = big ? 2.4 : 1.6..strokeCap = StrokeCap.round);
    }
    const k = .78;
    final m = r * k;
    final body = Path()
      ..moveTo(o.dx + m, o.dy)
      ..lineTo(o.dx + m, o.dy + m)
      ..lineTo(o.dx, o.dy + m)
      ..arcToPoint(Offset(o.dx + m, o.dy), radius: Radius.circular(m), largeArc: true)
      ..close();
    c.drawPath(body, Paint()..shader = LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFFFDD7A), C.a, Color(0xFFF0B224)]).createShader(Rect.fromCircle(center: o, radius: m)));
    final u = m / 104, dx = -math.sin(t * math.pi) * 12 * u;
    for (final x in const [-52.0, -2.0]) {
      final p = Path()
        ..moveTo(o.dx + x * u + dx, o.dy)
        ..lineTo(o.dx + (x + 50) * u + dx, o.dy - 33 * u)
        ..lineTo(o.dx + (x + 50) * u + dx, o.dy + 33 * u)
        ..close();
      c.drawPath(p, Paint()..color = C.onA);
    }
    if (busy) c.drawCircle(o, r * .84, Paint()..style = PaintingStyle.stroke..strokeWidth = 2..color = C.a.withValues(alpha: .35));
  }

  @override
  bool shouldRepaint(_DialPainter o) => o.t != t || o.busy != busy;
}

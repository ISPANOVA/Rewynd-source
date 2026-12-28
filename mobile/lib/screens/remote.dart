import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/glow.dart';
import '../core/live.dart';
import '../core/mine.dart';
import '../ui/bar.dart' show paintMark;
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'auth.dart';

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
    _eye = Timer.periodic(const Duration(seconds: 12), (_) => _lookAt());
    unawaited(WakelockPlus.enable().then((_) {}, onError: (_) {}));
    live.addListener(_line);
    _h = live.heard.stream.listen(_heard);
    _lookAt();
    unawaited(_look());
    _poll = Timer.periodic(const Duration(milliseconds: 1500), (_) {
      if (_now == null || (_cmd.isNotEmpty && !_over)) unawaited(_look());
    });
    _sec = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && (_rec > 0 || _held >= 0)) setState(() {});
    });
  }

  StreamSubscription<J>? _h;
  bool _over = false; // the order went over the open line
  Timer? _late;

  void _line() {
    if (_now != null && !_seen) _lookAt();
    if (mounted) setState(() {});
  }

  // ---- what the PC is doing, live: how many seconds it holds, and a very small picture of the game (blurred, for the background) ----
  Timer? _eye;
  bool _seen = false;
  Glow? _pic;
  int _heldS = -1;
  DateTime _heldAt = DateTime.now();

  /// Seconds that would be saved if the button was pressed now; -1 = an older Qumrh on the PC, which does not say.
  int get _held {
    if (_heldS < 0 || !_on || !_replay) return -1;
    return math.min((_st['buf'] as num? ?? 600).toInt(), _heldS + DateTime.now().difference(_heldAt).inSeconds);
  }

  void _lookAt() {
    if (_now == null || app.paused) return;
    _seen = live.say({'t': 'look', 'pc': _pc, 'pic': 1});
  }

  void _saw(J m) {
    if (m['pc'] != _pc) return;
    if (m['t'] == 'pic') {
      try {
        unawaited(Glow.bytes(base64Decode('${m['d']}')).then((g) {
          if (mounted && g != null) setState(() => _pic = g);
        }));
      } catch (_) {}
      return;
    }
    try {
      final h = (jsonDecode('${m['st']}') as Map)['held'];
      _heldS = h is num ? h.toInt() : -1;
      _heldAt = DateTime.now();
    } catch (_) {}
  }

  void _heard(J m) {
    if (m['t'] == 'pic' || m['t'] == 'st') return _saw(m);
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
    _eye?.cancel();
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
      _say(pcSaid(err, save: a == 'save', replay: _replay),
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
  String _short(int s) => s < 60 ? L('$s ث', '${s}s') : L('${s ~/ 60} د', '${s ~/ 60}m');

  /// Behind everything: the game as it is now; before the first picture comes, the last clip of that game.
  Widget _back(String game) {
    final last = _pic != null ? '' : (mine.pcClips.where((c) => c.pic.isNotEmpty && (game.isEmpty || c.game == game)).firstOrNull ?? mine.pcClips.where((c) => c.pic.isNotEmpty).firstOrNull)?.pic ?? '';
    return Stack(fit: StackFit.expand, children: [
      const ColoredBox(color: Color(0xFF0C0D10)),
      AnimatedOpacity(opacity: _on ? .85 : .3, duration: const Duration(milliseconds: 500), child: GlowBack(url: last, glow: _pic)),
      const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [0, .3, .6, 1], colors: [Color(0x8C000000), Color(0x40000000), Color(0x59000000), Color(0xCC000000)]))),
      const DecoratedBox(decoration: BoxDecoration(gradient: RadialGradient(center: Alignment(0, -.12), radius: .75, colors: [Color(0x73000000), Color(0x00000000)]))),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final buf = (_st['buf'] as num? ?? 600).toInt(), pcLens = [for (final x in (_st['len'] as List? ?? [])) (x as num).toInt()];
    final lens = ({15, 30, 60, ...pcLens}.where((x) => x <= buf).toList()..sort()).take(7).toList();
    if (_on && !lens.contains(_len)) _len = lens.contains(60) ? 60 : lens.last;
    final game = '${_st['game'] ?? ''}', busy = _cmd.isNotEmpty, can = _on && !busy;
    final secs = _rec > 0 ? math.max(0, (DateTime.now().millisecondsSinceEpoch - _skew - _rec) ~/ 1000) : 0;
    final held = _held, full = held >= _len, frac = !_on || !_replay ? 0.0 : held < 0 ? 1.0 : (held / _len).clamp(0.0, 1.0);
    final under = _said.isNotEmpty
        ? _said
        : !_on
            ? ''
            : !_replay
                ? L('الحفظ الفوري متوقف', 'Instant replay is off')
                : held < 0
                    ? ''
                    : full
                        ? L('محفوظة كاملة وجاهزة', 'All of it is ready')
                        : L('في الذاكرة الآن ${iso(clock(held))}', '${clock(held)} in memory now');
    Widget glass(Widget w, {double r = 20}) => ClipRRect(borderRadius: BorderRadius.circular(r), child: Material(color: Colors.white.withValues(alpha: .13), child: w));
    Widget act(IconData i, String t, String a, VoidCallback f, {Color c = Colors.white, Color? bg}) => Expanded(
        child: Opacity(
            opacity: can || (busy && _act == a) ? 1 : .45,
            child: Tap(
                onTap: can ? f : null,
                label: t,
                child: Container(
                    height: 60,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: bg ?? Colors.white.withValues(alpha: .13), borderRadius: BorderRadius.circular(20)),
                    child: busy && _act == a
                        ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white))
                        : Row(mainAxisSize: MainAxisSize.min, children: [Icon(i, size: 21, color: c), const SizedBox(width: 9), Flexible(child: Text(t, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(15, w: 700, c: Colors.white)))])))));
    return AnnotatedRegion(
        value: bars(true),
        child: Scaffold(
            backgroundColor: const Color(0xFF0C0D10),
            body: Stack(children: [
              Positioned.fill(child: RepaintBoundary(child: _back(game))),
              SafeArea(
                  child: LayoutBuilder(
                      builder: (context, box) => SingleChildScrollView(
                          child: ConstrainedBox(
                              constraints: BoxConstraints(minHeight: box.maxHeight),
                              child: Padding(
                                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                                  child: Column(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                                    // which PC, and what is played on it
                                    Column(children: [
                                      SizedBox(
                                          height: 56,
                                          child: Row(children: [
                                            const SizedBox(width: 40, child: BackButton(color: Colors.white)),
                                            Expanded(
                                                child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                                              Text(iso('${_r?['name'] ?? mine.current?['name'] ?? L('كمبيوترك', 'Your PC')}'), maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(15, w: 700, c: Colors.white)),
                                              const SizedBox(height: 2),
                                              Row(mainAxisSize: MainAxisSize.min, children: [
                                                if (!_on && !_old) const Rewinding(size: 14) else Container(width: 8, height: 8, decoration: BoxDecoration(shape: BoxShape.circle, color: _on ? const Color(0xFF4ADE80) : Colors.white38)),
                                                const SizedBox(width: 6),
                                                Text(_on ? (game.isNotEmpty ? L('متصل · يلعب الآن', 'Online · playing') : L('متصل', 'Online')) : _old ? L('إصدار قديم', 'Old version') : L('جاري الوصول…', 'Reaching it…'), style: ts(12.5, w: 500, c: Colors.white70)),
                                              ]),
                                            ])),
                                            const SizedBox(width: 40),
                                          ])),
                                      Padding(
                                          padding: const EdgeInsets.fromLTRB(8, 14, 8, 0),
                                          child: Text(
                                              _on
                                                  ? game.isNotEmpty
                                                      ? iso(game)
                                                      : L('جاهز', 'Ready')
                                                  : _old
                                                      ? L('حدّث Qumrh على الكمبيوتر إلى 1.4.11 أو أحدث.', 'Update Qumrh on the PC to 1.4.11 or newer.')
                                                      : L('تأكد أن Qumrh مفتوح على الكمبيوتر', 'Make sure Qumrh is open on the PC'),
                                              textAlign: TextAlign.center,
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis,
                                              style: ts(_on ? 29 : 15, w: _on ? 800 : 500, c: _on ? Colors.white : Colors.white70, h: 1.3))),
                                    ]),
                                    // the button, with what is in memory around it
                                    Padding(
                                        padding: const EdgeInsets.symmetric(vertical: 16),
                                        child: Column(children: [
                                          Semantics(
                                              button: true,
                                              label: L('احفظ آخر ${_name(_len)}', 'Save the last ${_name(_len)}'),
                                              child: Press(
                                                  scale: .93,
                                                  on: can,
                                                  child: GestureDetector(
                                                      behavior: HitTestBehavior.opaque,
                                                      onTap: () => _do('save', _len),
                                                      child: AnimatedOpacity(
                                                          duration: const Duration(milliseconds: 250),
                                                          opacity: _on ? 1 : .4,
                                                          child: TweenAnimationBuilder<double>(
                                                              tween: Tween(end: frac),
                                                              duration: const Duration(milliseconds: 700),
                                                              curve: Curves.easeOutCubic,
                                                              builder: (_, f, _) => AnimatedBuilder(
                                                                  animation: _spin,
                                                                  builder: (_, _) => SizedBox.square(
                                                                      dimension: math.min(math.min(282, box.maxWidth * .74), box.maxHeight * .4),
                                                                      child: CustomPaint(painter: _DialPainter(Curves.easeInOutCubic.transform(_spin.value), f, busy && _act == 'save'))))))))),
                                          const SizedBox(height: 14),
                                          Text(L('احفظ آخر ${_name(_len)}', 'Save the last ${_name(_len)}'), style: ts(23, w: 800, c: Colors.white)),
                                          SizedBox(
                                              height: 40,
                                              child: Center(
                                                  child: Text(under, textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(13.5, w: 500, c: _bad && _said.isNotEmpty ? const Color(0xFFFF8A8F) : Colors.white70).copyWith(fontFeatures: const [FontFeature.tabularFigures()])))),
                                          if (_on)
                                            Container(
                                                padding: const EdgeInsets.all(4),
                                                decoration: BoxDecoration(color: const Color(0x66000000), borderRadius: BorderRadius.circular(26)),
                                                child: SingleChildScrollView(
                                                    scrollDirection: Axis.horizontal,
                                                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                                                      for (final s in lens)
                                                        Tap(
                                                            label: _name(s),
                                                            onTap: () {
                                                              app.tick();
                                                              setState(() => _len = s);
                                                              unawaited(app.prefs.setInt('remoteLen', s));
                                                            },
                                                            child: AnimatedContainer(
                                                                duration: const Duration(milliseconds: 180),
                                                                constraints: const BoxConstraints(minWidth: 62),
                                                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                                                                decoration: BoxDecoration(color: s == _len ? Colors.white : Colors.transparent, borderRadius: BorderRadius.circular(22)),
                                                                child: Text(_short(s), textAlign: TextAlign.center, style: ts(14, w: 700, c: s == _len ? Colors.black : Colors.white, h: 1.25))))
                                                    ]))),
                                        ])),
                                    // the rest
                                    Column(children: [
                                      Row(children: [
                                        act(_rec > 0 ? Icons.stop_rounded : Icons.fiber_manual_record_rounded, _rec > 0 ? L('إيقاف · ${clock(secs)}', 'Stop · ${clock(secs)}') : L('تسجيل', 'Record'), _rec > 0 ? 'stop' : 'rec', () => _do(_rec > 0 ? 'stop' : 'rec'),
                                            c: _rec > 0 ? Colors.white : const Color(0xFFFF6B70), bg: _rec > 0 ? const Color(0xCCD9363E) : null),
                                        const SizedBox(width: 11),
                                        act(Icons.photo_camera_rounded, L('لقطة شاشة', 'Screenshot'), 'shot', () => _do('shot')),
                                      ]),
                                      const SizedBox(height: 11),
                                      glass(Padding(
                                          padding: const EdgeInsetsDirectional.fromSTEB(16, 6, 10, 6),
                                          child: Row(children: [
                                            Expanded(
                                                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                              Text(L('الحفظ الفوري', 'Instant replay'), style: ts(14.5, w: 700, c: Colors.white)),
                                              Text(L('يحتفظ بآخر لحظات لعبك', 'Keeps your last moments ready'), style: ts(12, c: Colors.white70)),
                                            ])),
                                            Switch(value: _replay, onChanged: can ? (v) => _do(v ? 'on' : 'off') : null),
                                          ]))),
                                    ]),
                                  ]))))))
            ])));
  }
}

/// Why something did not work on the PC, in words.
String pcSaid(String err, {bool save = false, bool replay = true}) => switch (err) {
      'off' => L('التحكم من الهاتف متوقف في إعدادات البرنامج على الكمبيوتر.', 'Control from the phone is off in the PC app’s settings.'),
      'late' => L('لم يصل الأمر إلى الكمبيوتر. تأكد أن Qumrh مفتوح عليه.', 'The PC did not get it. Check that Qumrh is open there.'),
      'none' when save => replay ? L('لا جديد منذ آخر مقطع.', 'Nothing new since the last clip.') : L('الحفظ الفوري متوقف، فلا يوجد ما يُحفظ. شغّله أولًا.', 'Instant replay is off, so there is nothing to save. Turn it on first.'),
      _ => L('لم ينجح ذلك على الكمبيوتر.', 'That didn’t work on the PC.')
    };

/// Saves the last minute on the PC from anywhere in the app (the mark in the bar was held), and says how it went.
Future<void> pcSaveNow() async {
  if (!needAccount()) return;
  try {
    var pc = live.pcs.containsKey(mine.pc) ? mine.pc : live.pcs.keys.firstOrNull ?? '';
    if (pc.isEmpty) {
      await mine.load(cloudToo: false); // no open line here, or the PC came a moment ago
      pc = live.pcs.keys.firstOrNull ?? (mine.online ? mine.pc : '');
    }
    if (pc.isEmpty) {
      return toast(mine.known && !mine.linked ? L('اربط كمبيوترك من «مكتبتي» أولًا.', 'Connect your PC from “My library” first.') : L('الكمبيوتر غير متصل الآن. افتح Qumrh عليه.', 'Your PC is not online. Open Qumrh on it.'), bad: true);
    }
    final st = live.pcs[pc] ?? {}, replay = st.isEmpty || st['on'] == 1;
    if (!replay) return toast(pcSaid('none', save: true, replay: false), bad: true);
    final sec = math.min(60, (st['buf'] as num? ?? 60).toInt());
    var ok = false, err = 'late';
    if (live.pcs.containsKey(pc)) {
      final id = Live.id(), got = live.next((m) => m['id'] == id && (m['t'] == 'got' || m['t'] == 'done'), const Duration(seconds: 8)), end = live.next((m) => m['id'] == id && m['t'] == 'done', const Duration(seconds: 90));
      live.say({'t': 'cmd', 'id': id, 'pc': pc, 'act': 'save', 'sec': sec});
      final g = await got;
      if (g != null) {
        // the PC has the moment from here on; the file is put together on its own, and nobody waits for that. A refusal comes within a second.
        final d = g['t'] == 'done' ? g : await end.timeout(const Duration(milliseconds: 900), onTimeout: () => null);
        if (d == null) {
          unawaited(end.then((x) {
            if (x != null && x['ok'] != true) toast(pcSaid('${x['err'] ?? ''}', save: true), bad: true);
          }));
        }
        ok = d == null || d['ok'] == true;
        err = '${d?['err'] ?? ''}';
      }
    } else {
      final r = await Api.post('/api/s/pc/cmd', {'pc': pc, 'act': 'save', 'sec': sec});
      for (var i = 0; i < 60; i++) {
        await Future<void>.delayed(const Duration(milliseconds: 1200));
        final c = (await Api.get('/api/s/pc/remote', query: {'pc': pc, 'cmd': r['id']}))['cmd'];
        if (c is! Map || c['state'] == 'wait') continue;
        ok = c['state'] == 'done' || c['state'] == 'work';
        err = c['state'] == 'late' ? 'late' : '${c['err']}';
        break;
      }
    }
    app.bump();
    ok ? toast(L('التُقطت آخر دقيقة، ويصل المقطع إلى مكتبتك بعد لحظات', 'Got the last minute. The clip reaches your library in a moment')) : toast(pcSaid(err, save: true), bad: true);
    if (ok) unawaited(Future<void>.delayed(const Duration(seconds: 3), () => mine.load(cloudToo: false)));
  } catch (e) {
    toast(friendly(e), bad: true);
  }
}

/// The mark itself is the button. The lines around it fill with what the PC holds of the chosen length; pressed, they wind back once.
class _DialPainter extends CustomPainter {
  _DialPainter(this.t, this.full, this.busy);
  final double t, full;
  final bool busy;
  @override
  void paint(Canvas c, Size s) {
    final o = s.center(Offset.zero), r = s.width / 2, line = Paint()..strokeWidth = r * .032..strokeCap = StrokeCap.round;
    for (var i = 0; i < 60; i++) {
      final a = i * math.pi / 30 - t * math.pi * 2, d = Offset(math.sin(a), -math.cos(a));
      c.drawLine(o + d * (r * .87), o + d * (r * .975), line..color = i < (full * 60).ceil() ? C.sun : const Color(0x3DFFFFFF));
    }
    final m = r * .6; // its square corner stays inside the lines
    c.drawCircle(o + Offset(0, m * .16), m, Paint()..color = const Color(0x66000000)..maskFilter = MaskFilter.blur(BlurStyle.normal, m * .24));
    paintMark(c, o, m, -math.sin(t * math.pi) * 12 * m / 104);
    if (busy) c.drawCircle(o, r * .81, Paint()..style = PaintingStyle.stroke..strokeWidth = 2..color = C.sun.withValues(alpha: .45));
  }

  @override
  bool shouldRepaint(_DialPainter o) => o.t != t || o.full != full || o.busy != busy;
}

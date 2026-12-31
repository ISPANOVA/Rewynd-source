import 'dart:async';
import 'dart:math' as math;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../core/models.dart';
import 'flow.dart';
import 'motion.dart';
import 'pro_mark.dart';
import 'theme.dart';

export 'flow.dart';
export 'motion.dart';

final GlobalKey<NavigatorState> navKey = GlobalKey<NavigatorState>();
final GlobalKey<ScaffoldMessengerState> snackKey = GlobalKey<ScaffoldMessengerState>();

Future<T?> push<T>(Widget page, {bool full = false}) => navKey.currentState!.push<T>(MaterialPageRoute(builder: (_) => page, fullscreenDialog: full));

void toast(String s, {bool bad = false}) {
  final m = snackKey.currentState;
  if (m == null) return;
  m.hideCurrentSnackBar();
  m.showSnackBar(SnackBar(
      duration: Duration(milliseconds: bad ? 3600 : 2200),
      content: Row(children: [
        Container(width: 28, height: 28, decoration: BoxDecoration(color: bad ? C.bad : C.a, borderRadius: leaf(14)), child: Icon(bad ? Icons.priority_high_rounded : Icons.check_rounded, size: 17, color: bad ? Colors.white : C.onA)),
        const SizedBox(width: 12),
        Expanded(child: Text(s)),
      ])));
}

/// What an error from the server means, in plain words.
String friendly(Object e) {
  if (e is! ApiError) return L('حدث خطأ. حاول مرة أخرى.', 'Something went wrong. Try again.');
  if (e.offline) return L('لا يوجد اتصال بالإنترنت.', 'No internet connection.');
  final m = <String, String>{
    'sign in first': L('سجّل الدخول أولًا.', 'Sign in first.'),
    'wrong': L('اسم المستخدم أو كلمة المرور غير صحيحة.', 'Wrong username or password.'),
    'too many': L('محاولات كثيرة. انتظر بضع دقائق.', 'Too many tries. Wait a few minutes.'),
    'banned': L('هذا الحساب محظور.', 'This account is banned.'),
    'code': L('الرمز غير صحيح.', 'That code is not right.'),
    'code expired': L('انتهت صلاحية الرمز.', 'The code has expired.'),
    'handle': L('اسم المستخدم: من 3 إلى 20 حرفًا إنجليزيًا صغيرًا أو رقمًا.', 'Username: 3–20 lowercase letters, numbers, . or _'),
    'handle: 3-20 letters, numbers, . or _': L('اسم المستخدم: من 3 إلى 20 حرفًا إنجليزيًا صغيرًا أو رقمًا.', 'Username: 3–20 lowercase letters, numbers, . or _'),
    'handle taken': L('اسم المستخدم مأخوذ.', 'That username is taken.'),
    'handle wait': L('يمكن تغيير اسم المستخدم مرة كل 14 يومًا.', 'You can change your username once every 14 days.'),
    'password': L('كلمة المرور من 8 أحرف على الأقل.', 'The password needs at least 8 characters.'),
    'email': L('اكتب بريدًا إلكترونيًا صحيحًا.', 'Enter a valid e-mail.'),
    'email taken': L('هذا البريد مستخدم في حساب آخر.', 'That e-mail is used by another account.'),
    'activate': L('فعّل حسابك أولًا.', 'Activate your account first.'),
    'mail': L('تعذّر إرسال البريد. حاول بعد قليل.', 'The e-mail could not be sent. Try again soon.'),
    'bad words': L('اختر كلمات أخرى.', 'Please choose other words.'),
    'slow down': L('تمهّل قليلًا.', 'Slow down a little.'),
    'duplicate': L('أرسلت هذا من قبل.', 'You already sent that.'),
    'daily limit': L('وصلت إلى حد اليوم. حاول غدًا.', 'You reached today’s limit. Try tomorrow.'),
    'not found': L('لم يعد هذا متاحًا.', 'This is no longer available.'),
    'pro only': L('هذه الميزة لمشتركي Qumrh Pro.', 'This is for Qumrh Pro.'),
    'pro only gif': L('الصور المتحركة لمشتركي Qumrh Pro.', 'Moving pictures are for Qumrh Pro.'),
    'cloud full': L('مساحتك السحابية ممتلئة.', 'Your cloud is full.'),
    'too big': L('الملف كبير جدًا.', 'The file is too big.'),
    'video too big': L('الفيديو أكبر من 40 ميجابايت. قلّل الجودة أو المدة.', 'The video is over 40 MB. Lower the quality or length.'),
    'video too long': L('الحد الأقصى للنشر دقيقة واحدة تقريبًا (65 ثانية).', 'Posts can be up to 65 seconds long.'),
    'blocked': L('لا يمكن التعامل مع هذا الحساب.', 'You can’t interact with this account.'),
    'closed': L('أُغلقت الرسائل هنا.', 'Messages are closed here.'),
    'followers': L('يستقبل هذا اللاعب رسائل من يتابعهم فقط.', 'This player only takes messages from people they follow.'),
    'bad code': L('هذا الكود غير صحيح.', 'That code is not right.'),
    'code used up': L('استُخدم هذا الكود بالكامل.', 'This code is used up.'),
    'already used': L('استخدمت هذا الكود من قبل.', 'You already used this code.'),
    'already': L('تم هذا من قبل.', 'Already done.'),
    'too late': L('يمكن إدخال كود الدعوة خلال أول 7 أيام فقط.', 'An invite code can be entered in the first 7 days only.'),
    'no such code': L('لا يوجد كود بهذا الشكل.', 'There is no such code.'),
    'own code': L('هذا كودك أنت.', 'That is your own code.'),
    'no links': L('لا يمكن إرسال روابط هنا.', 'Links are not allowed here.'),
    'one open': L('لديك تذكرة مفتوحة بالفعل.', 'You already have an open ticket.'),
    'wait reply': L('انتظر رد الفريق أولًا.', 'Wait for the team’s answer first.'),
    'frame locked': L('هذا الإطار مقفول.', 'This frame is locked.'),
    'locked': L('لم تصل إلى هذا المستوى بعد.', 'You haven’t reached this level yet.'),
    'last sign-in': L('لا يمكن إلغاء طريقة الدخول الوحيدة.', 'This is your only way to sign in.'),
    'already linked': L('هذا الحساب مرتبط بالفعل.', 'This is already linked.'),
    'gifs off': L('البحث عن GIF غير متاح الآن.', 'GIF search is not available right now.'),
    'already asked': L('طلبك قيد المراجعة.', 'Your request is being reviewed.'),
    'wait a week': L('يمكنك الطلب مرة أخرى بعد أسبوع.', 'You can ask again in a week.'),
    'draft gone': L('ملفات هذه المسودة لم تعد على الهاتف.', 'This draft’s files are no longer on the phone.'),
    'mail off': L('الإرسال بالبريد غير متاح الآن.', 'E-mail is not available right now.'),
    'apple refused': L('لم يكتمل الدخول بحساب Apple. حاول مرة أخرى.', 'Apple sign-in did not finish. Try again.'),
    'linked elsewhere': L('هذا الحساب مرتبط بحساب Qumrh آخر.', 'This is linked to another Qumrh account.'),
    'offline': L('لا يوجد اتصال بالإنترنت.', 'No internet connection.'),
    'reply target': L('لم يعد المقطع الذي ترد عليه متاحًا.', 'The clip you are replying to is gone.'),
    'pc gone': L('لم يعد هذا المقطع موجودًا على الكمبيوتر.', 'This clip is no longer on the PC.'),
    'pc long': L('هذا المقطع طويل جدًا للإرسال. قصّه على الكمبيوتر أولًا.', 'This clip is too long to send. Trim it on the PC first.'),
    'pc error': L('لم يستطع الكمبيوتر إرسال المقطع. حاول مرة أخرى.', 'The PC could not send the clip. Try again.'),
    'pc quiet': L('لم يرد الكمبيوتر. تأكد أن Qumrh مفتوح عليه.', 'Your PC did not answer. Make sure Qumrh is open there.'),
    'pc old': L('حدّث Qumrh على الكمبيوتر إلى الإصدار 1.4.12 أو أحدث أولًا.', 'Update Qumrh on your PC to 1.4.12 or newer first.'),
    'pc off': L('التحكم من الهاتف متوقف في إعدادات البرنامج على الكمبيوتر.', 'Control from the phone is off in the PC app’s settings.'),
    'pc busy': L('الملف مفتوح على الكمبيوتر الآن. أغلقه ثم حاول مرة أخرى.', 'The file is open on the PC right now. Close it and try again.'),
    'pc exists': L('يوجد مقطع آخر بهذا الاسم.', 'Another clip already has this name.'),
    'bad name': L('لا يصلح هذا الاسم لملف. جرّب اسمًا آخر.', 'This name can’t be used for a file. Try another.'),
    'pc name': L('لا يصلح هذا الاسم لملف. جرّب اسمًا آخر.', 'This name can’t be used for a file. Try another.'),
    'google refused': L('لم يكتمل الدخول بحساب Google. حاول مرة أخرى.', 'Google sign-in did not finish. Try again.'),
    'store subscription active': L('عندك اشتراك شغّال من قبل.', 'You already have a running subscription.'),
  };
  if (e.code.startsWith('bad link')) return L('أحد الروابط غير صحيح.', 'One of the links is not right.');
  return m[e.code] ?? L('حدث خطأ. حاول مرة أخرى.', 'Something went wrong. Try again.');
}

/// Keeps a name or a number whole inside a line of the other direction.
String iso(Object s) => '\u2068$s\u2069';

/// Words with #tags and @names inside: the sign stays with its own word, whichever way the line reads.
String tidy(String s) => s.replaceAllMapped(RegExp(r'[#@][\p{L}\p{N}_.]+', unicode: true), (m) => iso(m[0]!));

/// Arabic counts: one, two, 3–10, and the rest.
String arN(num n, String one, String two, String few, String many) => n == 1 ? one : n == 2 ? two : (n % 100 >= 3 && n % 100 <= 10) ? '${nf(n)} $few' : '${nf(n)} $many';
String clipsN(num n) => L(n == 0 ? '0 مقطع' : arN(n, 'مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا'), n == 1 ? '1 clip' : '${nf(n)} clips');

String nf(num x) => x >= 1e6 ? '${(x / 1e6).toStringAsFixed(1)}M' : x >= 1e3 ? '${(x / 1e3).toStringAsFixed(x >= 1e4 ? 0 : 1)}K' : '${x.toInt()}';
String clock(num s) {
  final t = s.round();
  final h = t ~/ 3600, m = t % 3600 ~/ 60, x = (t % 60).toString().padLeft(2, '0');
  return h > 0 ? '$h:${m.toString().padLeft(2, '0')}:$x' : '$m:$x';
}

String size(num b) => b >= 1073741824 ? '${(b / 1073741824).toStringAsFixed(b % 1073741824 == 0 ? 0 : 1)} GB' : '${(b / 1048576).toStringAsFixed(b > 1e7 ? 0 : 1)} MB';

const _mAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const _mEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
String day(int t, {bool year = true}) {
  final d = DateTime.fromMillisecondsSinceEpoch(t);
  return '${d.day} ${app.ar ? _mAr[d.month - 1] : _mEn[d.month - 1]}${year ? ' ${d.year}' : ''}';
}

/// Today, yesterday, or the date.
String dayWord(int t) {
  final d = DateTime.fromMillisecondsSinceEpoch(t), n = DateTime.now(), a = DateTime(n.year, n.month, n.day).difference(DateTime(d.year, d.month, d.day)).inDays;
  return a <= 0 ? L('اليوم', 'Today') : a == 1 ? L('أمس', 'Yesterday') : day(t, year: d.year != n.year);
}

String ago(int t) {
  final s = (DateTime.now().millisecondsSinceEpoch - t) / 1000;
  if (s < 0) return '${day(t, year: false)} ${hm(t)}';
  if (s < 60) return L('الآن', 'now');
  if (s < 3600) return '${s ~/ 60}${L(' د', 'm')}';
  if (s < 86400) return '${s ~/ 3600}${L(' س', 'h')}';
  if (s < 86400 * 30) return '${s ~/ 86400}${L(' ي', 'd')}';
  return day(t);
}

String hm(int t) {
  final d = DateTime.fromMillisecondsSinceEpoch(t);
  return '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
}

// ---------------- the logo: two arrows winding back inside a circle with one square corner ----------------
class LogoPainter extends CustomPainter {
  LogoPainter(this.color, [this.p = 1]);
  final Color color;
  final double p;
  @override
  void paint(Canvas c, Size s) {
    final k = s.width / 256;
    c.scale(k);
    final body = Path()
      ..moveTo(232, 128)
      ..lineTo(232, 232)
      ..lineTo(128, 232)
      ..arcTo(const Rect.fromLTWH(24, 24, 208, 208), math.pi / 2, math.pi * 1.5, false)
      ..close();
    body
      ..addPolygon(const [Offset(76, 128), Offset(126, 95), Offset(126, 161)], true)
      ..addPolygon(const [Offset(126, 128), Offset(176, 95), Offset(176, 161)], true)
      ..fillType = PathFillType.evenOdd;
    c.drawPath(body, Paint()..color = color);
  }

  @override
  bool shouldRepaint(LogoPainter o) => o.color != color || o.p != p;
}

class Logo extends StatelessWidget {
  const Logo({super.key, this.size = 28, this.color});
  final double size;
  final Color? color;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: LogoPainter(color ?? C.a));
}

/// The app's own "loading": the logo winding back.
class Rewinding extends StatefulWidget {
  const Rewinding({super.key, this.size = 34});
  final double size;
  @override
  State<Rewinding> createState() => _RewindingState();
}

class _RewindingState extends State<Rewinding> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1100))..repeat();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Center(
      child: AnimatedBuilder(
          animation: _c,
          builder: (_, child) => Transform.rotate(angle: -2 * math.pi * Curves.easeInOutCubic.transform(_c.value), child: child),
          child: Logo(size: widget.size)));
}

/// Pull to refresh: the logo winds back as far as you pull.
class Pull extends StatelessWidget {
  const Pull({super.key, required this.onRefresh, required this.child});
  final Future<void> Function() onRefresh;
  final Widget child;
  @override
  Widget build(BuildContext context) => RefreshIndicator(
      color: C.onA,
      backgroundColor: C.a,
      displacement: 30,
      onRefresh: () async {
        app.bump();
        await onRefresh();
      },
      child: child);
}

// ---------------- pictures ----------------
/// The same picture (and size in memory) [Pic] shows, to decode it ahead of time.
ImageProvider picOf(String url, int w) => ResizeImage.resizeIfNeeded(w, null, CachedNetworkImageProvider(url));

class Pic extends StatelessWidget {
  const Pic(this.url, {super.key, this.fit = BoxFit.cover, this.width, this.height, this.fallback, this.cacheW});
  final String url;
  final BoxFit fit;
  final double? width, height;
  final Widget? fallback;
  final int? cacheW;
  @override
  Widget build(BuildContext context) {
    final fb = fallback ?? Container(width: width, height: height, color: C.card2);
    if (url.isEmpty) return fb;
    return CachedNetworkImage(
      imageUrl: url,
      fit: fit,
      width: width,
      height: height,
      memCacheWidth: cacheW,
      fadeInDuration: Duration.zero,
      fadeOutDuration: Duration.zero,
      placeholder: (_, _) => fb,
      errorWidget: (_, _, _) => fb,
    );
  }
}

const Map<String, List<int>> _frames = {
  'ember': [0xFFFF8A3D, 0xFFFFD36B, 0xFFFF5A2A, 0xFFFFB45C, 0xFFFF8A3D],
  'gold': [0xFFFFE08A, 0xFFB8862B, 0xFFFFF3C4, 0xFFC99A2E, 0xFFFFE08A],
  'neon': [0xFF00E5FF, 0xFFA96BFF, 0xFFFF4FD8, 0xFF00E5FF],
  'rewind': [0xFFFFC93C, 0xFFFFC93C],
  'aurora': [0xFF3EF0A5, 0xFF3AB8FF, 0xFF8B6BFF, 0xFF3EF0A5],
  'royal': [0xFF8A4DFF, 0xFFFFD36B, 0xFF5A2FD1, 0xFFFFD36B, 0xFF8A4DFF],
  'inferno': [0xFFFF2E2E, 0xFFFF8A00, 0xFFFFD000, 0xFFFF5A00, 0xFFFF2E2E],
  'legend': [0xFFFF5B5B, 0xFFFFC93C, 0xFF63F5A0, 0xFF4CC3FF, 0xFFB07BFF, 0xFFFF5B5B],
  'staff': [0xFFFFC93C, 0xFFD9DADC, 0xFFFFC93C, 0xFFD9DADC, 0xFFFFC93C],
  'founder': [0xFFFFFFFF, 0xFFFFC93C, 0xFFFF5B3A, 0xFFFFFFFF],
  'og': [0xFF9AA0A6, 0xFFE6E7E9, 0xFF5F6368, 0xFFC4C7C9, 0xFF9AA0A6],
};

class _FramePainter extends CustomPainter {
  _FramePainter(this.frame, this.w);
  final String frame;
  final double w;
  @override
  void paint(Canvas c, Size s) {
    final r = Offset.zero & s, cols = _frames[frame]!;
    final p = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = w
      ..shader = SweepGradient(colors: [for (final x in cols) Color(x)], transform: const GradientRotation(-math.pi / 2)).createShader(r);
    if (frame == 'rewind') {
      for (var i = 0; i < 10; i++) {
        c.drawArc(r.deflate(w / 2), i * math.pi / 5, math.pi / 8, false, p);
      }
    } else {
      c.drawArc(r.deflate(w / 2), 0, math.pi * 2, false, p);
    }
  }

  @override
  bool shouldRepaint(_FramePainter o) => o.frame != frame || o.w != w;
}

class Avatar extends StatelessWidget {
  const Avatar(this.u, {super.key, this.size = 40, this.onTap, this.frame});
  final User? u;
  final double size;
  final VoidCallback? onTap;
  final String? frame;
  @override
  Widget build(BuildContext context) {
    final name = u?.name.trim() ?? '', f = frame ?? u?.frame ?? '', on = _frames.containsKey(f), w = math.max(2.0, size * .055);
    final inner = on ? size - w * 2 - math.max(2, size * .05) : size;
    final letter = Container(
        color: C.card3,
        alignment: Alignment.center,
        child: Text(name.isEmpty ? '?' : name.characters.first.toUpperCase(), style: ts(inner * .42, w: 700, c: C.text2)));
    Widget a = ClipOval(child: SizedBox.square(dimension: inner, child: Pic(u?.avatar ?? '', fallback: letter, cacheW: (inner * MediaQuery.devicePixelRatioOf(context)).round())));
    if (on) a = CustomPaint(painter: _FramePainter(f, w), child: SizedBox.square(dimension: size, child: Center(child: a)));
    return Semantics(
        label: name,
        button: onTap != null,
        child: onTap == null ? a : Tap(onTap: onTap, scale: .9, child: a));
  }
}

const _verified =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#1d9bf0" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81C14.67 2.63 13.43 1.75 12 1.75s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z"/><path fill="#fff" d="M10.54 16.2 6.8 12.46l1.41-1.41 2.33 2.33 5.25-5.25 1.41 1.41z"/></svg>';

/// A player's name with everything that belongs to it: the name effect, the blue check and one mark
/// (Pro, or the team's shield). What the player is to Qumrh is written in words on the profile.
class NameText extends StatelessWidget {
  const NameText(this.u, {super.key, this.size = 14, this.weight = 600, this.marks = true, this.center = false, this.color});
  final User u;
  final double size;
  final int weight;
  final bool marks, center;
  final Color? color;
  @override
  Widget build(BuildContext context) {
    Widget t = Text(u.name, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: center ? TextAlign.center : null, style: ts(size, w: weight, c: color));
    List<Color>? g;
    if (u.nfx == 'dev') g = const [Color(0xFFFFC93C), Color(0xFFFFB340), Color(0xFFFF7A59)];
    if (u.nfx == 'gradient') g = const [Color(0xFFFFD86B), Color(0xFFFF7A3A), Color(0xFFFF4D8D)];
    if (u.nfx == 'rainbow') g = const [Color(0xFFFF4D5E), Color(0xFFFFC93C), Color(0xFF3FD18B), Color(0xFF38BDF8), Color(0xFFB98AFF)];
    if (g != null) {
      final w = size * .62 * u.name.length.clamp(3, 26);
      t = Text(u.name, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: center ? TextAlign.center : null, style: ts(size, w: weight).copyWith(color: null, foreground: Paint()..shader = LinearGradient(colors: g, tileMode: TileMode.mirror).createShader(Rect.fromLTWH(0, 0, w, size))));
    } else if (u.nfx == 'glow') {
      t = Text(u.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(size, w: weight, c: color ?? (C.light ? C.text : Colors.white)).copyWith(shadows: const [Shadow(color: Color(0xD9FFC93C), blurRadius: 10), Shadow(color: Color(0x73FFC93C), blurRadius: 22)]));
    }
    return Row(mainAxisSize: MainAxisSize.min, children: [
      Flexible(child: t),
      if (u.verified) Padding(padding: const EdgeInsetsDirectional.only(start: 4), child: SvgPicture.string(_verified, width: size + 2, height: size + 2)),
      if (marks && u.pro)
        GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => proSheet(u),
            child: Padding(padding: const EdgeInsetsDirectional.fromSTEB(5, 3, 3, 3), child: Semantics(button: true, label: 'Qumrh Pro', child: ProGem(u.proTier, size: size + 4))))
      else if (marks && u.role == 'team')
        Padding(padding: const EdgeInsetsDirectional.only(start: 5), child: Icon(Icons.shield_rounded, size: size, color: C.ink, semanticLabel: L('فريق Qumrh', 'Qumrh team'))),
    ]);
  }
}

/// The level badge: a ring in the colour of its tens.
class LevelBadge extends StatelessWidget {
  const LevelBadge(this.lv, {super.key, this.size = 24});
  final int lv;
  final double size;
  static const cols = [0xFF9AA3B2, 0xFFFF5B3A, 0xFFFF9B3A, 0xFFFFC93C, 0xFF8FE04A, 0xFF2FD6B5, 0xFF38C8FF, 0xFF6F86FF, 0xFFB06BFF, 0xFFFF4FB8];
  static Color color(int lv) => Color(cols[(lv % 100) ~/ 10]);
  @override
  Widget build(BuildContext context) {
    if (lv < 1) return const SizedBox.shrink();
    final c = color(lv);
    return Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(shape: BoxShape.circle, color: Color.alphaBlend(c.withValues(alpha: .14), C.light ? C.card : const Color(0xFF141418)), border: Border.all(color: c, width: size * .07)),
        child: Text('$lv', textScaler: TextScaler.noScaling, style: ts(size * (lv > 99 ? .32 : .42), w: 800, c: C.light ? C.text : Colors.white, h: 1)));
  }
}

// ---------------- buttons, rows, states ----------------
class Btn extends StatelessWidget {
  const Btn(this.label, {super.key, this.icon, this.onTap, this.kind = 0, this.busy = false, this.small = false, this.wide = false, this.color, this.bg});

  /// Another ground for a quiet button (on a page with a colour of its own).
  final Color? bg;
  final String label;
  final IconData? icon;
  final VoidCallback? onTap;

  /// 0 = main (accent), 1 = quiet (surface), 2 = outline, 3 = danger
  final int kind;
  final bool busy, small, wide;
  final Color? color;
  @override
  Widget build(BuildContext context) {
    final bg = switch (kind) { 0 => color ?? C.a, 1 => this.bg ?? C.card2, 3 => C.bad.withValues(alpha: .16), _ => Colors.transparent };
    final fg = switch (kind) { 0 => color == null ? C.onA : (color!.computeLuminance() > .42 ? Colors.black : Colors.white), 3 => C.bad, _ => C.text };
    final on = onTap != null && !busy;
    final w = Press(
        on: on,
        child: Material(
        color: on || busy ? bg : bg.withValues(alpha: kind == 0 ? .35 : .5),
        shape: RoundedRectangleBorder(borderRadius: kind == 0 ? leaf(small ? 13 : 18) : BorderRadius.circular(small ? 13 : 18), side: kind == 2 ? BorderSide(color: C.line2) : BorderSide.none),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
            onTap: on
                ? () {
                    app.tick();
                    onTap!();
                  }
                : null,
            child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: small ? 40 : 54),
                child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: small ? 14 : 20),
                    child: Row(mainAxisSize: wide ? MainAxisSize.max : MainAxisSize.min, mainAxisAlignment: MainAxisAlignment.center, children: [
                      if (busy)
                        SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2.2, color: fg))
                      else ...[
                        if (icon != null) Icon(icon, size: small ? 18 : 20, color: on ? fg : fg.withValues(alpha: .6)),
                        if (icon != null && label.isNotEmpty) SizedBox(width: small ? 6 : 8),
                        if (label.isNotEmpty) Flexible(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(small ? 13 : 15, w: 600, c: on ? fg : fg.withValues(alpha: .6)))),
                      ],
                    ]))))));
    return wide ? SizedBox(width: double.infinity, child: w) : w;
  }
}

class RoundBtn extends StatelessWidget {
  const RoundBtn(this.icon, {super.key, this.onTap, this.size = 42, this.color, this.bg, this.tip, this.badge = 0});
  final IconData icon;
  final VoidCallback? onTap;
  final double size;
  final Color? color, bg;
  final String? tip;
  final int badge;
  @override
  Widget build(BuildContext context) => Semantics(
      label: tip,
      button: true,
      child: Press(scale: .82, on: onTap != null, child: Stack(clipBehavior: Clip.none, children: [
        Material(
            color: bg ?? Colors.transparent,
            shape: const CircleBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(onTap: onTap, child: SizedBox.square(dimension: size, child: Icon(icon, size: size * .54, color: color ?? C.text)))),
        if (badge > 0)
          PositionedDirectional(
              top: 3,
              end: 1,
              child: IgnorePointer(
                  child: Container(
                      constraints: const BoxConstraints(minWidth: 17),
                      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1.5),
                      decoration: BoxDecoration(color: C.a, borderRadius: BorderRadius.circular(9), border: Border.all(color: C.bg, width: 1.6)),
                      child: Text(badge > 99 ? '99+' : '$badge', textAlign: TextAlign.center, style: ts(9.5, w: 700, c: C.onA, h: 1.15))))),
      ])));
}

class Empty extends StatelessWidget {
  const Empty({super.key, required this.icon, required this.title, this.sub, this.action, this.onAction, this.quiet = false});
  final bool quiet;
  final IconData icon;
  final String title;
  final String? sub, action;
  final VoidCallback? onAction;
  @override
  Widget build(BuildContext context) => Center(
      child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 36, vertical: 48),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(width: 72, height: 72, decoration: BoxDecoration(color: C.card2, borderRadius: const BorderRadius.only(topLeft: Radius.circular(36), topRight: Radius.circular(36), bottomLeft: Radius.circular(36), bottomRight: Radius.circular(6))), child: Icon(icon, size: 32, color: C.ink)),
            const SizedBox(height: 18),
            Text(title, textAlign: TextAlign.center, style: ts(17, w: 700)),
            if (sub != null) ...[const SizedBox(height: 6), Text(sub!, textAlign: TextAlign.center, style: ts(14, c: C.text2, h: 1.55))],
            if (action != null) ...[const SizedBox(height: 20), Btn(action!, onTap: onAction, small: true, kind: quiet ? 1 : 0)],
          ])));
}

class Failed extends StatelessWidget {
  const Failed(this.error, this.retry, {super.key});
  final Object error;
  final VoidCallback retry;
  @override
  Widget build(BuildContext context) => Empty(
      icon: error is ApiError && (error as ApiError).offline ? Icons.wifi_off_rounded : Icons.error_outline_rounded, title: friendly(error), action: L('إعادة المحاولة', 'Try again'), onAction: retry);
}

class Section extends StatelessWidget {
  const Section(this.title, {super.key, this.more, this.onMore, this.pad = 16, this.top = 28});
  final String title;
  final String? more;
  final VoidCallback? onMore;
  final double pad, top;
  @override
  Widget build(BuildContext context) => Padding(
      padding: EdgeInsetsDirectional.fromSTEB(pad, top, pad - 6, 10),
      child: Row(children: [
        Expanded(child: Text(title, style: ts(20, w: 700, h: 1.3))),
        if (more != null) TextButton(onPressed: onMore, child: Text(more!, style: ts(13, w: 600, c: C.a))),
      ]));
}

/// A row of settings / menus.
class Tile extends StatelessWidget {
  const Tile(this.icon, this.title, {super.key, this.sub, this.onTap, this.trailing, this.color, this.value});
  final IconData icon;
  final String title;
  final String? sub, value;
  final VoidCallback? onTap;
  final Widget? trailing;
  final Color? color;
  @override
  Widget build(BuildContext context) => Press(
      scale: .97,
      on: onTap != null,
      child: InkWell(
      onTap: onTap == null
          ? null
          : () {
              app.tick();
              onTap!();
            },
      child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 15),
          child: Row(children: [
            Icon(icon, size: 22, color: color ?? C.text2),
            const SizedBox(width: 14),
            Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: ts(15.5, w: 600, c: color)),
              if (sub != null) Text(sub!, style: ts(12.5, c: C.mute, h: 1.45)),
            ])),
            if (value != null) Padding(padding: const EdgeInsetsDirectional.only(start: 8), child: Text(value!, style: ts(13, c: C.mute))),
            if (trailing != null) trailing! else if (onTap != null && color == null) Icon(Icons.chevron_right_rounded, size: 20, color: C.mute),
          ]))));
}

class Group extends StatelessWidget {
  const Group(this.children, {super.key, this.title});
  final List<Widget> children;
  final String? title;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (title != null) Padding(padding: const EdgeInsets.fromLTRB(20, 26, 20, 10), child: Text(title!, style: ts(14, w: 600, c: C.text2))),
        Container(
            margin: const EdgeInsets.symmetric(horizontal: 14),
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(color: C.card, borderRadius: leaf(24)),
            child: Material(
                type: MaterialType.transparency,
                child: Column(children: [
                  for (var i = 0; i < children.length; i++) ...[if (i > 0) Divider(height: 1, thickness: 1, indent: 54, color: C.line), children[i]]
                ]))),
      ]);
}

class Seg<T> extends StatelessWidget {
  const Seg({super.key, required this.items, required this.value, required this.onChanged, this.scroll = false, this.bg});
  final Color? bg;
  final List<(T, String)> items;
  final T value;
  final ValueChanged<T> onChanged;
  final bool scroll;
  @override
  Widget build(BuildContext context) {
    final row = [
      if (scroll)
      for (final it in items)
        Tap(
            onTap: () {
              app.tick();
              onChanged(it.$1);
            },
            child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                curve: Ease.out,
                margin: const EdgeInsetsDirectional.only(end: 8),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
                alignment: Alignment.center,
                decoration: BoxDecoration(color: it.$1 == value ? C.text : C.card2, borderRadius: BorderRadius.circular(22)),
                child: Text(it.$2, maxLines: 1, style: ts(13, w: 600, c: it.$1 == value ? C.bg : C.text2, h: 1.2))))
    ];
    if (scroll) return SizedBox(height: 42, child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 16), children: row));
    // one mark slides under the words
    final at = items.indexWhere((x) => x.$1 == value);
    return Container(
        height: 48,
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(color: bg ?? C.card2, borderRadius: BorderRadius.circular(17)),
        child: LayoutBuilder(builder: (_, box) {
          final w = box.maxWidth / items.length;
          return Stack(children: [
            if (at >= 0)
              AnimatedPositionedDirectional(
                  duration: Duration(milliseconds: app.calm ? 0 : 460),
                  curve: Ease.spring,
                  start: w * at,
                  top: 0,
                  bottom: 0,
                  width: w,
                  child: DecoratedBox(decoration: BoxDecoration(color: bg == null ? C.card3 : Color.alphaBlend(C.text.withValues(alpha: .14), bg!), borderRadius: leaf(13)))),
            Row(children: [
              for (final it in items)
                Expanded(
                    child: Tap(
                        label: it.$2,
                        onTap: () {
                          app.tick();
                          onChanged(it.$1);
                        },
                        child: Center(child: AnimatedDefaultTextStyle(duration: const Duration(milliseconds: 180), style: ts(13.5, w: 600, c: it.$1 == value ? C.text : C.text2, h: 1.2).copyWith(fontFamily: 'Alexandria'), child: Text(it.$2, maxLines: 1, overflow: TextOverflow.ellipsis))))),
            ]),
          ]);
        }));
  }
}

// ---------------- sheets and questions ----------------
Future<T?> sheet<T>(Widget Function(BuildContext) b, {bool tall = false, double part = .86}) => showModalBottomSheet<T>(
    context: navKey.currentContext!,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    builder: (c) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(c).bottom),
        child: SafeArea(top: false, child: tall ? SizedBox(height: MediaQuery.sizeOf(c).height * part, child: b(c)) : ConstrainedBox(constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(c).height * .86), child: b(c)))));

class Act {
  const Act(this.icon, this.label, this.run, {this.danger = false, this.sub});
  final IconData icon;
  final String label;
  final String? sub;
  final FutureOr<void> Function() run;
  final bool danger;
}

Future<void> menu(List<Act> acts, {String? title}) async {
  final a = await sheet<Act>((c) => SingleChildScrollView(
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (title != null) Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 8), child: Text(title, style: ts(16, w: 700))),
        for (final x in acts) Tile(x.icon, x.label, sub: x.sub, color: x.danger ? C.bad : null, trailing: const SizedBox.shrink(), onTap: () => Navigator.pop(c, x)),
        const SizedBox(height: 8),
      ])));
  await a?.run();
}

Future<bool> ask(String title, {String? sub, required String yes, bool danger = false, bool only = false}) async =>
    await sheet<bool>((c) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(title, style: ts(18, w: 700)),
          if (sub != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(sub, style: ts(14, c: C.text2, h: 1.55))),
          const SizedBox(height: 18),
          Btn(yes, kind: danger ? 3 : 0, wide: true, onTap: () => Navigator.pop(c, true)),
          if (!only) ...[const SizedBox(height: 8), Btn(L('إلغاء', 'Cancel'), kind: 1, wide: true, onTap: () => Navigator.pop(c, false))],
        ]))) ??
    false;

Future<String?> askText(String title, {String? sub, String? hint, String initial = '', int max = 200, int lines = 1, String? yes, bool allowEmpty = false, bool ltr = false, TextInputType? type}) {
  final t = TextEditingController(text: initial)..selection = TextSelection(baseOffset: 0, extentOffset: initial.length);
  return sheet<String>((c) => StatefulBuilder(
      builder: (c, set) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(title, style: ts(18, w: 700)),
            if (sub != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(sub, style: ts(14, c: C.text2, h: 1.55))),
            const SizedBox(height: 14),
            TextField(
                controller: t,
                autofocus: true,
                maxLength: max,
                minLines: lines,
                maxLines: lines == 1 ? 1 : 6,
                keyboardType: type,
                textDirection: ltr ? TextDirection.ltr : null,
                decoration: InputDecoration(hintText: hint),
                onChanged: (_) => set(() {}),
                onSubmitted: lines == 1 ? (v) => (v.trim().isNotEmpty || allowEmpty) ? Navigator.pop(c, v.trim()) : null : null),
            const SizedBox(height: 8),
            Btn(yes ?? L('حفظ', 'Save'), wide: true, onTap: t.text.trim().isEmpty && !allowEmpty ? null : () => Navigator.pop(c, t.text.trim())),
          ]))));
}

/// Runs something that talks to the server; a mistake becomes a message.
Future<bool> attempt(Future<void> Function() f, {String? ok}) async {
  try {
    await f();
    if (ok != null) toast(ok);
    return true;
  } catch (e) {
    if (!(e is ApiError && e.code == 'cancelled')) toast(friendly(e), bad: true);
    return false;
  }
}

Future<void> copy(String s, [String? msg]) async {
  await Clipboard.setData(ClipboardData(text: s));
  toast(msg ?? L('تم النسخ', 'Copied'));
}

/// Loads something, with the three states (loading, failed, ready) in one place.
class Loader<T> extends StatefulWidget {
  const Loader({super.key, required this.load, required this.builder, this.initial});
  final Future<T> Function() load;
  final T? initial;
  final Widget Function(BuildContext, T, Future<void> Function() reload) builder;
  @override
  State<Loader<T>> createState() => LoaderState<T>();
}

class LoaderState<T> extends State<Loader<T>> {
  late T? data = widget.initial;
  Object? error;
  @override
  void initState() {
    super.initState();
    unawaited(reload());
  }

  Future<void> reload() async {
    try {
      final d = await widget.load();
      if (mounted) {
        setState(() {
          data = d;
          error = null;
        });
      }
    } catch (e) {
      if (!mounted) return;
      if (data == null) {
        setState(() => error = e);
      } else {
        toast(friendly(e), bad: true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (data != null) return widget.builder(context, data as T, reload);
    if (error != null) {
      return Failed(error!, () {
        setState(() => error = null);
        unawaited(reload());
      });
    }
    return const Padding(padding: EdgeInsets.all(48), child: Rewinding());
  }
}

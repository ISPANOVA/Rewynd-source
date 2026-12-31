import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'motion.dart';

/// Colours: Qumrh is yellow on black, and in the light look silver with grey words — the same two looks as on the PC.
class Shade {
  const Shade(this.bg, this.card, this.card2, this.card3, this.line, this.line2, this.text, this.text2, this.mute, this.ok, this.bad, this.a, this.ink);
  final Color bg, card, card2, card3, line, line2, text, text2, mute, ok, bad, a, ink;
}

const _dark = Shade(Color(0xFF000000), Color(0xFF131317), Color(0xFF1B1B20), Color(0xFF28282F), Color(0x12FFFFFF), Color(0x24FFFFFF), Color(0xFFF5F5F7), Color(0xFFBDBEC5), Color(0xFF8B8D96), Color(0xFF4ADE80), Color(0xFFFF5D64),
    Color(0xFFFFC93C), Color(0xFFFFC93C));
const _light = Shade(Color(0xFFE6E7EA), Color(0xFFF6F7F9), Color(0xFFD8DADE), Color(0xFFC3C6CC), Color(0x1A1E2024), Color(0x2B1E2024), Color(0xFF26282C), Color(0xFF43454B), Color(0xFF5A5D64), Color(0xFF0B7A45), Color(0xFFB3161D),
    Color(0xFFF5B81C), Color(0xFF6E4D00));

class C {
  static Shade _s = _dark;
  static bool get light => identical(_s, _light);

  /// Answers whether anything changed.
  static bool use(bool light) {
    final n = light ? _light : _dark, was = _s;
    _s = n;
    return !identical(n, was);
  }

  static Color get bg => _s.bg;
  static Color get card => _s.card;
  static Color get card2 => _s.card2;
  static Color get card3 => _s.card3;
  static Color get line => _s.line;
  static Color get line2 => _s.line2;
  static Color get text => _s.text;
  static Color get text2 => _s.text2;
  static Color get mute => _s.mute;
  static Color get ok => _s.ok;
  static Color get bad => _s.bad;
  static Color get gold => _s.a;

  /// The yellow of buttons and marks. Words and small signs in yellow use [ink]: on silver it is a dark gold that can be read.
  static Color get a => _s.a;
  static Color get ink => _s.ink;

  /// Yellow that stays yellow: over a video, or on the screens that are always dark.
  static const sun = Color(0xFFFFC93C);
  static const onA = Color(0xFF141005);
}

ThemeData buildTheme() {
  final l = C.light;
  final s = (l ? const ColorScheme.light() : const ColorScheme.dark()).copyWith(
    primary: C.a,
    onPrimary: C.onA,
    secondary: C.a,
    surface: C.bg,
    onSurface: C.text,
    error: C.bad,
    outline: C.line2,
    surfaceContainerHighest: C.card3,
    surfaceContainerHigh: C.card2,
    surfaceContainer: C.card,
  );
  final base = ThemeData(useMaterial3: true, colorScheme: s, fontFamily: 'Alexandria', brightness: l ? Brightness.light : Brightness.dark);
  TextStyle v(double size, int w, [double h = 1.4]) =>
      TextStyle(fontFamily: 'Alexandria', fontSize: size, height: h, color: C.text, fontWeight: FontWeight.values[w ~/ 100 - 1], fontVariations: [FontVariation('wght', w.toDouble())]);
  return base.copyWith(
    scaffoldBackgroundColor: C.bg,
    canvasColor: C.bg,
    // no ripple: what is pressed gives way under the finger, and a row lights up a little
    splashFactory: NoSplash.splashFactory,
    splashColor: Colors.transparent,
    highlightColor: C.text.withValues(alpha: .05),
    dividerColor: C.line,
    textTheme: TextTheme(
      bodyMedium: v(14, 400, 1.5),
      bodyLarge: v(15, 400, 1.5),
      bodySmall: v(12, 400, 1.4),
      titleLarge: v(20, 700, 1.3),
      titleMedium: v(16, 600, 1.35),
      titleSmall: v(14, 600, 1.35),
      labelLarge: v(14, 600, 1.2),
      labelMedium: v(12, 500, 1.2),
      labelSmall: v(11, 500, 1.2),
      headlineSmall: v(24, 700, 1.25),
    ),
    appBarTheme: AppBarTheme(
        backgroundColor: C.bg,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: v(21, 700),
        toolbarHeight: 60,
        systemOverlayStyle: bars(!l)),
    bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: C.card,
        surfaceTintColor: Colors.transparent,
        modalBarrierColor: Colors.black.withValues(alpha: .6),
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(32)))),
    dialogTheme: DialogThemeData(backgroundColor: C.card, surfaceTintColor: Colors.transparent, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28))),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: C.card2,
      hintStyle: v(14, 400).copyWith(color: C.mute),
      contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 15),
      floatingLabelStyle: v(12, 500).copyWith(color: C.mute),
      counterStyle: v(11, 400).copyWith(color: C.mute),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide.none),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide.none),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide(color: C.a, width: 1.4)),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.onA : C.text2),
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.a : C.card3),
      trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent),
    ),
    sliderTheme: SliderThemeData(activeTrackColor: C.a, thumbColor: l ? C.a : Colors.white, inactiveTrackColor: C.card3, overlayColor: C.a.withValues(alpha: .15), trackHeight: 3),
    snackBarTheme: SnackBarThemeData(
        backgroundColor: C.card3, contentTextStyle: v(14, 500), behavior: SnackBarBehavior.floating, elevation: 10, shape: const RoundedRectangleBorder(borderRadius: BorderRadius.only(topLeft: Radius.circular(20), topRight: Radius.circular(20), bottomLeft: Radius.circular(20), bottomRight: Radius.circular(6)))),
    tabBarTheme: TabBarThemeData(
        dividerColor: C.line, indicatorColor: C.a, labelColor: C.text, unselectedLabelColor: C.mute, labelStyle: v(14, 600), unselectedLabelStyle: v(14, 500), indicatorSize: TabBarIndicatorSize.label),
    pageTransitionsTheme: appPages,
  );
}

/// The clock and battery at the top: light signs over a dark page, dark ones over a light page.
SystemUiOverlayStyle bars(bool dark) => SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: dark ? Brightness.light : Brightness.dark,
    statusBarBrightness: dark ? Brightness.dark : Brightness.light,
    systemNavigationBarColor: Colors.transparent,
    systemNavigationBarIconBrightness: dark ? Brightness.light : Brightness.dark);

TextStyle ts(double size, {int w = 400, Color? c, double? h}) =>
    TextStyle(fontSize: size, color: c == null ? C.text : c == C.a ? C.ink : c, height: h, fontWeight: FontWeight.values[w ~/ 100 - 1], fontVariations: [FontVariation('wght', w.toDouble())]);

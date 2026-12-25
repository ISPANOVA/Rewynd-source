import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/app_state.dart';

/// Colours. The background is a touch warm, like the app on the PC; the accent is the player's own choice.
class C {
  static Color get bg => app.black ? const Color(0xFF000000) : const Color(0xFF0A0A0D);
  static Color get card => app.black ? const Color(0xFF0D0D10) : const Color(0xFF131318);
  static Color get card2 => app.black ? const Color(0xFF16161A) : const Color(0xFF1C1C23);
  static Color get card3 => const Color(0xFF292932);
  static const line = Color(0x14FFFFFF);
  static const line2 = Color(0x26FFFFFF);
  static const text = Color(0xFFF5F2EA);
  static const text2 = Color(0xFFB9B3A8);
  static const mute = Color(0xFF87817A);
  static const ok = Color(0xFF4ADE80);
  static const bad = Color(0xFFFF5D64);
  static const gold = Color(0xFFFFC93C);
  static Color get a => app.accent;
  static Color get onA => a.computeLuminance() > .42 ? const Color(0xFF16100C) : Colors.white;

  static const accents = [0xFFFF5B3A, 0xFFFFC93C, 0xFF3FD18B, 0xFF38BDF8, 0xFF7C6CFF, 0xFFFF4FB8, 0xFFE8E4DA];
}

ThemeData buildTheme() {
  final s = ColorScheme.dark(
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
  final base = ThemeData(useMaterial3: true, colorScheme: s, fontFamily: 'Alexandria', brightness: Brightness.dark);
  TextStyle v(double size, int w, [double h = 1.4]) =>
      TextStyle(fontFamily: 'Alexandria', fontSize: size, height: h, color: C.text, fontWeight: FontWeight.values[w ~/ 100 - 1], fontVariations: [FontVariation('wght', w.toDouble())]);
  return base.copyWith(
    scaffoldBackgroundColor: C.bg,
    canvasColor: C.bg,
    splashColor: Colors.white10,
    highlightColor: Colors.white.withValues(alpha: .04),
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
        titleTextStyle: v(18, 700),
        systemOverlayStyle: const SystemUiOverlayStyle(
            statusBarColor: Colors.transparent, statusBarIconBrightness: Brightness.light, statusBarBrightness: Brightness.dark, systemNavigationBarColor: Colors.transparent)),
    bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: C.card,
        surfaceTintColor: Colors.transparent,
        modalBarrierColor: Colors.black.withValues(alpha: .6),
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24)))),
    dialogTheme: DialogThemeData(backgroundColor: C.card, surfaceTintColor: Colors.transparent, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22))),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: C.card2,
      hintStyle: v(14, 400).copyWith(color: C.mute),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
      counterStyle: v(11, 400).copyWith(color: C.mute),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: C.a, width: 1.4)),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.onA : C.text2),
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.a : C.card3),
      trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent),
    ),
    sliderTheme: SliderThemeData(activeTrackColor: C.a, thumbColor: Colors.white, inactiveTrackColor: C.card3, overlayColor: C.a.withValues(alpha: .15), trackHeight: 3),
    snackBarTheme: SnackBarThemeData(
        backgroundColor: C.card3, contentTextStyle: v(14, 500), behavior: SnackBarBehavior.floating, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14))),
    tabBarTheme: TabBarThemeData(
        dividerColor: C.line, indicatorColor: C.a, labelColor: C.text, unselectedLabelColor: C.mute, labelStyle: v(14, 600), unselectedLabelStyle: v(14, 500), indicatorSize: TabBarIndicatorSize.label),
    pageTransitionsTheme: const PageTransitionsTheme(builders: {
      TargetPlatform.android: PredictiveBackPageTransitionsBuilder(),
      TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
    }),
  );
}

TextStyle ts(double size, {int w = 400, Color? c, double? h}) =>
    TextStyle(fontSize: size, color: c ?? C.text, height: h, fontWeight: FontWeight.values[w ~/ 100 - 1], fontVariations: [FontVariation('wght', w.toDouble())]);

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:qumrh/core/app_state.dart';
import 'package:qumrh/ui/flow.dart';
import 'package:shared_preferences/shared_preferences.dart';

Widget page(Widget w, {TextDirection dir = TextDirection.rtl}) => MaterialApp(home: Directionality(textDirection: dir, child: Scaffold(body: Center(child: w))));
String shown(WidgetTester t) => t.widgetList<Text>(find.byType(Text)).map((x) => x.data).join();

double drawn(WidgetTester t) => ((t.widget<CustomPaint>(find.descendant(of: find.byType(QSwitch), matching: find.byType(CustomPaint))).painter as dynamic).v as double);

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    app.prefs = await SharedPreferences.getInstance();
  });

  testWidgets('a number turns to the new one and stops', (t) async {
    const st = TextStyle(fontSize: 20);
    for (final (a, b) in [('9', '10'), ('100', '99'), ('1.2K', '1.3K'), ('0:59', '1:00'), ('7', '7'), ('15', '14')]) {
      await t.pumpWidget(page(Num(a, style: st)));
      expect(shown(t), a);
      await t.pumpWidget(page(Num(b, style: st)));
      await t.pump(const Duration(milliseconds: 60));
      if (a != b) expect(find.byType(ClipRect).evaluate().isNotEmpty, true, reason: '$a → $b does not turn');
      await t.pumpAndSettle(); // nothing keeps drawing afterwards
      expect(shown(t), b);
      await t.pumpWidget(const SizedBox());
    }
  });

  testWidgets('a number changed while it still turns ends right', (t) async {
    const st = TextStyle(fontSize: 20);
    for (final x in ['3', '8', '2', '9', '0', '5']) {
      await t.pumpWidget(page(Num(x, style: st)));
      await t.pump(const Duration(milliseconds: 90));
    }
    await t.pumpAndSettle();
    expect(shown(t), '5');
  });

  testWidgets('the first count starts from zero', (t) async {
    await t.pumpWidget(page(const Num('105', style: TextStyle(fontSize: 20), from: '0')));
    await t.pumpAndSettle();
    expect(shown(t), '105');
  });

  for (final dir in TextDirection.values) {
    testWidgets('the switch: touched and slid ($dir)', (t) async {
      var v = false;
      await t.pumpWidget(page(StatefulBuilder(builder: (_, set) => QSwitch(value: v, onChanged: (x) => set(() => v = x))), dir: dir));
      await t.tap(find.byType(QSwitch));
      await t.pumpAndSettle();
      expect(v, true);
      expect(drawn(t), 1); // and it looks so
      final to = dir == TextDirection.rtl ? 1.0 : -1.0; // towards "off"
      await t.fling(find.byType(QSwitch), Offset(30 * to, 0), 600);
      await t.pumpAndSettle();
      expect(v, false);
      await t.fling(find.byType(QSwitch), Offset(30 * to, 0), 600);
      await t.pumpAndSettle();
      expect(v, false);
    });

    testWidgets('the tape: every mark can be chosen ($dir)', (t) async {
      const lens = [15, 30, 60, 300, 600];
      var v = 60;
      await t.pumpWidget(page(SizedBox(width: 350, child: SingleChildScrollView(child: StatefulBuilder(builder: (_, set) => Tape(lens: lens, value: v, held: 42, name: (s) => '$s', onChanged: (x) => set(() => v = x))))), dir: dir));
      final r = t.getRect(find.byType(Tape));
      for (final (i, s) in lens.indexed) {
        final x = (i + .5) * r.width / lens.length;
        await t.tapAt(Offset(dir == TextDirection.rtl ? r.right - x : r.left + x, r.top + 20));
        await t.pumpAndSettle();
        expect(v, s);
      }
    });
  }

  testWidgets('a switch that is off for now does not answer', (t) async {
    await t.pumpWidget(page(const QSwitch(value: true, onChanged: null)));
    await t.tap(find.byType(QSwitch));
    await t.pumpAndSettle();
  });
}

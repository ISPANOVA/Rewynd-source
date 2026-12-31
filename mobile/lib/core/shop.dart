import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:in_app_purchase_android/in_app_purchase_android.dart';
import 'package:in_app_purchase_platform_interface/in_app_purchase_platform_interface.dart';

import '../ui/kit.dart' show toast;
import 'api.dart';
import 'app_state.dart';

/// One way to pay for Pro, with Google Play's own price for this phone's country.
class Plan {
  Plan(this.id, this.price, this.trialDays, [this._pick]);

  /// monthly or yearly
  final String id;
  final String price;

  /// Free days at the start; 0 when this Google account already had them.
  final int trialDays;
  final GooglePlayProductDetails? _pick;
}

/// Qumrh Pro through Google Play. Nothing here decides who has Pro: the purchase goes to the server, which asks Google.
/// Only on Android; the connection to Google Play opens when it is needed, not at every start.
class Shop extends ChangeNotifier {
  static const product = 'qumrh_pro';
  static bool get here => _demo || (!kIsWeb && defaultTargetPlatform == TargetPlatform.android);

  /// Only for looking at the page in a browser while building the app: made-up prices, nothing can be bought.
  static const _demo = bool.fromEnvironment('QSHOP');

  List<Plan> plans = [];
  bool loading = false, busy = false, failed = false;
  bool _on = false;
  StreamSubscription<List<PurchaseDetails>>? _sub;
  final _going = <String>{}; // purchases the server is looking at now
  Completer<int>? _asked; // "restore": how many were found

  InAppPurchasePlatform get _play => InAppPurchasePlatform.instance;

  void _open() {
    if (_on) return;
    _on = true;
    InAppPurchaseAndroidPlatform.registerPlatform();
    _sub = _play.purchaseStream.listen(_got, onError: (_) => _idle());
  }

  void _idle() {
    busy = false;
    notifyListeners();
  }

  static int days(String iso) {
    final m = RegExp(r'^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?$').firstMatch(iso);
    if (m == null) return 0;
    int n(int i) => int.tryParse(m.group(i) ?? '') ?? 0;
    return n(1) * 365 + n(2) * 30 + n(3) * 7 + n(4);
  }

  Future<void> load() async {
    if (!here || loading) return;
    if (_demo) {
      plans = [Plan('yearly', r'$13.99', 7), Plan('monthly', r'$1.19', 7)];
      return notifyListeners();
    }
    loading = true;
    failed = false;
    notifyListeners();
    try {
      _open();
      if (!await _play.isAvailable()) throw StateError('no play');
      final r = await _play.queryProductDetails({product});
      final best = <String, Plan>{};
      for (final p in r.productDetails.whereType<GooglePlayProductDetails>()) {
        final o = p.productDetails.subscriptionOfferDetails?[p.subscriptionIndex ?? 0];
        if (o == null || o.pricingPhases.isEmpty) continue;
        final first = o.pricingPhases.first;
        final free = first.priceAmountMicros == 0 ? days(first.billingPeriod) * (first.billingCycleCount < 1 ? 1 : first.billingCycleCount) : 0;
        final had = best[o.basePlanId];
        if (had == null || free > had.trialDays) best[o.basePlanId] = Plan(o.basePlanId, o.pricingPhases.last.formattedPrice, free, p);
      }
      plans = [for (final k in ['yearly', 'monthly']) ?best[k]];
      failed = plans.isEmpty;
    } catch (_) {
      failed = true;
    }
    loading = false;
    notifyListeners();
  }

  Future<void> buy(Plan p) async {
    final d = p._pick, me = app.me;
    if (busy || d == null || me == null) return;
    busy = true;
    notifyListeners();
    try {
      // the account's id goes along, so Google can tell the server who it was bought for
      final ok = await _play.buyNonConsumable(purchaseParam: GooglePlayPurchaseParam(productDetails: d, offerToken: d.offerToken, applicationUserName: me.id));
      if (!ok) throw StateError('not opened');
    } catch (_) {
      _idle();
      toast(L('لم يفتح Google Play. حاول مرة أخرى.', 'Google Play did not open. Try again.'));
    }
  }

  /// Asks Google Play what this phone's Google account already has: after a new phone, or when the internet dropped right after paying.
  Future<int> restore() async {
    if (_demo || !here || !app.signedIn) return 0;
    _open();
    final c = _asked = Completer<int>();
    try {
      if (!await _play.isAvailable()) return 0;
      await _play.restorePurchases();
      return await c.future.timeout(const Duration(seconds: 25), onTimeout: () => 0);
    } catch (_) {
      return 0;
    } finally {
      _asked = null;
    }
  }

  /// At a start: only for an account without Pro, once a day, or when a payment is still waiting for the server's answer.
  Future<void> look() async {
    if (_demo || !here || app.me == null) return;
    final waits = app.prefs.getBool('shopWait') ?? false;
    if (!waits && (app.me!.proOn || DateTime.now().millisecondsSinceEpoch - (app.prefs.getInt('shopAt') ?? 0) < 864e5)) return;
    await app.prefs.setInt('shopAt', DateTime.now().millisecondsSinceEpoch);
    await restore();
  }

  Future<void> _got(List<PurchaseDetails> all) async {
    final asked = _asked;
    var n = 0;
    for (final p in all) {
      if (p.productID.isNotEmpty && p.productID != product) continue;
      switch (p.status) {
        case PurchaseStatus.pending:
          if (asked == null) toast(L('الدفع قيد المراجعة عند Google. يتفعّل Pro وحده عندما يكتمل.', 'Google is still checking the payment. Pro turns on by itself when it is done.'));
          unawaited(app.prefs.setBool('shopWait', true));
        case PurchaseStatus.error:
          if (asked == null) {
            final own = p.error?.message.contains('itemAlreadyOwned') ?? false;
            if (own) {
              _idle();
              unawaited(restore());
              return;
            }
            toast(L('لم يكتمل الدفع، ولم يُخصم منك شيء.', 'The payment did not go through. You were not charged.'));
          }
        case PurchaseStatus.canceled:
          break;
        case PurchaseStatus.purchased:
        case PurchaseStatus.restored:
          if (await _tell(p, quiet: asked != null)) n++;
      }
    }
    if (asked != null && !asked.isCompleted) asked.complete(n);
    _idle();
  }

  Future<bool> _tell(PurchaseDetails p, {required bool quiet}) async {
    final token = p.verificationData.serverVerificationData;
    if (token.isEmpty || !app.signedIn || !_going.add(token)) return false;
    await app.prefs.setBool('shopWait', true);
    try {
      for (var i = 0; ; i++) {
        try {
          final r = await Api.post('/api/s/pro/play', {'token': token});
          await app.prefs.setBool('shopWait', false);
          if (r['pro'] == true) {
            if (p.pendingCompletePurchase) await _play.completePurchase(p);
            final had = app.me?.proOn ?? false;
            await app.refreshMe();
            if (!had && !quiet) toast(L('تم! أنت الآن على Qumrh Pro ✨', 'Done! You are on Qumrh Pro ✨'));
            return true;
          }
          return false;
        } on ApiError catch (e) {
          // no internet, or Google did not answer the server: a few more tries now, and again at the next start
          final later = e.offline || e.status >= 500;
          if (later && i < 3) {
            await Future<void>.delayed(Duration(seconds: 2 + i * 3));
            continue;
          }
          if (!later) await app.prefs.setBool('shopWait', false);
          if (!quiet) toast(later ? L('تم الدفع، ويتفعّل Pro خلال وقت قصير.', 'Paid. Pro turns on in a short while.') : e.code == 'other account' ? L('هذا الاشتراك مربوط بحساب Qumrh آخر.', 'This subscription belongs to another Qumrh account.') : L('لم نتمكن من تأكيد الدفع. تواصل مع الدعم.', 'We could not confirm the payment. Contact support.'));
          return false;
        }
      }
    } finally {
      _going.remove(token);
    }
  }

  @override
  void dispose() {
    unawaited(_sub?.cancel());
    super.dispose();
  }
}

final shop = Shop();

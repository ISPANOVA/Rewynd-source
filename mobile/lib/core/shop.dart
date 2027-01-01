import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:in_app_purchase_android/in_app_purchase_android.dart';
import 'package:in_app_purchase_platform_interface/in_app_purchase_platform_interface.dart';
import 'package:in_app_purchase_storekit/in_app_purchase_storekit.dart';
import 'package:in_app_purchase_storekit/store_kit_2_wrappers.dart';

import '../ui/kit.dart' show toast;
import 'api.dart';
import 'app_state.dart';

/// One way to pay for Pro, with the store's own price for this phone's country.
class Plan {
  Plan(this.id, this.price, this.trialDays, [this._pick]);

  /// monthly or yearly
  final String id;
  final String price;

  /// Free days at the start; 0 when this store account already had them.
  final int trialDays;
  final ProductDetails? _pick;
}

/// Qumrh Pro through the phone's store: Google Play or the App Store. Nothing here decides who has Pro: the purchase goes to the server, which
/// asks Google, or checks Apple's signature. The connection to the store opens when it is needed, not at every start.
class Shop extends ChangeNotifier {
  static const product = 'qumrh_pro';
  static const _apple = {'qumrh_pro_yearly': 'yearly', 'qumrh_pro_monthly': 'monthly'};
  static bool get ios => _demoIos || (!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS);
  static bool get here => _demo || ios || (!kIsWeb && defaultTargetPlatform == TargetPlatform.android);
  static String get store => ios ? 'App Store' : 'Google Play';

  /// Only for looking at the page in a browser while building the app: made-up prices, nothing can be bought.
  static const _demo = bool.fromEnvironment('QSHOP');
  static const _demoIos = bool.fromEnvironment('QSHOPIOS');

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
    ios ? InAppPurchaseStoreKitPlatform.registerPlatform() : InAppPurchaseAndroidPlatform.registerPlatform();
    _sub = _play.purchaseStream.listen(_got, onError: (_) => _idle());
  }

  void _idle() {
    busy = false;
    notifyListeners();
  }

  /// The App Store only carries a UUID along with a purchase, so the account's id is written inside one: its length, then its letters.
  static String? uuid(String id) {
    final b = utf8.encode(id);
    if (b.isEmpty || b.length > 15) return null;
    final h = [b.length, ...b, for (var i = b.length; i < 15; i++) 0].map((x) => x.toRadixString(16).padLeft(2, '0')).join();
    return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}';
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
      plans = [Plan('yearly', r'$13.99', 0), Plan('monthly', r'$1.19', 0)];
      return notifyListeners();
    }
    loading = true;
    failed = false;
    notifyListeners();
    try {
      _open();
      if (!await _play.isAvailable()) throw StateError('no store');
      final r = await _play.queryProductDetails(ios ? _apple.keys.toSet() : {product});
      final best = <String, Plan>{};
      if (ios) {
        for (final p in r.productDetails) {
          final k = _apple[p.id];
          if (k != null) best[k] = Plan(k, p.price, 0, p);
        }
      }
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
      // the account's id goes along, so the store can tell the server who it was bought for
      final ok = await _play.buyNonConsumable(purchaseParam: d is GooglePlayProductDetails ? GooglePlayPurchaseParam(productDetails: d, offerToken: d.offerToken, applicationUserName: me.id) : PurchaseParam(productDetails: d, applicationUserName: uuid(me.id)));
      if (!ok) throw StateError('not opened');
      if (ios) _idle(); // Apple's sheet is closed by now: what came of it arrives by itself
    } catch (e) {
      _idle();
      // an earlier payment of the same plan that never reached the server: take that one instead
      if (ios && '$e'.contains('duplicate') && await restore() > 0) return;
      toast(L('لم يفتح $store. حاول مرة أخرى.', '$store did not open. Try again.'));
    }
  }

  /// Asks the store what this phone's account with it already has: after a new phone, or when the internet dropped right after paying.
  Future<int> restore() async {
    if (_demo || !here || !app.signedIn) return 0;
    _open();
    if (ios) {
      try {
        var n = 0;
        for (final t in await SK2Transaction.currentEntitlements()) {
          if (_apple.containsKey(t.productId) && await _send(t.receiptData ?? '', quiet: true, done: () => SK2Transaction.finish(int.parse(t.id)))) n++;
        }
        return n;
      } catch (_) {
        return 0;
      }
    }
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
      if (p.productID.isNotEmpty && p.productID != product && !_apple.containsKey(p.productID)) continue;
      switch (p.status) {
        case PurchaseStatus.pending:
          if (asked == null) toast(L('الدفع قيد المراجعة عند ${ios ? 'Apple' : 'Google'}. يتفعّل Pro وحده عندما يكتمل.', '${ios ? 'Apple' : 'Google'} is still checking the payment. Pro turns on by itself when it is done.'));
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

  // a renewal that arrives while the app is open is not news for the player: only a purchase made now is
  Future<bool> _tell(PurchaseDetails p, {required bool quiet}) =>
      _send(p.verificationData.serverVerificationData, quiet: quiet || (ios && (app.me?.proOn ?? false)), done: p.pendingCompletePurchase ? () => _play.completePurchase(p) : null);

  Future<bool> _send(String token, {required bool quiet, Future<void> Function()? done}) async {
    if (token.isEmpty || !app.signedIn || !_going.add(token)) return false;
    await app.prefs.setBool('shopWait', true);
    try {
      for (var i = 0; ; i++) {
        try {
          final r = await Api.post(ios ? '/api/s/pro/apple' : '/api/s/pro/play', {'token': token});
          await app.prefs.setBool('shopWait', false);
          if (r['pro'] == true) {
            await done?.call();
            final had = app.me?.proOn ?? false;
            await app.refreshMe();
            if (!had && !quiet) toast(L('تم! أنت الآن على Qumrh Pro ✨', 'Done! You are on Qumrh Pro ✨'));
            return true;
          }
          if (ios) await done?.call(); // over (or given back): the App Store need not bring it up at every start
          return false;
        } on ApiError catch (e) {
          // no internet, or the server could not be asked: a few more tries now, and again at the next start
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

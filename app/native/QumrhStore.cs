// Qumrh 1.3.8 — the bridge to the Microsoft Store for Qumrh Pro (works only in the Store version of the app).
// One command per run, one JSON line out:
//   qumrh-store license                    -> the Pro add-ons this Windows account owns (from the Store, cached by Windows)
//   qumrh-store products <id,id>           -> name and local price of each Pro plan (as the Store shows it in this country)
//   qumrh-store buy <storeId> <hwnd>       -> opens the Store's own payment window over the Qumrh window
//   qumrh-store key <ticket> <userId>      -> a short-lived key qumrh.com uses to ask Microsoft what this player owns
//   qumrh-store updates | update <hwnd>    -> 1.3.9: a newer Qumrh in the Store? / install it (the Store shows its progress)
// No card or password ever passes through Qumrh: the Store window handles the payment.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Windows.Foundation;
using Windows.Services.Store;

[ComImport, Guid("3E68D4BD-7135-4D10-8018-9FB6D9F33FA1"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IInitializeWithWindow { void Initialize(IntPtr hwnd); }

static class QumrhStore
{
    static string Q(string s)
    {
        if (s == null) return "null";
        var b = new StringBuilder("\"");
        foreach (char c in s)
        {
            if (c == '"' || c == '\\') b.Append('\\').Append(c);
            else if (c < 0x20) b.AppendFormat("\\u{0:x4}", (int)c);
            else b.Append(c);
        }
        return b.Append('"').ToString();
    }
    // waits for one of the Store's answers (without the SDK's task helpers, so it builds with what Windows itself has)
    static T Wait<T>(IAsyncOperation<T> op) { while (op.Status == AsyncStatus.Started) Thread.Sleep(30); return op.GetResults(); }
    static T WaitP<T, P>(IAsyncOperationWithProgress<T, P> op) { while (op.Status == AsyncStatus.Started) Thread.Sleep(50); return op.GetResults(); }
    static void Out(string json) { Console.OutputEncoding = Encoding.UTF8; Console.WriteLine(json); }

    [MTAThread] // waits for the Store's answers without blocking a window thread
    static int Main(string[] a)
    {
        try
        {
            if (a.Length == 0) { Out("{\"error\":\"no command\"}"); return 2; }
            StoreContext ctx = StoreContext.GetDefault();
            switch (a[0])
            {
                case "license":
                {
                    StoreAppLicense lic = Wait(ctx.GetAppLicenseAsync());
                    var items = new List<string>();
                    foreach (var kv in lic.AddOnLicenses)
                    {
                        StoreLicense l = kv.Value;
                        items.Add("{\"id\":" + Q(l.SkuStoreId) + ",\"token\":" + Q(l.InAppOfferToken) + ",\"active\":" + (l.IsActive ? "true" : "false") +
                            ",\"until\":" + Q(l.ExpirationDate.ToUniversalTime().ToString("o")) + "}");
                    }
                    Out("{\"store\":true,\"active\":" + (lic.IsActive ? "true" : "false") + ",\"trial\":" + (lic.IsTrial ? "true" : "false") + ",\"addons\":[" + string.Join(",", items) + "]}");
                    return 0;
                }
                case "products":
                {
                    var ids = new List<string>((a.Length > 1 ? a[1] : "").Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries));
                    StoreProductQueryResult r = Wait(ctx.GetStoreProductsAsync(new[] { "Durable" }, ids)); // subscriptions are durable add-ons
                    if (r.ExtendedError != null) { Out("{\"error\":" + Q(r.ExtendedError.Message) + "}"); return 1; }
                    var items = new List<string>();
                    foreach (var kv in r.Products)
                    {
                        StoreProduct p = kv.Value; string per = "";
                        foreach (StoreSku sku in p.Skus) if (sku.IsSubscription && sku.SubscriptionInfo != null) { per = sku.SubscriptionInfo.BillingPeriod + " " + sku.SubscriptionInfo.BillingPeriodUnit; if (sku.SubscriptionInfo.HasTrialPeriod) per += " trial " + sku.SubscriptionInfo.TrialPeriod + " " + sku.SubscriptionInfo.TrialPeriodUnit; break; }
                        items.Add("{\"id\":" + Q(p.StoreId) + ",\"title\":" + Q(p.Title) + ",\"price\":" + Q(p.Price.FormattedRecurrencePrice != null && p.Price.FormattedRecurrencePrice.Length > 0 ? p.Price.FormattedRecurrencePrice : p.Price.FormattedPrice) +
                            ",\"base\":" + Q(p.Price.FormattedBasePrice) + ",\"owned\":" + (p.IsInUserCollection ? "true" : "false") + ",\"period\":" + Q(per) + "}");
                    }
                    Out("{\"products\":[" + string.Join(",", items) + "]}");
                    return 0;
                }
                case "buy":
                {
                    if (a.Length < 3) { Out("{\"error\":\"buy needs a store id and a window\"}"); return 2; }
                    // the Store's payment window opens over Qumrh's own window (a desktop app has to say which one)
                    ((IInitializeWithWindow)(object)ctx).Initialize(new IntPtr(long.Parse(a[2])));
                    StorePurchaseResult r = Wait(ctx.RequestPurchaseAsync(a[1]));
                    Out("{\"status\":" + Q(r.Status.ToString()) + (r.ExtendedError != null ? ",\"error\":" + Q(r.ExtendedError.Message) : "") + "}");
                    return 0;
                }
                case "updates": // 1.3.9: does the Store have a newer Qumrh? (Windows updates it by itself too; this lets Qumrh say so)
                {
                    var ups = Wait(ctx.GetAppAndOptionalStorePackageUpdatesAsync());
                    Out("{\"count\":" + ups.Count + "}");
                    return 0;
                }
                case "update": // downloads and installs the Store's update; the Store's own window asks and shows the progress
                {
                    if (a.Length < 2) { Out("{\"error\":\"update needs a window\"}"); return 2; }
                    ((IInitializeWithWindow)(object)ctx).Initialize(new IntPtr(long.Parse(a[1])));
                    var ups = Wait(ctx.GetAppAndOptionalStorePackageUpdatesAsync());
                    if (ups.Count == 0) { Out("{\"status\":\"None\"}"); return 0; }
                    StorePackageUpdateResult r = WaitP(ctx.RequestDownloadAndInstallStorePackageUpdatesAsync(ups));
                    Out("{\"status\":" + Q(r.OverallState.ToString()) + "}");
                    return 0;
                }
                case "key":
                {
                    if (a.Length < 3) { Out("{\"error\":\"key needs a ticket and a user\"}"); return 2; }
                    string k = Wait(ctx.GetCustomerPurchaseIdAsync(a[1], a[2]));
                    Out("{\"key\":" + Q(k) + "}");
                    return 0;
                }
            }
            Out("{\"error\":\"unknown command\"}"); return 2;
        }
        catch (Exception e)
        {
            // outside the Store version Windows has no Store identity for the app: say so plainly
            bool noPkg = (uint)e.HResult == 0x80073D54 || (uint)e.HResult == 0x80070490 || e is InvalidOperationException;
            Out("{\"error\":" + Q(e.Message) + ",\"code\":" + Q(((uint)e.HResult).ToString("x8")) + (noPkg ? ",\"notStore\":true" : "") + "}");
            return 1;
        }
    }
}

import Flutter
import MetricKit
import UIKit
import UserNotifications
import background_downloader
import workmanager_apple

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate, MXMetricManagerSubscriber {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // the check for new messages while the app is closed (iOS decides when it runs)
    WorkmanagerPlugin.setPluginRegistrantCallback { registry in
      GeneratedPluginRegistrant.register(with: registry)
    }
    WorkmanagerPlugin.registerPeriodicTask(withIdentifier: "com.qumrh.app.check", earliestBeginInSeconds: NSNumber(value: 15 * 60))
    UNUserNotificationCenter.current().delegate = self as? UNUserNotificationCenterDelegate
    MXMetricManager.shared.add(self)
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    guard let r = engineBridge.pluginRegistry.registrar(forPlugin: "QumrhPhone") else { return }
    FlutterMethodChannel(name: "qumrh/phone", binaryMessenger: r.messenger()).setMethodCallHandler { call, result in
      switch call.method {
      case "device":
        var u = utsname()
        uname(&u)
        let model = withUnsafePointer(to: &u.machine) { $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) } }
        result(["model": model, "os": "iOS \(UIDevice.current.systemVersion)"])
      case "ends":
        let l = UserDefaults.standard.array(forKey: "qumrhEnds") as? [[String: String]] ?? []
        UserDefaults.standard.removeObject(forKey: "qumrhEnds")
        result(l)
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }

  // a post that finished while the app was closed: iOS wakes the app for a moment to hear about it
  override func application(_ application: UIApplication, handleEventsForBackgroundURLSession identifier: String, completionHandler: @escaping () -> Void) {
    if BDPlugin.handleEventsForBackgroundURLSession(identifier: identifier, completionHandler: completionHandler) { return }
    super.application(application, handleEventsForBackgroundURLSession: identifier, completionHandler: completionHandler)
  }

  // how the app ended when it was not the player closing it: iOS says so the next time it is open
  func didReceive(_ payloads: [MXDiagnosticPayload]) {
    var l = UserDefaults.standard.array(forKey: "qumrhEnds") as? [[String: String]] ?? []
    for p in payloads {
      for c in p.crashDiagnostics ?? [] {
        l.append(["why": "crash", "msg": "\(c.terminationReason ?? "") type \(c.exceptionType ?? 0) signal \(c.signal ?? 0)", "log": String((String(data: c.callStackTree.jsonRepresentation(), encoding: .utf8) ?? "").prefix(18000))])
      }
      for h in p.hangDiagnostics ?? [] {
        l.append(["why": "not responding", "msg": "\(h.hangDuration)", "log": String((String(data: h.callStackTree.jsonRepresentation(), encoding: .utf8) ?? "").prefix(18000))])
      }
    }
    UserDefaults.standard.set(Array(l.suffix(3)), forKey: "qumrhEnds")
  }
}

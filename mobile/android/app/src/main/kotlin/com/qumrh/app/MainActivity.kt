package com.qumrh.app

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.core.content.IntentCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import kotlin.concurrent.thread

/** Takes the videos other apps share with Qumrh: copies them into the app's temporary folder and hands their paths over. */
class MainActivity : FlutterActivity() {
    private var channel: MethodChannel? = null
    private var waiting: List<String> = emptyList()
    private var listening = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) take(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        take(intent)
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "qumrh/incoming").apply {
            setMethodCallHandler { call, result ->
                if (call.method == "first") {
                    listening = true
                    result.success(waiting)
                    waiting = emptyList()
                } else {
                    result.notImplemented()
                }
            }
        }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "qumrh/phone").setMethodCallHandler { call, result ->
            when (call.method) {
                "device" -> result.success(mapOf("model" to "${Build.MANUFACTURER} ${Build.MODEL}", "os" to "Android ${Build.VERSION.RELEASE} (${Build.VERSION.SDK_INT})"))
                "ends" -> result.success(runCatching { ends((call.arguments as? Number)?.toLong() ?: 0L) }.getOrDefault(emptyList()))
                else -> result.notImplemented()
            }
        }
    }

    /** How the app ended the last times when it was not the player closing it (Android 11 and newer keep a note of that). */
    private fun ends(since: Long): List<Map<String, Any?>> {
        if (Build.VERSION.SDK_INT < 30) return emptyList()
        val l = getSystemService(ActivityManager::class.java).getHistoricalProcessExitReasons(packageName, 0, 8)
        return l.filter { it.timestamp > since && since > 0 }.mapNotNull { x ->
            val why = when (x.reason) {
                ApplicationExitInfo.REASON_CRASH -> "crash"
                ApplicationExitInfo.REASON_CRASH_NATIVE -> "native crash"
                ApplicationExitInfo.REASON_ANR -> "not responding"
                ApplicationExitInfo.REASON_LOW_MEMORY -> if (x.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND) "out of memory" else return@mapNotNull null
                else -> return@mapNotNull null
            }
            val log = if (x.reason == ApplicationExitInfo.REASON_ANR) runCatching { x.traceInputStream?.bufferedReader()?.use { it.readText().take(18000) } }.getOrNull() else null
            mapOf("why" to why, "msg" to (x.description ?: ""), "log" to "at ${x.timestamp} memory ${x.pss / 1024} MB\n${log ?: ""}")
        }
    }

    private fun take(i: Intent?) {
        val uris: List<Uri> = when (i?.action) {
            Intent.ACTION_SEND -> listOfNotNull(IntentCompat.getParcelableExtra(i, Intent.EXTRA_STREAM, Uri::class.java))
            Intent.ACTION_SEND_MULTIPLE -> IntentCompat.getParcelableArrayListExtra(i, Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
            else -> return
        }.filter { it.scheme == "content" }.take(10)
        if (uris.isEmpty()) return
        thread {
            val dir = File(cacheDir, "shared").apply { mkdirs() }
            val files = uris.mapIndexedNotNull { n, u ->
                runCatching {
                    val f = File(dir, "in-${System.currentTimeMillis()}-$n.mp4")
                    contentResolver.openInputStream(u)!!.use { a -> f.outputStream().use { b -> a.copyTo(b) } }
                    f.path
                }.getOrNull()
            }
            runOnUiThread {
                if (files.isNotEmpty()) {
                    if (listening) channel?.invokeMethod("videos", files) else waiting = files
                }
            }
        }
    }
}

package com.qumrh.app

import android.content.Intent
import android.net.Uri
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

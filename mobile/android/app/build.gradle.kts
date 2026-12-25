plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "com.qumrh.app"
    compileSdk = 37 // the notices plugin asks for it
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }

    defaultConfig {
        applicationId = "com.qumrh.app"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    // The trial key: it only signs copies for testing (it is not the key for Google Play). With the real key in
    // QUMRH_KEYSTORE / QUMRH_KEY_PASS the same build is signed for the store.
    signingConfigs {
        create("trial") {
            storeFile = file("trial.jks")
            storePassword = "qumrh-trial"
            keyAlias = "trial"
            keyPassword = "qumrh-trial"
        }
        System.getenv("QUMRH_KEYSTORE")?.let { path ->
            create("store") {
                storeFile = file(path)
                storePassword = System.getenv("QUMRH_KEY_PASS")
                keyAlias = System.getenv("QUMRH_KEY_ALIAS") ?: "upload"
                keyPassword = System.getenv("QUMRH_KEY_PASS")
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("store") ?: signingConfigs.getByName("trial")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")
}

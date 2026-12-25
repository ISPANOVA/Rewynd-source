import java.util.Properties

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

    // The trial key: it only signs copies for testing (it is not the key for Google Play). With the real one,
    // upload.p12 (QUMRH_STORE=1) the same build is signed for the store.
    signingConfigs {
        create("trial") {
            storeFile = file("trial.jks")
            storePassword = "qumrh-trial"
            keyAlias = "trial"
            keyPassword = "qumrh-trial"
        }
        // for Google Play: QUMRH_STORE=1 signs with the upload key beside this file
        if (System.getenv("QUMRH_STORE") == "1") {
            val pass = Properties().apply { file("upload.properties").inputStream().use { load(it) } }.getProperty("storePassword")
            create("store") {
                storeFile = file("upload.p12")
                storeType = "PKCS12"
                storePassword = pass
                keyAlias = "upload"
                keyPassword = pass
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

// App de Android (punto de entrada): MainActivity, Application, manifiesto, íconos y firma para Google Play.
// Todo el código de la app (pantallas, datos, dominio) está en :composeApp y se comparte con iOS.
plugins {
    alias(libs.plugins.androidApplication)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_11)
    }
}

android {
    namespace = "pe.clinicacardenas.pacientes"
    compileSdk = libs.versions.android.compileSdk.get().toInt()

    defaultConfig {
        applicationId = "pe.clinicacardenas.pacientes"
        minSdk = libs.versions.android.minSdk.get().toInt()
        targetSdk = libs.versions.android.targetSdk.get().toInt()
        versionCode = 8
        versionName = "2.6.0"
    }
    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
    // Firma para Google Play: la llave NO se guarda en el repositorio; se pasa por variables de entorno
    // (CLINICA_KEYSTORE, CLINICA_KEYSTORE_PASSWORD, CLINICA_KEY_ALIAS, CLINICA_KEY_PASSWORD). Ver movil/PLAY_STORE.md.
    val keystore = System.getenv("CLINICA_KEYSTORE")?.let { file(it) }?.takeIf { it.exists() }
    signingConfigs {
        if (keystore != null) {
            create("release") {
                storeFile = keystore
                storePassword = System.getenv("CLINICA_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("CLINICA_KEY_ALIAS")
                keyPassword = System.getenv("CLINICA_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            if (keystore != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

dependencies {
    implementation(projects.composeApp)
    implementation(compose.runtime)
    implementation(compose.ui)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.core.ktx)
    implementation(libs.koin.core)
    implementation(libs.ktor.client.okhttp)
}

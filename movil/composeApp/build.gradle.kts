import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.androidMultiplatformLibrary)
    alias(libs.plugins.composeMultiplatform)
    alias(libs.plugins.composeCompiler)
    alias(libs.plugins.kotlinSerialization)
    alias(libs.plugins.sqldelight)
    alias(libs.plugins.kover)
}

kotlin {
    // Clock/Instant de la librería estándar (kotlin.time), que reemplazan a los de kotlinx-datetime 0.6.
    compilerOptions { optIn.add("kotlin.time.ExperimentalTime") }

    // AGP 9: el código compartido es una librería multiplataforma; la app de Android vive en :androidApp.
    android {
        namespace = "pe.clinicacardenas.pacientes.shared"
        compileSdk = libs.versions.android.compileSdk.get().toInt()
        minSdk = libs.versions.android.minSdk.get().toInt()
        compilerOptions {
            jvmTarget.set(JvmTarget.JVM_11)
        }
        // Recursos propios (ícono y canal de las notificaciones de recordatorio)
        androidResources {
            enable = true
        }
        // Pruebas del código común y de la base local en la JVM (antes testDebugUnitTest)
        withHostTestBuilder {}
    }

    // Compose Multiplatform 1.12 ya no publica para simuladores Intel (iosX64): iPhone y simulador Apple Silicon.
    listOf(iosArm64(), iosSimulatorArm64()).forEach { target ->
        target.binaries.framework {
            baseName = "ComposeApp"
            isStatic = true
            linkerOpts.add("-lsqlite3")
        }
    }

    sourceSets {
        androidMain.dependencies {
            implementation(libs.androidx.activity.compose)
            implementation(libs.androidx.core.ktx)
            implementation(libs.ktor.client.okhttp)
            implementation(libs.kotlinx.coroutines.android)
            implementation(libs.sqldelight.android.driver)
        }
        commonMain.dependencies {
            implementation(libs.compose.runtime)
            implementation(libs.compose.foundation)
            implementation(compose.material3)
            println("MATERIAL3=" + compose.material3)
            implementation(libs.compose.ui)
            implementation(libs.androidx.lifecycle.viewmodel.compose)
            implementation(libs.koin.core)
            implementation(libs.koin.compose)
            implementation(libs.koin.compose.viewmodel)
            implementation(libs.ktor.client.core)
            implementation(libs.ktor.client.content.negotiation)
            implementation(libs.ktor.serialization.kotlinx.json)
            implementation(libs.kotlinx.coroutines.core)
            implementation(libs.kotlinx.serialization.json)
            implementation(libs.kotlinx.datetime)
            implementation(libs.sqldelight.coroutines)
        }
        // Pruebas del código común (dominio y traducción de errores): se ejecutan en la JVM y en iOS.
        commonTest.dependencies {
            implementation(libs.kotlin.test)
            implementation(libs.kotlinx.coroutines.test)
            implementation(libs.ktor.client.mock)
        }
        // Pruebas de la capa de datos sobre una base SQLite real (en memoria) en la JVM.
        getByName("androidHostTest").dependencies { implementation(libs.sqldelight.sqlite.driver) }
        iosMain.dependencies {
            implementation(libs.ktor.client.darwin)
            implementation(libs.sqldelight.native.driver)
        }
    }
}

sqldelight {
    databases {
        create("ClinicaDb") {
            packageName.set("pe.clinicacardenas.pacientes.db")
        }
    }
}

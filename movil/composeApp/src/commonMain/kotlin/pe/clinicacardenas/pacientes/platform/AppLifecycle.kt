package pe.clinicacardenas.pacientes.platform

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlin.time.Clock

object AppLifecycle {
    private val _foreground = MutableStateFlow(true)
    val foreground: StateFlow<Boolean> = _foreground.asStateFlow()

    var backgroundSince: Long = 0L
        private set

    var lastTouch: Long = now()
        private set

    fun now(): Long = Clock.System.now().toEpochMilliseconds()

    fun onStart() {
        _foreground.value = true
    }

    fun onStop() {
        backgroundSince = now()
        _foreground.value = false
    }

    fun touched() {
        lastTouch = now()
    }

    fun consumeBackground(): Long {
        val t = backgroundSince
        backgroundSince = 0L
        return t
    }
}

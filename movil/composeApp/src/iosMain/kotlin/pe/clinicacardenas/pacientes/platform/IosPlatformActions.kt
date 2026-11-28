@file:OptIn(kotlinx.cinterop.ExperimentalForeignApi::class)

package pe.clinicacardenas.pacientes.platform

import kotlin.time.Instant
import kotlinx.datetime.number
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime
import platform.Foundation.NSDateComponents
import platform.Foundation.NSURL
import platform.LocalAuthentication.LAContext
import platform.LocalAuthentication.LAPolicyDeviceOwnerAuthentication
import platform.UserNotifications.UNTimeIntervalNotificationTrigger
import platform.darwin.dispatch_async
import platform.darwin.dispatch_get_main_queue
import platform.UIKit.UIApplication
import platform.UIKit.UIApplicationOpenSettingsURLString
import platform.UserNotifications.UNAuthorizationStatusAuthorized
import platform.UserNotifications.UNAuthorizationStatusDenied
import platform.UserNotifications.UNAuthorizationStatusProvisional
import platform.UserNotifications.UNAuthorizationOptionAlert
import platform.UserNotifications.UNAuthorizationOptionBadge
import platform.UserNotifications.UNAuthorizationOptionSound
import platform.UserNotifications.UNCalendarNotificationTrigger
import platform.UserNotifications.UNMutableNotificationContent
import platform.UserNotifications.UNNotificationRequest
import platform.UserNotifications.UNNotificationSound
import platform.UserNotifications.UNUserNotificationCenter

class IosPlatformActions : PlatformActions {
    override val name = "iOS"

    /** En el simulador de iOS, localhost es la propia Mac. */
    override val defaultServerUrl = "https://clinica-cardenas.chilecentral.cloudapp.azure.com"

    private val center get() = UNUserNotificationCenter.currentNotificationCenter()

    override fun openUrl(url: String) {
        val nsUrl = NSURL.URLWithString(url) ?: return
        UIApplication.sharedApplication.openURL(nsUrl, emptyMap<Any?, Any?>(), null)
    }

    override fun dial(phone: String) = openUrl("tel:" + phone.filter { it.isDigit() || it == '+' })

    /** iOS no permite abrir el formulario de calendario sin EventKitUI; usamos Google Calendar en el navegador. */
    override fun addToCalendar(title: String, startEpochMillis: Long, endEpochMillis: Long, location: String, details: String) {
        fun stamp(ms: Long): String {
            val t = Instant.fromEpochMilliseconds(ms).toLocalDateTime(TimeZone.UTC)
            fun p(n: Int) = n.toString().padStart(2, '0')
            return "${t.year}${p(t.month.number)}${p(t.day)}T${p(t.hour)}${p(t.minute)}00Z"
        }
        fun enc(s: String) = s.encodeToByteArray().joinToString("") { b ->
            val c = b.toInt() and 0xFF
            if (c.toChar().isLetterOrDigit() && c < 128) c.toChar().toString() else "%" + c.toString(16).uppercase().padStart(2, '0')
        }
        openUrl(
            "https://calendar.google.com/calendar/render?action=TEMPLATE&text=${enc(title)}" +
                "&dates=${stamp(startEpochMillis)}/${stamp(endEpochMillis)}&location=${enc(location)}&details=${enc(details)}",
        )
    }

    override fun scheduleReminders(reminders: List<Reminder>): Int {
        center.removeAllPendingNotificationRequests()
        if (reminders.isEmpty()) return 0
        center.requestAuthorizationWithOptions(UNAuthorizationOptionAlert or UNAuthorizationOptionSound or UNAuthorizationOptionBadge) { granted, _ ->
            if (!granted) return@requestAuthorizationWithOptions
            reminders.forEach { r ->
                val t = Instant.fromEpochMilliseconds(r.atEpochMillis).toLocalDateTime(TimeZone.currentSystemDefault())
                val date = NSDateComponents().apply {
                    year = t.year.toLong()
                    month = t.month.number.toLong()
                    day = t.day.toLong()
                    hour = t.hour.toLong()
                    minute = t.minute.toLong()
                }
                val content = UNMutableNotificationContent().apply {
                    setTitle(r.title)
                    setBody(r.body)
                    setSound(UNNotificationSound.defaultSound)
                }
                val request = UNNotificationRequest.requestWithIdentifier(
                    "cita-${r.id}",
                    content,
                    UNCalendarNotificationTrigger.triggerWithDateMatchingComponents(date, repeats = false),
                )
                center.addNotificationRequest(request, null)
            }
        }
        return reminders.size
    }

    override fun notify(id: Int, title: String, body: String) {
        val content = UNMutableNotificationContent().apply {
            setTitle(title)
            setBody(body)
            setSound(UNNotificationSound.defaultSound)
        }
        val request = UNNotificationRequest.requestWithIdentifier(
            "aviso-$id",
            content,
            UNTimeIntervalNotificationTrigger.triggerWithTimeInterval(1.0, repeats = false),
        )
        center.addNotificationRequest(request, null)
    }

    /** En iOS la subida de archivos se hace desde la web por ahora. */
    override fun pickFile(source: PickSource, onResult: (PickedFile?) -> Unit) = onResult(null)

    override fun openFile(name: String, mimeType: String, bytes: ByteArray) = Unit

    override val canUseBiometrics: Boolean
        get() = LAContext().canEvaluatePolicy(LAPolicyDeviceOwnerAuthentication, null)

    override fun authenticate(reason: String, onResult: (Boolean) -> Unit) {
        LAContext().evaluatePolicy(LAPolicyDeviceOwnerAuthentication, reason) { ok, _ ->
            dispatch_async(dispatch_get_main_queue()) { onResult(ok) }
        }
    }

    // ------------------------------------------------------------- permiso de notificaciones
    // iOS muestra el diálogo una sola vez: si el usuario lo rechaza, solo se puede activar desde Ajustes,
    // por eso cualquier rechazo se informa como DENEGADO_PARA_SIEMPRE.

    private var lastPermission = "NO_PREGUNTADO"

    private fun refreshPermission(onResult: ((String) -> Unit)? = null) {
        center.getNotificationSettingsWithCompletionHandler { settings ->
            val state = when (settings?.authorizationStatus) {
                UNAuthorizationStatusAuthorized,
                UNAuthorizationStatusProvisional -> "CONCEDIDO"
                UNAuthorizationStatusDenied -> "DENEGADO_PARA_SIEMPRE"
                else -> "NO_PREGUNTADO"
            }
            lastPermission = state
            if (onResult != null) dispatch_async(dispatch_get_main_queue()) { onResult(state) }
        }
    }

    override fun notificationPermission(): String {
        refreshPermission()
        return lastPermission
    }

    override fun requestNotificationPermission(onResult: (String) -> Unit) {
        center.requestAuthorizationWithOptions(UNAuthorizationOptionAlert or UNAuthorizationOptionSound or UNAuthorizationOptionBadge) { _, _ ->
            refreshPermission(onResult)
        }
    }

    override fun openAppSettings() = openUrl(UIApplicationOpenSettingsURLString)
}

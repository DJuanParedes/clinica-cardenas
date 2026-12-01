package pe.clinicacardenas.pacientes.platform

data class Reminder(val id: Int, val atEpochMillis: Long, val title: String, val body: String)

enum class PickSource { CAMARA, GALERIA, DOCUMENTO }

class PickedFile(val name: String, val mimeType: String, val bytes: ByteArray)

interface PlatformActions {
    val name: String

    val defaultServerUrl: String

    fun openUrl(url: String)

    fun dial(phone: String)

    fun addToCalendar(title: String, startEpochMillis: Long, endEpochMillis: Long, location: String, details: String)

    fun scheduleReminders(reminders: List<Reminder>): Int

    fun notify(id: Int, title: String, body: String)

    fun pickFile(source: PickSource, onResult: (PickedFile?) -> Unit)

    fun openFile(name: String, mimeType: String, bytes: ByteArray)

    val canUseBiometrics: Boolean

    fun authenticate(reason: String, onResult: (Boolean) -> Unit)

    fun notificationPermission(): String

    fun requestNotificationPermission(onResult: (String) -> Unit)

    fun openAppSettings()
}

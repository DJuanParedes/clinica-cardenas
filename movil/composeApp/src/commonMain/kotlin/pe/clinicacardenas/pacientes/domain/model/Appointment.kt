package pe.clinicacardenas.pacientes.domain.model

data class Appointment(
    val id: Long,
    val startAt: String,
    val endAt: String,
    val durationMin: Int,
    val reason: String,
    val status: String,
    val dentistName: String,
    val dentistSpecialty: String,
    val dentistColor: String,
    val dentistId: Long? = null,
    val canConfirm: Boolean = false,
    val canReschedule: Boolean = false,
    val canCancel: Boolean = false,
    val upcoming: Boolean = true,
    val pending: Boolean = false,
    val syncError: String? = null,
) {
    val isProvisional: Boolean get() = id < 0
}

data class BookingRequest(
    val dentistId: Long,
    val dentistName: String,
    val dentistSpecialty: String,
    val dentistColor: String,
    val startAt: String,
    val durationMin: Int,
    val reasonCode: String,
    val reasonLabel: String,
    val notes: String?,
)

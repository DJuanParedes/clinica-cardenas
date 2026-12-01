package pe.clinicacardenas.pacientes.domain.model

enum class OperationType {
    CONFIRMAR,

    RESERVAR,
}

enum class OperationState { PENDIENTE, FALLIDA }

data class PendingOperation(
    val id: Long,
    val type: OperationType,
    val appointmentId: Long,
    val payload: String,
    val key: String,
    val state: OperationState,
    val attempts: Int,
    val nextAttemptAt: Long,
    val error: String?,
    val createdAt: Long,
)

data class SyncStatus(
    val pending: Int = 0,
    val failed: List<PendingOperation> = emptyList(),
    val lastSyncAt: Long? = null,
    val running: Boolean = false,
)

data class SyncResult(val sent: Int, val retried: Int, val failed: Int, val pulled: Boolean, val offline: Boolean)

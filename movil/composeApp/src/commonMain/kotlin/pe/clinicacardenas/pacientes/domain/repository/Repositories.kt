package pe.clinicacardenas.pacientes.domain.repository

import kotlinx.coroutines.flow.Flow
import pe.clinicacardenas.pacientes.domain.model.Appointment
import pe.clinicacardenas.pacientes.domain.model.OperationType
import pe.clinicacardenas.pacientes.domain.model.PendingOperation

interface AppointmentLocalRepository {
    fun observeAppointments(): Flow<List<Appointment>>

    fun observeOperations(): Flow<List<PendingOperation>>

    fun observeLastSync(): Flow<Long?>

    suspend fun replaceSynced(items: List<Appointment>)

    suspend fun markConfirmedPending(appointmentId: Long)

    suspend fun insertProvisional(appointment: Appointment)

    suspend fun enqueue(type: OperationType, appointmentId: Long, payload: String, key: String, now: Long): Long

    suspend fun readyOperations(now: Long): List<PendingOperation>

    suspend fun completeOperation(op: PendingOperation, serverId: Long?)

    suspend fun scheduleRetry(op: PendingOperation, attempts: Int, nextAttemptAt: Long, error: String)

    suspend fun failOperation(op: PendingOperation, attempts: Int, error: String)

    suspend fun reactivate(operationId: Long)

    suspend fun discard(operationId: Long)

    suspend fun setLastSync(at: Long)
}

interface AppointmentRemoteRepository {
    suspend fun fetchAppointments(): List<Appointment>

    suspend fun confirm(appointmentId: Long)

    suspend fun book(payload: String, key: String): Long
}

interface TokenStorage {
    fun read(key: String): String?
    fun write(key: String, value: String?)
}

fun interface Clock {
    fun now(): Long
}

fun interface KeyGenerator {
    fun newKey(): String
}

enum class PermissionStatus { NO_PREGUNTADO, CONCEDIDO, DENEGADO, DENEGADO_PARA_SIEMPRE }

interface ReminderScheduler {
    fun permission(): PermissionStatus
    fun requestPermission(onResult: (PermissionStatus) -> Unit)
    fun openSettings()

    fun schedule(appointments: List<Appointment>, clinicName: String): Int
}

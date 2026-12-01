package pe.clinicacardenas.pacientes.data.local

import app.cash.sqldelight.db.SqlDriver
import pe.clinicacardenas.pacientes.db.ClinicaDb

fun interface DriverFactory {
    fun create(): SqlDriver
}

class LocalStore(factory: DriverFactory) {
    val db = ClinicaDb(factory.create())
    val q = db.clinicaQueries

    fun get(key: String): String? = q.obtenerAjuste(key).executeAsOneOrNull()

    fun put(key: String, value: String?) {
        if (value == null) q.borrarAjuste(key) else q.guardarAjuste(key, value)
    }

    fun clearPatientData() {
        db.transaction {
            q.borrarCitas()
            q.borrarOperaciones()
        }
    }
}

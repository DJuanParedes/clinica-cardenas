package pe.clinicacardenas.pacientes.domain.error

sealed class DomainError(override val message: String) : Exception(message) {
    data class SinConexion(override val message: String = "Sin conexión con la clínica.") : DomainError(message)

    data class SesionVencida(override val message: String = "Tu sesión venció. Vuelve a ingresar.") : DomainError(message)

    data class SinPermiso(override val message: String = "No tienes permiso para esta acción.") : DomainError(message)

    data class Validacion(override val message: String, val fields: Map<String, String> = emptyMap()) : DomainError(message)

    data class Conflicto(override val message: String, val code: String? = null) : DomainError(message)

    data class NoEncontrado(override val message: String = "No se encontró lo que buscabas.") : DomainError(message)

    data class Servidor(val status: Int, override val message: String = "La clínica tuvo un problema. Inténtalo más tarde.") : DomainError(message)

    data class Desconocido(override val message: String = "Ocurrió un error inesperado.") : DomainError(message)

    val retryable: Boolean get() = this is SinConexion || this is Servidor
}

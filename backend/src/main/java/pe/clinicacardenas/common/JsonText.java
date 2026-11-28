package pe.clinicacardenas.common;

import tools.jackson.databind.JsonNode;

/**
 * Lectura segura de texto en respuestas JSON de servicios externos (Mercado Pago, RENIEC, IA).
 * En Jackson 3, {@code asString()} lanza excepción si el nodo no es un valor simple; aquí un campo ausente,
 * nulo, objeto o arreglo devuelve el valor por defecto, igual que se comportaba el sistema con Jackson 2.
 */
public final class JsonText {
    private JsonText() { }

    public static String text(JsonNode n) {
        return text(n, "");
    }

    public static String text(JsonNode n, String defaultValue) {
        if (n == null || n.isMissingNode() || n.isNull() || n.isObject() || n.isArray()) return defaultValue;
        return n.asString();
    }
}

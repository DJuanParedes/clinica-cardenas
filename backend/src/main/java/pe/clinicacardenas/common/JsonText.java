package pe.clinicacardenas.common;

import tools.jackson.databind.JsonNode;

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

package pe.clinicacardenas.billing;

import java.util.Map;
import java.util.Optional;

public interface SunatGateway {

    record Response(String status, String code, String description, String cdrXml, String environment) {}

    Response send(Invoice invoice, String xml);

    default Optional<Response> status(Invoice invoice) {
        return Optional.empty();
    }

    default Optional<Map<String, Object>> lookupRuc(String ruc) {
        return Optional.empty();
    }
}

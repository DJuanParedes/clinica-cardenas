package pe.clinicacardenas.clinical;

import java.math.BigDecimal;
import java.util.List;

public record TreatmentItemDone(Long treatmentItemId, Long procedureId, String description, List<Used> used) {
    public record Used(Long itemId, BigDecimal quantity) {}

    public TreatmentItemDone(Long treatmentItemId, Long procedureId, String description) {
        this(treatmentItemId, procedureId, description, null);
    }
}

package pe.clinicacardenas.commission;

import jakarta.persistence.*;
import pe.clinicacardenas.agenda.Dentist;
import pe.clinicacardenas.clinical.Procedure;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "commission_rules")
public class CommissionRule {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "dentist_id")
    public Dentist dentist;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "procedure_id")
    public Procedure procedure;
    public String category;
    @Column(name = "calc_type")
    public String calcType;
    public BigDecimal value;
    public String base;
    @Column(name = "valid_from")
    public LocalDate validFrom;
    @Column(name = "valid_to")
    public LocalDate validTo;
    public boolean active = true;
    public String notes;
    @Column(name = "created_at")
    public LocalDateTime createdAt;
    @Column(name = "created_by")
    public String createdBy;
    @Column(name = "updated_at")
    public LocalDateTime updatedAt;
    @Column(name = "updated_by")
    public String updatedBy;

    public boolean appliesOn(LocalDate d) {
        return active && !d.isBefore(validFrom) && (validTo == null || !d.isAfter(validTo));
    }

    public String getLabel() {
        String v = "PORCENTAJE".equals(calcType) ? value.stripTrailingZeros().toPlainString() + " %" : "S/ " + value.toPlainString() + " fijo";
        String b = "COBRADO".equals(base) ? "de lo cobrado" : "del precio";
        return v + ("PORCENTAJE".equals(calcType) ? " " + b : "") + " · " + getScope();
    }

    public String getScope() {
        if (procedure != null) return procedure.name + (procedure.category == null ? "" : " (" + procedure.category + ")");
        return category == null ? "todas las categorías" : "categoría " + category;
    }
}

package pe.clinicacardenas.clinical;

import jakarta.persistence.*;

import java.math.BigDecimal;

@Entity
@Table(name = "procedures")
public class Procedure {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String code;
    public String name;
    public String category;
    public BigDecimal price;
    public boolean active = true;
    public String family;
    public String description;
    @Column(name = "duration_min")
    public Integer durationMin;
    @jakarta.persistence.Column(name = "consent_template_id")
    public Long consentTemplateId;

    @Transient
    public java.util.Map<String, Object> promotion;
}

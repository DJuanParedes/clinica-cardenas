package pe.clinicacardenas.notification;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "patient_id")
    public Long patientId;
    @Column(name = "appointment_id")
    public Long appointmentId;
    public String type;
    public String operation;
    public String channel;
    public String destination;
    public String subject;
    public String body;
    @Column(name = "wa_template")
    public String waTemplate;
    @Column(name = "wa_params")
    public String waParams;
    @Column(name = "template_code")
    public String templateCode;
    @Column(name = "wa_buttons")
    public String waButtons;
    @Column(name = "idempotency_key")
    public String idempotencyKey;
    @Column(name = "scheduled_for")
    public LocalDateTime scheduledFor;
    public String status;
    public int attempts;
    @Column(name = "next_attempt_at")
    public LocalDateTime nextAttemptAt;
    @Column(name = "last_error")
    public String lastError;
    @Column(name = "provider_id")
    public String providerId;
    @Column(name = "sent_at")
    public LocalDateTime sentAt;
    @Column(name = "created_at")
    public LocalDateTime createdAt;
    @Column(name = "updated_at")
    public LocalDateTime updatedAt;
}

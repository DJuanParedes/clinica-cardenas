package pe.clinicacardenas.messaging;

import java.time.LocalDateTime;
import java.time.LocalTime;

public record AutomationRule(String code, String name, String kind, int amount, String unit, LocalTime sendTime,
                             String templateCode, String notifType, boolean active) {

    public LocalDateTime when(LocalDateTime start, LocalDateTime end, LocalDateTime now) {
        LocalDateTime at;
        switch (kind) {
            case "ANTES" -> {
                if ("DIAS".equals(unit)) {
                    at = start.toLocalDate().minusDays(amount).atTime(sendTime == null ? LocalTime.of(10, 0) : sendTime);
                    if (!at.isBefore(start.minusHours(1))) return null;
                } else {
                    at = start.minusHours(amount);
                    if (!at.isAfter(now.plusMinutes(5)) && "AUTO_1D".equals(code)) at = start.minusHours(2);
                }
            }
            case "DIA" -> {
                at = start.toLocalDate().atTime(sendTime == null ? LocalTime.of(7, 30) : sendTime);
                if (!at.isBefore(start.minusHours(1))) at = start.minusHours(2);
                if (at.toLocalDate().isBefore(start.toLocalDate())) return null;
            }
            case "DESPUES" -> {
                LocalDateTime base = end == null ? now : end;
                LocalTime hour = sendTime == null ? LocalTime.of(18, 0) : sendTime;
                at = "DIAS".equals(unit) ? base.toLocalDate().plusDays(amount).atTime(hour) : base.plusHours(amount);
                if (at.isBefore(now)) at = now;
                return at;
            }
            default -> { return null; }
        }
        return at.isAfter(now.plusMinutes(5)) ? at : null;
    }
}

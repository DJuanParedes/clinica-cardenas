package pe.clinicacardenas.agenda;

public record AppointmentEvent(Appointment appointment, Type type) {
    public enum Type { CREATED, RESCHEDULED, STATUS }
}

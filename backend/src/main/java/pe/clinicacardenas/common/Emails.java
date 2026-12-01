package pe.clinicacardenas.common;

import java.util.regex.Pattern;

public final class Emails {
    private Emails() {}

    public static final Pattern PATTERN = Pattern.compile("^[^@\\s]{1,64}+@[^@\\s.]++(?:\\.[^@\\s.]++)++$");

    public static boolean valid(String email) {
        return email != null && email.length() <= 254 && PATTERN.matcher(email).matches();
    }
}

package com.lairen.torneo.service;

/** Un jugador puso bien su contraseña pero todavía no confirmó el email: 403 con código EMAIL_SIN_CONFIRMAR. */
public class EmailSinConfirmarException extends RuntimeException {

    private final String email;

    public EmailSinConfirmarException(String email) {
        super("Todavía no confirmaste tu email. Buscá el mail que te mandamos a " + email
                + " (fijate en spam) o pedí que te lo reenviemos.");
        this.email = email;
    }

    public String getEmail() {
        return email;
    }
}

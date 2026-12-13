package com.lairen.torneo.google;

/** El token del botón de Google no se pudo verificar (falso, vencido o de otra app): 401. */
public class TokenGoogleInvalidoException extends RuntimeException {

    public TokenGoogleInvalidoException() {
        super("No pudimos verificar tu cuenta de Google. Probá de nuevo.");
    }
}

package com.lairen.torneo.google;

/**
 * Lo que dice un token de Google ya verificado.
 *
 * @param sub             id de la cuenta de Google (no cambia aunque cambie el email)
 * @param email           en minúsculas
 * @param emailVerificado si Google verificó que el email es de esa persona
 * @param nombre          nombre completo en Google (puede faltar)
 */
public record DatosGoogle(String sub, String email, boolean emailVerificado, String nombre) {
}

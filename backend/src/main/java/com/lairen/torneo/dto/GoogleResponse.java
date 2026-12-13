package com.lairen.torneo.dto;

import com.lairen.torneo.service.GoogleService.Resultado;

/**
 * Uno de los dos.
 *
 * @param sesion   si ya tenía cuenta: la sesión
 * @param registro si es la primera vez: falta elegir nombre y usuario
 */
public record GoogleResponse(LoginResponse sesion, Registro registro) {

    /**
     * @param permiso        para mandar a /api/auth/google/completar (vence en 15 minutos)
     * @param email          el de la cuenta de Google
     * @param nombreSugerido el nombre en Google, para precargar el formulario (puede faltar)
     */
    public record Registro(String permiso, String email, String nombreSugerido) {
    }

    public static GoogleResponse de(Resultado r) {
        return r.sesion() != null
                ? new GoogleResponse(LoginResponse.de(r.sesion()), null)
                : new GoogleResponse(null, new Registro(r.permiso(), r.email(), r.nombreSugerido()));
    }
}

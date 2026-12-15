package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Usuario;

/**
 * Quién está logueado y qué modos tiene (GET /api/auth/sesion): para actualizar los modos sin volver a entrar.
 *
 * @param usuario nombre de usuario
 * @param nombre  nombre completo, o null
 */
public record SesionResponse(String usuario, String nombre, ModosResponse modos) {

    /** Los equipos tienen que venir cargados. */
    public static SesionResponse de(Usuario u) {
        return new SesionResponse(u.getUsername(), u.getNombre(), ModosResponse.de(u));
    }
}

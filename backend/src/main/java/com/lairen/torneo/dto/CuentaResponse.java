package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Usuario;

/**
 * La cuenta del jugador logueado.
 *
 * @param jugadorId su jugador de las tablas (para ir a su perfil)
 */
public record CuentaResponse(long id, String username, String nombre, String email, Long jugadorId) {

    public static CuentaResponse de(Usuario u) {
        return new CuentaResponse(u.getId(), u.getUsername(), u.getNombre(), u.getEmail(),
                u.getJugador() == null ? null : u.getJugador().getId());
    }
}

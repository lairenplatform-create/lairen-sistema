package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Usuario;

/**
 * La cuenta del jugador logueado.
 *
 * @param jugadorId  su jugador de las tablas (para ir a su perfil)
 * @param conGoogle  si puede entrar con Google
 * @param tieneClave si puede entrar con contraseña (una cuenta creada con Google no tiene hasta que elige una)
 */
public record CuentaResponse(long id, String username, String nombre, String email, Long jugadorId,
                             boolean conGoogle, boolean tieneClave) {

    public static CuentaResponse de(Usuario u) {
        return new CuentaResponse(u.getId(), u.getUsername(), u.getNombre(), u.getEmail(),
                u.getJugador() == null ? null : u.getJugador().getId(), u.getGoogleSub() != null, u.tieneClave());
    }
}

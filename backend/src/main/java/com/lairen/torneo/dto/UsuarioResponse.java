package com.lairen.torneo.dto;

import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.RolTienda;

/**
 * Una persona en el equipo de una tienda, como la ve el admin (nunca la contraseña).
 *
 * @param id       id de la cuenta
 * @param nombre   nombre completo, o null
 * @param rol      su rol en esa tienda
 * @param activo   false si la cuenta está desactivada (no puede entrar)
 * @param deEquipo true si es una cuenta creada por el admin (sin email): el admin la puede activar, cambiarle
 *                 la clave o borrarla. Las cuentas de jugador se manejan solas.
 */
public record UsuarioResponse(long id, String username, String nombre, String email, RolTienda rol, long tiendaId, String tienda,
                              boolean activo, boolean deEquipo) {

    /** Con la cuenta y la tienda ya cargadas. */
    public static UsuarioResponse de(MiembroTienda m) {
        return new UsuarioResponse(m.getUsuario().getId(), m.getUsuario().getUsername(), m.getUsuario().getNombre(), m.getUsuario().getEmail(),
                m.getRol(), m.getTienda().getId(), m.getTienda().getNombre(), m.getUsuario().isActivo(),
                !m.getUsuario().esJugador());
    }
}

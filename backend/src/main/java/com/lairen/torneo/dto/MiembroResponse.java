package com.lairen.torneo.dto;

import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.RolTienda;

/**
 * Una persona del equipo de una tienda.
 *
 * @param id  su lugar en el equipo (para cambiarle el rol o sacarla)
 * @param email solo para el dueño
 * @param yo  si es quien está mirando
 */
public record MiembroResponse(long id, long usuarioId, String username, String email, String nombre, RolTienda rol, boolean yo) {

    public static MiembroResponse de(MiembroTienda m, Long yo, boolean conEmail) {
        return new MiembroResponse(m.getId(), m.getUsuario().getId(), m.getUsuario().getUsername(),
                conEmail ? m.getUsuario().getEmail() : null, m.getUsuario().getNombre(), m.getRol(), m.getUsuario().getId().equals(yo));
    }
}

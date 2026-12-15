package com.lairen.torneo.dto;

import com.lairen.torneo.entity.InvitacionTienda;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Usuario;
import java.time.Instant;

/**
 * Una invitación pendiente al equipo de una tienda.
 *
 * @param username    a quién se invitó
 * @param invitadoPor quién invitó (nombre o usuario); null si ya no existe esa cuenta
 */
public record InvitacionResponse(long id, long tiendaId, String tienda, String username, String nombre, RolTienda rol,
                                 String invitadoPor, Instant creadoEn) {

    public static InvitacionResponse de(InvitacionTienda i) {
        Usuario por = i.getInvitadoPor();
        return new InvitacionResponse(i.getId(), i.getTienda().getId(), i.getTienda().getNombre(),
                i.getUsuario().getUsername(), i.getUsuario().getNombre(), i.getRol(),
                por == null ? null : por.nombreParaMostrar(), i.getCreadoEn());
    }
}

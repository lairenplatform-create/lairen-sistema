package com.lairen.torneo.dto;

import com.lairen.torneo.entity.RolTienda;
import java.util.List;

/**
 * El equipo de una tienda, como lo ve alguien del equipo.
 *
 * @param miRol         el rol de quien mira (solo el dueño arma el equipo)
 * @param miembros      dueños, organizadores y jueces, en ese orden
 * @param invitaciones  las pendientes
 */
public record EquipoResponse(long tiendaId, String tienda, RolTienda miRol, List<MiembroResponse> miembros,
                             List<InvitacionResponse> invitaciones) {
}

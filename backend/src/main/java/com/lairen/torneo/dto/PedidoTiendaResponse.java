package com.lairen.torneo.dto;

import com.lairen.torneo.entity.EstadoPedido;
import com.lairen.torneo.entity.PedidoTienda;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;

/**
 * El pedido de una tienda nueva, como lo ven quien lo hizo y el admin.
 *
 * @param usuario  el nombre de usuario de quien la pidió
 * @param quien    su nombre (o su usuario, si no cargó nombre)
 * @param email    su mail, para que el admin le escriba
 * @param motivo   por qué se rechazó (solo si está RECHAZADO)
 * @param logo     en base64; null si no cargó
 * @param tiendaId la tienda que se creó (solo si está APROBADO)
 */
public record PedidoTiendaResponse(long id, String nombre, List<String> diasJuego, String direccion, String provincia,
                                   String ciudad, String whatsapp, String instagram, EstadoPedido estado, String motivo,
                                   Long tiendaId, String usuario, String quien, String email,
                                   Instant creadoEn, Instant cambiadoEn, byte[] logo) {

    public static PedidoTiendaResponse de(PedidoTienda p) {
        return new PedidoTiendaResponse(p.getId(), p.getNombre(), Arrays.asList(p.getDiasJuego().split(", ")),
                p.getDireccion(), p.getProvincia(), p.getCiudad(), p.getWhatsapp(), p.getInstagram(), p.getEstado(),
                p.getMotivo(), p.getTienda() == null ? null : p.getTienda().getId(), p.getUsuario().getUsername(),
                p.getUsuario().nombreParaMostrar(), p.getUsuario().getEmail(), p.getCreadoEn(), p.getCambiadoEn(), p.getLogo());
    }
}

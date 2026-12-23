package com.lairen.torneo.dto;

import java.time.Instant;
import java.util.List;

/**
 * Un pedido para sumar un historial, como lo ve el admin.
 *
 * @param jugadorId el jugador de la cuenta que lo pide
 * @param registro  lo que quiere sumar
 * @param quiere   lo que jugó sin cuenta
 * @param tiene    lo que ya es de la cuenta
 * @param choque    el evento que jugaron los dos (entonces no pueden ser la misma persona), o null
 */
public record PedidoHistorialResponse(long id, String nombre, String username, String email, long jugadorId,
                                      HistorialSinCuenta registro, List<Jugado> quiere, List<Jugado> tiene,
                                      String choque, Instant cuentaCreadaEn, Instant creadoEn) {
}

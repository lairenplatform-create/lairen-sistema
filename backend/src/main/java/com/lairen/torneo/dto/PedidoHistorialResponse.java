package com.lairen.torneo.dto;

import java.time.Instant;

/**
 * Un pedido para sumar un historial, como lo ve el admin.
 *
 * @param jugadorId el jugador de la cuenta que lo pide
 * @param registro  lo que quiere sumar
 * @param choque    el evento que jugaron los dos (entonces no pueden ser la misma persona), o null
 */
public record PedidoHistorialResponse(long id, String nombre, String username, String email, long jugadorId,
                                      HistorialSinCuenta registro, String choque, Instant creadoEn) {
}

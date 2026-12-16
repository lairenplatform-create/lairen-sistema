package com.lairen.torneo.dto;

/**
 * Una semana del torneo vista desde una tienda.
 *
 * @param eventoId el evento de la tienda en esa semana (null si todavía no tiene)
 */
public record SemanaTiendaResponse(int numero, Long eventoId) {
}

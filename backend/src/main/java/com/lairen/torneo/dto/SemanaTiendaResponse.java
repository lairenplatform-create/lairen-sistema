package com.lairen.torneo.dto;

/**
 * Una semana del torneo vista desde una tienda.
 *
 * @param fechaId la fecha de la tienda en esa semana (null si todavía no tiene)
 */
public record SemanaTiendaResponse(int numero, Long fechaId) {
}

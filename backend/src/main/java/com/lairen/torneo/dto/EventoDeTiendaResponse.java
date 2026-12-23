package com.lairen.torneo.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;

/**
 * Un evento en la lista de la tienda, con cómo viene.
 *
 * @param anotados con lugar, si todavía no empezó
 * @param ronda    la que se juega (del corte: "Cuartos", "Semifinal"...); null si no empezó o terminó
 * @param jugaron  si terminó
 * @param campeon  si terminó
 */
public record EventoDeTiendaResponse(@JsonUnwrapped EventoResponse evento, long anotados, String ronda, Integer jugaron,
                                     String campeon) {
}

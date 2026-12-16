package com.lairen.torneo.dto;

import com.lairen.torneo.dto.publico.EventoPublicaResponse;

/**
 * Un evento a la que el jugador está anotado.
 *
 * @param lugarEspera su lugar en la lista de espera; null si ya tiene lugar
 * @param deckList    la lista que cargó (B8), o null
 */
public record MiInscripcionResponse(EventoPublicaResponse evento, Integer lugarEspera, String deckList) {
}

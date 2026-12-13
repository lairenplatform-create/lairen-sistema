package com.lairen.torneo.dto;

import com.lairen.torneo.dto.publico.FechaPublicaResponse;

/**
 * Una fecha a la que el jugador está anotado.
 *
 * @param lugarEspera su lugar en la lista de espera; null si ya tiene lugar
 */
public record MiInscripcionResponse(FechaPublicaResponse fecha, Integer lugarEspera) {
}

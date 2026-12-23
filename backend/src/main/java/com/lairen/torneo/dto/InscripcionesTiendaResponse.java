package com.lairen.torneo.dto;

import java.util.List;

/**
 * La lista de un evento para la tienda: anotados (con presentes) y espera.
 *
 * @param jueces  los que asignó el admin (B15), hayan aceptado o no
 * @param abierta true mientras se puede anotar, bajar y marcar presentes (el evento no empezó)
 */
public record InscripcionesTiendaResponse(EventoResponse evento, boolean abierta, int presentes,
                                          List<InscripcionTiendaResponse> anotados,
                                          List<InscripcionTiendaResponse> espera,
                                          List<JuezEventoResponse> jueces) {
}

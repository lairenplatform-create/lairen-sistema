package com.lairen.torneo.dto;

import java.util.List;

/**
 * La lista de una fecha para la tienda: anotados (con presentes) y espera.
 *
 * @param abierta true mientras se puede anotar, bajar y marcar presentes (la fecha no empezó)
 */
public record InscripcionesTiendaResponse(FechaResponse fecha, boolean abierta, int presentes,
                                          List<InscripcionTiendaResponse> anotados,
                                          List<InscripcionTiendaResponse> espera) {
}

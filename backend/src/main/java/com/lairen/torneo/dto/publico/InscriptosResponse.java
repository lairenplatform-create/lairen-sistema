package com.lairen.torneo.dto.publico;

import java.util.List;

/**
 * Quién va a una fecha (página pública con el botón "Anotarme").
 *
 * @param abierta true mientras se puede anotar o bajar
 * @param espera  la lista de espera en orden (el primero sube cuando se libera un lugar)
 */
public record InscriptosResponse(Integer cupo, boolean abierta, List<JugadorRef> anotados, List<JugadorRef> espera) {
}

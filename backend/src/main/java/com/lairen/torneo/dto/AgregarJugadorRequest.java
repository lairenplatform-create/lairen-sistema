package com.lairen.torneo.dto;

import jakarta.validation.constraints.Size;

/**
 * La tienda o el juez anota a alguien: un jugador que ya existe (jugadorId) o uno nuevo por nombre.
 */
public record AgregarJugadorRequest(Long jugadorId, @Size(max = 120, message = "como mucho 120 letras") String nombre) {
}

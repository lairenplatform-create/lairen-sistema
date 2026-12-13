package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Sumar o restar en la mesa en vivo.
 *
 * @param jugadorId de quién (vidas o games); en el turno adicional no hace falta
 */
public record CambioRequest(Long jugadorId, @NotNull @Min(-50) @Max(50) Integer cambio) {
}

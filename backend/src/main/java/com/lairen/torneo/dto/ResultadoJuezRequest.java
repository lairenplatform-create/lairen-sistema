package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** El juez carga o corrige el resultado de una mesa: games del jugador A y del B. */
public record ResultadoJuezRequest(@NotNull @Min(0) @Max(2) Integer gamesA, @NotNull @Min(0) @Max(2) Integer gamesB) {
}

package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** El resultado del match que reporta un jugador: sus games y los del rival. */
public record ReporteRequest(@NotNull @Min(0) @Max(2) Integer gamesMios, @NotNull @Min(0) @Max(2) Integer gamesRival) {
}

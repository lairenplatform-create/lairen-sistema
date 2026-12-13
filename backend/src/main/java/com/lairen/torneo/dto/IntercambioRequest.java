package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotNull;

/** Cambiar de lugar a dos jugadores en la ronda en borrador. */
public record IntercambioRequest(@NotNull Long jugadorA, @NotNull Long jugadorB) {
}

package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotNull;

/** La tienda que no hizo su evento esa semana (RF-09). */
public record NoJugadaRequest(@NotNull Long tiendaId) {
}

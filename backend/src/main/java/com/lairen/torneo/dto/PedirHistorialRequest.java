package com.lairen.torneo.dto;

import jakarta.validation.constraints.NotNull;

public record PedirHistorialRequest(@NotNull Long jugadorId) {
}

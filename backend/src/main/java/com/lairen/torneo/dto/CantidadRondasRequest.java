package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record CantidadRondasRequest(@NotNull @Min(value = 1, message = "como mínimo 1 ronda")
                                    @Max(value = 15, message = "como mucho 15 rondas") Integer rondas) {
}

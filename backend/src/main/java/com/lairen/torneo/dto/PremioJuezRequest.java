package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Un premio que suma el juez (B12): por rango de puestos, o "aparte" (un sorteo) sin rango.
 *
 * @param desde     primer puesto; null = aparte
 * @param hasta     último puesto; null = solo {@code desde}
 * @param jugadorId solo en uno aparte: a quién se lo dio (null si todavía no se sorteó)
 */
public record PremioJuezRequest(@Min(1) @Max(256) Integer desde, @Min(1) @Max(256) Integer hasta, Long jugadorId,
                                @NotBlank @Size(max = 120, message = "hasta 120 caracteres") String descripcion) {
}

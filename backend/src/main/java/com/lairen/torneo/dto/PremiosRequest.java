package com.lairen.torneo.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Los premios de un evento. Reemplaza los que había; una lista vacía los borra.
 *
 * @param premios de mejor a peor (cada jugador se lleva el primero que le toca), hasta 32
 */
public record PremiosRequest(@NotNull @Size(max = 32) List<@Valid @NotNull Premio> premios) {

    /**
     * @param desde       primer puesto que lo gana
     * @param hasta       último puesto; null = solo {@code desde}. "Top 8" es 1 a 8
     * @param descripcion texto libre, por ejemplo "$20.000 en crédito" o "3 sobres"
     */
    public record Premio(@NotNull @Min(1) @Max(256) Integer desde, @Min(1) @Max(256) Integer hasta,
                         @NotBlank @Size(max = 120, message = "hasta 120 caracteres") String descripcion) {
    }
}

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
 * @param premios uno por puesto (sin repetir), hasta 32
 */
public record PremiosRequest(@NotNull @Size(max = 32) List<@Valid @NotNull Premio> premios) {

    /** @param descripcion texto libre, por ejemplo "$20.000 en crédito" o "3 sobres" */
    public record Premio(@NotNull @Min(1) @Max(32) Integer posicion,
                         @NotBlank @Size(max = 120, message = "hasta 120 caracteres") String descripcion) {
    }
}

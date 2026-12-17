package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** B16: sumar (positivo) o restar (negativo) puntos a un jugador en una liga, con motivo. */
public record AjusteLigaRequest(@NotNull Long jugadorId, @NotNull @Min(-1000) @Max(1000) Integer puntos,
                                @NotBlank @Size(max = 200, message = "como mucho 200 letras") String motivo) {
}

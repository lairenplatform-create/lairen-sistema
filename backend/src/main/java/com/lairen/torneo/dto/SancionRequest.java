package com.lairen.torneo.dto;

import com.lairen.torneo.entity.TipoSancion;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** B13: el juez sanciona a un jugador del evento, siempre con motivo. */
public record SancionRequest(@NotNull Long inscripcionId, @NotNull TipoSancion tipo,
                             @NotBlank @Size(max = 200, message = "hasta 200 caracteres") String motivo) {
}

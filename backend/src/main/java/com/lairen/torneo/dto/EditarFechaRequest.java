package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

/** Cambiar día, hora o cupo de una fecha que todavía no empezó. */
public record EditarFechaRequest(@NotNull LocalDateTime inicio,
                                 @NotNull(message = "poné cuántos lugares hay") @Min(value = 2, message = "tiene que haber al menos 2 lugares")
                                 @Max(value = 512, message = "como mucho 512 lugares") Integer cupo,
                                 @TopCut Integer topCut) {
}

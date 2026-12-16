package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/** Cambiar día, hora o cupo de un evento que todavía no empezó. */
public record EditarEventoRequest(@NotNull LocalDateTime inicio,
                                 @NotNull(message = "poné cuántos lugares hay") @Min(value = 2, message = "tiene que haber al menos 2 lugares")
                                 @Max(value = 512, message = "como mucho 512 lugares") Integer cupo,
                                 @TopCut Integer topCut,
                                @Min(1) @Max(3) Integer mejorDeSuizo, @Min(1) @Max(3) Integer mejorDeTop,
                                @Size(max = 40, message = "como mucho 40 letras") String formato,
                                Boolean pideLista, LocalDateTime listaHasta, Boolean verMazo) implements DatosDelEvento {
}

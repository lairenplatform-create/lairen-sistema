package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/**
 * Cambiar un evento que todavía no empezó.
 *
 * @param nombre null = queda el que tenía
 */
public record EditarEventoRequest(@Size(max = 100, message = "como mucho 100 letras") String nombre,
                                 @NotNull LocalDateTime inicio,
                                 @NotNull(message = "poné cuántos lugares hay") @Min(value = 2, message = "tiene que haber al menos 2 lugares")
                                 @Max(value = 512, message = "como mucho 512 lugares") Integer cupo,
                                 @TopCut Integer topCut,
                                @Min(1) @Max(3) Integer mejorDeSuizo, @Min(1) @Max(3) Integer mejorDeTop,
                                @Pattern(regexp = Formato.LISTA, message = Formato.MENSAJE) String formato,
                                Boolean pideLista, LocalDateTime listaHasta, Boolean verMazo, Boolean publicado) implements DatosDelEvento {
}

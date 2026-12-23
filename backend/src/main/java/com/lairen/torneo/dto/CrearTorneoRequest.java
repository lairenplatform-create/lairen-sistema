package com.lairen.torneo.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/**
 * Un torneo propio de la tienda (B6). Suma en una liga si la tienda lo agrega como fecha (B16).
 *
 * @param nombre opcional; sin nombre se llama "Torneo de la tienda"
 */
public record CrearTorneoRequest(@Size(max = 100, message = "como mucho 100 letras") String nombre,
                                 @NotNull LocalDateTime inicio,
                                 @NotNull(message = "poné cuántos lugares hay") @Min(value = 2, message = "tiene que haber al menos 2 lugares")
                                 @Max(value = 512, message = "como mucho 512 lugares") Integer cupo,
                                 @TopCut Integer topCut,
                                @Min(1) @Max(3) Integer mejorDeSuizo, @Min(1) @Max(3) Integer mejorDeTop,
                                @Pattern(regexp = Formato.LISTA, message = Formato.MENSAJE) String formato,
                                Boolean pideLista, LocalDateTime listaHasta, Boolean verMazo, Boolean publicado) implements DatosDelEvento {
}

package com.lairen.torneo.dto;

import com.lairen.torneo.entity.TipoEvento;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/**
 * Un especial que arma el admin en una tienda (B6): Copa, Regional, Clasificatorio, Nacional, Winter o Summer Cup.
 *
 * @param nombre opcional; sin nombre se llama "Regional de la tienda"
 */
public record CrearEspecialRequest(@NotNull Long tiendaId,
                                   @NotNull TipoEvento tipo,
                                   @Size(max = 80, message = "como mucho 80 letras") String nombre,
                                   @NotNull LocalDateTime inicio,
                                   @NotNull(message = "poné cuántos lugares hay") @Min(value = 2, message = "tiene que haber al menos 2 lugares")
                                   @Max(value = 512, message = "como mucho 512 lugares") Integer cupo,
                                   @TopCut Integer topCut,
                                @Min(1) @Max(3) Integer mejorDeSuizo, @Min(1) @Max(3) Integer mejorDeTop,
                                @Size(max = 40, message = "como mucho 40 letras") String formato,
                                Boolean pideLista, LocalDateTime listaHasta, Boolean verMazo) implements DatosDelEvento {
}

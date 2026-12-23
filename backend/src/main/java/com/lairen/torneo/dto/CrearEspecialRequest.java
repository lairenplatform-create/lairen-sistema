package com.lairen.torneo.dto;

import com.lairen.torneo.entity.TipoEvento;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/**
 * Un especial que arma el admin en una tienda (B6): Copa, Regional, Clasificatorio, Nacional, Winter o Summer Cup.
 *
 * @param tiendaId   la tienda donde se juega; null si es en una convención
 * @param convencion el lugar, si no es en una tienda
 * @param nombre opcional; sin nombre se llama "Regional de la tienda"
 */
public record CrearEspecialRequest(Long tiendaId, @Valid Convencion convencion,
                                   @NotNull TipoEvento tipo,
                                   @Size(max = 80, message = "como mucho 80 letras") String nombre,
                                   @NotNull LocalDateTime inicio,
                                   @NotNull(message = "poné cuántos lugares hay") @Min(value = 2, message = "tiene que haber al menos 2 lugares")
                                   @Max(value = 512, message = "como mucho 512 lugares") Integer cupo,
                                   @TopCut Integer topCut,
                                @Min(1) @Max(3) Integer mejorDeSuizo, @Min(1) @Max(3) Integer mejorDeTop,
                                @Pattern(regexp = Formato.LISTA, message = Formato.MENSAJE) String formato,
                                Boolean pideLista, LocalDateTime listaHasta, Boolean verMazo, Boolean publicado) implements DatosDelEvento {

    /** Dónde es la convención. */
    public record Convencion(@NotBlank(message = "poné el nombre de la convención") @Size(max = 60, message = "como mucho 60 letras") String nombre,
                             @Size(max = 200, message = "como mucho 200 letras") String direccion) {
    }
}

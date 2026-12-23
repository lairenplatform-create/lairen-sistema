package com.lairen.torneo.dto;

import com.lairen.torneo.entity.DestinoPase;
import com.lairen.torneo.entity.TipoEvento;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Un evento que arma o cambia el admin y maneja una tienda: un especial (B6) o uno común.
 *
 * @param direccion dónde es, si no es en la tienda
 * @param nombre    sin nombre se llama "Regional de la tienda"
 * @param pases     null = los que dice el reglamento para ese tipo
 * @param jueces    las cuentas de los jueces asignados (B15), solo en un especial; null = quedan los que estaban
 */
public record EventoDelAdminRequest(@NotNull(message = "elegí qué tienda lo organiza") Long tiendaId,
                                    @Size(max = 200, message = "como mucho 200 letras") String direccion,
                                    @NotNull TipoEvento tipo,
                                    @Size(max = 100, message = "como mucho 100 letras") String nombre,
                                    @NotNull LocalDateTime inicio,
                                    @NotNull(message = "poné cuántos lugares hay") @Min(value = 2, message = "tiene que haber al menos 2 lugares")
                                    @Max(value = 512, message = "como mucho 512 lugares") Integer cupo,
                                    @TopCut Integer topCut,
                                    @Min(1) @Max(3) Integer mejorDeSuizo, @Min(1) @Max(3) Integer mejorDeTop,
                                    @Pattern(regexp = Formato.LISTA, message = Formato.MENSAJE) String formato,
                                    Boolean pideLista, LocalDateTime listaHasta, Boolean verMazo, Boolean publicado,
                                    @Valid Pases pases, @Size(max = 50) List<@NotNull Long> jueces) implements DatosDelEvento {

    /**
     * @param destino null = no da pases
     * @param extra   los que se suman a los del reglamento
     */
    public record Pases(DestinoPase destino, @Min(0) @Max(64) int extra, @Size(max = 150, message = "como mucho 150 letras") String motivo) {
    }
}

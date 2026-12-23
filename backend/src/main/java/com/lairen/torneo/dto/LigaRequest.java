package com.lairen.torneo.dto;

import com.lairen.torneo.dto.PremiosRequest.Premio;
import com.lairen.torneo.entity.Cada;
import com.lairen.torneo.service.tabla.ReglasLiga;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

/**
 * B16: una liga nueva o editada. Lo que no se manda vale lo de siempre: 3/1/0 por partida y el resto 0 (no se usa).
 *
 * @param descartes   cuántas peores fechas no cuentan
 * @param asistencia  puntos por jugar la fecha
 * @param extraGanador puntos extra para el primero de cada fecha
 * @param oficial      B17: 8 fechas y la aprueba el admin
 * @param paseNacional B17: da pase al Nacional; la aprueba el admin
 * @param fechas       el día y la hora de cada fecha (de Argentina); null = quedan las que tiene
 * @param cada         cada cuánto se juega
 * @param cupo         lugares de cada fecha
 * @param propias      reglas escritas por la tienda
 */
public record LigaRequest(@NotBlank @Size(max = 80, message = "como mucho 80 letras") String nombre,
                          @Min(0) @Max(100) Integer victoria, @Min(0) @Max(100) Integer empate,
                          @Min(0) @Max(100) Integer derrota, @Min(0) @Max(50) Integer descartes,
                          @Min(0) @Max(100) Integer asistencia, @Min(0) @Max(100) Integer extraGanador,
                          Boolean oficial, Boolean paseNacional,
                          @Size(max = 500, message = "como mucho 500 letras") String descripcion,
                          @Pattern(regexp = Formato.LIGA, message = Formato.MENSAJE) String formato, Cada cada,
                          @Size(min = 2, max = 52, message = "tienen que ser entre 2 y 52") List<@NotNull LocalDateTime> fechas,
                          @Min(value = 4, message = "tienen que ser 4 lugares o más") @Max(512) Integer cupo,
                          @Min(1) @Max(3) Integer mejorDe, Boolean pideLista,
                          @Size(max = 20) List<@NotBlank @Size(max = 200, message = "como mucho 200 letras") String> propias,
                          @Size(max = 32) List<@Valid @NotNull Premio> premios) {

    /** B17: oficial = 8 fechas; las oficiales y las que dan pase las aprueba el admin. */
    public boolean esOficial() {
        return Boolean.TRUE.equals(oficial);
    }

    public boolean daPase() {
        return Boolean.TRUE.equals(paseNacional);
    }

    public ReglasLiga reglas() {
        return new ReglasLiga(Objects.requireNonNullElse(victoria, 3), Objects.requireNonNullElse(empate, 1),
                Objects.requireNonNullElse(derrota, 0), Objects.requireNonNullElse(descartes, 0),
                Objects.requireNonNullElse(asistencia, 0), Objects.requireNonNullElse(extraGanador, 0));
    }
}

package com.lairen.torneo.dto;

import com.lairen.torneo.service.tabla.ReglasLiga;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Objects;

/**
 * B16: una liga nueva o editada. Lo que no se manda vale lo de siempre: 3/1/0 por partida y el resto 0 (no se usa).
 *
 * @param descartes   cuántas peores fechas no cuentan
 * @param asistencia  puntos por jugar la fecha
 * @param extraGanador puntos extra para el primero de cada fecha
 * @param oficial      B17: 8 fechas y la aprueba el admin
 * @param paseNacional B17: da pase al Nacional; la aprueba el admin
 * @param clasifican   B18: cuántos clasifican; obligatorio si da pase
 */
public record LigaRequest(@NotBlank @Size(max = 80, message = "como mucho 80 letras") String nombre,
                          @Min(0) @Max(100) Integer victoria, @Min(0) @Max(100) Integer empate,
                          @Min(0) @Max(100) Integer derrota, @Min(0) @Max(50) Integer descartes,
                          @Min(0) @Max(100) Integer asistencia, @Min(0) @Max(100) Integer extraGanador,
                          Boolean oficial, Boolean paseNacional, @Min(1) @Max(64) Integer clasifican) {

    /** B18: cuántos clasifican; solo cuenta si da pase. */
    public Integer clasificanSiDaPase() {
        return daPase() ? clasifican : null;
    }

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

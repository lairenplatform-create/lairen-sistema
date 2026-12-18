package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.Temporada;

/** B23: una temporada; la abierta es la que suma pases ahora. */
public record TemporadaResponse(int anio, boolean abierta) {

    public static TemporadaResponse de(Temporada t) {
        return new TemporadaResponse(t.getAnio(), t.abierta());
    }
}

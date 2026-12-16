package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.PremioEvento;

/** Un premio del puesto {@code desde} al {@code hasta}: "1°: $20.000 en crédito", "5° a 8°: 3 sobres". */
public record PremioResponse(int desde, int hasta, String descripcion) {

    public static PremioResponse de(PremioEvento p) {
        return new PremioResponse(p.getDesde(), p.getHasta(), p.getDescripcion());
    }
}

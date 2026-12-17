package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.Entretienda;
import java.time.Instant;
import java.util.List;

/** B19: un Entretienda con las ligas que suma. */
public record EntretiendaResponse(long id, String nombre, Instant creadoEn, List<LigaRef> ligas) {

    public record LigaRef(long id, String nombre, long tiendaId, String tienda) {
    }

    public static EntretiendaResponse de(Entretienda e) {
        return new EntretiendaResponse(e.getId(), e.getNombre(), e.getCreadoEn(), e.getLigas().stream()
                .map(l -> new LigaRef(l.getId(), l.getNombre(), l.getTienda().getId(), l.getTienda().getNombre()))
                .toList());
    }
}

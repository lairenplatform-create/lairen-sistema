package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.Tienda;

/**
 * @param regla     solo en las del torneo (elige logo y color); null en las que se registraron solas
 * @param diaJuego  días en que juega ("Lunes", "Martes, Viernes"), o null si no se cargó
 * @param direccion dirección para llegar, o null si no se cargó
 * @param enTorneo  si juega el torneo Entretienda
 * @param pausada   si el admin la pausó
 */
public record TiendaResponse(long id, String nombre, ReglaEnum regla, String diaJuego, String direccion,
                             boolean enTorneo, String provincia, String ciudad, String instagram,
                             boolean pausada) {

    public static TiendaResponse de(Tienda t) {
        return new TiendaResponse(t.getId(), t.getNombre(), t.getRegla(), t.getDiaJuego(), t.getDireccion(),
                t.isEnTorneo(), t.getProvincia(), t.getCiudad(), t.getInstagram(),
                t.isPausada());
    }
}

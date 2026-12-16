package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.Horario;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.Tienda;
import java.util.List;

/**
 * @param regla        solo en las del torneo (elige logo y color); null en las que se registraron solas
 * @param diaJuego     días en que juega ("Lunes", "Martes, Viernes"), o null si no se cargó
 * @param direccion    dirección para llegar, o null si no se cargó
 * @param enTorneo     si juega el torneo Entretienda
 * @param pausada      si el admin la pausó
 * @param horarios     cada día que juega con su horario, en orden de la semana; vacío si no los cargó
 * @param whatsapp     el WhatsApp público, si la tienda lo quiere mostrar
 * @param logo         versión del logo (va en GET /api/tiendas/{id}/logo?v=); null si no tiene
 */
public record TiendaResponse(long id, String nombre, ReglaEnum regla, String diaJuego, String direccion,
                             boolean enTorneo, String provincia, String ciudad, String instagram,
                             boolean pausada, String presentacion, List<Horario> horarios, String whatsapp,
                             String web, Integer logo) {

    public static TiendaResponse de(Tienda t) {
        return new TiendaResponse(t.getId(), t.getNombre(), t.getRegla(), t.getDiaJuego(), t.getDireccion(),
                t.isEnTorneo(), t.getProvincia(), t.getCiudad(), t.getInstagram(),
                t.isPausada(), t.getPresentacion(), List.copyOf(t.getHorarios()), t.getWhatsapp(),
                t.getWeb(), t.getLogoVersion());
    }
}

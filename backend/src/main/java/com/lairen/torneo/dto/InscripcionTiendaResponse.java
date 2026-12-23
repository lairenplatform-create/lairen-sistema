package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Inscripcion;
import java.time.Instant;

/**
 * Un anotado, como lo ve la tienda o el juez.
 *
 * @param conCuenta  true si se anotó solo con su cuenta; false si lo agregó la tienda
 * @param lugarEspera su lugar en la lista de espera (1 = el próximo en subir); null si está anotado
 * @param deckList    la que cargó (B8), o null: el juez la ve siempre
 * @param gratis      por qué no paga la inscripción ("ganó la Copa X"), o null: en un Regional, campeón o subcampeón del último Nacional (B23); en un
 *                    Clasificatorio, campeón de una Copa que todavía no la usó (B24)
 */
public record InscripcionTiendaResponse(long id, long jugadorId, String nombre, boolean conCuenta,
                                        boolean presente, Integer lugarEspera, Instant anotadoEn, String deckList,
                                        String gratis) {

    public static InscripcionTiendaResponse de(Inscripcion i, Integer lugarEspera, String gratis) {
        return new InscripcionTiendaResponse(i.getId(), i.getJugador().getId(), i.getJugador().getNombre(),
                i.getUsuario() != null, i.isPresente(), lugarEspera, i.getCreadaEn(), i.getDeckList(), gratis);
    }
}

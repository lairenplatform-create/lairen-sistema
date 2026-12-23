package com.lairen.torneo.dto;

import com.lairen.torneo.entity.DestinoPase;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Usuario;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Un evento, como la devuelve la API.
 *
 * @param direccion  dónde se juega, si no es en la tienda
 * @param pasesDestino a qué da pases; null si no da
 * @param definitiva true cuando los resultados ya no cambian (el evento terminó)
 * @param cargadaPor usuario que la cargó (null si no se sabe); a un usuario de tienda, en lugar del
 *                   nombre de un admin se le muestra "Admin" (ver {@link #paraTienda})
 */
public record EventoResponse(long id, long tiendaId, String tienda, LocalDate dia,
                            Instant inicio, EstadoEvento estado, boolean definitiva, String cargadaPor,
                            Integer cupo, Integer topCut, Integer rondasSuizas, Integer corte,
                            TipoEvento tipo, String nombre, int mejorDeSuizo, int mejorDeTop, String formato,
                            boolean pideLista, Instant listaHasta, boolean verMazo, boolean publicado,
                            String direccion, DestinoPase pasesDestino) {

    /** El evento tiene que venir con tienda y cargadaPor ya cargados (EventoRepository.buscarConDetalle). */
    public static EventoResponse de(Evento f) {
        return de(f, f.getCargadaPor() == null ? null : f.getCargadaPor().getUsername());
    }

    /**
     * Para el panel de una tienda: no muestra el nombre de usuario de los admins (sería la mitad de lo
     * que hace falta para intentar entrar como admin).
     */
    public static EventoResponse paraTienda(Evento f) {
        Usuario quien = f.getCargadaPor();
        return de(f, quien == null ? null : quien.esAdmin() ? NOMBRE_ADMIN : quien.getUsername());
    }

    /** Lo que ve una tienda cuando el evento la cargó un admin. */
    public static final String NOMBRE_ADMIN = "Admin";

    private static EventoResponse de(Evento f, String cargadaPor) {
        return new EventoResponse(f.getId(), f.getTienda().getId(), f.getTienda().getNombre(),
                f.getDia(), f.getInicio(), f.getEstado(), f.isDefinitiva(), cargadaPor,
                f.getCupo(), f.getTopCut(), f.getRondasSuizas(), f.getCorte(), f.getTipo(), f.getNombre(),
                f.getMejorDeSuizo(), f.getMejorDeTop(), f.getFormato(), f.isPideLista(), f.getListaHasta(), f.isVerMazo(),
                f.isPublicado(), f.getDireccion(), f.getPasesDestino());
    }
}

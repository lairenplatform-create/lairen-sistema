package com.lairen.torneo.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.lairen.torneo.entity.AjusteLiga;
import com.lairen.torneo.entity.Cada;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.EstadoPedido;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.PosicionLiga;
import com.lairen.torneo.entity.PremioLiga;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.ReglasLiga;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * B16: una liga con sus reglas y sus fechas.
 *
 * @param arrancada true desde que una fecha empezó: las reglas ya no se cambian
 * @param repechajePendiente B20: cerrada con pase y la tienda todavía no armó el repechaje
 * @param repechajeInicio cuándo se juega, si se armó con evento
 * @param propias   reglas escritas por la tienda
 * @param estado    B17: APROBADO (se ve en público), PENDIENTE (la revisa el admin) o RECHAZADO (con motivo)
 */
public record LigaResponse(long id, long tiendaId, String tienda, String nombre, ReglasLiga reglas, boolean arrancada,
                           List<Fecha> fechas, boolean oficial, boolean paseNacional, EstadoPedido estado,
                           String motivoRechazo, boolean cerrada, Long repechajeId, Instant repechajeInicio,
                           boolean repechajePendiente, String descripcion, String formato, Cada cada, int cupo,
                           int mejorDe, boolean pideLista, List<String> propias, List<PremioLiga> premios) {

    /** Una de las ligas de la tienda, con quién va primero y cuántos la jugaron. */
    public record DeTienda(@JsonUnwrapped LigaResponse liga, String primero, int jugadores) {
    }

    /** Una que espera la aprobación del admin, con quién la pidió y cuándo. */
    public record Pedida(@JsonUnwrapped LigaResponse liga, String usuario, String email, Instant creadaEn) {
    }

    /** B18: una fila de la tabla final guardada al cerrar. */
    public record Final(int posicion, Long jugadorId, String nombre, int total, int fechasJugadas, boolean clasificado) {

        public static Final de(PosicionLiga p) {
            return new Final(p.getPosicion(), p.getJugadorId(), p.getNombre(), p.getTotal(), p.getFechasJugadas(), p.isClasificado());
        }
    }

    public record Fecha(long id, String nombre, Instant inicio, EstadoEvento estado, boolean publicado, Integer cupo, long anotados) {
    }

    public record Ajuste(long id, long jugadorId, String jugador, int puntos, String motivo) {

        public static Ajuste de(AjusteLiga a) {
            return new Ajuste(a.getId(), a.getJugador().getId(), a.getJugador().getNombre(), a.getPuntos(), a.getMotivo());
        }
    }

    /**
     * La tabla pública: las filas ya incluyen los ajustes, que además se listan con su motivo. Cerrada (B18), manda la
     * tabla final guardada y las filas quedan para ver cada fecha.
     */
    public record Tabla(LigaResponse liga, List<FilaTabla> filas, List<Ajuste> ajustes, List<Final> finales) {

        /** Para mostrarla en una lista: los primeros puestos (con los empatados) y el de ese jugador, sin sus fechas. Sin `primeros`, entera. */
        public Tabla resumida(Integer primeros, Long jugador) {
            return primeros == null ? this : new Tabla(liga, filas.stream()
                    .filter(f -> f.posicion() <= primeros || jugador != null && f.jugadorId() == jugador)
                    .map(f -> new FilaTabla(f.posicion(), f.jugadorId(), f.nombre(), f.eventosJugados(), f.total(), f.promedioOponente(), List.of()))
                    .toList(), ajustes, finales);
        }
    }

    public static LigaResponse de(Liga liga, List<Evento> fechas, Map<Long, Long> anotados) {
        Evento repechaje = liga.getRepechaje();
        return new LigaResponse(liga.getId(), liga.getTienda().getId(), liga.getTienda().getNombre(), liga.getNombre(),
                liga.reglas(), arrancada(fechas),
                fechas.stream().map(f -> new Fecha(f.getId(), f.getNombre(), f.getInicio(), f.getEstado(), f.isPublicado(), f.getCupo(),
                        anotados.getOrDefault(f.getId(), 0L))).toList(),
                liga.isOficial(), liga.isPaseNacional(), liga.getEstado(), liga.getMotivoRechazo(), liga.cerrada(),
                repechaje == null ? null : repechaje.getId(), repechaje == null ? null : repechaje.getInicio(),
                liga.repechajePendiente(), liga.getDescripcion(), liga.getFormato(), liga.getCada(), liga.getCupo(),
                liga.getMejorDe(), liga.isPideLista(), List.copyOf(liga.getReglasPropias()), List.copyOf(liga.getPremios()));
    }

    public static boolean arrancada(List<Evento> fechas) {
        return fechas.stream().anyMatch(f -> f.getEstado() == EstadoEvento.EN_CURSO || f.getEstado() == EstadoEvento.TERMINADA);
    }
}

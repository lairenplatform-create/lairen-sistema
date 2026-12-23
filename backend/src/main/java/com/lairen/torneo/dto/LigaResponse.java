package com.lairen.torneo.dto;

import com.lairen.torneo.entity.AjusteLiga;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.EstadoPedido;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.PosicionLiga;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.ReglasLiga;
import java.time.Instant;
import java.util.List;

/**
 * B16: una liga con sus reglas y sus fechas.
 *
 * @param arrancada true desde que una fecha empezó: las reglas ya no se cambian
 * @param repechajePendiente B20: cerrada con pase y la tienda todavía no armó el repechaje
 * @param estado    B17: APROBADO (se ve en público), PENDIENTE (la revisa el admin) o RECHAZADO (con motivo)
 */
public record LigaResponse(long id, long tiendaId, String tienda, String nombre, ReglasLiga reglas, boolean arrancada,
                           List<Fecha> fechas, boolean oficial, boolean paseNacional, EstadoPedido estado,
                           String motivoRechazo, Integer clasifican, boolean cerrada, Long repechajeId,
                           boolean repechajePendiente) {

    /** B18: una fila de la tabla final guardada al cerrar. */
    public record Final(int posicion, Long jugadorId, String nombre, int total, int fechasJugadas, boolean clasificado) {

        public static Final de(PosicionLiga p) {
            return new Final(p.getPosicion(), p.getJugadorId(), p.getNombre(), p.getTotal(), p.getFechasJugadas(), p.isClasificado());
        }
    }

    public record Fecha(long id, String nombre, Instant inicio, EstadoEvento estado) {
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
    }

    public static LigaResponse de(Liga liga, List<Evento> fechas) {
        return new LigaResponse(liga.getId(), liga.getTienda().getId(), liga.getTienda().getNombre(), liga.getNombre(),
                liga.reglas(), arrancada(fechas),
                fechas.stream().map(f -> new Fecha(f.getId(), f.getNombre(), f.getInicio(), f.getEstado())).toList(),
                liga.isOficial(), liga.isPaseNacional(), liga.getEstado(), liga.getMotivoRechazo(), liga.getClasifican(),
                liga.cerrada(), liga.getRepechaje() == null ? null : liga.getRepechaje().getId(), liga.repechajePendiente());
    }

    public static boolean arrancada(List<Evento> fechas) {
        return fechas.stream().anyMatch(f -> f.getEstado() == EstadoEvento.EN_CURSO || f.getEstado() == EstadoEvento.TERMINADA);
    }
}

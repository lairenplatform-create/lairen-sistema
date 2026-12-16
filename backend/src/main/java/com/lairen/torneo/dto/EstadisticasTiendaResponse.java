package com.lairen.torneo.dto;

import com.lairen.torneo.dto.publico.JugadorRef;
import java.time.LocalDate;
import java.util.List;

/**
 * Estadísticas de una tienda. Cuenta personas, no cuentas: las cuentas unidas van como su principal.
 *
 * @param eventosJugados      eventos con resultados (terminados o en curso)
 * @param eventosNoJugados    semanas en que la tienda no hizo su evento
 * @param jugadoresDistintos cuántas personas jugaron al menos un evento en la tienda
 * @param asistenciaPromedio jugadores por evento, con un decimal (0 si todavía no hay eventos)
 * @param asistenciaMaxima   el evento con más jugadores (0 si todavía no hay eventos)
 * @param asistencia         cada evento jugado, del más viejo al más nuevo
 * @param habituales         los que más eventos jugaron en la tienda (hasta 10)
 */
public record EstadisticasTiendaResponse(int eventosJugados, int eventosNoJugados, int jugadoresDistintos,
                                         double asistenciaPromedio, int asistenciaMaxima,
                                         List<AsistenciaEvento> asistencia, List<Habitual> habituales) {

    /** @param nuevos los que jugaron en la tienda por primera vez en ese evento */
    public record AsistenciaEvento(long eventoId, int semana, LocalDate dia, int jugadores, int nuevos) {
    }

    public record Habitual(JugadorRef jugador, int eventos) {
    }
}

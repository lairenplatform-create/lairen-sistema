package com.lairen.torneo.service.tabla;

import java.math.BigDecimal;
import java.util.List;

/**
 * Una fila de una tabla ya calculada.
 *
 * @param eventosJugados    eventos en las que el jugador aparece en el standing
 * @param promedioOponente promedio del dato de oponente sobre los eventos que cuentan (null si no hay)
 * @param eventos           detalle por evento, para el perfil (en la general, las descartadas se muestran tachadas)
 */
public record FilaTabla(int posicion, long jugadorId, String nombre, int eventosJugados, int total,
                        BigDecimal promedioOponente, List<EventoDeJugador> eventos) {

    /**
     * @param puntos   puntos del evento, o null si fue ausencia
     * @param posicion puesto en ese evento, o null si fue ausencia
     * @param valor    lo que cuenta para la tabla (0 si fue ausencia)
     */
    public record EventoDeJugador(long eventoId, Integer puntos, Integer posicion, int valor, boolean descartada) {

        public boolean ausente() {
            return puntos == null;
        }
    }
}

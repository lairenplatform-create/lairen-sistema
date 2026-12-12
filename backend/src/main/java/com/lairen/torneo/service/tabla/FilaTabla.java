package com.lairen.torneo.service.tabla;

import java.math.BigDecimal;
import java.util.List;

/**
 * Una fila de una tabla ya calculada.
 *
 * @param fechasJugadas    fechas en las que el jugador aparece en el standing
 * @param promedioOponente promedio del dato de oponente sobre las fechas que cuentan (null si no hay)
 * @param fechas           detalle por fecha, para el perfil (las descartadas se muestran tachadas)
 */
public record FilaTabla(int posicion, long jugadorId, String nombre, int fechasJugadas, int total,
                        BigDecimal promedioOponente, List<FechaDeJugador> fechas) {

    /**
     * @param puntos   puntos de la fecha, o null si fue ausencia
     * @param posicion puesto en esa fecha, o null si fue ausencia
     * @param valor    lo que cuenta para la tabla (con el +1 de asistencia si aplica)
     */
    public record FechaDeJugador(long fechaId, Integer puntos, Integer posicion, int valor, boolean descartada) {

        public boolean ausente() {
            return puntos == null;
        }
    }
}

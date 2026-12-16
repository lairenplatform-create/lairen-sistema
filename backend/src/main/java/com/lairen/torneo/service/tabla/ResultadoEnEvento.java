package com.lairen.torneo.service.tabla;

import java.math.BigDecimal;

/**
 * Una fila del standing de un evento, lista para calcular tablas.
 * El jugadorId ya tiene que estar resuelto al jugador destino si hubo un merge (unidoA).
 */
public record ResultadoEnEvento(long jugadorId, int posicion, int puntos, BigDecimal datoOponente) {
}

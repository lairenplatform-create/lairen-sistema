package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.ReglaEnum;
import java.math.BigDecimal;
import java.util.List;

/**
 * Una tabla (general o de una tienda).
 *
 * @param provisoria true si puede cambiar (evento en curso o semana abierta)
 * @param tiendaId   null en la tabla general
 */
public record TablaResponse(Long tiendaId, String tienda, ReglaEnum regla, boolean provisoria, List<Fila> filas) {

    /**
     * @param posicion         los empatados comparten posición (1, 2, 2, 4)
     * @param promedioOponente promedio del dato de oponente sobre los eventos que cuentan (desempate)
     */
    public record Fila(int posicion, JugadorRef jugador, int eventosJugados, int total, BigDecimal promedioOponente) {
    }
}

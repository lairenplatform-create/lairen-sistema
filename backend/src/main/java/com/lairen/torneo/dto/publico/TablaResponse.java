package com.lairen.torneo.dto.publico;

import com.lairen.torneo.service.tabla.FilaTablaGeneral.SemanaDeJugador;
import java.math.BigDecimal;
import java.util.List;

/**
 * La tabla general de un Entretienda (B19).
 *
 * @param entretienda null si todavía no hay ninguno
 * @param provisoria  true si puede cambiar (evento en curso o semana abierta)
 */
public record TablaResponse(EntretiendaResponse entretienda, boolean provisoria, List<Fila> filas) {

    /** Para mostrarla en una lista: los primeros puestos (con los empatados) y el de ese jugador. Sin `primeros`, entera. */
    public TablaResponse resumida(Integer primeros, Long jugador) {
        return primeros == null ? this : new TablaResponse(entretienda, provisoria, filas.stream()
                .filter(f -> f.posicion() <= primeros || jugador != null && f.jugador().id() == jugador).toList());
    }

    /**
     * @param posicion         los empatados comparten posición (1, 2, 2, 4)
     * @param promedioOponente promedio del dato de oponente sobre los eventos que cuentan (desempate)
     * @param semanas          sus puntos en cada fecha, por semana (las descartadas no cuentan)
     */
    public record Fila(int posicion, JugadorRef jugador, int eventosJugados, int total, BigDecimal promedioOponente,
                       List<SemanaDeJugador> semanas) {
    }
}

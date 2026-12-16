package com.lairen.torneo.service;

import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.Usuario;
import java.time.Instant;

/** Cargar un resultado en un partido (lo usan el reporte del jugador y la corrección del juez). */
final class Resultados {

    private Resultados() {
    }

    /**
     * Valida y guarda el resultado. Al mejor de 3: 2-0, 2-1 o 1-0 para el que gana; 1-1 o 0-0 es empate.
     * A 1: 1-0 para el que gana; 0-0 es empate. En el top cut no puede haber empate.
     */
    /** El rival de quien deja gana la mesa (B10: drop en medio del top). */
    static void ganaElRival(Partido p, Jugador seVa, Usuario quien) {
        int gana = p.gamesParaGanar();
        boolean ganaA = !p.getJugadorA().getId().equals(seVa.getId());
        registrar(p, ganaA ? gana : 0, ganaA ? 0 : gana, quien);
    }

    static void registrar(Partido p, int gamesA, int gamesB, Usuario quien) {
        int paraGanar = p.gamesParaGanar();
        if (gamesA == gamesB) {
            if (p.esCorte()) {
                throw new DatoInvalidoException("En el top cut no puede haber empate: tiene que ganar alguno.");
            }
            if (gamesA >= paraGanar) {
                throw new DatoInvalidoException(paraGanar == 1
                        ? "Se juega a 1: gana uno 1-0 o es empate (0-0)."
                        : "Un 2-2 no puede ser: al mejor de 3, el que gana dos games gana el match.");
            }
        }
        if (Math.max(gamesA, gamesB) > paraGanar) {
            throw new DatoInvalidoException(paraGanar == 1
                    ? "Se juega a 1: el que gana suma 1 game."
                    : "Se juega al mejor de 3: como mucho 2 games.");
        }
        p.setEnJuego(false);
        if (gamesA == gamesB) {
            p.setGanador(null);
            p.setGamesGanador(gamesA);
            p.setGamesPerdedor(gamesB);
        } else {
            boolean ganaA = gamesA > gamesB;
            p.setGanador(ganaA ? p.getJugadorA() : p.getJugadorB());
            p.setGamesGanador(Math.max(gamesA, gamesB));
            p.setGamesPerdedor(Math.min(gamesA, gamesB));
        }
        p.setReportadoPor(quien);
        p.setReportadoEn(Instant.now());
    }

    /**
     * Vuelve la mesa a "en juego" (el juez borra un resultado). Si ya estaba en juego es el empate del top
     * (B10): la partida empieza de cero, con games 0-0 y vidas en 20.
     */
    static void borrar(Partido p) {
        if (p.isEnJuego()) {
            p.setMarcadorA(0);
            p.setMarcadorB(0);
            p.setVidasA(Partido.VIDAS_INICIALES);
            p.setVidasB(Partido.VIDAS_INICIALES);
            p.setTurnoAdicional(null);
        }
        p.setEnJuego(true);
        p.setGanador(null);
        p.setGamesGanador(null);
        p.setGamesPerdedor(null);
        p.setReportadoPor(null);
        p.setReportadoEn(null);
    }
}

package com.lairen.torneo.service;

import com.lairen.torneo.dto.publico.Balance;
import com.lairen.torneo.dto.publico.PartidoJugadorResponse;
import com.lairen.torneo.dto.publico.PartidoResponse;
import com.lairen.torneo.dto.publico.ResultadoPartido;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import java.util.Map;
import java.util.Set;

/** Cómo se muestra un partido en la API pública: resultado, balance y respuestas. Lógica pura. */
final class VistaPartidos {

    private VistaPartidos() {
    }

    /** Resultado de un partido visto desde un conjunto de cuentas (un jugador y sus cuentas unidas). */
    static ResultadoPartido resultadoPara(Partido p, Set<Long> cuentas) {
        if (p.getJugadorB() == null) {
            return ResultadoPartido.BYE;
        }
        if (p.isEnJuego()) {
            return ResultadoPartido.EN_JUEGO;
        }
        if (p.getGanador() == null) {
            return ResultadoPartido.EMPATE;
        }
        return cuentas.contains(p.getGanador().getId()) ? ResultadoPartido.VICTORIA : ResultadoPartido.DERROTA;
    }

    /** Suma un resultado al balance de esa clave (un jugador, un evento...). */
    static void sumar(Map<Long, Balance> balances, Long clave, ResultadoPartido resultado) {
        balances.merge(clave, Balance.VACIO.sumar(resultado), (a, b) -> a.sumar(resultado));
    }

    /** El partido como mesa de un evento. */
    static PartidoResponse delEvento(Partido p, Unidos unidos) {
        return new PartidoResponse(p.getMesa(), unidos.ref(p.getJugadorA()),
                p.getJugadorB() == null ? null : unidos.ref(p.getJugadorB()),
                p.getGanador() == null ? null : unidos.ref(p.getGanador()).id(),
                resultadoPara(p, Set.of(p.getJugadorA().getId())), p.getGamesGanador(), p.getGamesPerdedor());
    }

    /** El partido visto por un jugador (con sus cuentas unidas): rival, resultado y games. */
    static PartidoJugadorResponse desde(Partido p, Set<Long> cuentas, Unidos unidos) {
        Jugador rival = cuentas.contains(p.getJugadorA().getId()) ? p.getJugadorB() : p.getJugadorA();
        ResultadoPartido resultado = resultadoPara(p, cuentas);
        boolean gano = resultado == ResultadoPartido.VICTORIA;
        boolean decidido = gano || resultado == ResultadoPartido.DERROTA;
        Integer aFavor = decidido ? (gano ? p.getGamesGanador() : p.getGamesPerdedor()) : null;
        Integer enContra = decidido ? (gano ? p.getGamesPerdedor() : p.getGamesGanador()) : null;
        Evento f = p.getEvento();
        return new PartidoJugadorResponse(f.getId(), f.numeroDeSemana(), f.getTienda().getId(),
                f.getTienda().getNombre(), p.getRonda(), p.getEtiquetaRonda(), p.getMesa(),
                rival == null ? null : unidos.ref(rival), resultado, aFavor, enContra, f.getNombre());
    }
}

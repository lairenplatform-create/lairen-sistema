package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Un partido de una ronda (sale de /rounds).
 * jugadorB null = bye; ganador null = empate.
 */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Partido extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    /** Número de orden de la ronda (1, 2, 3...; los playoffs siguen después de las suizas). */
    @Column(nullable = false)
    private Integer ronda;

    /** Cómo se muestra: "1", "2"... o "Top 8", "Final". */
    @Column(name = "etiqueta_ronda", nullable = false, length = 30)
    private String etiquetaRonda;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "jugador_a_id")
    private Jugador jugadorA;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jugador_b_id")
    private Jugador jugadorB;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ganador_id")
    private Jugador ganador;

    @Column(nullable = false)
    private boolean provisorio;

    /** Número de mesa; null en un bye. */
    private Integer mesa;

    /** Games del ganador y del perdedor (1 contra 1); null en empates, byes o partidos sin terminar. */
    @Column(name = "games_ganador")
    private Integer gamesGanador;

    @Column(name = "games_perdedor")
    private Integer gamesPerdedor;

    /** True si todavía no tiene resultado (así no se confunde con un empate). */
    @Column(name = "en_juego", nullable = false)
    private boolean enJuego;

    /** Vidas que llevan los jugadores en el game actual (V15); arrancan en 20. */
    @Column(name = "vidas_a", nullable = false)
    private int vidasA = VIDAS_INICIALES;

    @Column(name = "vidas_b", nullable = false)
    private int vidasB = VIDAS_INICIALES;

    /** Games ganados en la mesa en vivo (antes de reportar). */
    @Column(name = "marcador_a", nullable = false)
    private int marcadorA;

    @Column(name = "marcador_b", nullable = false)
    private int marcadorB;

    /** Turno del tiempo adicional (0 a 6); null hasta que se usa. */
    @Column(name = "turno_adicional")
    private Integer turnoAdicional;

    /** Quién reportó o corrigió el resultado (jugador o juez). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reportado_por_id")
    private Usuario reportadoPor;

    @Column(name = "reportado_en")
    private java.time.Instant reportadoEn;

    public static final int VIDAS_INICIALES = 20;

    public Partido(Evento evento, Integer ronda, String etiquetaRonda, Jugador jugadorA, Jugador jugadorB,
                   Jugador ganador, boolean provisorio) {
        this.evento = evento;
        this.ronda = ronda;
        this.etiquetaRonda = etiquetaRonda;
        this.jugadorA = jugadorA;
        this.jugadorB = jugadorB;
        this.ganador = ganador;
        this.provisorio = provisorio;
    }

    public boolean esBye() {
        return jugadorB == null;
    }

    /** true si es una ronda del top cut (después de las suizas): ahí no puede haber empate. */
    public boolean esCorte() {
        Integer suizas = evento.getRondasSuizas();
        return suizas != null && ronda > suizas;
    }

    /** Games que gana el match: 1 si se juega a 1, 2 al mejor de 3. */
    public int gamesParaGanar() {
        return (esCorte() ? evento.getMejorDeTop() : evento.getMejorDeSuizo()) / 2 + 1;
    }

    /** Games del jugador A (o B): los del resultado, o los que lleva en vivo si la mesa sigue en juego. */
    public Integer gamesDe(boolean deA) {
        if (enJuego) {
            return deA ? marcadorA : marcadorB;
        }
        Jugador quien = deA ? jugadorA : jugadorB;
        if (gamesGanador == null || quien == null) {
            return null;
        }
        boolean empate = ganador == null;
        return empate || ganador.getId().equals(quien.getId()) ? gamesGanador : gamesPerdedor;
    }

    /**
     * Quién reportó el resultado: el nombre del jugador si fue uno de los dos de la mesa, o "el juez" (no se
     * muestra el usuario de la tienda). Un juez también puede tener cuenta de jugador: cuenta como juez.
     */
    public String quienReporto() {
        if (reportadoPor == null) {
            return null;
        }
        Jugador suJugador = reportadoPor.getJugador();
        boolean deLaMesa = suJugador != null && (suJugador.equals(jugadorA) || suJugador.equals(jugadorB));
        return deLaMesa ? reportadoPor.getNombre() : "el juez";
    }
}

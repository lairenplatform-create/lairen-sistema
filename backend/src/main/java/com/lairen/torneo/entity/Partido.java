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
    @JoinColumn(name = "fecha_id")
    private Fecha fecha;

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

    public Partido(Fecha fecha, Integer ronda, String etiquetaRonda, Jugador jugadorA, Jugador jugadorB,
                   Jugador ganador, boolean provisorio) {
        this.fecha = fecha;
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
}

package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * B13: una sanción del juez a un jugador del evento. Si cambió una mesa, guarda cómo estaba antes, para que
 * al sacarla todo vuelva atrás.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Sancion extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "inscripcion_id")
    private Inscripcion inscripcion;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TipoSancion tipo;

    @Column(nullable = false, length = 200)
    private String motivo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cargada_por_id")
    private Usuario cargadaPor;

    @Column(nullable = false)
    private Instant creadaEn = Instant.now();

    /** La que se jugaba; null en las advertencias de antes de guardarla. */
    private Integer ronda;

    /** La mesa que perdió; null en una advertencia o si no tenía mesa (bye). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "partido_id")
    private Partido partido;

    private Boolean antesEnJuego;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "antes_ganador_id")
    private Jugador antesGanador;

    private Integer antesGamesGanador;

    private Integer antesGamesPerdedor;

    private Integer antesDropEnRonda;

    public Sancion(Evento evento, Inscripcion inscripcion, TipoSancion tipo, String motivo, Usuario cargadaPor, int ronda) {
        this.evento = evento;
        this.inscripcion = inscripcion;
        this.tipo = tipo;
        this.motivo = motivo;
        this.cargadaPor = cargadaPor;
        this.ronda = ronda;
        this.antesDropEnRonda = inscripcion.getDropEnRonda();
    }

    /** Anota cómo estaba la mesa antes de que la pierda. */
    public void pierde(Partido p) {
        this.partido = p;
        this.antesEnJuego = p.isEnJuego();
        this.antesGanador = p.getGanador();
        this.antesGamesGanador = p.getGamesGanador();
        this.antesGamesPerdedor = p.getGamesPerdedor();
    }

    /** Deja la mesa como estaba antes de la sanción. */
    public void devolverMesa() {
        partido.setEnJuego(antesEnJuego);
        partido.setGanador(antesGanador);
        partido.setGamesGanador(antesGamesGanador);
        partido.setGamesPerdedor(antesGamesPerdedor);
    }
}

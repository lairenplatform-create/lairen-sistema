package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Un jugador anotado en un evento (V13). Si el cupo estaba lleno queda en espera; el orden es el de
 * anotación. Antes de empezar, la tienda marca quién vino (presente): los ausentes no juegan.
 */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Inscripcion extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "jugador_id")
    private Jugador jugador;

    /** La cuenta que se anotó sola; null si lo agregó la tienda o el juez. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    /** La tienda o el juez que lo agregó (jugador sin cuenta); null si se anotó solo. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "agregada_por_id")
    private Usuario agregadaPor;

    @Column(name = "en_espera", nullable = false)
    private boolean enEspera;

    @Column(nullable = false)
    private boolean presente;

    /** Dejó de jugar después de esta ronda (V14): no se empareja más pero sigue en el standing. */
    @Column(name = "drop_en_ronda")
    private Integer dropEnRonda;

    /** B8: la deck list tal cual la pegó, y sus subtipos (públicos al terminar el evento). */
    @Column(name = "deck_list")
    private String deckList;

    private String subtipos;

    @Column(name = "creada_en", nullable = false, updatable = false)
    private Instant creadaEn = Instant.now();

    public Inscripcion(Evento evento, Jugador jugador, Usuario usuario, Usuario agregadaPor, boolean enEspera) {
        this.evento = evento;
        this.jugador = jugador;
        this.usuario = usuario;
        this.agregadaPor = agregadaPor;
        this.enEspera = enEspera;
    }
}

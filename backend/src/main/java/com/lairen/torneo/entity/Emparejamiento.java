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

/** Una mesa de la ronda en borrador (V14): el juez la revisa y al publicarla pasa a ser un Partido. */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Emparejamiento extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    @Column(nullable = false)
    private Integer ronda;

    @Column(name = "etiqueta_ronda", nullable = false, length = 30)
    private String etiquetaRonda;

    /** Null en el bye. */
    private Integer mesa;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "jugador_a_id")
    private Jugador jugadorA;

    /** Null = bye. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jugador_b_id")
    private Jugador jugadorB;

    public Emparejamiento(Evento evento, int ronda, String etiquetaRonda, Integer mesa, Jugador jugadorA, Jugador jugadorB) {
        this.evento = evento;
        this.ronda = ronda;
        this.etiquetaRonda = etiquetaRonda;
        this.mesa = mesa;
        this.jugadorA = jugadorA;
        this.jugadorB = jugadorB;
    }
}

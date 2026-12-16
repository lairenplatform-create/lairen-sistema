package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.math.BigDecimal;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Una fila del standing de un evento. Base de todas las tablas. */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ResultadoEvento extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "jugador_id")
    private Jugador jugador;

    @Column(nullable = false)
    private Integer posicion;

    /** Puntos del evento: 3 por victoria, 1 por empate (salen de los partidos). */
    @Column(nullable = false)
    private Integer puntos;

    /** % de victorias de los oponentes, OMW% (0 a 1), usado para desempatar. Se guardan 10 decimales. */
    @Column(name = "dato_oponente", precision = 12, scale = 10)
    private BigDecimal datoOponente;

    @Column(nullable = false)
    private boolean provisorio;

    public ResultadoEvento(Evento evento, Jugador jugador, Integer posicion, Integer puntos,
                          BigDecimal datoOponente, boolean provisorio) {
        this.evento = evento;
        this.jugador = jugador;
        this.posicion = posicion;
        this.puntos = puntos;
        this.datoOponente = datoOponente;
        this.provisorio = provisorio;
    }
}

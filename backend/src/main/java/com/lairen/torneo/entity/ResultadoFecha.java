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

/** Una fila del standing de una fecha. Base de todas las tablas. */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ResultadoFecha extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "fecha_id")
    private Fecha fecha;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "jugador_id")
    private Jugador jugador;

    @Column(nullable = false)
    private Integer posicion;

    /** Puntos de la fecha: 3 por victoria, 1 por empate (salen de los partidos). */
    @Column(nullable = false)
    private Integer puntos;

    /** % de victorias de los oponentes, OMW% (0 a 1), usado para desempatar. Se guardan 10 decimales. */
    @Column(name = "dato_oponente", precision = 12, scale = 10)
    private BigDecimal datoOponente;

    @Column(nullable = false)
    private boolean provisorio;

    public ResultadoFecha(Fecha fecha, Jugador jugador, Integer posicion, Integer puntos,
                          BigDecimal datoOponente, boolean provisorio) {
        this.fecha = fecha;
        this.jugador = jugador;
        this.posicion = posicion;
        this.puntos = puntos;
        this.datoOponente = datoOponente;
        this.provisorio = provisorio;
    }
}

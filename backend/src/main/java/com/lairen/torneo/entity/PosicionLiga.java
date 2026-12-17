package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** B18: una fila de la tabla final de una liga cerrada. Se guarda tal cual: no se recalcula. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PosicionLiga extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "liga_id")
    private Liga liga;

    @Column(nullable = false)
    private int posicion;

    /** null si después se borró el jugador; queda el nombre. */
    @Column(name = "jugador_id")
    private Long jugadorId;

    @Column(nullable = false, length = 120)
    private String nombre;

    @Column(nullable = false)
    private int total;

    @Column(nullable = false)
    private int fechasJugadas;

    @Column(nullable = false)
    private boolean clasificado;

    public PosicionLiga(Liga liga, int posicion, Long jugadorId, String nombre, int total, int fechasJugadas, boolean clasificado) {
        this.liga = liga;
        this.posicion = posicion;
        this.jugadorId = jugadorId;
        this.nombre = nombre;
        this.total = total;
        this.fechasJugadas = fechasJugadas;
        this.clasificado = clasificado;
    }
}

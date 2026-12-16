package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Un premio de un evento, del puesto {@code desde} al {@code hasta} (B11). Texto libre: cada tienda da lo
 * suyo. {@code orden} es el lugar en la lista, de mejor a peor.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PremioEvento extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    @Column(nullable = false)
    private Integer desde;

    @Column(nullable = false)
    private Integer hasta;

    @Column(nullable = false)
    private Integer orden;

    @Column(nullable = false, length = 120)
    private String descripcion;

    public PremioEvento(Evento evento, int desde, int hasta, int orden, String descripcion) {
        this.evento = evento;
        this.desde = desde;
        this.hasta = hasta;
        this.orden = orden;
        this.descripcion = descripcion;
    }

    public boolean incluye(int puesto) {
        return desde <= puesto && puesto <= hasta;
    }
}

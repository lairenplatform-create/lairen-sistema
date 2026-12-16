package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** El premio de un puesto en un evento (V7). Texto libre: cada tienda da lo suyo. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PremioEvento extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    @Column(nullable = false)
    private Integer posicion;

    @Column(nullable = false, length = 120)
    private String descripcion;

    public PremioEvento(Evento evento, int posicion, String descripcion) {
        this.evento = evento;
        this.posicion = posicion;
        this.descripcion = descripcion;
    }
}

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
 *
 * <p>B12: los del juez llevan {@code cargadoPor} y son otra lista, que se suma a la de la tienda. Uno "aparte"
 * (un sorteo) no tiene rango y puede tener el {@code jugador} que lo ganó.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PremioEvento extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    private Integer desde;

    private Integer hasta;

    @Column(nullable = false)
    private Integer orden;

    @Column(nullable = false, length = 120)
    private String descripcion;

    /** El juez que lo sumó; null = de la tienda. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cargado_por_id")
    private Usuario cargadoPor;

    /** En uno aparte, quién lo ganó. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "jugador_id")
    private Jugador jugador;

    public PremioEvento(Evento evento, Integer desde, Integer hasta, int orden, String descripcion) {
        this.evento = evento;
        this.desde = desde;
        this.hasta = hasta;
        this.orden = orden;
        this.descripcion = descripcion;
    }

    /** Uno del juez (B12). */
    public PremioEvento(Evento evento, Integer desde, Integer hasta, int orden, String descripcion, Usuario juez, Jugador jugador) {
        this(evento, desde, hasta, orden, descripcion);
        this.cargadoPor = juez;
        this.jugador = jugador;
    }

    public boolean incluye(int puesto) {
        return desde != null && desde <= puesto && puesto <= hasta;
    }

    public boolean delJuez() {
        return cargadoPor != null;
    }
}

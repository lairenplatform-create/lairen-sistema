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

/** B16: puntos que se suman o restan a mano en una liga, con motivo. Se ven en la tabla pública. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AjusteLiga extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "liga_id")
    private Liga liga;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "jugador_id")
    private Jugador jugador;

    @Column(nullable = false)
    private int puntos;

    @Column(nullable = false, length = 200)
    private String motivo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cargado_por_id")
    private Usuario cargadoPor;

    @Column(nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    public AjusteLiga(Liga liga, Jugador jugador, int puntos, String motivo, Usuario cargadoPor) {
        this.liga = liga;
        this.jugador = jugador;
        this.puntos = puntos;
        this.motivo = motivo;
        this.cargadoPor = cargadoPor;
    }
}

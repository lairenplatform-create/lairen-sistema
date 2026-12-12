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

/**
 * Un jugador del torneo (lo que suma en las tablas). En S3 se vincula a su cuenta de usuario; los que
 * agregan la tienda o el juez sin cuenta quedan sin vincular hasta que se unan (merge).
 */
@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Jugador extends EntidadBase {

    @Column(nullable = false, length = 200)
    private String nombre;

    /** Si no es null, este registro se trata como el jugador destino en todos los cálculos (merge). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "unido_a_id")
    private Jugador unidoA;

    public Jugador(String nombre) {
        this.nombre = nombre;
    }
}

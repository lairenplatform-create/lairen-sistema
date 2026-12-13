package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Las 3 tiendas son fijas: las inserta V1__init.sql. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Tienda extends EntidadBase {

    @Column(nullable = false, unique = true, length = 60)
    private String nombre;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, unique = true, length = 20)
    private ReglaEnum regla;

    /** Día de la semana en que juega, por ejemplo "Lunes" (V5). */
    @Column(name = "dia_juego", length = 15)
    private String diaJuego;

    @Column(length = 200)
    private String direccion;

    /** El único juez que puede entrar. Null: arbitra la propia tienda ("juez de tienda"). */
    @Setter
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "juez_activo_id")
    private Usuario juezActivo;
}

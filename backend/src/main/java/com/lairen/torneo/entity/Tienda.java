package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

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
}

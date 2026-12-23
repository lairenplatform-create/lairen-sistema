package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Un premio de la liga, del puesto {@code desde} al {@code hasta} de la tabla final. */
@Embeddable
public record PremioLiga(@Column(nullable = false) int desde, @Column(nullable = false) int hasta,
                         @Column(nullable = false, length = 120) String descripcion) {
}

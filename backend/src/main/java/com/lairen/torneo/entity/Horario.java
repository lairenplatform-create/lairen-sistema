package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.time.LocalTime;

/**
 * Un día en que juega la tienda y su horario (B4).
 *
 * @param hasta null si no dice hasta qué hora
 */
@Embeddable
public record Horario(@Column(nullable = false, length = 10) String dia,
                      @Column(nullable = false) LocalTime desde,
                      LocalTime hasta) {
}

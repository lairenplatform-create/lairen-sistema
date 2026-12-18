package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** B20: un pase al Nacional, con de dónde salió. Un jugador con alguno ya "tiene pase" (cascada). */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PaseNacional extends EntidadBase {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "jugador_id")
    private Jugador jugador;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrigenPase origen;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "liga_id")
    private Liga liga;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "evento_id")
    private Evento evento;

    @Column(nullable = false, length = 200)
    private String motivo;

    /** B23: el año del Nacional para el que cuenta. */
    @Column(nullable = false)
    private int temporada;

    @Column(nullable = false, updatable = false)
    private Instant creadoEn = Instant.now();

    public PaseNacional(Jugador jugador, OrigenPase origen, Liga liga, Evento evento, String motivo, int temporada) {
        this.jugador = jugador;
        this.origen = origen;
        this.liga = liga;
        this.evento = evento;
        this.motivo = motivo;
        this.temporada = temporada;
    }
}

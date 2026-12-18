package com.lairen.torneo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** B23: la temporada 2027 cuenta para el Nacional 2027. Hay una abierta (sin cerradaEn); la cierra el admin. */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Temporada extends EntidadBase {

    @Column(nullable = false, unique = true)
    private int anio;

    private Instant cerradaEn;

    public Temporada(int anio) {
        this.anio = anio;
    }

    public void cerrar() {
        cerradaEn = Instant.now();
    }

    public boolean abierta() {
        return cerradaEn == null;
    }
}

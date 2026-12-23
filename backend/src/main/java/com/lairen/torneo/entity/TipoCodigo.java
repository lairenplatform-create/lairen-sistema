package com.lairen.torneo.entity;

import java.time.Duration;

/** Para qué sirve un código de un link de mail, y cuánto dura. */
public enum TipoCodigo {
    CONFIRMAR_EMAIL(Duration.ofHours(24)),
    NUEVA_CLAVE(Duration.ofHours(1)),
    CAMBIAR_EMAIL(Duration.ofHours(24));

    private final Duration duracion;

    TipoCodigo(Duration duracion) {
        this.duracion = duracion;
    }

    public Duration duracion() {
        return duracion;
    }
}

package com.lairen.torneo.entity;

/** Qué clase de evento es (B6). Las fechas de liga son las del Torneo Entretienda: las únicas con semana. */
public enum TipoEvento {
    TORNEO("Torneo"),
    FECHA_LIGA("Fecha de liga"),
    COPA("Copa"),
    REGIONAL("Regional"),
    CLASIFICATORIO("Clasificatorio"),
    NACIONAL("Nacional"),
    WINTER_CUP("Winter Cup"),
    SUMMER_CUP("Summer Cup");

    private final String texto;

    TipoEvento(String texto) {
        this.texto = texto;
    }

    public String texto() {
        return texto;
    }

    /** Los que crea solo el admin. */
    public boolean especial() {
        return this != TORNEO && this != FECHA_LIGA;
    }
}

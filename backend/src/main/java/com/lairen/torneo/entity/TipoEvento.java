package com.lairen.torneo.entity;

/** Qué clase de evento es (B6). */
public enum TipoEvento {
    TORNEO("Torneo"),
    COPA("Copa"),
    REGIONAL("Regional"),
    CLASIFICATORIO("Clasificatorio"),
    NACIONAL("Nacional"),
    WINTER_CUP("Winter Cup"),
    SUMMER_CUP("Summer Cup"),
    /** B20: lo arma la tienda al cerrar una liga con pase; juegan los que salen de la tabla final. */
    REPECHAJE("Repechaje"),
    /** B24: lo juegan los campeones de los Clasificatorios. */
    CONCLAVE("Cónclave de Campeones");

    private final String texto;

    TipoEvento(String texto) {
        this.texto = texto;
    }

    public String texto() {
        return texto;
    }

    /** Los que crea solo el admin. */
    public boolean especial() {
        return this != TORNEO && this != REPECHAJE;
    }
}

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

    /** A qué da pases por reglamento; null si no da. */
    public DestinoPase daPaseA() {
        return switch (this) {
            case REGIONAL, WINTER_CUP, SUMMER_CUP, NACIONAL -> DestinoPase.NACIONAL;
            case CLASIFICATORIO -> DestinoPase.CONCLAVE;
            case COPA -> DestinoPase.CLASIFICATORIO; // B24: inscripción gratis
            default -> null;
        };
    }

    /** Los que crea solo el admin. */
    public boolean especial() {
        return this != TORNEO && this != REPECHAJE;
    }
}

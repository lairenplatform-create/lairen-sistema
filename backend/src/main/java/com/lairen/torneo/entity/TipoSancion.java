package com.lairen.torneo.entity;

/** B13: las sanciones del juez, de la más leve a la más grave. */
public enum TipoSancion {
    ADVERTENCIA("Advertencia"),
    PIERDE_PARTIDA("Pierde la partida"),
    DESCALIFICACION("Descalificación");

    private final String texto;

    TipoSancion(String texto) {
        this.texto = texto;
    }

    public String texto() {
        return texto;
    }

    /** Si el rival gana la mesa de la ronda en juego. */
    public boolean pierdeLaMesa() {
        return this != ADVERTENCIA;
    }
}

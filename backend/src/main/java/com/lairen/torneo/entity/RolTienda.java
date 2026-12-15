package com.lairen.torneo.entity;

/** Qué hace una persona en el equipo de una tienda. */
public enum RolTienda {
    /** Hace todo y maneja el equipo. */
    DUENO(Modo.TIENDA),
    /** Crea eventos y ligas, carga resultados y edita la página. No maneja el equipo. */
    ORGANIZADOR(Modo.TIENDA),
    /** Maneja el tiempo y corrige resultados de los eventos de la tienda. */
    JUEZ(Modo.JUEZ);

    private final Modo modo;

    RolTienda(Modo modo) {
        this.modo = modo;
    }

    /** En qué modo entra la persona a esta tienda. */
    public Modo modo() {
        return modo;
    }
}

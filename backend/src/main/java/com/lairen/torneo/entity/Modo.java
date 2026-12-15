package com.lairen.torneo.entity;

/** Los modos de una cuenta: una misma persona puede tener varios y elige en cuál está (B1). */
public enum Modo {
    /** Su cuenta de jugador: anotarse, la mesa, su historial. Toda cuenta con email. */
    JUGADOR,
    /** Manejar una tienda: dueño u organizador en su equipo. */
    TIENDA,
    /** Arbitrar los eventos de una tienda: juez en su equipo. */
    JUEZ,
    /** Todo el panel. Lo deciden las variables de entorno (ADMINS). */
    ADMIN
}

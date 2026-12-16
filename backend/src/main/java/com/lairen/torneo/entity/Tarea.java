package com.lairen.torneo.entity;

/** Lo que se hace en el panel de una tienda; cada rol del equipo puede algunas (B2). */
public enum Tarea {
    /** Llevar el evento el día que se juega: anotar, presentes, mesas, reloj, resultados, drops y terminar. */
    EL_DIA,
    /** Crear, editar y borrar eventos, cargar premios y marcar semanas no jugadas. */
    EVENTOS,
    /** Invitar gente, cambiar roles y sacar a alguien del equipo. */
    EQUIPO,
    /** Editar la página pública de la tienda (B4). */
    PAGINA
}

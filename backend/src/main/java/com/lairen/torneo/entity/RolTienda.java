package com.lairen.torneo.entity;

import java.util.EnumSet;
import java.util.Set;

/** Qué hace una persona en el equipo de una tienda. */
public enum RolTienda {
    /** Hace todo y es el único que arma el equipo. */
    DUENO(Modo.TIENDA, EnumSet.allOf(Tarea.class), "dueño"),
    /** Todo lo de los eventos, pero no toca el equipo. */
    ORGANIZADOR(Modo.TIENDA, EnumSet.of(Tarea.EL_DIA, Tarea.EVENTOS), "organizador"),
    /** Lleva el evento el día que se juega. No crea ni borra eventos ni cambia premios. */
    JUEZ(Modo.JUEZ, EnumSet.of(Tarea.EL_DIA), "juez");

    private final Modo modo;
    private final Set<Tarea> tareas;
    private final String nombre;

    RolTienda(Modo modo, Set<Tarea> tareas, String nombre) {
        this.modo = modo;
        this.tareas = tareas;
        this.nombre = nombre;
    }

    /** En qué modo entra la persona a esta tienda. */
    public Modo modo() {
        return modo;
    }

    public boolean puede(Tarea tarea) {
        return tareas.contains(tarea);
    }

    /** Para los mensajes: "dueño", "organizador" o "juez". */
    public String nombre() {
        return nombre;
    }
}

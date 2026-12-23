package com.lairen.torneo.dto;

/** Los formatos que se pueden elegir al crear un evento o una liga. */
public final class Formato {

    public static final String LISTA = "|Construido|Pre release|Sellado|Draft|Chaos draft|Qubo";
    public static final String LIGA = "Construido|Sellado|Draft|Chaos draft|Qubo";
    public static final String MENSAJE = "elegí un formato de la lista";

    private Formato() {
    }
}

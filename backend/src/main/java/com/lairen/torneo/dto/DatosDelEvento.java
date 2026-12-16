package com.lairen.torneo.dto;

import java.time.LocalDateTime;

/** Lo que se elige al crear o editar cualquier evento: cuándo, cuántos, el top y cómo se juega (B7). */
public interface DatosDelEvento {

    LocalDateTime inicio();

    Integer cupo();

    /** 4, 8, 16 o 32; null = sin top. */
    Integer topCut();

    /** 1 o 3; null = a 1. */
    Integer mejorDeSuizo();

    /** 1 o 3; null = a 1. */
    Integer mejorDeTop();

    /** Texto libre, por ejemplo "Constructed"; null = sin formato. */
    String formato();

    /** B8: pide deck list; null = no. */
    Boolean pideLista();

    /** Hasta cuándo se carga la lista, hora de Argentina; null = hasta que empieza. */
    LocalDateTime listaHasta();

    /** B9: 5 minutos para ver el mazo del rival antes de cada ronda; null = no. */
    Boolean verMazo();
}

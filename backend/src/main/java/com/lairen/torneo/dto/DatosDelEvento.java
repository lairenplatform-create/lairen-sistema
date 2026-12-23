package com.lairen.torneo.dto;

import java.time.LocalDateTime;

/** Lo que se elige al crear o editar cualquier evento: cuándo, cuántos, el top y cómo se juega (B7). */
public interface DatosDelEvento {

    LocalDateTime inicio();

    Integer cupo();

    /** Cuántos pasan, 2 o más; null = sin top. */
    Integer topCut();

    /** 1 o 3; null = a 1. */
    Integer mejorDeSuizo();

    /** 1 o 3; null = a 1. */
    Integer mejorDeTop();

    /** Uno de Formato.LISTA; null = sin formato. */
    String formato();

    /** B8: pide deck list; null = no. */
    Boolean pideLista();

    /** Hasta cuándo se carga la lista, hora de Argentina; null = hasta que empieza. */
    LocalDateTime listaHasta();

    /** B9: 5 minutos para ver el mazo del rival antes de cada ronda; null = no. */
    Boolean verMazo();

    /** False = guardar sin publicar; null = publicado. Un evento ya publicado no vuelve atrás. */
    Boolean publicado();
}

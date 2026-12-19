package com.lairen.torneo.entity;

/** B24: a dónde lleva un pase. La cascada mira los del mismo destino. */
public enum DestinoPase {
    NACIONAL,
    /** El campeón de cada Clasificatorio. */
    CONCLAVE,
    /** El campeón de cada Copa: inscripción gratis a un Clasificatorio de la temporada. */
    CLASIFICATORIO
}

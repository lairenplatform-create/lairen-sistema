package com.lairen.torneo.entity;

/** B20: de dónde sale un pase al Nacional. B21 en adelante suman regionales, copas y extras del admin. */
public enum OrigenPase {
    LIGA,
    REPECHAJE,
    /** B21: un regional o una Winter/Summer Cup, confirmado por el admin. */
    EVENTO,
    /** B22: pase de más que sumó el admin, en cascada. */
    EXTRA,
    /** B23: campeón o subcampeón del Nacional, para el de la temporada siguiente. */
    NACIONAL
}

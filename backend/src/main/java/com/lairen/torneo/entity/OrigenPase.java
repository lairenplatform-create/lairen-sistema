package com.lairen.torneo.entity;

/** B20: de dónde sale un pase al Nacional. B21 en adelante suman regionales, copas y extras del admin. */
public enum OrigenPase {
    LIGA,
    REPECHAJE,
    /** B21: un regional o una Winter/Summer Cup, confirmado por el admin. */
    EVENTO
}

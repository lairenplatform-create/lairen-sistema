package com.lairen.torneo.entity;

public enum EstadoEvento {
    PROXIMA,
    EN_CURSO,
    TERMINADA,
    /** La tienda no hizo su evento esa semana: vale 0 para todos y no tiene TID. */
    NO_JUGADA
}

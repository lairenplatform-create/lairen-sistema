package com.lairen.torneo.entity;

/** Qué puede hacer un usuario. */
public enum RolUsuario {
    /** Todo el panel. Los admins salen de las variables de entorno. */
    ADMIN,
    /** Las fechas de su tienda y elegir a su juez activo. Uno por tienda (script SQL o un admin). */
    TIENDA,
    /** Las fechas de su tienda, como la tienda. Lo crea un admin; solo entra si es el juez activo. */
    JUEZ,
    /** Cuenta de jugador (S3). */
    JUGADOR
}

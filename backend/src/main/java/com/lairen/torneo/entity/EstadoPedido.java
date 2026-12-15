package com.lairen.torneo.entity;

/** En qué anda el pedido de una tienda nueva (V18). */
public enum EstadoPedido {
    /** Lo tiene que revisar el admin. */
    PENDIENTE,
    /** El admin lo rechazó con un motivo: se puede corregir y volver a mandar. */
    RECHAZADO,
    /** La tienda ya existe y quien la pidió es su dueño. */
    APROBADO
}

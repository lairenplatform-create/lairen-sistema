package com.lairen.torneo.dto;

/**
 * Lo que cargó la tienda de una cuenta que falta terminar.
 *
 * @param invitacion la invitación al equipo de esa tienda que tiene sin responder; null si no hay
 */
public record CuentaPorTerminarResponse(String email, String username, String tienda, Long invitacion) {
}

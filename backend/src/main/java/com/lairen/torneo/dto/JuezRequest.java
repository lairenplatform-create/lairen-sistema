package com.lairen.torneo.dto;

/**
 * Quién queda como juez activo de una tienda.
 *
 * @param juezId un juez activo de esa tienda, o null para que arbitre la propia tienda ("juez de tienda")
 */
public record JuezRequest(Long juezId) {
}

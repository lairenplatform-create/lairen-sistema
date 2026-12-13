package com.lairen.torneo.dto;

import java.util.List;

/**
 * Los jueces de una tienda, para su panel.
 *
 * @param juezActivoId el juez que puede entrar; null si arbitra la propia tienda
 */
public record JuecesResponse(Long juezActivoId, List<Juez> jueces) {

    /** @param activo false si un admin lo desactivó (no se puede elegir como juez activo) */
    public record Juez(long id, String username, String nombre, boolean activo) {
    }
}

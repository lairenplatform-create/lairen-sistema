package com.lairen.torneo.dto;

import com.lairen.torneo.entity.RolUsuario;
import com.lairen.torneo.entity.Usuario;

/**
 * Un usuario de tienda o un juez, como lo ve el admin (nunca la contraseña).
 *
 * @param nombre      nombre completo (los jueces)
 * @param activo      false si está desactivado (no puede entrar)
 * @param juezActivo  true si es el juez activo de su tienda
 */
public record UsuarioResponse(long id, String username, RolUsuario rol, String nombre, long tiendaId, String tienda,
                              boolean activo, boolean juezActivo) {

    /** El usuario tiene que venir con su tienda (y el juez activo de la tienda) ya cargados. */
    public static UsuarioResponse de(Usuario u) {
        Usuario activoDeLaTienda = u.getTienda().getJuezActivo();
        return new UsuarioResponse(u.getId(), u.getUsername(), u.getRol(), u.getNombre(), u.getTienda().getId(),
                u.getTienda().getNombre(), u.isActivo(),
                u.esJuez() && activoDeLaTienda != null && activoDeLaTienda.getId().equals(u.getId()));
    }
}

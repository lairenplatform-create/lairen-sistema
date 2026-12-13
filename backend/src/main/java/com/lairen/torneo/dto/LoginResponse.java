package com.lairen.torneo.dto;

import com.lairen.torneo.entity.RolUsuario;
import com.lairen.torneo.security.TokenService.Token;
import java.time.Instant;

/**
 * @param token    JWT para mandar en cada pedido: "Authorization: Bearer {token}"
 * @param tipo     siempre "Bearer"
 * @param expiraEn cuándo vence el token
 * @param rol      ADMIN (todo el panel), TIENDA o JUEZ (su tienda) o JUGADOR (su cuenta)
 * @param usuario  nombre de usuario
 * @param nombre   nombre completo (jueces y jugadores), o null
 * @param tienda   la tienda del usuario (tienda o juez), o null
 */
public record LoginResponse(String token, String tipo, Instant expiraEn, RolUsuario rol, String usuario, String nombre,
                            TiendaRef tienda) {

    public static LoginResponse de(Token token) {
        return new LoginResponse(token.valor(), "Bearer", token.expiraEn(), token.rol(), token.username(), token.nombre(),
                token.tiendaId() == null ? null : new TiendaRef(token.tiendaId(), token.tiendaNombre()));
    }

    public record TiendaRef(long id, String nombre) {
    }
}

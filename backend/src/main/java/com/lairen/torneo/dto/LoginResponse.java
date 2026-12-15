package com.lairen.torneo.dto;

import com.lairen.torneo.security.TokenService.Token;
import java.time.Instant;

/**
 * Respuesta del login.
 *
 * @param token    JWT para mandar en cada pedido: "Authorization: Bearer {token}"
 * @param tipo     siempre "Bearer"
 * @param expiraEn cuándo vence el token
 * @param usuario  nombre de usuario
 * @param nombre   nombre completo, o null
 * @param modos    los modos de la cuenta (jugador, tiendas, juez, admin)
 */
public record LoginResponse(String token, String tipo, Instant expiraEn, String usuario, String nombre,
                            ModosResponse modos) {

    public static LoginResponse de(Token token) {
        return new LoginResponse(token.valor(), "Bearer", token.expiraEn(), token.sesion().usuario(),
                token.sesion().nombre(), token.sesion().modos());
    }
}

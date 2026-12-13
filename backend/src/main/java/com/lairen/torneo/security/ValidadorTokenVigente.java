package com.lairen.torneo.security;

import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.TokenRevocadoRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Además de la firma y el vencimiento, en cada pedido con token se mira la base:
 * - que el usuario (claim "uid") siga existiendo: borrar un usuario, o sacar un admin de las variables
 *   de entorno, corta sus sesiones en el momento;
 * - que tenga el mismo rol que dice el token;
 * - que pueda entrar: activo y, si es juez, el juez activo de su tienda (cambiar de juez corta al anterior);
 * - que la versión de sus tokens (claim "ver") no haya cambiado: cambiar la contraseña corta las sesiones;
 * - que esa sesión no se haya cerrado con "Salir" (claim "jti").
 * Si algo no coincide, el pedido recibe 401 y el front vuelve al login.
 */
class ValidadorTokenVigente implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2TokenValidatorResult NO_VIGENTE = OAuth2TokenValidatorResult.failure(
            new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, "La sesión ya no es válida", null));

    private final UsuarioRepository usuarios;
    private final TokenRevocadoRepository revocados;
    private final TransactionOperations transaccion;

    ValidadorTokenVigente(UsuarioRepository usuarios, TokenRevocadoRepository revocados,
                          TransactionOperations transaccion) {
        this.usuarios = usuarios;
        this.revocados = revocados;
        this.transaccion = transaccion;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt jwt) {
        Long uid = numero(jwt.getClaim(TokenService.CLAIM_USUARIO_ID));
        Long version = numero(jwt.getClaim(TokenService.CLAIM_VERSION));
        String jti = jwt.getId();
        List<String> roles = jwt.getClaimAsStringList(TokenService.CLAIM_ROLES);
        // los tokens de antes de V8 no traen versión ni jti: no valen, hay que volver a entrar
        if (uid == null || version == null || jti == null || roles == null || roles.size() != 1) {
            return NO_VIGENTE;
        }
        Boolean vigente = transaccion.execute(estado -> {
            Optional<Usuario> usuario = usuarios.buscarConTienda(uid);
            return usuario.isPresent()
                    && usuario.get().getRol().name().equals(roles.getFirst())
                    && usuario.get().puedeEntrar()
                    && usuario.get().getVersionToken() == version
                    && !revocados.estaRevocado(jti);
        });
        return Boolean.TRUE.equals(vigente) ? OAuth2TokenValidatorResult.success() : NO_VIGENTE;
    }

    private static Long numero(Object claim) {
        return claim instanceof Number n ? n.longValue() : null;
    }
}

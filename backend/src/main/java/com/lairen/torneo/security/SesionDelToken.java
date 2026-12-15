package com.lairen.torneo.security;

import com.lairen.torneo.entity.Modo;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.TokenRevocadoRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.Set;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Arma la sesión de cada pedido con token. Además de la firma y el vencimiento (JwtConfig), mira la base:
 * - que la cuenta (claim "uid") siga existiendo: borrarla corta sus sesiones en el momento;
 * - que pueda entrar: activa, con el email confirmado y con algún modo;
 * - que la versión de sus tokens (claim "ver") no haya cambiado: cambiar la contraseña corta las sesiones;
 * - que esa sesión no se haya cerrado con "Salir" (claim "jti").
 * Los modos (ROLE_JUGADOR, ROLE_TIENDA, ROLE_JUEZ, ROLE_ADMIN) salen de la base, no del token: sumar a
 * alguien a un equipo o sacarle el modo admin vale desde su próximo pedido, sin volver a entrar.
 * Si algo no coincide, el pedido recibe 401 y el front vuelve al login.
 */
@Component
public class SesionDelToken implements Converter<Jwt, AbstractAuthenticationToken> {

    private final UsuarioRepository usuarios;
    private final TokenRevocadoRepository revocados;
    private final TransactionOperations transaccion;

    SesionDelToken(UsuarioRepository usuarios, TokenRevocadoRepository revocados, TransactionOperations transaccion) {
        this.usuarios = usuarios;
        this.revocados = revocados;
        this.transaccion = transaccion;
    }

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        Set<Modo> modos = modosVigentes(jwt);
        if (modos == null) {
            throw new InvalidBearerTokenException("La sesión ya no es válida");
        }
        return new JwtAuthenticationToken(jwt,
                modos.stream().map(m -> new SimpleGrantedAuthority("ROLE_" + m.name())).toList(), jwt.getSubject());
    }

    /** Los modos de la cuenta si la sesión sigue vigente; null si no. */
    private Set<Modo> modosVigentes(Jwt jwt) {
        Long uid = numero(jwt.getClaim(TokenService.CLAIM_USUARIO_ID));
        Long version = numero(jwt.getClaim(TokenService.CLAIM_VERSION));
        String jti = jwt.getId();
        // los tokens de antes de V8 no traen versión ni jti: no valen, hay que volver a entrar
        if (uid == null || version == null || jti == null) {
            return null;
        }
        return transaccion.execute(estado -> usuarios.buscarConEquipos(uid)
                .filter(u -> u.puedeEntrar() && u.getVersionToken() == version && !revocados.estaRevocado(jti))
                .map(Usuario::modos)
                .orElse(null));
    }

    private static Long numero(Object claim) {
        return claim instanceof Number n ? n.longValue() : null;
    }
}

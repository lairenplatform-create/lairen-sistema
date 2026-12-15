package com.lairen.torneo.security;

import com.lairen.torneo.dto.SesionResponse;
import com.lairen.torneo.entity.Modo;
import com.lairen.torneo.entity.Usuario;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

/**
 * Emite el JWT de un usuario del panel. Spring Security valida firma, emisor y vencimiento en cada pedido,
 * y ValidadorTokenVigente que el usuario siga existiendo, con el mismo rol y sin haber cerrado esa sesión.
 */
@Service
@RequiredArgsConstructor
public class TokenService {

    static final String EMISOR = "torneo-lairen";
    public static final String CLAIM_USUARIO_ID = "uid";
    /** Versión de los tokens del usuario (Usuario.versionToken): si no coincide, el token ya no vale. */
    static final String CLAIM_VERSION = "ver";
    static final String ROL_ADMIN = Modo.ADMIN.name();
    static final String ROL_TIENDA = Modo.TIENDA.name();
    static final String ROL_JUEZ = Modo.JUEZ.name();
    static final String ROL_JUGADOR = Modo.JUGADOR.name();

    private final JwtEncoder encoder;
    private final SeguridadProperties props;

    /** @param sesion quién es y sus modos */
    public record Token(String valor, Instant expiraEn, SesionResponse sesion) {
    }

    /**
     * Los modos no van en el token: SesionDelToken los lee de la base en cada pedido.
     * La cuenta tiene que venir con sus equipos ya cargados (UsuarioRepository.buscarConEquipos).
     */
    public Token emitir(Usuario usuario) {
        Instant ahora = Instant.now();
        Instant vence = ahora.plus(props.jwt().duracion());
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(EMISOR)
                .subject(usuario.getUsername())
                .issuedAt(ahora)
                .expiresAt(vence)
                .id(UUID.randomUUID().toString())   // jti: para poder cerrar esta sesión sola (logout)
                .claim(CLAIM_USUARIO_ID, usuario.getId())
                .claim(CLAIM_VERSION, usuario.getVersionToken())
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String valor = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new Token(valor, vence, SesionResponse.de(usuario));
    }

    /** El id del usuario del token (claim uid); null si no viene. */
    public static Long usuarioId(org.springframework.security.oauth2.jwt.Jwt token) {
        Object uid = token == null ? null : token.getClaim(CLAIM_USUARIO_ID);
        return uid instanceof Number n ? n.longValue() : null;
    }
}

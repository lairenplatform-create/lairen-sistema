package com.lairen.torneo.google;

import java.time.Duration;
import java.time.Instant;
import javax.crypto.SecretKey;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;

/**
 * Permiso temporal (15 minutos) para terminar de crear una cuenta la primera vez que alguien entra
 * con Google: guarda lo que Google verificó (sub, email, nombre) firmado por nosotros, así el front
 * solo manda nombre y usuario. Tiene otro emisor que las sesiones y no trae usuario ni rol: no sirve
 * para llamar a la API.
 */
@Component
public class PermisoRegistroGoogle {

    static final String EMISOR = "torneo-lairen/registro-google";
    static final Duration DURACION = Duration.ofMinutes(15);

    private final JwtEncoder encoder;
    private final JwtDecoder decoder;

    public PermisoRegistroGoogle(JwtEncoder encoder, SecretKey claveJwt) {
        this.encoder = encoder;
        NimbusJwtDecoder d = NimbusJwtDecoder.withSecretKey(claveJwt).macAlgorithm(MacAlgorithm.HS256).build();
        d.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefaultWithIssuer(EMISOR)));
        this.decoder = d;
    }

    public String emitir(DatosGoogle datos) {
        Instant ahora = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(EMISOR)
                .subject(datos.sub())
                .issuedAt(ahora)
                .expiresAt(ahora.plus(DURACION))
                .claim("email", datos.email())
                .claim("name", datos.nombre() == null ? "" : datos.nombre())
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    /**
     * @throws com.lairen.torneo.service.DatoInvalidoException si venció o no es un permiso nuestro
     */
    public DatosGoogle leer(String permiso) {
        try {
            Jwt jwt = decoder.decode(permiso);
            return new DatosGoogle(jwt.getSubject(), jwt.getClaimAsString("email"), true, jwt.getClaimAsString("name"));
        } catch (JwtException e) {
            throw new com.lairen.torneo.service.DatoInvalidoException(
                    "Pasaron más de 15 minutos. Volvé a tocar \"Entrar con Google\".");
        }
    }
}

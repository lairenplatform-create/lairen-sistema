package com.lairen.torneo.google;

import java.util.List;
import java.util.Locale;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

/**
 * Verifica el "ID token" que el botón de Google le da al front: firmado por Google (RS256, con sus
 * claves públicas), emitido por accounts.google.com, para NUESTRO ID de cliente y sin vencer.
 * Sin todo eso, cualquiera podría inventarse un token o reusar uno emitido para otra app.
 */
public class VerificadorGoogle {

    static final List<String> EMISORES = List.of("https://accounts.google.com", "accounts.google.com");

    private final JwtDecoder decoder;

    public VerificadorGoogle(GoogleProperties props) {
        this(NimbusJwtDecoder.withJwkSetUri(props.jwksUrl()).jwsAlgorithm(SignatureAlgorithm.RS256).build(),
                props.clientId());
    }

    /** Con otro decoder (los tests firman con su propia clave). */
    VerificadorGoogle(NimbusJwtDecoder decoder, String clientId) {
        decoder.setJwtValidator(validadores(clientId));
        this.decoder = decoder;
    }

    static OAuth2TokenValidator<Jwt> validadores(String clientId) {
        OAuth2TokenValidator<Jwt> emisor = jwt -> EMISORES.contains(jwt.getClaimAsString("iss"))
                ? OAuth2TokenValidatorResult.success()
                : falla("El token no es de Google");
        OAuth2TokenValidator<Jwt> paraNosotros = jwt -> jwt.getAudience() != null && jwt.getAudience().contains(clientId)
                ? OAuth2TokenValidatorResult.success()
                : falla("El token de Google es para otra aplicación");
        return new DelegatingOAuth2TokenValidator<>(new JwtTimestampValidator(), emisor, paraNosotros);
    }

    /**
     * @throws TokenGoogleInvalidoException si no es un token válido de Google para esta app
     */
    public DatosGoogle verificar(String credencial) {
        Jwt jwt;
        try {
            jwt = decoder.decode(credencial);
        } catch (JwtException e) {
            throw new TokenGoogleInvalidoException();
        }
        String email = jwt.getClaimAsString("email");
        if (jwt.getSubject() == null || email == null) {
            throw new TokenGoogleInvalidoException();
        }
        return new DatosGoogle(jwt.getSubject(), email.trim().toLowerCase(Locale.ROOT),
                Boolean.TRUE.equals(jwt.getClaimAsBoolean("email_verified")), jwt.getClaimAsString("name"));
    }

    private static OAuth2TokenValidatorResult falla(String descripcion) {
        return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", descripcion, null));
    }
}

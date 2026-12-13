package com.lairen.torneo.google;

import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

/**
 * Hace de Google en los tests: firma ID tokens con su propia clave RSA, y el VerificadorGoogle de
 * prueba confía en esa clave (con las mismas reglas que el real: emisor, audiencia y vencimiento).
 */
public class GoogleDePrueba {

    public static final String CLIENT_ID = "cliente-de-prueba.apps.googleusercontent.com";

    private final RSAKey clave;
    private final NimbusJwtEncoder firmador;

    public GoogleDePrueba() {
        this(nuevaClave());
    }

    GoogleDePrueba(RSAKey clave) {
        this.clave = clave;
        this.firmador = new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(clave)));
    }

    static RSAKey nuevaClave() {
        try {
            return new RSAKeyGenerator(2048).keyID("prueba").generate();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public VerificadorGoogle verificador() {
        try {
            return new VerificadorGoogle(NimbusJwtDecoder.withPublicKey(clave.toRSAPublicKey()).build(), CLIENT_ID);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    /** Un ID token válido para esta app. */
    public String token(String sub, String email, boolean verificado, String nombre) {
        return token(Map.of("sub", sub, "email", email, "email_verified", verificado, "name", nombre),
                "https://accounts.google.com", CLIENT_ID, Duration.ofHours(1));
    }

    public String token(Map<String, Object> datos, String emisor, String audiencia, Duration vence) {
        Instant ahora = Instant.now();
        JwtClaimsSet.Builder claims = JwtClaimsSet.builder()
                .issuer(emisor)
                .audience(java.util.List.of(audiencia))
                .issuedAt(ahora.plus(vence).minus(Duration.ofHours(1))) // se emitió una hora antes de vencer
                .expiresAt(ahora.plus(vence));
        datos.forEach(claims::claim);
        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256).keyId(clave.getKeyID()).build();
        return firmador.encode(JwtEncoderParameters.from(header, claims.build())).getTokenValue();
    }

    /** Reemplaza al verificador real (que iría a buscar las claves de Google). */
    @TestConfiguration(proxyBeanMethods = false)
    public static class Config {

        @Bean
        GoogleDePrueba googleDePrueba() {
            return new GoogleDePrueba();
        }

        @Bean
        @Primary
        VerificadorGoogle verificadorDePrueba(GoogleDePrueba google) {
            return google.verificador();
        }
    }
}

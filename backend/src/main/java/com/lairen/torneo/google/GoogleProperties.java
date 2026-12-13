package com.lairen.torneo.google;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Entrar con Google (prefijo "google" en application.yml).
 *
 * @param clientId el ID de cliente OAuth de Google (tipo aplicación web). Vacío = no se puede entrar con Google
 * @param jwksUrl  las claves públicas con las que Google firma sus tokens
 */
@ConfigurationProperties(prefix = "google")
public record GoogleProperties(String clientId, String jwksUrl) {

    public boolean configurado() {
        return clientId != null && !clientId.isBlank();
    }
}

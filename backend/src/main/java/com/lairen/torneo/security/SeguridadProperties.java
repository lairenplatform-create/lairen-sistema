package com.lairen.torneo.security;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuración de seguridad (prefijo "seguridad" en application.yml).
 *
 * @param jwt    firma y duración de los tokens
 * @param admins nombres de usuario de las cuentas con modo admin (variable ADMINS, separados por coma)
 */
@ConfigurationProperties(prefix = "seguridad")
public record SeguridadProperties(Jwt jwt, List<String> admins) {

    public SeguridadProperties {
        admins = admins == null ? List.of() : admins.stream().map(String::trim).filter(a -> !a.isEmpty()).toList();
    }

    /**
     * @param secreto  clave HS256 (JWT_SECRET), mínimo 32 caracteres
     * @param duracion cuánto dura un token
     */
    public record Jwt(String secreto, Duration duracion) {
    }
}

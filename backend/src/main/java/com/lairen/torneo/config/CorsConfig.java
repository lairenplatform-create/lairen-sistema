package com.lairen.torneo.config;

import com.lairen.torneo.service.PanelTiendaService;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * CORS: solo el front puede llamar a la API desde un navegador.
 * Los dominios permitidos vienen de FRONT_URL (uno o varios, separados por coma).
 * Spring Security usa esta configuración (SecurityConfig tiene .cors()).
 */
@Slf4j
@Configuration
public class CorsConfig {

    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${torneo.front-url}") String frontUrl) {
        List<String> origenes = origenes(frontUrl);
        log.info("CORS: orígenes permitidos {}", origenes);

        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(origenes);
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of(HttpHeaders.AUTHORIZATION, HttpHeaders.CONTENT_TYPE, PanelTiendaService.HEADER_TIENDA));
        cors.setExposedHeaders(List.of(HttpHeaders.LOCATION, HttpHeaders.RETRY_AFTER));
        cors.setAllowCredentials(false); // el token va en el header, no en cookies
        cors.setMaxAge(Duration.ofHours(1));

        UrlBasedCorsConfigurationSource fuente = new UrlBasedCorsConfigurationSource();
        fuente.registerCorsConfiguration("/api/**", cors);
        return fuente;
    }

    /** Si FRONT_URL está vacía (por ejemplo, copiada así del .env.example), se usa el front de desarrollo. */
    static final String FRONT_DESARROLLO = "http://localhost:5173";

    /** "https://a.com, https://b.com/" -> [https://a.com, https://b.com] */
    static List<String> origenes(String frontUrl) {
        List<String> origenes = Arrays.stream(frontUrl == null ? new String[0] : frontUrl.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(s -> s.endsWith("/") ? s.substring(0, s.length() - 1) : s)
                .toList();
        return origenes.isEmpty() ? List.of(FRONT_DESARROLLO) : origenes;
    }
}

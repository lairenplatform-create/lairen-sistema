package com.lairen.torneo.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Swagger UI (/swagger-ui.html). Define el esquema "jwt" para que los endpoints de admin
 * se puedan probar con el botón "Authorize" pegando el token del login.
 */
@Configuration
public class OpenApiConfig {

    public static final String ESQUEMA_JWT = "jwt";

    @Bean
    OpenAPI openApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Torneo Entretienda Lairen")
                        .description("API del torneo de Lairen: La Historia entre Magic Dealers, Antigua y Card Citadel.")
                        .version("1"))
                .components(new Components().addSecuritySchemes(ESQUEMA_JWT, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")));
    }
}

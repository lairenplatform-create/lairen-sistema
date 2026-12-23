package com.lairen.torneo.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;

/**
 * Reglas de acceso (RNF-05):
 * - cada cuenta tiene sus modos (SesionDelToken): /api/admin/** pide el modo admin, /api/tienda/** el de
 *   tienda o juez (de qué tienda lo decide PanelTiendaService), y /api/cuenta/** el de jugador
 *   (header Authorization: Bearer ...);
 * - POST /api/auth/login es público; POST /api/auth/logout y GET /api/auth/sesion, con cualquier token válido;
 * - los GET públicos se listan uno por uno (tiendas, tablas, jugadores, eventos): un GET nuevo queda
 *   cerrado hasta que se lo agregue acá;
 * - health y Swagger son públicos (Swagger solo existe si SWAGGER_HABILITADO=true);
 * - cualquier otra cosa se rechaza.
 * Además, cada cuenta (o cada IP, sin sesión) tiene un límite de pedidos a /api/** (FiltroLimiteApi).
 * Sin sesión ni cookies, así que no hace falta protección CSRF.
 */
@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain filtros(HttpSecurity http, LimitesProperties limites, IpCliente ip, SesionDelToken sesion)
            throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .httpBasic(b -> b.disable())
                .formLogin(f -> f.disable())
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/google",
                                "/api/auth/google/completar").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/logout").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/auth/sesion").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/cuenta/registro", "/api/cuenta/confirmar",
                                "/api/cuenta/reenviar-confirmacion", "/api/cuenta/olvide-clave",
                                "/api/cuenta/nueva-clave", "/api/cuenta/terminar", "/api/cuenta/terminar/ver").permitAll()
                        .requestMatchers("/api/cuenta", "/api/cuenta/**").hasRole(TokenService.ROL_JUGADOR)
                        .requestMatchers("/api/eventos/*/inscripcion", "/api/eventos/*/inscripcion/lista").hasRole(TokenService.ROL_JUGADOR)
                        .requestMatchers("/api/admin/**").hasRole(TokenService.ROL_ADMIN)
                        // los especiales los lleva también el admin (B6); el servicio controla que sea un especial
                        .requestMatchers("/api/tienda/eventos/*", "/api/tienda/eventos/*/**", "/api/tienda/ligas/*/**")
                        .hasAnyRole(TokenService.ROL_TIENDA, TokenService.ROL_JUEZ, TokenService.ROL_ADMIN)
                        .requestMatchers("/api/tienda/**").hasAnyRole(TokenService.ROL_TIENDA, TokenService.ROL_JUEZ)
                        .requestMatchers(HttpMethod.GET, "/api/tiendas", "/api/tiendas/**", "/api/tablas/**", "/api/jugadores",
                                "/api/jugadores/**", "/api/eventos", "/api/eventos/**", "/api/ligas/**", "/api/entretiendas", "/api/entretiendas/**", "/api/clasificados", "/api/temporadas").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**").permitAll()
                        .requestMatchers("/error").permitAll()
                        .anyRequest().denyAll())
                .addFilterAfter(new FiltroLimiteApi(ip, limites), BearerTokenAuthenticationFilter.class)
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(RespuestasSeguridad.noAutenticado())
                        .accessDeniedHandler(RespuestasSeguridad.sinPermiso()))
                .oauth2ResourceServer(o -> o
                        .jwt(j -> j.jwtAuthenticationConverter(sesion))
                        .authenticationEntryPoint(RespuestasSeguridad.noAutenticado())
                        .accessDeniedHandler(RespuestasSeguridad.sinPermiso()));
        return http.build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}

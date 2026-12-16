package com.lairen.torneo.security;

import org.springframework.jdbc.core.JdbcTemplate;
import org.junit.jupiter.api.BeforeEach;
import com.lairen.torneo.CargaDePrueba;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lairen.torneo.TestcontainersConfiguration;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Login, JWT y reglas de acceso, con la app completa y Postgres real. */
@SpringBootTest(properties = {
        "seguridad.admins=admin"
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class, SeguridadTest.EndpointDeAdmin.class})
class SeguridadTest {

    /** Un endpoint de admin cualquiera, para probar el acceso (los reales llegan en T8). */
    @TestConfiguration
    @RestController
    static class EndpointDeAdmin {
        @GetMapping("/api/admin/prueba")
        String prueba(Authentication auth) {
            return "hola " + auth.getName();
        }
    }

    /** Claim que traían los tokens viejos: ya no se usa (los modos salen de la base), pero no tiene que molestar. */
    static final String ROLES = "roles";

    @Autowired MockMvc mvc;
    @Autowired JwtEncoder encoder;
    @Autowired CargaDePrueba carga;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void conAdmin() {
        carga.asegurarAdmin();
    }

    String login(String usuario, String clave) throws Exception {
        String json = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + usuario + "\",\"password\":\"" + clave + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(json, "$.token");
    }

    String token(JwtEncoder conEncoder, Instant vence, List<String> roles) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(TokenService.EMISOR).subject("admin")
                .issuedAt(vence.minusSeconds(3600)).expiresAt(vence)
                .claim(ROLES, roles)
                .build();
        return conEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    @Test
    void elLoginCorrectoDevuelveUnTokenBearer() throws Exception {
        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"clave-del-admin-123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tipo").value("Bearer"))
                .andExpect(jsonPath("$.expiraEn").exists());
    }

    @Test
    void conElTokenSeEntraAUnEndpointDeAdmin() throws Exception {
        String token = login("admin", "clave-del-admin-123");

        mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(content().string("hola admin"));
    }

    @Test
    void sinTokenUnEndpointDeAdminDa401() throws Exception {
        mvc.perform(get("/api/admin/prueba")).andExpect(status().isUnauthorized());
    }

    @Test
    void unTokenFirmadoConOtraClaveDa401() throws Exception {
        JwtEncoder otro = new NimbusJwtEncoder(new ImmutableSecret<>(
                JwtConfig.clave("una-clave-distinta-de-la-del-servidor-xyz")));
        String falso = token(otro, Instant.now().plusSeconds(3600), List.of("ADMIN"));

        mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + falso))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unTokenVencidoDa401() throws Exception {
        String vencido = token(encoder, Instant.now().minusSeconds(120), List.of("ADMIN"));

        mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + vencido))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unTokenBienFirmadoPeroSinUsuarioVersionNiJtiDa401() throws Exception {
        // por ejemplo, uno emitido antes de V8, o armado por alguien que consiguió la clave de firma
        String viejo = token(encoder, Instant.now().plusSeconds(3600), List.of("ADMIN"));

        mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + viejo))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unTokenConOtroEmisorDa401() throws Exception {
        Map<String, Object> real = claims(login("admin", "clave-del-admin-123"));

        String otroEmisor = firmar(real, "otro-emisor", List.of("ADMIN"));
        String igual = firmar(real, TokenService.EMISOR, List.of("ADMIN"));

        mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + otroEmisor))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + igual))
                .andExpect(status().isOk());
    }

    @Test
    void losModosSalenDeLaBaseYNoDelToken() throws Exception {
        String token = login("admin", "clave-del-admin-123");
        // un token que dice ser de tienda no le saca el modo admin, ni uno que dice admin se lo da
        String diceTienda = firmar(claims(token), TokenService.EMISOR, List.of("TIENDA"));
        mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + diceTienda))
                .andExpect(status().isOk());

        jdbc.update("update usuario set admin = false where username = 'admin'");
        try {
            // sin ningún modo, la sesión ya no vale; con el modo admin quitado no entra al panel
            mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isUnauthorized());
        } finally {
            carga.asegurarAdmin();
        }
        mvc.perform(get("/api/admin/prueba").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());
    }

    /** Los claims de un token (sin verificar: solo para armar variantes en los tests). */
    static Map<String, Object> claims(String token) throws Exception {
        String payload = new String(Base64.getUrlDecoder().decode(token.split("\\.")[1]), StandardCharsets.UTF_8);
        return com.jayway.jsonpath.JsonPath.read(payload, "$");
    }

    String firmar(Map<String, Object> base, String emisor, List<String> roles) {
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(emisor).subject((String) base.get("sub"))
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(600))
                .id((String) base.get("jti"))
                .claim(TokenService.CLAIM_USUARIO_ID, base.get(TokenService.CLAIM_USUARIO_ID))
                .claim(TokenService.CLAIM_VERSION, base.get(TokenService.CLAIM_VERSION))
                .claim(ROLES, roles)
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    @Test
    void claveIncorrectaYUsuarioInexistenteDanElMismo401() throws Exception {
        String claveMala = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"otra\"}"))
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        String noExiste = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"nadie\",\"password\":\"otra\"}"))
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();

        assertThat(claveMala).isEqualTo(noExiste);
    }

    @Test
    void unLoginSinDatosDa400() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void losGetPublicosNoPidenToken() throws Exception {
        mvc.perform(get("/api/tablas/general")).andExpect(status().isOk());
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void swaggerEstaApagadoPorDefecto() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
    }

    @Test
    void unGetFueraDeLaListaPublicaPideToken() throws Exception {
        mvc.perform(get("/api/otra-cosa")).andExpect(status().isUnauthorized());
    }

    @Test
    void escribirFueraDeAdminSeRechaza() throws Exception {
        mvc.perform(post("/api/eventos").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
    }
}

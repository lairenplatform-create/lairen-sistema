package com.lairen.torneo.security;

import org.junit.jupiter.api.BeforeEach;
import com.lairen.torneo.CargaDePrueba;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Contra la fuerza bruta: límite por IP, por usuario y global. Cada test usa IPs y usuarios propios
 * (por X-Forwarded-For), así no se pisan los contadores entre tests.
 */
@SpringBootTest(properties = {
        "seguridad.admins=",
        "seguridad.limites.login-por-ip.cantidad=3",
        "seguridad.limites.login-por-ip.ventana=1h",
        "seguridad.limites.fallos-por-usuario.cantidad=3",
        "seguridad.limites.fallos-por-usuario.ventana=1h",
        "seguridad.limites.fallos-por-usuario-en-total.cantidad=6",
        "seguridad.limites.login-global.cantidad=1000",
        "seguridad.limites.api-por-ip.cantidad=5",
        "seguridad.limites.api-por-ip.ventana=1h",
        "seguridad.limites.api-por-usuario.cantidad=5",
        "seguridad.limites.api-por-usuario.ventana=1h"
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class})
@DirtiesContext
class LimiteLoginTest {

    @Autowired MockMvc mvc;
    @Autowired CargaDePrueba carga;

    @BeforeEach
    void conAdmin() {
        carga.asegurarAdmin();
    }

    ResultActions intento(String ip, String usuario, String clave) throws Exception {
        return mvc.perform(post("/api/auth/login").header("X-Forwarded-For", ip)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"" + usuario + "\",\"password\":\"" + clave + "\"}"));
    }

    @Test
    void pasadoElLimiteDeUnaIpEsaIpRecibe429PeroLasDemasNo() throws Exception {
        for (int i = 0; i < 3; i++) {
            intento("10.0.0.1", "usuario-" + i, "adivinando").andExpect(status().isUnauthorized());
        }
        intento("10.0.0.1", "otro", "adivinando").andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "3600"));

        // el admin, desde su IP, sigue pudiendo entrar: el atacante no bloquea el login de todos
        intento("10.0.0.2", "admin", "clave-del-admin-123").andExpect(status().isOk());
    }

    @Test
    void fallarDesdeUnaIpNoDejaAfueraAlDuenio() throws Exception {
        for (int i = 0; i < 3; i++) {
            intento("10.8.0.1", "admin", "adivinando").andExpect(status().isUnauthorized());
        }
        intento("10.8.0.1", "admin", "clave-del-admin-123").andExpect(status().isTooManyRequests());
        intento("10.8.0.2", "admin", "clave-del-admin-123").andExpect(status().isOk());
    }

    @Test
    void muchosFallosContraUnUsuarioLoBloqueanAunqueCambieLaIp() throws Exception {
        for (int i = 0; i < 6; i++) {
            intento("10.1.0." + i, "victima", "adivinando").andExpect(status().isUnauthorized());
        }
        intento("10.1.0.9", "victima", "adivinando").andExpect(status().isTooManyRequests());
        // otro usuario no se ve afectado
        intento("10.1.0.10", "admin", "clave-del-admin-123").andExpect(status().isOk());
    }

    @Test
    void unLoginCorrectoReiniciaLosFallosDelUsuario() throws Exception {
        intento("10.2.0.1", "admin", "mala").andExpect(status().isUnauthorized());
        intento("10.2.0.1", "admin", "clave-del-admin-123").andExpect(status().isOk());
        intento("10.2.0.1", "admin", "mala").andExpect(status().isUnauthorized());
        intento("10.2.0.2", "admin", "clave-del-admin-123").andExpect(status().isOk());
    }

    @Test
    void laApiTieneUnLimitePorIp() throws Exception {
        for (int i = 0; i < 5; i++) {
            mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "10.3.0.1")).andExpect(status().isOk());
        }
        mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "10.3.0.1"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
        mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "10.3.0.2")).andExpect(status().isOk());
    }

    @Test
    void unaDireccionConLetrasCodificadasTambienCuenta() throws Exception {
        for (int i = 0; i < 5; i++) {
            mvc.perform(get(java.net.URI.create("/%61pi/tiendas/todas")).header("X-Forwarded-For", "10.3.1.1")).andExpect(status().isOk());
        }
        mvc.perform(get(java.net.URI.create("/%61pi/tiendas/todas")).header("X-Forwarded-For", "10.3.1.1")).andExpect(status().isTooManyRequests());
    }

    @Test
    void unPedidoDeMasDe1MbSeRechaza() throws Exception {
        intento("10.7.0.1", "a".repeat(1024 * 1024), "x").andExpect(status().is(413));
        // sin decir el tamaño, se corta al leerlo
        mvc.perform(post("/api/auth/login").header("X-Forwarded-For", "10.7.0.2").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"" + "a".repeat(1024 * 1024) + "\",\"password\":\"x\"}")
                .with(r -> {
                    r = org.mockito.Mockito.spy(r);
                    org.mockito.Mockito.doReturn(-1L).when(r).getContentLengthLong();
                    return r;
                })).andExpect(status().isBadRequest())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.detail").value("Failed to read request"));
    }

    @Test
    void unXForwardedForInventadoNoSirveParaSaltearElLimite() throws Exception {
        // el proxy agrega la IP real al final; lo que escribe el cliente adelante se ignora
        for (int i = 0; i < 5; i++) {
            mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "6.6.6." + i + ", 10.5.0.1")).andExpect(status().isOk());
        }
        mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "7.7.7.7, 10.5.0.1")).andExpect(status().isTooManyRequests());
    }

    @Test
    void conSesionSeCuentaPorCuentaYNoLaCortaElWifiCompartido() throws Exception {
        String token = JsonPath.read(intento("10.6.0.1", "admin", "clave-del-admin-123").andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.token");

        // los anónimos del mismo wifi agotan el límite de la IP...
        for (int i = 0; i < 4; i++) {
            mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "10.6.0.1")).andExpect(status().isOk());
        }
        mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "10.6.0.1")).andExpect(status().isTooManyRequests());
        // ...pero el que tiene sesión cuenta aparte, con su propio límite, desde donde sea
        for (int i = 0; i < 5; i++) {
            mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "10.6.0." + (i % 2 + 1))
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andExpect(status().isOk());
        }
        mvc.perform(get("/api/tiendas/todas").header("X-Forwarded-For", "10.6.0.9")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
    }
}

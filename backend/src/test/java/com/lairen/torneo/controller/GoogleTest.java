package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.google.GoogleDePrueba;
import com.lairen.torneo.mail.BuzonDePrueba;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Entrar con Google (S4): la primera vez pide nombre y usuario; si el email ya tenía cuenta, se unen.
 * GoogleDePrueba firma los tokens "de Google" con su propia clave.
 */
@SpringBootTest(properties = {
        "google.client-id=" + GoogleDePrueba.CLIENT_ID,
        "seguridad.admins[0].usuario=",
        "seguridad.admins[0].clave=",
        "seguridad.admins[1].usuario=",
        "seguridad.admins[1].clave=",
        "seguridad.limites.mails-por-ip.cantidad=1000",
        "seguridad.limites.mails-por-email.cantidad=1000"
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class, BuzonDePrueba.Config.class, GoogleDePrueba.Config.class})
class GoogleTest {

    static final String CLAVE = "clave-segura-1";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;
    @Autowired BuzonDePrueba buzon;
    @Autowired GoogleDePrueba google;

    @BeforeEach
    void setUp() {
        carga.limpiar();
        buzon.vaciar();
    }

    ResultActions enviar(String ruta, String json) throws Exception {
        return mvc.perform(post(ruta).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    ResultActions conGoogle(String token) throws Exception {
        return enviar("/api/auth/google", "{\"credencial\":\"" + token + "\"}");
    }

    ResultActions completar(String permiso, String nombre, String usuario) throws Exception {
        return enviar("/api/auth/google/completar",
                "{\"permiso\":\"%s\",\"nombre\":\"%s\",\"username\":\"%s\"}".formatted(permiso, nombre, usuario));
    }

    ResultActions login(String usuario, String clave) throws Exception {
        return enviar("/api/auth/login", "{\"username\":\"%s\",\"password\":\"%s\"}".formatted(usuario, clave));
    }

    ResultActions pedir(String token, MockHttpServletRequestBuilder pedido) throws Exception {
        return mvc.perform(pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + token).contentType(MediaType.APPLICATION_JSON));
    }

    static String leer(ResultActions r, String ruta) throws Exception {
        return JsonPath.read(r.andReturn().getResponse().getContentAsString(), ruta);
    }

    String registrarConContrasena(String usuario, String email) throws Exception {
        enviar("/api/cuenta/registro", """
                {"nombre":"Ana Gómez","username":"%s","email":"%s","password":"%s"}""".formatted(usuario, email, CLAVE))
                .andExpect(status().isCreated());
        return BuzonDePrueba.codigoDe(buzon.esperar());
    }

    @Test
    void laPrimeraVezPideNombreYUsuarioYDespuesEntraDirecto() throws Exception {
        String token = google.token("g-1", "Ana@Gmail.com", true, "Ana Gómez");
        String permiso = leer(conGoogle(token).andExpect(status().isOk())
                .andExpect(jsonPath("$.sesion").doesNotExist())
                .andExpect(jsonPath("$.registro.email").value("ana@gmail.com"))
                .andExpect(jsonPath("$.registro.nombreSugerido").value("Ana Gómez")), "$.registro.permiso");
        assertThat(jdbc.queryForObject("select count(*) from usuario where rol = 'JUGADOR'", Long.class))
                .as("la cuenta no se crea hasta completar").isZero();

        // el permiso no sirve como sesión
        pedir(permiso, get("/api/cuenta")).andExpect(status().isUnauthorized());

        completar(permiso, "", "anag").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores.nombre").value("poné tu nombre y apellido"));
        String sesion = leer(completar(permiso, "Ana  Gómez", "anag").andExpect(status().isCreated())
                .andExpect(jsonPath("$.rol").value("JUGADOR"))
                .andExpect(jsonPath("$.usuario").value("anag"))
                .andExpect(jsonPath("$.nombre").value("Ana Gómez")), "$.token");
        pedir(sesion, get("/api/cuenta")).andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ana@gmail.com"))
                .andExpect(jsonPath("$.conGoogle").value(true))
                .andExpect(jsonPath("$.tieneClave").value(false))
                .andExpect(jsonPath("$.jugadorId").isNumber());

        // el mismo permiso no crea otra cuenta
        completar(permiso, "Ana Gómez", "anag2").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Ya tenés una cuenta")));

        // la segunda vez entra directo
        conGoogle(google.token("g-1", "ana@gmail.com", true, "Ana Gómez")).andExpect(status().isOk())
                .andExpect(jsonPath("$.sesion.rol").value("JUGADOR"))
                .andExpect(jsonPath("$.sesion.usuario").value("anag"))
                .andExpect(jsonPath("$.registro").doesNotExist());
    }

    @Test
    void unaCuentaDeGoogleNoTieneContrasenaHastaQueEligeUna() throws Exception {
        String permiso = leer(conGoogle(google.token("g-1", "ana@gmail.com", true, "Ana")), "$.registro.permiso");
        String sesion = leer(completar(permiso, "Ana Gómez", "anag"), "$.token");

        login("anag", CLAVE).andExpect(status().isUnauthorized());
        login("anag", "").andExpect(status().isBadRequest());
        pedir(sesion, post("/api/cuenta/clave").content("{\"actual\":\"x\",\"nueva\":\"" + CLAVE + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Me olvidé la contraseña")));

        enviar("/api/cuenta/olvide-clave", "{\"email\":\"ana@gmail.com\"}").andExpect(status().isAccepted());
        String codigo = BuzonDePrueba.codigoDe(buzon.esperar());
        enviar("/api/cuenta/nueva-clave", "{\"codigo\":\"" + codigo + "\",\"password\":\"" + CLAVE + "\"}").andExpect(status().isOk());
        login("anag", CLAVE).andExpect(status().isOk());
        conGoogle(google.token("g-1", "ana@gmail.com", true, "Ana")).andExpect(jsonPath("$.sesion.usuario").value("anag"));
    }

    @Test
    void siElEmailYaTeniaCuentaConfirmadaSeUnenYLaContrasenaSigue() throws Exception {
        String codigo = registrarConContrasena("anag", "ana@gmail.com");
        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + codigo + "\"}").andExpect(status().isOk());

        String sesion = leer(conGoogle(google.token("g-1", "ANA@gmail.com", true, "Ana G")).andExpect(status().isOk())
                .andExpect(jsonPath("$.sesion.usuario").value("anag")), "$.sesion.token");
        pedir(sesion, get("/api/cuenta")).andExpect(jsonPath("$.conGoogle").value(true)).andExpect(jsonPath("$.tieneClave").value(true));
        login("anag", CLAVE).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select count(*) from jugador", Long.class)).isOne();
    }

    @Test
    void siElEmailNoEstabaConfirmadoSeConfirmaYLaContrasenaAnteriorDejaDeServir() throws Exception {
        // alguien se registró con el email de Ana sin poder confirmarlo
        registrarConContrasena("intruso", "ana@gmail.com");

        String sesion = leer(conGoogle(google.token("g-1", "ana@gmail.com", true, "Ana")).andExpect(status().isOk())
                .andExpect(jsonPath("$.sesion.rol").value("JUGADOR")), "$.sesion.token");
        pedir(sesion, get("/api/cuenta")).andExpect(jsonPath("$.tieneClave").value(false)).andExpect(jsonPath("$.jugadorId").isNumber());
        login("intruso", CLAVE).andExpect(status().isUnauthorized());
    }

    @Test
    void sinElEmailVerificadoPorGoogleNoEntra() throws Exception {
        conGoogle(google.token("g-1", "ana@gmail.com", false, "Ana")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("no tiene verificado tu email")));
    }

    @Test
    void unTokenFalsoOUnPermisoInventadoNoSirven() throws Exception {
        conGoogle(new GoogleDePrueba().token("g-1", "ana@gmail.com", true, "Ana")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("No pudimos verificar tu cuenta de Google. Probá de nuevo."));
        completar("no-es-un-permiso", "Ana Gómez", "anag").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Volvé a tocar")));

        // una sesión no sirve como permiso
        String codigo = registrarConContrasena("anag", "ana@gmail.com");
        String sesion = leer(enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + codigo + "\"}"), "$.token");
        completar(sesion, "Otro Nombre", "otro").andExpect(status().isBadRequest());
    }

    @Test
    void elUsuarioElegidoTieneQueEstarLibre() throws Exception {
        String codigo = registrarConContrasena("anag", "ana@mail.com");
        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + codigo + "\"}").andExpect(status().isOk());

        String permiso = leer(conGoogle(google.token("g-2", "otra@gmail.com", true, "Otra")), "$.registro.permiso");
        completar(permiso, "Otra Persona", "AnaG").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("El usuario AnaG ya está en uso. Probá con otro."));
    }
}

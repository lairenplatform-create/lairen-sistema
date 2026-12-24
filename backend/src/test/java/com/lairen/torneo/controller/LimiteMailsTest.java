package com.lairen.torneo.controller;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.mail.BuzonDePrueba;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Con los límites reales: a lo sumo 5 mails de cuenta por hora a un mismo email (application.yml). */
@SpringBootTest(properties = "seguridad.limites.mails-por-tienda.cantidad=7")
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class, BuzonDePrueba.Config.class})
class LimiteMailsTest {

    @Autowired MockMvc mvc;
    @Autowired CargaDePrueba carga;
    @Autowired BuzonDePrueba buzon;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    ResultActions enviar(String ruta, String json) throws Exception {
        return mvc.perform(post(ruta).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void unaTiendaTieneUnTopeDeMailsPeroSigueSumandoGente() throws Exception {
        carga.limpiar();
        carga.limpiarEquipos();
        carga.cuentaDeEquipo("dealers", "clave-segura-123", carga.tienda(com.lairen.torneo.entity.ReglaEnum.DEALERS), com.lairen.torneo.entity.RolTienda.DUENO);
        String token = "Bearer " + com.jayway.jsonpath.JsonPath.read(enviar("/api/auth/login", "{\"username\":\"dealers\",\"password\":\"clave-segura-123\"}")
                .andReturn().getResponse().getContentAsString(), "$.token");
        enviar("/api/cuenta/registro", """
                {"nombre":"Pedro Paz","username":"pedro","email":"pedro@mail.com","password":"clave-segura-1"}""").andExpect(status().isCreated());
        jdbc.update("update usuario set email_confirmado = true where username = 'pedro'");

        for (int i = 0; i < 5; i++) { // invitar y cancelar en loop a la misma persona
            invitar(token, "pedro").andExpect(status().isCreated());
            jdbc.update("delete from invitacion_tienda");
        }
        invitar(token, "pedro").andExpect(status().isTooManyRequests());
        invitar(token, "uno").andExpect(status().isCreated());
        invitar(token, "dos").andExpect(status().isCreated());
        invitar(token, "tres").andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.detail").value(containsString("Tu tienda")));

        Number evento = com.jayway.jsonpath.JsonPath.read(mvc.perform(post("/api/tienda/torneos").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"inicio\":\"%s\",\"cupo\":8}".formatted(PruebaDeIntegracion.MANANA))).andReturn().getResponse().getContentAsString(), "$.id");
        while (buzon.recibir(java.time.Duration.ofMillis(500)) != null) {
            // los de recién
        }
        mvc.perform(post("/api/tienda/eventos/" + evento + "/inscripciones").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content(PruebaDeIntegracion.quien("cuatro"))).andExpect(status().is2xxSuccessful()).andExpect(jsonPath("$.anotados.length()").value(1));
        org.assertj.core.api.Assertions.assertThat(buzon.recibir(java.time.Duration.ofMillis(500))).isNull();
    }

    ResultActions invitar(String token, String usuario) throws Exception {
        return mvc.perform(post("/api/tienda/equipo/invitaciones").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%1$s@mail.com\",\"username\":\"%1$s\",\"rol\":\"JUEZ\"}".formatted(usuario)));
    }

    @Test
    void noMandaMasDeCincoMailsAlMismoEmailPorHora() throws Exception {
        carga.limpiar();
        enviar("/api/cuenta/registro", """
                {"nombre":"Juan Pérez","username":"juanp","email":"juan@mail.com","password":"clave-segura-1"}""")
                .andExpect(status().isCreated());
        for (int i = 0; i < 4; i++) {
            enviar("/api/cuenta/reenviar-confirmacion", "{\"email\":\"juan@mail.com\"}").andExpect(status().isAccepted());
        }
        // el mismo email con otras mayúsculas cuenta igual
        enviar("/api/cuenta/reenviar-confirmacion", "{\"email\":\"JUAN@mail.com\"}")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.detail").value(containsString("Ya mandamos varios mails")));
        // y también "olvidé mi contraseña"
        enviar("/api/cuenta/olvide-clave", "{\"email\":\"juan@mail.com\"}").andExpect(status().isTooManyRequests());
    }
}

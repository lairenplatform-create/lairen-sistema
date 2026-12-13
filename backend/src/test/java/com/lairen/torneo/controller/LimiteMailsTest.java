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
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class, BuzonDePrueba.Config.class})
class LimiteMailsTest {

    @Autowired MockMvc mvc;
    @Autowired CargaDePrueba carga;

    ResultActions enviar(String ruta, String json) throws Exception {
        return mvc.perform(post(ruta).contentType(MediaType.APPLICATION_JSON).content(json));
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

package com.lairen.torneo.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lairen.torneo.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;

/** Solo los dominios de FRONT_URL pueden llamar a la API desde un navegador. */
@SpringBootTest(properties = {
        "torneo.front-url=https://lairen-sistema.ejemplo.com/, https://otro.ejemplo.com.ar"
})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CorsTest {

    @Autowired MockMvc mvc;

    @Test
    void elFrontPuedeHacerElPreflightDeUnEndpointDeAdmin() throws Exception {
        mvc.perform(options("/api/admin/eventos")
                        .header(HttpHeaders.ORIGIN, "https://lairen-sistema.ejemplo.com")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://lairen-sistema.ejemplo.com"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, "GET,POST,PUT,PATCH,DELETE,OPTIONS"));
    }

    /** El panel usa PUT (drops, rondas, resultados) y PATCH (editar el evento): el navegador los pide con preflight. */
    @Test
    void elFrontPuedeUsarPutYPatch() throws Exception {
        for (String metodo : new String[] {"PUT", "PATCH"}) {
            mvc.perform(options("/api/tienda/eventos/1")
                            .header(HttpHeaders.ORIGIN, "https://lairen-sistema.ejemplo.com")
                            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, metodo)
                            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "authorization,content-type"))
                    .andExpect(status().isOk())
                    .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://lairen-sistema.ejemplo.com"));
        }
    }

    @Test
    void elSegundoDominioDeLaListaTambienPuede() throws Exception {
        mvc.perform(get("/api/tiendas/todas").header(HttpHeaders.ORIGIN, "https://otro.ejemplo.com.ar"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://otro.ejemplo.com.ar"));
    }

    @Test
    void otroSitioNoPuede() throws Exception {
        mvc.perform(get("/api/tiendas/todas").header(HttpHeaders.ORIGIN, "https://sitio-malo.com"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    void leeLaListaDeFrontUrl() {
        assertThat(CorsConfig.origenes("https://a.com/, https://b.com ,,"))
                .containsExactly("https://a.com", "https://b.com");
        assertThat(CorsConfig.origenes("")).containsExactly("http://localhost:5173");
        assertThat(CorsConfig.origenes(null)).containsExactly("http://localhost:5173");
    }
}

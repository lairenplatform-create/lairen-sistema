package com.lairen.torneo.controller;

import static org.hamcrest.Matchers.endsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.ReglaEnum;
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

/** Endpoints de admin y formato de errores, con la app completa y Postgres real. */
@SpringBootTest(properties = {
        "seguridad.admins=admin"
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class})
class AdminControllerTest {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;

    String token;
    long dealers;

    @BeforeEach
    void setUp() throws Exception {
        carga.limpiar();
        dealers = carga.tienda(ReglaEnum.DEALERS);
        String json = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"clave-del-admin-123\"}"))
                .andReturn().getResponse().getContentAsString();
        token = JsonPath.read(json, "$.token");
    }

    ResultActions postAdmin(String url, String json) throws Exception {
        return mvc.perform(post(url).header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    ResultActions getAdmin(String url) throws Exception {
        return mvc.perform(get(url).header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    ResultActions deleteAdmin(String url) throws Exception {
        return mvc.perform(delete(url).header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    /** Un evento terminado de Dealers en la semana 1, con dos jugadores. */
    long eventoTerminado() {
        long mateo = carga.jugador("Mateo");
        long carlos = carga.jugador("Carlos");
        return carga.evento(dealers, 1, EstadoEvento.TERMINADA)
                .resultado(mateo, 1, 3).resultado(carlos, 2, 0)
                .ganada(1, 1, mateo, carlos, 2, 0)
                .guardar();
    }

    // ------------------------------------------------------------------ eventos

    @Test
    void borrarUnEventoDa204YDespues404() throws Exception {
        long id = eventoTerminado();

        deleteAdmin("/api/admin/eventos/" + id).andExpect(status().isNoContent());
        deleteAdmin("/api/admin/eventos/" + id)
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("No encontrado"));
    }

    // ------------------------------------------------------------- Entretienda (B19)

    @Test
    void elAdminArmaUnEntretiendaConLigasYElInicioMuestraElUltimo() throws Exception {
        eventoTerminado(); // crea la "Liga de prueba" de Dealers dentro de la "Temporada de prueba"
        long liga = jdbc.queryForObject("select id from liga where tienda_id = ?", Long.class, dealers);

        String creado = postAdmin("/api/admin/entretiendas", "{\"nombre\":\"Temporada II\",\"ligas\":[" + liga + "]}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ligas[0].tienda").value("Magic Dealers"))
                .andReturn().getResponse().getContentAsString();
        long id = JsonPath.<Integer>read(creado, "$.id");
        mvc.perform(get("/api/entretiendas")).andExpect(jsonPath("$[0].nombre").value("Temporada II"))
                .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/api/tablas/general")).andExpect(jsonPath("$.entretienda.id").value(id))
                .andExpect(jsonPath("$.filas[0].total").value(3));

        mvc.perform(put("/api/admin/entretiendas/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nombre\":\"Temporada 2\",\"ligas\":[" + liga + "]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.nombre").value("Temporada 2"));
        postAdmin("/api/admin/entretiendas", "{\"nombre\":\"Mal\",\"ligas\":[999999]}").andExpect(status().isBadRequest());
        deleteAdmin("/api/admin/entretiendas/" + id).andExpect(status().isNoContent());
        mvc.perform(get("/api/entretiendas/" + id + "/tabla")).andExpect(status().isNotFound());
    }

    @Test
    void unPedidoConCamposFaltantesDa400ConElErrorDeCadaCampo() throws Exception {
        postAdmin("/api/admin/entretiendas", "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores.nombre").exists())
                .andExpect(jsonPath("$.errores.ligas").exists());
    }

    @Test
    void unJsonMalFormadoDa400() throws Exception {
        postAdmin("/api/admin/entretiendas", "{esto no es json")
                .andExpect(status().isBadRequest())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON));
    }

    // --------------------------------------------------------------- jugadores

    @Test
    void unirVaSiempreAlPrincipalYSeDeshaceConSeparar() throws Exception {
        long a = carga.jugador("A"), b = carga.jugador("B"), c = carga.jugador("C");

        // C -> A, y después A -> B: C tiene que quedar apuntando a B (sin cadenas)
        postAdmin("/api/admin/jugadores/merge", "{\"origenId\":" + c + ",\"destinoId\":" + a + "}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.unidoAId").value(a));
        postAdmin("/api/admin/jugadores/merge", "{\"origenId\":" + a + ",\"destinoId\":" + b + "}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.unidoAId").value(b));
        Long unidoDeC = jdbc.queryForObject("select unido_a_id from jugador where id = ?", Long.class, c);
        org.assertj.core.api.Assertions.assertThat(unidoDeC).isEqualTo(b);

        // unir B con A (que ya apunta a B) sería unir B consigo mismo
        postAdmin("/api/admin/jugadores/merge", "{\"origenId\":" + b + ",\"destinoId\":" + a + "}")
                .andExpect(status().isBadRequest());

        postAdmin("/api/admin/jugadores/" + a + "/separar", "")
                .andExpect(status().isOk()).andExpect(jsonPath("$.unidoAId").isEmpty());
        postAdmin("/api/admin/jugadores/" + a + "/separar", "").andExpect(status().isBadRequest());
        postAdmin("/api/admin/jugadores/999999/separar", "").andExpect(status().isNotFound());
    }

    @Test
    void noUneADosQueJugaronElMismoEvento() throws Exception {
        long nico = carga.jugador("Nico"), nicoViejo = carga.jugador("Nico P."), otro = carga.jugador("Nicolás");
        long antigua = carga.tienda(ReglaEnum.ANTIGUA);
        carga.evento(antigua, 1, EstadoEvento.TERMINADA).resultado(nico, 1, 9).resultado(otro, 2, 6).guardar();
        carga.evento(antigua, 2, EstadoEvento.TERMINADA).resultado(nicoViejo, 3, 3).guardar();

        postAdmin("/api/admin/jugadores/merge", "{\"origenId\":" + otro + ",\"destinoId\":" + nico + "}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(
                        "Nicolás y Nico jugaron los dos Semana 1: no pueden ser la misma persona."));
        postAdmin("/api/admin/jugadores/merge", "{\"origenId\":" + nicoViejo + ",\"destinoId\":" + nico + "}")
                .andExpect(status().isOk());
        // ya unido, Nicolás tampoco entra por Nico P.: cuenta todo lo que jugó el grupo
        postAdmin("/api/admin/jugadores/merge", "{\"origenId\":" + otro + ",\"destinoId\":" + nicoViejo + "}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void listaLasCuentasUnidasConSuPrincipal() throws Exception {
        long principal = carga.jugador("Xavier");
        long duplicada = carga.jugador("Xavi segunda cuenta");

        getAdmin("/api/admin/jugadores/unidos").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

        postAdmin("/api/admin/jugadores/merge", "{\"origenId\":" + duplicada + ",\"destinoId\":" + principal + "}")
                .andExpect(status().isOk());
        getAdmin("/api/admin/jugadores/unidos")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(duplicada))
                .andExpect(jsonPath("$[0].nombre").value("Xavi segunda cuenta"))
                .andExpect(jsonPath("$[0].principal.id").value(principal))
                .andExpect(jsonPath("$[0].principal.nombre").value("Xavier"));

        postAdmin("/api/admin/jugadores/" + duplicada + "/separar", "").andExpect(status().isOk());
        getAdmin("/api/admin/jugadores/unidos").andExpect(jsonPath("$.length()").value(0));

        // es de admin: sin token, 401
        mvc.perform(get("/api/admin/jugadores/unidos")).andExpect(status().isUnauthorized());
    }

    // --------------------------------------------------------------- seguridad

    @Test
    void sinTokenLosEndpointsDeAdminDan401EnFormatoProblemDetail() throws Exception {
        mvc.perform(post("/api/admin/entretiendas").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.instance").value(endsWith("/api/admin/entretiendas")));
    }
}

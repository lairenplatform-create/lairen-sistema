package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.mail.BuzonDePrueba;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.ReglaEnum;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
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
 * S7: la mesa del jugador (vidas, games, reportar, drop), el reloj de la ronda, el juez que corrige y
 * las vidas en vivo.
 */
@SpringBootTest(properties = {
        "seguridad.admins[0].usuario=admin",
        "seguridad.admins[0].clave=clave-del-admin-123",
        "seguridad.admins[1].usuario=",
        "seguridad.admins[1].clave="
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class, BuzonDePrueba.Config.class})
class MesaTest {

    static final String MANANA = LocalDateTime.now().plusDays(1).withHour(19).withMinute(0).withSecond(0).withNano(0).toString();
    static final String CLAVE = "clave-segura-1";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;
    @Autowired BuzonDePrueba buzon;

    String admin, dealers, ana, beto, caro;
    long fecha;

    @BeforeEach
    void setUp() throws Exception {
        carga.limpiar();
        buzon.vaciar();
        jdbc.update("update tienda set juez_activo_id = null");
        jdbc.update("delete from usuario where rol in ('TIENDA', 'JUEZ')");
        admin = token("admin", "clave-del-admin-123");
        pedir(admin, post("/api/admin/usuarios").content("""
                {"rol":"TIENDA","username":"dealers","password":"clave-segura-123","tiendaId":%d}"""
                .formatted(carga.tienda(ReglaEnum.DEALERS)))).andExpect(status().isCreated());
        dealers = token("dealers", "clave-segura-123");
        pedir(admin, post("/api/admin/semanas").content("{\"numero\":1}")).andExpect(status().isCreated());

        // Ana, Beto y Caro con cuenta; Dani la anota la tienda
        Number id = JsonPath.read(pedir(dealers, post("/api/tienda/fechas")
                        .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":16,\"topCut\":null}".formatted(MANANA)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        fecha = id.longValue();
        ana = jugador("jugana");
        beto = jugador("jugbeto");
        caro = jugador("jugcaro");
        for (String j : List.of(ana, beto, caro)) {
            pedir(j, post("/api/fechas/" + fecha + "/inscripcion")).andExpect(status().isCreated());
        }
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{\"nombre\":\"Dani\"}"))
                .andExpect(status().isOk());
        juez("/presentes").andExpect(status().isOk());
        juez("/empezar").andExpect(status().isOk());
        juez("/rondas/generar").andExpect(status().isOk());
        juez("/rondas/publicar").andExpect(status().isOk());
    }

    // ------------------------------------------------------------------ ayudas

    ResultActions pedir(String token, MockHttpServletRequestBuilder pedido) throws Exception {
        if (token != null) {
            pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return mvc.perform(pedido.contentType(MediaType.APPLICATION_JSON));
    }

    String token(String usuario, String clave) throws Exception {
        return JsonPath.read(pedir(null, post("/api/auth/login")
                        .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(usuario, clave)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }

    String jugador(String usuario) throws Exception {
        pedir(null, post("/api/cuenta/registro").content("""
                {"nombre":"%s Pérez","username":"%s","email":"%s@mail.com","password":"%s"}""".formatted(usuario, usuario, usuario, CLAVE)))
                .andExpect(status().isCreated());
        String codigo = BuzonDePrueba.codigoDe(buzon.esperar());
        return JsonPath.read(pedir(null, post("/api/cuenta/confirmar").content("{\"codigo\":\"" + codigo + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }

    ResultActions juez(String ruta) throws Exception {
        return pedir(dealers, post("/api/tienda/fechas/" + fecha + ruta));
    }

    ResultActions mesa(String jugador) throws Exception {
        return pedir(jugador, get("/api/cuenta/mesa"));
    }

    ResultActions cambio(String jugador, String que, Object jugadorId, int cambio) throws Exception {
        return pedir(jugador, post("/api/cuenta/mesa/" + que).content("{\"jugadorId\":%s,\"cambio\":%d}".formatted(jugadorId, cambio)));
    }

    ResultActions reportar(String jugador, int mios, int rival) throws Exception {
        return pedir(jugador, post("/api/cuenta/mesa/reporte").content("{\"gamesMios\":%d,\"gamesRival\":%d}".formatted(mios, rival)));
    }

    <T> T leer(ResultActions r, String ruta) throws Exception {
        return JsonPath.read(r.andReturn().getResponse().getContentAsString(), ruta);
    }

    // ------------------------------------------------------------------ tests

    @Test
    void lasVidasCuentanGamesYElPrimeroQueReportaDejaElResultado() throws Exception {
        Number yo = leer(mesa(ana).andExpect(status().isOk())
                .andExpect(jsonPath("$.ronda").value(1))
                .andExpect(jsonPath("$.enJuego").value(true))
                .andExpect(jsonPath("$.yo.nombre").value("jugana Pérez"))
                .andExpect(jsonPath("$.yo.vidas").value(20))
                .andExpect(jsonPath("$.rival.vidas").value(20))
                .andExpect(jsonPath("$.reloj").doesNotExist()), "$.yo.jugadorId");
        Number rival = leer(mesa(ana), "$.rival.jugadorId");

        cambio(ana, "vidas", yo, -7).andExpect(status().isOk()).andExpect(jsonPath("$.yo.vidas").value(13));
        cambio(ana, "vidas", rival, -3).andExpect(jsonPath("$.rival.vidas").value(17));
        // el rival llega a 0: game para mí y las vidas vuelven a 20
        cambio(ana, "vidas", rival, -17).andExpect(jsonPath("$.yo.games").value(1))
                .andExpect(jsonPath("$.yo.vidas").value(20)).andExpect(jsonPath("$.rival.vidas").value(20));
        // el público lo ve en vivo, sin cuenta
        pedir(null, get("/api/fechas/" + fecha + "/vivo")).andExpect(status().isOk())
                .andExpect(jsonPath("$.ronda").value(1))
                .andExpect(jsonPath("$.mesas", hasSize(2)))
                .andExpect(jsonPath("$.mesas[?(@.a.jugadorId == %s || @.b.jugadorId == %s)].enJuego".formatted(yo, yo)).value(true));
        cambio(ana, "vidas", rival, -25).andExpect(jsonPath("$.yo.games").value(2));
        cambio(ana, "games", yo, 1).andExpect(jsonPath("$.yo.games").value(2)); // como mucho 2

        cambio(ana, "vidas", 999999, -1).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Ese jugador no está en tu mesa."));
        reportar(ana, 2, 2).andExpect(status().isBadRequest());
        reportar(ana, 2, 0).andExpect(status().isOk())
                .andExpect(jsonPath("$.enJuego").value(false))
                .andExpect(jsonPath("$.ganadorId").value(yo.longValue()))
                .andExpect(jsonPath("$.gamesGanador").value(2))
                .andExpect(jsonPath("$.reportadoPor").value("jugana Pérez"))
                .andExpect(jsonPath("$.puedeDrop").value(true));
        reportar(ana, 0, 2).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("hablá con el juez")));
        cambio(ana, "vidas", yo, -1).andExpect(status().isBadRequest());

        // el standing ya lo cuenta
        pedir(dealers, get("/api/tienda/fechas/" + fecha + "/rondas"))
                .andExpect(jsonPath("$.jugadores[0].jugadorId").value(yo.longValue()))
                .andExpect(jsonPath("$.jugadores[0].puntos").value(3))
                .andExpect(jsonPath("$.rondas[0].mesas[?(@.reportadoPor == 'jugana Pérez')].gamesA", hasSize(1)));
    }

    @Test
    void elJuezCorrigeOBorraUnResultado() throws Exception {
        reportar(ana, 2, 1).andExpect(status().isOk());
        Number partido = leer(mesa(ana), "$.partidoId");
        Number yo = leer(mesa(ana), "$.yo.jugadorId");
        String resultado = "/api/tienda/fechas/" + fecha + "/partidos/" + partido + "/resultado";

        pedir(dealers, put(resultado).content("{\"gamesA\":2,\"gamesB\":2}")).andExpect(status().isBadRequest());
        pedir(dealers, put(resultado).content("{\"gamesA\":1,\"gamesB\":1}")).andExpect(status().isOk()); // empate
        mesa(ana).andExpect(jsonPath("$.ganadorId").doesNotExist())
                .andExpect(jsonPath("$.gamesGanador").value(1))
                .andExpect(jsonPath("$.reportadoPor").value("el juez"));
        assertThat(jdbc.queryForObject("select puntos from resultado_fecha where fecha_id = ? and jugador_id = ?",
                Integer.class, fecha, yo)).isEqualTo(1);

        pedir(dealers, delete(resultado)).andExpect(status().isOk());
        mesa(ana).andExpect(jsonPath("$.enJuego").value(true)).andExpect(jsonPath("$.reportadoPor").doesNotExist());

        // otra tienda no puede
        pedir(admin, post("/api/admin/usuarios").content("""
                {"rol":"TIENDA","username":"antigua","password":"clave-segura-123","tiendaId":%d}"""
                .formatted(carga.tienda(ReglaEnum.ANTIGUA)))).andExpect(status().isCreated());
        pedir(token("antigua", "clave-segura-123"), put(resultado).content("{\"gamesA\":2,\"gamesB\":0}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void elJugadorDejaElTorneoRecienConSuMesaReportada() throws Exception {
        pedir(ana, post("/api/cuenta/mesa/drop")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("Primero reportá")));
        reportar(ana, 0, 2).andExpect(status().isOk());
        pedir(ana, post("/api/cuenta/mesa/drop")).andExpect(status().isOk())
                .andExpect(jsonPath("$.drop").value(true)).andExpect(jsonPath("$.puedeDrop").value(false));
        pedir(ana, post("/api/cuenta/mesa/drop")).andExpect(status().isBadRequest());

        // con todas las mesas reportadas, la ronda 2 se arma sin Ana: 3 jugadores, uno con bye
        for (String j : List.of(beto, caro)) {
            if (Boolean.TRUE.equals(leer(mesa(j), "$.enJuego"))) {
                reportar(j, 2, 0).andExpect(status().isOk());
            }
        }
        String json = juez("/rondas/generar").andExpect(status().isOk())
                .andExpect(jsonPath("$.borrador.mesas", hasSize(2))).andReturn().getResponse().getContentAsString();
        assertThat(json.substring(json.indexOf("\"borrador\""), json.indexOf("\"jugadores\""))).doesNotContain("jugana");
    }

    @Test
    void elJuezLargaElTiempoDespuesDePublicarYSeCuentanLosTurnos() throws Exception {
        pedir(null, get("/api/fechas/" + fecha + "/vivo")).andExpect(jsonPath("$.reloj").doesNotExist());
        Instant antes = Instant.now().minusSeconds(1);
        String inicio = leer(juez("/rondas/reloj").andExpect(status().isOk())
                .andExpect(jsonPath("$.reloj.ronda").value(1)), "$.reloj.inicio");
        assertThat(Instant.parse(inicio)).isAfter(antes);
        juez("/rondas/reloj").andExpect(status().isBadRequest());

        String fin = leer(mesa(ana).andExpect(jsonPath("$.reloj.ronda").value(1)), "$.reloj.finPartida");
        String adicional = leer(pedir(null, get("/api/fechas/" + fecha + "/vivo")), "$.reloj.finAdicional");
        assertThat(Duration.between(Instant.parse(inicio), Instant.parse(fin))).isEqualTo(Duration.ofMinutes(35));
        assertThat(Duration.between(Instant.parse(fin), Instant.parse(adicional))).isEqualTo(Duration.ofMinutes(10));

        pedir(ana, post("/api/cuenta/mesa/turno").content("{\"cambio\":1}")).andExpect(jsonPath("$.turnoAdicional").value(1));
        pedir(ana, post("/api/cuenta/mesa/turno").content("{\"cambio\":10}")).andExpect(jsonPath("$.turnoAdicional").value(6));
    }

    @Test
    void permisos() throws Exception {
        String otro = jugador("jugotro"); // no juega esta fecha
        mesa(otro).andExpect(status().isNoContent());
        cambio(otro, "vidas", 1, -1).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("No estás jugando ninguna fecha."));
        pedir(dealers, get("/api/cuenta/mesa")).andExpect(status().isForbidden());
        pedir(null, get("/api/cuenta/mesa")).andExpect(status().isUnauthorized());
        pedir(null, get("/api/fechas/999999/vivo")).andExpect(status().isNotFound());
        pedir(ana, post("/api/cuenta/mesa/reporte").content("{\"gamesMios\":3,\"gamesRival\":0}")).andExpect(status().isBadRequest());

        // terminada la fecha, ya no hay mesa
        jdbc.update("update fecha set estado = 'TERMINADA' where id = ?", fecha);
        mesa(ana).andExpect(status().isNoContent());
        assertThat(Map.of()).isEmpty();
    }
}

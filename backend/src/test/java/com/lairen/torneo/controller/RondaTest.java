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
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.ReglaEnum;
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
 * S6: rondas suizas en borrador, intercambio, publicar, drops, top cut y terminar. Los resultados
 * (que en S7 cargan jugadores y juez) se escriben directo en la base.
 */
@SpringBootTest(properties = {
        "seguridad.admins[0].usuario=admin",
        "seguridad.admins[0].clave=clave-del-admin-123",
        "seguridad.admins[1].usuario=",
        "seguridad.admins[1].clave="
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class})
class RondaTest {

    static final String MANANA = LocalDateTime.now().plusDays(1).withHour(19).withMinute(0).withSecond(0).withNano(0).toString();

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;

    String admin, dealers, antigua;

    @BeforeEach
    void setUp() throws Exception {
        carga.limpiar();
        jdbc.update("update tienda set juez_activo_id = null");
        jdbc.update("delete from usuario where rol in ('TIENDA', 'JUEZ')");
        admin = token("admin", "clave-del-admin-123");
        crearTienda("dealers", carga.tienda(ReglaEnum.DEALERS));
        crearTienda("antigua", carga.tienda(ReglaEnum.ANTIGUA));
        dealers = token("dealers", "clave-segura-123");
        antigua = token("antigua", "clave-segura-123");
        pedir(admin, post("/api/admin/semanas").content("{\"numero\":1}")).andExpect(status().isCreated());
    }

    // ------------------------------------------------------------------ ayudas

    ResultActions pedir(String token, MockHttpServletRequestBuilder pedido) throws Exception {
        return mvc.perform(pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + token).contentType(MediaType.APPLICATION_JSON));
    }

    String token(String usuario, String clave) throws Exception {
        return JsonPath.read(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(usuario, clave)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }

    void crearTienda(String usuario, long tienda) throws Exception {
        pedir(admin, post("/api/admin/usuarios").content("""
                {"rol":"TIENDA","username":"%s","password":"clave-segura-123","tiendaId":%d}""".formatted(usuario, tienda)))
                .andExpect(status().isCreated());
    }

    /** Fecha con esos jugadores, todos presentes y empezada. */
    long fechaEmpezada(String topCut, String... nombres) throws Exception {
        Number id = JsonPath.read(pedir(dealers, post("/api/tienda/fechas")
                        .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":64,\"topCut\":%s}".formatted(MANANA, topCut)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        long fecha = id.longValue();
        for (String n : nombres) {
            pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{\"nombre\":\"" + n + "\"}"))
                    .andExpect(status().isOk());
        }
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/presentes")).andExpect(status().isOk());
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/empezar")).andExpect(status().isOk());
        return fecha;
    }

    ResultActions rondas(long fecha) throws Exception {
        return pedir(dealers, get("/api/tienda/fechas/" + fecha + "/rondas"));
    }

    ResultActions accion(long fecha, String ruta) throws Exception {
        return pedir(dealers, post("/api/tienda/fechas/" + fecha + ruta));
    }

    /** Resultado de todas las mesas en juego: gana el jugador con el id más chico (2-1), o el que diga el mapa. */
    void resolver(long fecha, Map<String, String> ganadores) {
        for (Map<String, Object> p : jdbc.queryForList("""
                select p.id, a.id a_id, a.nombre a, b.id b_id, b.nombre b from partido p
                join jugador a on a.id = p.jugador_a_id join jugador b on b.id = p.jugador_b_id
                where p.fecha_id = ? and p.en_juego""", fecha)) {
            long a = ((Number) p.get("a_id")).longValue();
            long b = ((Number) p.get("b_id")).longValue();
            String elegido = ganadores.getOrDefault((String) p.get("a"), ganadores.get((String) p.get("b")));
            long ganador = elegido == null ? Math.min(a, b) : (elegido.equals(p.get("a")) ? a : b);
            jdbc.update("update partido set en_juego = false, ganador_id = ?, games_ganador = 2, games_perdedor = 1 where id = ?",
                    ganador, p.get("id"));
        }
    }

    void resolver(long fecha) {
        resolver(fecha, Map.of());
    }

    // ------------------------------------------------------------------ tests

    @Test
    void unaFechaCompletaConSuizoYTopCut() throws Exception {
        long fecha = fechaEmpezada("4", "Ana", "Beto", "Caro", "Dani", "Eze", "Fede");
        rondas(fecha).andExpect(status().isOk())
                .andExpect(jsonPath("$.fecha.rondasSuizas").value(3))
                .andExpect(jsonPath("$.fecha.topCut").value(4))
                .andExpect(jsonPath("$.siguiente").value("GENERAR"))
                .andExpect(jsonPath("$.etiquetaSiguiente").value("Ronda 1"))
                .andExpect(jsonPath("$.jugadores", hasSize(6)));

        for (int ronda = 1; ronda <= 3; ronda++) {
            accion(fecha, "/rondas/generar").andExpect(status().isOk())
                    .andExpect(jsonPath("$.siguiente").value("BORRADOR"))
                    .andExpect(jsonPath("$.borrador.ronda").value(ronda))
                    .andExpect(jsonPath("$.borrador.mesas", hasSize(3)))
                    .andExpect(jsonPath("$.borrador.repetidas", hasSize(0)));
            // el borrador no se ve en la página pública
            mvc.perform(get("/api/fechas/" + fecha)).andExpect(jsonPath("$.rondas", hasSize(ronda - 1)));
            accion(fecha, "/rondas/publicar").andExpect(status().isOk())
                    .andExpect(jsonPath("$.siguiente").value("ESPERANDO_RESULTADOS"))
                    .andExpect(jsonPath("$.rondas", hasSize(ronda)));
            accion(fecha, "/rondas/generar").andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value(containsString("faltan resultados")));
            resolver(fecha);
        }
        // nadie jugó dos veces contra el mismo
        assertThat(jdbc.queryForObject("""
                select count(*) from (select least(jugador_a_id, jugador_b_id), greatest(jugador_a_id, jugador_b_id)
                from partido where fecha_id = ? group by 1, 2 having count(*) > 1) x""", Long.class, fecha)).isZero();

        rondas(fecha).andExpect(jsonPath("$.siguiente").value("GENERAR"))
                .andExpect(jsonPath("$.etiquetaSiguiente").value("Semifinal"))
                .andExpect(jsonPath("$.rondasSuizasJugadas").value(3));
        String json = rondas(fecha).andReturn().getResponse().getContentAsString();
        List<Number> top4 = JsonPath.read(json, "$.jugadores[0:4].jugadorId");

        // semifinal: 1 vs 4 y 2 vs 3
        accion(fecha, "/rondas/generar")
                .andExpect(jsonPath("$.borrador.etiqueta").value("Semifinal"))
                .andExpect(jsonPath("$.borrador.mesas[0].a.id").value(top4.get(0)))
                .andExpect(jsonPath("$.borrador.mesas[0].b.id").value(top4.get(3)))
                .andExpect(jsonPath("$.borrador.mesas[1].a.id").value(top4.get(1)))
                .andExpect(jsonPath("$.fecha.corte").value(4));
        accion(fecha, "/rondas/publicar").andExpect(status().isOk());
        // en la semifinal ganan el 4 y el 3 del suizo
        jdbc.update("update partido set en_juego = false, ganador_id = jugador_b_id where fecha_id = ? and en_juego", fecha);
        accion(fecha, "/rondas/generar").andExpect(jsonPath("$.borrador.etiqueta").value("Final"))
                .andExpect(jsonPath("$.borrador.mesas[0].a.id").value(top4.get(3)))
                .andExpect(jsonPath("$.borrador.mesas[0].b.id").value(top4.get(2)));
        accion(fecha, "/rondas/publicar");
        accion(fecha, "/terminar").andExpect(status().isBadRequest());
        jdbc.update("update partido set en_juego = false, ganador_id = jugador_b_id where fecha_id = ? and en_juego", fecha);

        rondas(fecha).andExpect(jsonPath("$.siguiente").value("TERMINAR"))
                .andExpect(jsonPath("$.jugadores[0].jugadorId").value(top4.get(2)))  // campeón
                .andExpect(jsonPath("$.jugadores[1].jugadorId").value(top4.get(3)))  // finalista
                .andExpect(jsonPath("$.jugadores[2].jugadorId").value(top4.get(0)))  // semis, por suizo
                .andExpect(jsonPath("$.jugadores[3].jugadorId").value(top4.get(1)));
        accion(fecha, "/terminar").andExpect(status().isOk()).andExpect(jsonPath("$.siguiente").value("TERMINADA"))
                .andExpect(jsonPath("$.fecha.estado").value("TERMINADA")).andExpect(jsonPath("$.fecha.definitiva").value(true));

        assertThat(jdbc.queryForObject("select count(*) from resultado_fecha where fecha_id = ? and not provisorio", Long.class, fecha))
                .isEqualTo(6);
        assertThat(jdbc.queryForObject("select count(*) from partido where fecha_id = ? and provisorio", Long.class, fecha)).isZero();
        mvc.perform(get("/api/fechas/" + fecha)).andExpect(jsonPath("$.standing[0].jugador.id").value(top4.get(2)))
                .andExpect(jsonPath("$.rondas", hasSize(5)));
        accion(fecha, "/rondas/generar").andExpect(status().isBadRequest());
    }

    @Test
    void conImparesHayByeYCuentaComoVictoria() throws Exception {
        long fecha = fechaEmpezada("null", "Ana", "Beto", "Caro");
        accion(fecha, "/rondas/generar").andExpect(jsonPath("$.borrador.mesas", hasSize(2)))
                .andExpect(jsonPath("$.borrador.mesas[1].b").doesNotExist())
                .andExpect(jsonPath("$.borrador.mesas[1].mesa").doesNotExist());
        accion(fecha, "/rondas/publicar").andExpect(jsonPath("$.rondas[0].mesas[1].enJuego").value(false));
        String bye = JsonPath.read(rondas(fecha).andReturn().getResponse().getContentAsString(), "$.rondas[0].mesas[1].a.nombre");
        rondas(fecha).andExpect(jsonPath("$.jugadores[0].nombre").value(bye)).andExpect(jsonPath("$.jugadores[0].puntos").value(3));
        // tres jugadores: 3 rondas sin repetir y cada uno con un bye
        resolver(fecha);
        for (int r = 2; r <= 3; r++) {
            accion(fecha, "/rondas/generar").andExpect(jsonPath("$.borrador.repetidas", hasSize(0)));
            accion(fecha, "/rondas/publicar");
            resolver(fecha);
        }
        assertThat(jdbc.queryForObject("select count(distinct jugador_a_id) from partido where fecha_id = ? and jugador_b_id is null",
                Long.class, fecha)).isEqualTo(3);
        // sin top: termina con el suizo
        rondas(fecha).andExpect(jsonPath("$.siguiente").value("TERMINAR"));
    }

    @Test
    void elJuezIntercambiaODescartaElBorradorYAvisaLosRepetidos() throws Exception {
        long fecha = fechaEmpezada("null", "Ana", "Beto", "Caro", "Dani");
        String json = accion(fecha, "/rondas/generar").andReturn().getResponse().getContentAsString();
        Number a = JsonPath.read(json, "$.borrador.mesas[0].a.id");
        Number b = JsonPath.read(json, "$.borrador.mesas[0].b.id");
        Number c = JsonPath.read(json, "$.borrador.mesas[1].a.id");
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/rondas/borrador/intercambio")
                .content("{\"jugadorA\":%s,\"jugadorB\":%s}".formatted(b, c)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.borrador.mesas[0].a.id").value(a))
                .andExpect(jsonPath("$.borrador.mesas[0].b.id").value(c))
                .andExpect(jsonPath("$.borrador.mesas[1].a.id").value(b));
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/rondas/borrador/intercambio")
                .content("{\"jugadorA\":%s,\"jugadorB\":%s}".formatted(a, c)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("misma mesa")));
        accion(fecha, "/rondas/publicar");
        resolver(fecha);

        // ronda 2: si el juez fuerza la misma mesa de la ronda 1, avisa
        String r2 = accion(fecha, "/rondas/generar").andReturn().getResponse().getContentAsString();
        Number x = JsonPath.read(r2, "$.borrador.mesas[0].a.id");
        Number rivalDeX = x.equals(a) ? c : x.equals(c) ? a : x.equals(b) ? JsonPath.read(json, "$.borrador.mesas[1].b.id") : b;
        Number otro = JsonPath.read(r2, "$.borrador.mesas[0].b.id");
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/rondas/borrador/intercambio")
                .content("{\"jugadorA\":%s,\"jugadorB\":%s}".formatted(otro, rivalDeX)))
                .andExpect(jsonPath("$.borrador.repetidas", hasSize(2)));

        pedir(dealers, delete("/api/tienda/fechas/" + fecha + "/rondas/borrador")).andExpect(status().isOk())
                .andExpect(jsonPath("$.siguiente").value("GENERAR")).andExpect(jsonPath("$.borrador").doesNotExist());
        accion(fecha, "/rondas/generar").andExpect(jsonPath("$.borrador.repetidas", hasSize(0)));
    }

    @Test
    void elQueHaceDropNoSeEmparejaMasPeroSigueEnElStanding() throws Exception {
        long fecha = fechaEmpezada("null", "Ana", "Beto", "Caro", "Dani");
        accion(fecha, "/rondas/generar");
        String json = rondas(fecha).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$.jugadores[?(@.nombre == 'Dani')].inscripcionId");
        Number inscripcion = ids.getFirst();
        pedir(dealers, put("/api/tienda/fechas/" + fecha + "/inscripciones/" + inscripcion + "/drop").content("{\"drop\":true}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("borrador")));
        accion(fecha, "/rondas/publicar");
        resolver(fecha);
        pedir(dealers, put("/api/tienda/fechas/" + fecha + "/inscripciones/" + inscripcion + "/drop").content("{\"drop\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jugadores[?(@.nombre == 'Dani')].dropEnRonda").value(1));
        accion(fecha, "/rondas/generar").andExpect(jsonPath("$.borrador.mesas", hasSize(2)))
                .andExpect(jsonPath("$.borrador.mesas[1].b").doesNotExist())
                .andExpect(jsonPath("$.borrador.mesas[*].a.nombre", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("Dani"))))
                .andExpect(jsonPath("$.borrador.mesas[*].b.nombre", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("Dani"))))
                .andExpect(jsonPath("$.jugadores", hasSize(4)));
    }

    @Test
    void lasRondasSeAjustanYElCorteSeAchicaSiQuedanPocos() throws Exception {
        long fecha = fechaEmpezada("8", "Ana", "Beto", "Caro", "Dani", "Eze", "Fede");
        pedir(dealers, put("/api/tienda/fechas/" + fecha + "/rondas/cantidad").content("{\"rondas\":1}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.fecha.rondasSuizas").value(1));
        accion(fecha, "/rondas/generar");
        accion(fecha, "/rondas/publicar");
        pedir(dealers, put("/api/tienda/fechas/" + fecha + "/rondas/cantidad").content("{\"rondas\":0}"))
                .andExpect(status().isBadRequest());
        resolver(fecha);
        rondas(fecha).andExpect(jsonPath("$.etiquetaSiguiente").value("Semifinal"))
                .andExpect(jsonPath("$.aviso").value(containsString("el top 8 se juega como semifinal")));

        // en el corte no puede haber empate
        accion(fecha, "/rondas/generar");
        accion(fecha, "/rondas/publicar");
        pedir(dealers, put("/api/tienda/fechas/" + fecha + "/rondas/cantidad").content("{\"rondas\":2}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("top cut ya empezó")));
        jdbc.update("update partido set en_juego = false, ganador_id = null where fecha_id = ? and en_juego", fecha);
        rondas(fecha).andExpect(jsonPath("$.siguiente").value("ESPERANDO_RESULTADOS"))
                .andExpect(jsonPath("$.aviso").value(containsString("no puede haber empates")));
    }

    @Test
    void permisosYEstados() throws Exception {
        long fecha = fechaEmpezada("null", "Ana", "Beto");
        pedir(antigua, get("/api/tienda/fechas/" + fecha + "/rondas")).andExpect(status().isForbidden());
        pedir(antigua, post("/api/tienda/fechas/" + fecha + "/rondas/generar")).andExpect(status().isForbidden());
        mvc.perform(post("/api/tienda/fechas/" + fecha + "/rondas/generar")).andExpect(status().isUnauthorized());
        accion(fecha, "/rondas/publicar").andExpect(status().isBadRequest());

        // una fecha que todavía no empezó
        jdbc.update("insert into semana(numero) values (2)");
        Number otra = JsonPath.read(pedir(dealers, post("/api/tienda/fechas")
                        .content("{\"semana\":2,\"inicio\":\"%s\",\"cupo\":8,\"topCut\":16}".formatted(MANANA)))
                .andReturn().getResponse().getContentAsString(), "$.id");
        accion(otra.longValue(), "/rondas/generar").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("todavía no empezó")));
        pedir(dealers, post("/api/tienda/fechas").content("{\"semana\":2,\"inicio\":\"%s\",\"cupo\":8,\"topCut\":6}".formatted(MANANA)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errores.topCut").exists());
    }
}

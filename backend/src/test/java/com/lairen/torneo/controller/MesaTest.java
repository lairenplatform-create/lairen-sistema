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
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.RolTienda;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

/**
 * S7: la mesa del jugador (vidas, games, reportar, drop), el reloj de la ronda, el juez que corrige y
 * las vidas en vivo.
 */
@TestPropertySource(properties = "torneo.eventos-guardados=1h") // cada cambio tiene que borrar lo guardado
class MesaTest extends PruebaDeIntegracion {

    String dealers, ana, beto, caro;
    long evento;

    @BeforeEach
    void setUp() throws Exception {
        dealers = crearTienda("dealers", carga.tienda(ReglaEnum.DEALERS));

        // Ana, Beto y Caro con cuenta; Dani la anota la tienda
        Number id = JsonPath.read(pedir(dealers, post("/api/tienda/torneos")
                        .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":16,\"topCut\":null,\"mejorDeSuizo\":3}".formatted(MANANA)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        evento = id.longValue();
        ana = jugador("jugana");
        beto = jugador("jugbeto");
        caro = jugador("jugcaro");
        for (String j : List.of(ana, beto, caro)) {
            pedir(j, post("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isCreated());
        }
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Dani")))
                .andExpect(status().isOk());
        juez("/presentes").andExpect(status().isOk());
        juez("/empezar").andExpect(status().isOk());
        juez("/rondas/generar").andExpect(status().isOk());
        juez("/rondas/publicar").andExpect(status().isOk());
    }

    // ------------------------------------------------------------------ ayudas

    ResultActions juez(String ruta) throws Exception {
        return pedir(dealers, post("/api/tienda/eventos/" + evento + ruta));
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
        pedir(null, get("/api/eventos/" + evento + "/vivo")).andExpect(status().isOk())
                .andExpect(jsonPath("$.ronda").value(1))
                .andExpect(jsonPath("$.mesas", hasSize(2)))
                .andExpect(jsonPath("$.mesas[?(@.a.jugadorId == %s || @.b.jugadorId == %s)].enJuego".formatted(yo, yo)).value(true));
        cambio(ana, "vidas", rival, -25).andExpect(jsonPath("$.yo.games").value(2));
        cambio(ana, "games", yo, 1).andExpect(jsonPath("$.yo.games").value(2)); // como mucho 2

        cambio(ana, "vidas", 999999, -1).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Ese jugador no está en tu mesa."));
        reportar(ana, 2, 2).andExpect(status().isBadRequest());
        String mia = "$.mesas[?(@.a.jugadorId == %s || @.b.jugadorId == %s)].enJuego".formatted(yo, yo);
        String ganador = "$.rondas[0].partidos[?(@.ganadorId == %s)]".formatted(yo);
        pedir(null, get("/api/eventos/" + evento)).andExpect(jsonPath(ganador, hasSize(0)));
        reportar(ana, 2, 0).andExpect(status().isOk())
                .andExpect(jsonPath("$.enJuego").value(false))
                .andExpect(jsonPath("$.ganadorId").value(yo.longValue()))
                .andExpect(jsonPath("$.gamesGanador").value(2))
                .andExpect(jsonPath("$.reportadoPor").value("jugana Pérez"))
                .andExpect(jsonPath("$.puedeDrop").value(true));
        reportar(ana, 0, 2).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("hablá con el juez")));
        cambio(ana, "vidas", yo, -1).andExpect(status().isBadRequest());

        // lo guardado se borró: el público ya lo ve terminado
        pedir(null, get("/api/eventos/" + evento + "/vivo")).andExpect(jsonPath(mia).value(false));
        pedir(null, get("/api/eventos/" + evento)).andExpect(jsonPath(ganador, hasSize(1)));

        // el standing no lo cuenta hasta que termine la otra mesa
        pedir(dealers, get("/api/tienda/eventos/" + evento + "/rondas"))
                .andExpect(jsonPath("$.jugadores[0].puntos").value(0))
                .andExpect(jsonPath("$.rondas[0].mesas[?(@.reportadoPor == 'jugana Pérez')].gamesA", hasSize(1)));
    }

    @Test
    void unaCuentaUnidaAOtroJugadorVeLaMesaDelPrincipal() throws Exception {
        Number suyo = leer(mesa(ana), "$.yo.jugadorId");
        long principal = jdbc.queryForObject("insert into jugador (nombre) values ('Ana Principal') returning id", Long.class);
        for (String columna : List.of("jugador_a_id", "jugador_b_id")) {
            jdbc.update("update partido set " + columna + " = ? where " + columna + " = ?", principal, suyo.longValue());
        }
        jdbc.update("update inscripcion set jugador_id = ? where jugador_id = ?", principal, suyo.longValue());
        jdbc.update("update jugador set unido_a_id = ? where id = ?", principal, suyo.longValue());
        mesa(ana).andExpect(status().isOk()).andExpect(jsonPath("$.yo.nombre").value("Ana Principal"))
                .andExpect(jsonPath("$.rivalConCuenta").value(true)).andExpect(jsonPath("$.puedeDrop").value(true));
        reportar(ana, 2, 0).andExpect(jsonPath("$.ganadorId").value(principal));
    }

    @Test
    void elStandingCambiaConElUltimoResultadoAunqueDosMesasTerminenALaVez() throws Exception {
        String otra = List.of(beto, caro).stream().filter(j -> {
            try {
                return !leer(mesa(j), "$.partidoId").equals(leer(mesa(ana), "$.partidoId"));
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        }).findFirst().orElseThrow();
        String sql = "select sum(puntos) from resultado_evento where evento_id = ?";
        try (var hilos = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            for (int vez = 0; vez < 10; vez++) {
                java.util.concurrent.Callable<Integer> una = () -> reportar(ana, 2, 0).andReturn().getResponse().getStatus();
                java.util.concurrent.Callable<Integer> dos = () -> reportar(otra, 2, 0).andReturn().getResponse().getStatus();
                for (var f : hilos.invokeAll(List.of(una, dos))) {
                    assertThat(f.get()).isEqualTo(200);
                }
                assertThat(jdbc.queryForObject(sql, Integer.class, evento)).isEqualTo(6);
                // de nuevo, como si las dos mesas siguieran jugando
                jdbc.update("update partido set en_juego = true, ganador_id = null, games_ganador = null, games_perdedor = null where evento_id = ?", evento);
                jdbc.update("update resultado_evento set puntos = 0 where evento_id = ?", evento);
            }
        }
        reportar(ana, 2, 0).andExpect(status().isOk());
        assertThat(jdbc.queryForObject(sql, Integer.class, evento)).isZero(); // falta la otra mesa
        pedir(null, get("/api/eventos/" + evento)).andExpect(jsonPath("$.standing[?(@.balance.victorias > 0)]", hasSize(0)));
    }

    @Test
    void aUnoGanaElPrimerGameYEmpatarEsCeroACero() throws Exception {
        jdbc.update("update evento set mejor_de_suizo = 1 where id = ?", evento);
        Number yo = leer(mesa(ana).andExpect(jsonPath("$.paraGanar").value(1)), "$.yo.jugadorId");
        Number rival = leer(mesa(ana), "$.rival.jugadorId");
        cambio(ana, "vidas", rival, -20).andExpect(jsonPath("$.yo.games").value(1));
        cambio(ana, "games", yo, 1).andExpect(jsonPath("$.yo.games").value(1)); // como mucho 1

        reportar(ana, 1, 1).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Se juega a 1: gana uno 1-0 o es empate (0-0)."));
        reportar(ana, 2, 0).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Se juega a 1: el que gana suma 1 game."));
        reportar(ana, 1, 0).andExpect(status().isOk())
                .andExpect(jsonPath("$.ganadorId").value(yo.longValue()))
                .andExpect(jsonPath("$.gamesGanador").value(1))
                .andExpect(jsonPath("$.gamesPerdedor").value(0));
        Number partido = leer(mesa(ana), "$.partidoId");
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/partidos/" + partido + "/resultado")
                .content("{\"gamesA\":0,\"gamesB\":0}")).andExpect(status().isOk()); // el juez lo pasa a empate
        mesa(ana).andExpect(jsonPath("$.ganadorId").doesNotExist()).andExpect(jsonPath("$.gamesGanador").value(0));
    }

    @Test
    void elJuezCorrigeOBorraUnResultado() throws Exception {
        reportar(ana, 2, 1).andExpect(status().isOk());
        for (String j : List.of(beto, caro)) { // la otra mesa: cierra la ronda
            if (Boolean.TRUE.equals(leer(mesa(j), "$.enJuego"))) {
                reportar(j, 2, 0).andExpect(status().isOk());
            }
        }
        Number partido = leer(mesa(ana), "$.partidoId");
        Number yo = leer(mesa(ana), "$.yo.jugadorId");
        String resultado = "/api/tienda/eventos/" + evento + "/partidos/" + partido + "/resultado";

        pedir(dealers, put(resultado).content("{\"gamesA\":2,\"gamesB\":2}")).andExpect(status().isBadRequest());
        pedir(dealers, put(resultado).content("{\"gamesA\":1,\"gamesB\":1}")).andExpect(status().isOk()); // empate
        mesa(ana).andExpect(jsonPath("$.ganadorId").doesNotExist())
                .andExpect(jsonPath("$.gamesGanador").value(1))
                .andExpect(jsonPath("$.reportadoPor").value("el juez"));
        assertThat(jdbc.queryForObject("select puntos from resultado_evento where evento_id = ? and jugador_id = ?",
                Integer.class, evento, yo)).isEqualTo(1);

        pedir(dealers, delete(resultado)).andExpect(status().isOk());
        mesa(ana).andExpect(jsonPath("$.enJuego").value(true)).andExpect(jsonPath("$.reportadoPor").doesNotExist());
        assertThat(jdbc.queryForObject("select sum(puntos) from resultado_evento where evento_id = ?", Integer.class, evento))
                .isZero(); // la ronda se reabrió

        // otra tienda no puede
        carga.cuentaDeEquipo("antigua", "clave-segura-123", carga.tienda(ReglaEnum.ANTIGUA), RolTienda.DUENO);
        pedir(token("antigua", "clave-segura-123"), put(resultado).content("{\"gamesA\":2,\"gamesB\":0}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void elJugadorDejaElTorneoYTerminaSuMesa() throws Exception {
        pedir(ana, post("/api/cuenta/mesa/drop")).andExpect(status().isOk())
                .andExpect(jsonPath("$.drop").value(true)).andExpect(jsonPath("$.puedeDrop").value(false));
        reportar(ana, 0, 2).andExpect(status().isOk());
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
        pedir(null, get("/api/eventos/" + evento + "/vivo")).andExpect(jsonPath("$.reloj").doesNotExist());
        Instant antes = Instant.now().minusSeconds(1);
        String inicio = leer(juez("/rondas/reloj").andExpect(status().isOk())
                .andExpect(jsonPath("$.reloj.ronda").value(1)), "$.reloj.inicio");
        assertThat(Instant.parse(inicio)).isAfter(antes);
        juez("/rondas/reloj").andExpect(status().isBadRequest());

        String fin = leer(mesa(ana).andExpect(jsonPath("$.reloj.ronda").value(1)), "$.reloj.finPartida");
        String adicional = leer(pedir(null, get("/api/eventos/" + evento + "/vivo")), "$.reloj.finAdicional");
        assertThat(Duration.between(Instant.parse(inicio), Instant.parse(fin))).isEqualTo(Duration.ofMinutes(35));
        assertThat(Duration.between(Instant.parse(fin), Instant.parse(adicional))).isEqualTo(Duration.ofMinutes(10));

        pedir(ana, post("/api/cuenta/mesa/turno").content("{\"cambio\":1}")).andExpect(jsonPath("$.turnoAdicional").value(1));
        pedir(ana, post("/api/cuenta/mesa/turno").content("{\"cambio\":10}")).andExpect(jsonPath("$.turnoAdicional").value(6));
    }

    @Test
    void permisos() throws Exception {
        String otro = jugador("jugotro"); // no juega este evento
        mesa(otro).andExpect(status().isNoContent());
        cambio(otro, "vidas", 1, -1).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("No estás jugando ningún evento."));
        pedir(dealers, get("/api/cuenta/mesa")).andExpect(status().isForbidden());
        pedir(null, get("/api/cuenta/mesa")).andExpect(status().isUnauthorized());
        pedir(null, get("/api/eventos/999999/vivo")).andExpect(status().isNotFound());
        pedir(ana, post("/api/cuenta/mesa/reporte").content("{\"gamesMios\":3,\"gamesRival\":0}")).andExpect(status().isBadRequest());

        // terminada el evento, ya no hay mesa
        jdbc.update("update evento set estado = 'TERMINADA' where id = ?", evento);
        mesa(ana).andExpect(status().isNoContent());
        assertThat(Map.of()).isEmpty();
    }
}

package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.mail.Mail;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/**
 * S6: rondas suizas en borrador, intercambio, publicar, drops, top cut y terminar. Los resultados
 * (que en S7 cargan jugadores y juez) se escriben directo en la base.
 */
class RondaTest extends PruebaDeIntegracion {

    String dealers, antigua;
    long dealersId;

    @BeforeEach
    void setUp() throws Exception {
        dealersId = carga.tienda(ReglaEnum.DEALERS);
        dealers = crearTienda("dealers", dealersId);
        antigua = crearTienda("antigua", carga.tienda(ReglaEnum.ANTIGUA));
    }

    // ------------------------------------------------------------------ ayudas

    /** Evento con esos jugadores, todos presentes y empezada. */
    long eventoEmpezado(String topCut, String... nombres) throws Exception {
        Number id = JsonPath.read(pedir(dealers, post("/api/tienda/torneos")
                        .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":64,\"topCut\":%s}".formatted(MANANA, topCut)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        long evento = id.longValue();
        for (String n : nombres) {
            pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien(n)))
                    .andExpect(status().isOk());
        }
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/presentes")).andExpect(status().isOk());
        if (nombres.length < 4) { // el mínimo para empezar es 4: los casos chicos se arman a mano
            jdbc.update("update evento set estado = 'EN_CURSO', rondas_suizas = ? where id = ?",
                    com.lairen.torneo.suizo.Emparejador.rondasPropuestas(nombres.length), evento);
            return evento;
        }
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isOk());
        return evento;
    }

    ResultActions rondas(long evento) throws Exception {
        return pedir(dealers, get("/api/tienda/eventos/" + evento + "/rondas"));
    }

    ResultActions accion(long evento, String ruta) throws Exception {
        return pedir(dealers, post("/api/tienda/eventos/" + evento + ruta));
    }

    /** Resultado de todas las mesas en juego: gana el jugador con el id más chico (2-1), o el que diga el mapa. */
    void resolver(long evento, Map<String, String> ganadores) {
        for (Map<String, Object> p : jdbc.queryForList("""
                select p.id, a.id a_id, a.nombre a, b.id b_id, b.nombre b from partido p
                join jugador a on a.id = p.jugador_a_id join jugador b on b.id = p.jugador_b_id
                where p.evento_id = ? and p.en_juego""", evento)) {
            long a = ((Number) p.get("a_id")).longValue();
            long b = ((Number) p.get("b_id")).longValue();
            String elegido = ganadores.getOrDefault((String) p.get("a"), ganadores.get((String) p.get("b")));
            long ganador = elegido == null ? Math.min(a, b) : (elegido.equals(p.get("a")) ? a : b);
            jdbc.update("update partido set en_juego = false, ganador_id = ?, games_ganador = 2, games_perdedor = 1 where id = ?",
                    ganador, p.get("id"));
        }
    }

    long dato(ResultActions respuesta, String camino) throws Exception {
        return ((Number) JsonPath.read(respuesta.andReturn().getResponse().getContentAsString(), camino)).longValue();
    }

    void resolver(long evento) {
        resolver(evento, Map.of());
    }

    // ------------------------------------------------------------------ tests

    @Test
    void unEventoCompletaConSuizoYTopCut() throws Exception {
        long evento = eventoEmpezado("4", "Ana", "Beto", "Caro", "Dani", "Eze", "Fede");
        rondas(evento).andExpect(status().isOk())
                .andExpect(jsonPath("$.evento.rondasSuizas").value(3))
                .andExpect(jsonPath("$.evento.topCut").value(4))
                .andExpect(jsonPath("$.siguiente").value("GENERAR"))
                .andExpect(jsonPath("$.etiquetaSiguiente").value("Ronda 1"))
                .andExpect(jsonPath("$.jugadores", hasSize(6)));

        for (int ronda = 1; ronda <= 3; ronda++) {
            accion(evento, "/rondas/generar").andExpect(status().isOk())
                    .andExpect(jsonPath("$.siguiente").value("BORRADOR"))
                    .andExpect(jsonPath("$.borrador.ronda").value(ronda))
                    .andExpect(jsonPath("$.borrador.mesas", hasSize(3)))
                    .andExpect(jsonPath("$.borrador.repetidas", hasSize(0)));
            // el borrador no se ve en la página pública
            mvc.perform(get("/api/eventos/" + evento)).andExpect(jsonPath("$.rondas", hasSize(ronda - 1)));
            accion(evento, "/rondas/publicar").andExpect(status().isOk())
                    .andExpect(jsonPath("$.siguiente").value("ESPERANDO_RESULTADOS"))
                    .andExpect(jsonPath("$.rondas", hasSize(ronda)));
            accion(evento, "/rondas/generar").andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value(containsString("faltan resultados")));
            resolver(evento);
        }
        // nadie jugó dos veces contra el mismo
        assertThat(jdbc.queryForObject("""
                select count(*) from (select least(jugador_a_id, jugador_b_id), greatest(jugador_a_id, jugador_b_id)
                from partido where evento_id = ? group by 1, 2 having count(*) > 1) x""", Long.class, evento)).isZero();

        rondas(evento).andExpect(jsonPath("$.siguiente").value("GENERAR"))
                .andExpect(jsonPath("$.etiquetaSiguiente").value("Semifinal"))
                .andExpect(jsonPath("$.rondasSuizasJugadas").value(3));
        String json = rondas(evento).andReturn().getResponse().getContentAsString();
        List<Number> top4 = JsonPath.read(json, "$.jugadores[0:4].jugadorId");

        // semifinal: 1 vs 4 y 2 vs 3
        accion(evento, "/rondas/generar")
                .andExpect(jsonPath("$.borrador.etiqueta").value("Semifinal"))
                .andExpect(jsonPath("$.borrador.mesas[0].a.id").value(top4.get(0)))
                .andExpect(jsonPath("$.borrador.mesas[0].b.id").value(top4.get(3)))
                .andExpect(jsonPath("$.borrador.mesas[1].a.id").value(top4.get(1)))
                .andExpect(jsonPath("$.evento.corte").value(4));
        accion(evento, "/rondas/publicar").andExpect(status().isOk());
        // en la semifinal ganan el 4 y el 3 del suizo
        jdbc.update("update partido set en_juego = false, ganador_id = jugador_b_id where evento_id = ? and en_juego", evento);
        accion(evento, "/rondas/generar").andExpect(jsonPath("$.borrador.etiqueta").value("Final"))
                .andExpect(jsonPath("$.borrador.mesas[0].a.id").value(top4.get(3)))
                .andExpect(jsonPath("$.borrador.mesas[0].b.id").value(top4.get(2)));
        accion(evento, "/rondas/publicar");
        accion(evento, "/terminar").andExpect(status().isBadRequest());
        jdbc.update("update partido set en_juego = false, ganador_id = jugador_b_id where evento_id = ? and en_juego", evento);

        rondas(evento).andExpect(jsonPath("$.siguiente").value("TERMINAR"))
                .andExpect(jsonPath("$.jugadores[0].jugadorId").value(top4.get(2)))  // campeón
                .andExpect(jsonPath("$.jugadores[1].jugadorId").value(top4.get(3)))  // finalista
                .andExpect(jsonPath("$.jugadores[2].jugadorId").value(top4.get(0)))  // semis, por suizo
                .andExpect(jsonPath("$.jugadores[3].jugadorId").value(top4.get(1)));
        accion(evento, "/terminar").andExpect(status().isOk()).andExpect(jsonPath("$.siguiente").value("TERMINADA"))
                .andExpect(jsonPath("$.evento.estado").value("TERMINADA")).andExpect(jsonPath("$.evento.definitiva").value(true));

        assertThat(jdbc.queryForObject("select count(*) from resultado_evento where evento_id = ? and not provisorio", Long.class, evento))
                .isEqualTo(6);
        assertThat(jdbc.queryForObject("select count(*) from partido where evento_id = ? and provisorio", Long.class, evento)).isZero();
        mvc.perform(get("/api/eventos/" + evento)).andExpect(jsonPath("$.standing[0].jugador.id").value(top4.get(2)))
                .andExpect(jsonPath("$.rondas", hasSize(5)));
        accion(evento, "/rondas/generar").andExpect(status().isBadRequest());
    }

    @Test
    void laLigaSumaSusFechasConSusReglasYLosAjustes() throws Exception {
        long liga = dato(pedir(dealers, post("/api/tienda/ligas")
                .content("{\"nombre\":\"Liga de verano\",\"victoria\":2,\"asistencia\":1,\"extraGanador\":5,"
                        + "\"paseNacional\":true}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.reglas.empate").value(1))
                .andExpect(jsonPath("$.estado").value("PENDIENTE"))
                .andExpect(jsonPath("$.arrancada").value(false)), "$.id");
        String base = "/api/tienda/ligas/" + liga;
        pedir(admin, post("/api/admin/ligas/" + liga + "/aprobar")).andExpect(status().isOk());
        pedir(antigua, put(base).content("{\"nombre\":\"Mía\"}")).andExpect(status().isForbidden());

        long evento = eventoEmpezado("null", "Ana", "Beto", "Caro", "Dani");
        pedir(antigua, post(base + "/fechas/" + evento)).andExpect(status().isForbidden());
        pedir(dealers, post(base + "/fechas/" + evento)).andExpect(status().isOk())
                .andExpect(jsonPath("$.arrancada").value(true)).andExpect(jsonPath("$.fechas", hasSize(1)));
        // arrancada: las reglas no se cambian, el nombre sí
        pedir(dealers, put(base).content("{\"nombre\":\"Liga de verano\",\"victoria\":3,\"paseNacional\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("ya arrancó")));
        pedir(dealers, put(base).content("{\"nombre\":\"Liga 2027\",\"victoria\":2,\"asistencia\":1,\"extraGanador\":5,"
                        + "\"paseNacional\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.nombre").value("Liga 2027"));

        int suizas = (int) dato(rondas(evento), "$.evento.rondasSuizas");
        for (int r = 1; r <= suizas; r++) {
            accion(evento, "/rondas/generar");
            accion(evento, "/rondas/publicar");
            resolver(evento);
        }
        accion(evento, "/terminar").andExpect(status().isOk());
        String standing = rondas(evento).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(standing, "$.jugadores[*].jugadorId");
        List<Integer> victorias = JsonPath.read(standing, "$.jugadores[*].victorias");

        // 2 por victoria + 1 por asistir + 5 al primero
        mvc.perform(get("/api/ligas/" + liga)).andExpect(status().isOk())
                .andExpect(jsonPath("$.filas", hasSize(4)))
                .andExpect(jsonPath("$.filas[0].jugadorId").value(ids.get(0)))
                .andExpect(jsonPath("$.filas[0].total").value(2 * victorias.get(0) + 1 + 5))
                .andExpect(jsonPath("$.filas[3].total").value(2 * victorias.get(3) + 1));
        mvc.perform(get("/api/ligas")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].liga.id").value(liga)).andExpect(jsonPath("$[0].filas", hasSize(4)));
        // resumida: el primero y el que pregunta
        String resumida = "?primeros=1&jugador=" + ids.get(3);
        mvc.perform(get("/api/ligas" + resumida)).andExpect(jsonPath("$[0].filas[*].jugadorId", contains(ids.get(0), ids.get(3))));
        mvc.perform(get("/api/ligas/" + liga + resumida)).andExpect(jsonPath("$.filas[*].jugadorId", contains(ids.get(0), ids.get(3))));

        String ajuste = "{\"jugadorId\":%d,\"puntos\":%d,\"motivo\":\"Llegó tarde\"}";
        pedir(dealers, post(base + "/ajustes").content(ajuste.formatted(ids.get(0).longValue(), 0))).andExpect(status().isBadRequest());
        long ajusteId = dato(pedir(dealers, post(base + "/ajustes").content(ajuste.formatted(ids.get(0).longValue(), -100)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.filas[3].jugadorId").value(ids.get(0)))
                .andExpect(jsonPath("$.ajustes[0].motivo").value("Llegó tarde"))
                .andExpect(jsonPath("$.ajustes[0].puntos").value(-100)), "$.ajustes[0].id");
        mvc.perform(get("/api/ligas/" + liga)).andExpect(jsonPath("$.ajustes[0].jugador").exists());
        pedir(dealers, delete(base + "/ajustes/" + ajusteId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.filas[0].jugadorId").value(ids.get(0))).andExpect(jsonPath("$.ajustes", hasSize(0)));

        // jugada: la fecha no se saca y la liga no se borra
        pedir(dealers, delete(base + "/fechas/" + evento)).andExpect(status().isBadRequest());
        pedir(dealers, delete(base)).andExpect(status().isBadRequest());
        long tienda = jdbc.queryForObject("select tienda_id from liga where id = ?", Long.class, liga);
        mvc.perform(get("/api/tiendas/" + tienda + "/ligas")).andExpect(jsonPath("$[0].nombre").value("Liga 2027"));
        pedir(dealers, get("/api/tienda/ligas")).andExpect(jsonPath("$", hasSize(1)));

        // la cierra la tienda: se guarda la tabla final y el campeón va al Nacional
        // con una fecha sin jugar que ya tiene anotados: se cancela
        pedir(dealers, post(base + "/fechas").content("{\"inicio\":\"" + LocalDateTime.parse(MANANA).plusDays(7) + "\"}")).andExpect(status().isOk());
        long falta = jdbc.queryForObject("select max(id) from evento where liga_id = ?", Long.class, liga);
        jdbc.update("insert into inscripcion (evento_id, jugador_id) values (?, ?)", falta, ids.get(0).longValue());
        pedir(antigua, post(base + "/cerrar")).andExpect(status().isForbidden());
        pedir(dealers, post(base + "/cerrar")).andExpect(status().isOk())
                .andExpect(jsonPath("$.liga.cerrada").value(true)).andExpect(jsonPath("$.filas", hasSize(4)))
                .andExpect(jsonPath("$.finales", hasSize(4)))
                .andExpect(jsonPath("$.finales[0].jugadorId").value(ids.get(0)))
                .andExpect(jsonPath("$.finales[*].clasificado", contains(true, false, false, false)));
        // no cambia aunque cambie el evento, y ya no se toca
        jdbc.update("update resultado_evento set puntos = 0 where evento_id = ?", evento);
        jdbc.update("delete from partido where evento_id = ?", evento);
        mvc.perform(get("/api/ligas/" + liga)).andExpect(jsonPath("$.finales[0].total").value(2 * victorias.get(0) + 1 + 5));
        pedir(dealers, post(base + "/ajustes").content(ajuste.formatted(ids.get(0).longValue(), 1))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("cerrada")));
        pedir(dealers, post(base + "/cerrar")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/ligas")).andExpect(jsonPath("$", hasSize(0))); // cerrada: ya no se juega

        // reabrirla devuelve el pase y saca el repechaje que no empezó
        pedir(dealers, post(base + "/repechaje").content("{\"inicio\":\"" + MANANA + "\"}")).andExpect(status().isOk());
        pedir(dealers, get(base + "/repechaje")).andExpect(jsonPath("$", hasSize(3)));
        pedir(antigua, post(base + "/reabrir")).andExpect(status().isForbidden());
        pedir(dealers, post(base + "/reabrir")).andExpect(status().isOk())
                .andExpect(jsonPath("$.liga.cerrada").value(false)).andExpect(jsonPath("$.finales", hasSize(0)));
        assertThat(jdbc.queryForObject("select count(*) from pase_nacional", Long.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from evento where tipo = 'REPECHAJE'", Long.class)).isZero();
        pedir(dealers, post(base + "/reabrir")).andExpect(status().isBadRequest());
    }

    @Test
    void borrarUnaLigaQueNoArrancoBorraSusFechasYLesAvisaALosAnotados() throws Exception {
        LocalDateTime dia = LocalDateTime.parse(MANANA);
        String creada = pedir(dealers, post("/api/tienda/ligas").content("{\"nombre\":\"Por error\",\"fechas\":[\"%s\",\"%s\"]}".formatted(dia, dia.plusDays(7))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String base = "/api/tienda/ligas/" + JsonPath.<Number>read(creada, "$.id");
        long fecha = JsonPath.<Number>read(creada, "$.fechas[0].id").longValue();
        pedir(dealers, post(base + "/fechas/" + fecha + "/abrir")).andExpect(status().isOk());
        pedir(jugador("ana"), post("/api/eventos/" + fecha + "/inscripcion")).andExpect(status().isCreated());
        pedir(antigua, delete(base)).andExpect(status().isForbidden());

        jdbc.update("update evento set estado = 'EN_CURSO' where id = ?", fecha);
        pedir(dealers, delete(base)).andExpect(status().isBadRequest());
        jdbc.update("update evento set estado = 'PROXIMA' where id = ?", fecha);

        buzon.vaciar();
        pedir(dealers, delete(base)).andExpect(status().isNoContent());
        Mail aviso = buzon.esperar();
        assertThat(aviso.para()).isEqualTo("ana@mail.com");
        assertThat(aviso.asunto()).startsWith("Se canceló Por error");
        assertThat(jdbc.queryForObject("select count(*) from liga", Long.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from evento", Long.class)).isZero();
    }

    @Test
    void alCerrarLaLigaConPaseLaTiendaArmaElRepechajeYElGanadorVaAlNacional() throws Exception {
        long liga = dato(pedir(dealers, post("/api/tienda/ligas")
                .content("{\"nombre\":\"Liga con pase\",\"paseNacional\":true}")), "$.id");
        String base = "/api/tienda/ligas/" + liga;
        pedir(admin, post("/api/admin/ligas/" + liga + "/aprobar")).andExpect(status().isOk());
        long fecha = eventoEmpezado("null", "Ana", "Beto", "Caro", "Dani", "Eze", "Fede", "Gabi");
        pedir(dealers, post(base + "/fechas/" + fecha)).andExpect(status().isOk());
        int suizas = (int) dato(rondas(fecha), "$.evento.rondasSuizas");
        for (int r = 1; r <= suizas; r++) {
            accion(fecha, "/rondas/generar");
            accion(fecha, "/rondas/publicar");
            resolver(fecha);
        }
        accion(fecha, "/terminar").andExpect(status().isOk());
        String repechaje = "{\"inicio\":\"" + MANANA + "\"}";
        pedir(dealers, post(base + "/repechaje").content(repechaje)).andExpect(status().isBadRequest()); // sin cerrar

        // B22: el 1 ya tenía pase por otra vía: el lugar de la liga baja al 2 (cascada); los dos quedan afuera del repechaje
        List<Number> previa = JsonPath.read(mvc.perform(get("/api/ligas/" + liga)).andReturn().getResponse().getContentAsString(),
                "$.filas[*].jugadorId");
        jdbc.update("insert into pase_nacional (jugador_id, origen, motivo, temporada) values (?, 'LIGA', 'Otra liga', 2027)", previa.get(0).longValue());
        String cerrada = pedir(admin, post(base + "/cerrar")).andReturn().getResponse().getContentAsString();
        List<Number> tabla = JsonPath.read(cerrada, "$.finales[*].jugadorId");
        List<Boolean> clasificados = JsonPath.read(cerrada, "$.finales[*].clasificado");
        assertThat(clasificados).containsExactly(false, true, false, false, false, false, false);
        mvc.perform(get("/api/ligas/" + liga)).andExpect(jsonPath("$.liga.repechajePendiente").value(true));
        pedir(antigua, post(base + "/repechaje").content(repechaje)).andExpect(status().isForbidden());
        pedir(dealers, post(base + "/repechaje").content("{}")).andExpect(status().isBadRequest());
        long evento = dato(pedir(dealers, post(base + "/repechaje").content(repechaje)).andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value(containsString("4 jugadores"))), "$.eventoId");
        pedir(dealers, post(base + "/repechaje").content(repechaje)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/ligas/" + liga)).andExpect(jsonPath("$.liga.repechajeId").value(evento))
                .andExpect(jsonPath("$.liga.repechajePendiente").value(false));

        // 7 jugaron la liga (menos de 16): juegan los 4 siguientes sin pase, y nadie más se anota
        assertThat(jdbc.queryForList("select jugador_id from inscripcion where evento_id = ?", Long.class, evento))
                .containsExactlyInAnyOrder(tabla.subList(2, 6).stream().map(Number::longValue).toArray(Long[]::new));
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Colado")))
                .andExpect(status().isBadRequest());

        // falta uno: con 3 la llave es de 4 y hay un bye
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/presentes")).andExpect(status().isOk());
        long falta = jdbc.queryForObject("select id from inscripcion where evento_id = ? and jugador_id = ?", Long.class,
                evento, tabla.get(5).longValue());
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/inscripciones/" + falta + "/presente").content("{\"presente\":false}"))
                .andExpect(status().isOk());
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isOk());
        rondas(evento).andExpect(jsonPath("$.evento.rondasSuizas").value(0))
                .andExpect(jsonPath("$.etiquetaSiguiente").value("Semifinal"));
        accion(evento, "/rondas/generar").andExpect(jsonPath("$.borrador.mesas", hasSize(2)))
                .andExpect(jsonPath("$.borrador.mesas[?(@.b == null)]", hasSize(1)));
        accion(evento, "/rondas/publicar");
        resolver(evento);
        accion(evento, "/rondas/generar").andExpect(jsonPath("$.borrador.etiqueta").value("Final"));
        accion(evento, "/rondas/publicar");
        resolver(evento);
        long campeon = dato(accion(evento, "/terminar").andExpect(status().isOk()), "$.jugadores[0].jugadorId");

        assertThat(jdbc.queryForList("select jugador_id from pase_nacional where origen = 'REPECHAJE' and liga_id = ?",
                Long.class, liga)).containsExactly(campeon);
        assertThat(jdbc.queryForList("select jugador_id from pase_nacional where origen = 'LIGA' and liga_id = ?",
                Long.class, liga)).containsExactly(tabla.get(1).longValue());

        // B22: un pase extra a la liga va al siguiente sin pase de la tabla final
        long extra = dato(pedir(admin, post("/api/admin/pases/extra").content("{\"ligaId\":%d,\"cantidad\":1}".formatted(liga)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].motivo").value("Pase extra en Liga con pase")), "$[0].jugadorId");
        assertThat(extra).isNotEqualTo(campeon);
        assertThat(jdbc.queryForObject("select count(*) from pase_nacional where jugador_id = ?", Long.class, extra)).isOne();
        assertThat(tabla.subList(2, 7).stream().map(Number::longValue).filter(id -> id != campeon).findFirst()).contains(extra);
    }

    /** Un especial del admin con esos anotados, jugado entero en suizo (sin terminar). */
    long especialJugado(String tipo, String nombre, List<String> anotados) throws Exception {
        long evento = especial(tipo, nombre);
        for (String n : anotados) {
            pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien(n)));
        }
        jugar(evento);
        return evento;
    }

    long especial(String tipo, String nombre) throws Exception {
        return dato(pedir(admin, post("/api/admin/eventos").content(
                "{\"tiendaId\":%d,\"tipo\":\"%s\",\"nombre\":\"%s\",\"inicio\":\"%s\",\"cupo\":32}"
                        .formatted(dealersId, tipo, nombre, MANANA))).andExpect(status().isCreated()), "$.id");
    }

    void jugar(long evento) throws Exception {
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/presentes")).andExpect(status().isOk());
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isOk());
        jugarRondas(evento);
    }

    void jugarRondas(long evento) throws Exception {
        int suizas = (int) dato(rondas(evento), "$.evento.rondasSuizas");
        for (int r = 1; r <= suizas; r++) {
            accion(evento, "/rondas/generar");
            accion(evento, "/rondas/publicar");
            resolver(evento);
        }
    }

    void anotar(long evento, List<Number> jugadores) throws Exception {
        for (Number j : jugadores) {
            pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien(j)))
                    .andExpect(status().isOk());
        }
    }

    List<Number> ordenDe(long evento) throws Exception {
        return JsonPath.read(rondas(evento).andReturn().getResponse().getContentAsString(), "$.jugadores[*].jugadorId");
    }

    @Test
    void elAdminConfirmaLosPasesDelRegionalEnCascadaYSinDescalificados() throws Exception {
        long evento = especialJugado("REGIONAL", "Regional Sur", List.of("Ana", "Beto", "Caro", "Dani", "Eze", "Fede", "Gabi", "Hugo", "Ines", "Juan"));
        pedir(admin, get("/api/admin/pases/para-confirmar")).andExpect(jsonPath("$", hasSize(0))); // sin terminar
        accion(evento, "/terminar").andExpect(status().isOk());
        List<Number> orden = JsonPath.read(rondas(evento).andReturn().getResponse().getContentAsString(), "$.jugadores[*].jugadorId");

        // el 1 ya tenía pase y el 2 fue descalificado: con 10 jugadores hay 2 pases y van al 3 y al 4
        jdbc.update("insert into pase_nacional (jugador_id, origen, motivo, temporada) values (?, 'LIGA', 'Otra liga', 2027)", orden.get(0).longValue());
        jdbc.update("""
                insert into sancion (evento_id, inscripcion_id, tipo, motivo)
                select evento_id, id, 'DESCALIFICACION', 'Conducta' from inscripcion where evento_id = ? and jugador_id = ?""",
                evento, orden.get(1).longValue());
        pedir(dealers, get("/api/admin/pases/para-confirmar")).andExpect(status().isForbidden());
        pedir(admin, get("/api/admin/pases/para-confirmar")).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].jugaron").value(10)).andExpect(jsonPath("$[0].cupos").value(2))
                .andExpect(jsonPath("$[0].propuestos[*].posicion", contains(3, 4)));
        pedir(admin, post("/api/admin/eventos/" + evento + "/pases")).andExpect(status().isOk())
                .andExpect(jsonPath("$.confirmados").value(true));
        pedir(admin, post("/api/admin/eventos/" + evento + "/pases")).andExpect(status().isBadRequest());
        pedir(admin, get("/api/admin/pases/para-confirmar")).andExpect(jsonPath("$", hasSize(0)));
        assertThat(jdbc.queryForList("select jugador_id from pase_nacional where evento_id = ? order by id", Long.class, evento))
                .containsExactly(orden.get(2).longValue(), orden.get(3).longValue());

        // B22: un pase extra con motivo va al 5 (el 1 tiene, el 2 está descalificado, el 3 y el 4 ya clasificaron)
        pedir(admin, post("/api/admin/pases/extra").content("{\"cantidad\":1}")).andExpect(status().isBadRequest());
        pedir(dealers, post("/api/admin/pases/extra").content("{\"eventoId\":%d,\"cantidad\":1}".formatted(evento)))
                .andExpect(status().isForbidden());
        pedir(admin, post("/api/admin/pases/extra").content("{\"eventoId\":%d,\"cantidad\":1,\"motivo\":\"Invitación\"}".formatted(evento)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].jugadorId").value(orden.get(4)))
                .andExpect(jsonPath("$[0].motivo").value("Pase extra en Regional Sur: Invitación"));

        // B22: la lista pública y el perfil
        mvc.perform(get("/api/clasificados")).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[0].jugadorId").value(orden.get(4))).andExpect(jsonPath("$[0].origen").value("EXTRA"));
        mvc.perform(get("/api/jugadores/" + orden.get(2))).andExpect(jsonPath("$.pasesNacional[0]").value("Puesto 3 en Regional Sur"));
        mvc.perform(get("/api/jugadores/" + orden.get(1))).andExpect(jsonPath("$.pasesNacional", hasSize(0)));
    }

    @Test
    void laCopaDaUnClasificatorioGratisYElCampeonDelClasificatorioVaAlConclave() throws Exception {
        long copa = especialJugado("COPA", "Copa Draft", List.of("Ana", "Beto", "Caro", "Dani"));
        accion(copa, "/terminar").andExpect(status().isOk());
        List<Number> orden = ordenDe(copa);
        Number campeon = orden.getFirst();
        pedir(admin, get("/api/admin/pases/para-confirmar")).andExpect(jsonPath("$[0].destino").value("CLASIFICATORIO"))
                .andExpect(jsonPath("$[0].propuestos[*].posicion", contains(1)));
        pedir(admin, post("/api/admin/eventos/" + copa + "/pases")).andExpect(status().isOk());
        mvc.perform(get("/api/jugadores/" + campeon)).andExpect(jsonPath("$.clasificatorioGratis").value(true))
                .andExpect(jsonPath("$.pasesNacional", hasSize(0))).andExpect(jsonPath("$.pasesConclave", hasSize(0)));

        // la inscripción gratis vale para el primer Clasificatorio que juega; en el siguiente ya paga
        long primero = especial("CLASIFICATORIO", "Clasificatorio 1");
        long segundo = especial("CLASIFICATORIO", "Clasificatorio 2");
        jdbc.update("update evento set inicio = inicio + interval '1 day' where id = ?", segundo);
        anotar(primero, orden);
        anotar(segundo, orden);
        String gratis = "$.anotados[?(@.gratis != null)].jugadorId";
        pedir(dealers, get("/api/tienda/eventos/" + segundo + "/inscripciones")).andExpect(jsonPath(gratis, contains(campeon)));
        jugar(primero);
        pedir(dealers, get("/api/tienda/eventos/" + primero + "/inscripciones")).andExpect(jsonPath(gratis, contains(campeon)));
        pedir(dealers, get("/api/tienda/eventos/" + segundo + "/inscripciones")).andExpect(jsonPath(gratis, hasSize(0)));
        mvc.perform(get("/api/jugadores/" + campeon)).andExpect(jsonPath("$.clasificatorioGratis").value(false));

        // un solo pase al Cónclave por Clasificatorio, que no cuenta como pase al Nacional
        accion(primero, "/terminar").andExpect(status().isOk());
        Number ganador = ordenDe(primero).getFirst();
        pedir(admin, post("/api/admin/eventos/" + primero + "/pases")).andExpect(status().isOk())
                .andExpect(jsonPath("$.destino").value("CONCLAVE"));
        mvc.perform(get("/api/clasificados?destino=CONCLAVE")).andExpect(jsonPath("$[*].jugadorId", contains(ganador)));
        mvc.perform(get("/api/clasificados")).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/jugadores/" + ganador)).andExpect(jsonPath("$.pasesConclave", contains("Puesto 1 en Clasificatorio 1")));

        // cascada: el que ya está en el Cónclave no ocupa el lugar del segundo Clasificatorio
        jugar(segundo);
        accion(segundo, "/terminar").andExpect(status().isOk());
        Number siguiente = ordenDe(segundo).stream().filter(j -> !j.equals(ganador)).findFirst().orElseThrow();
        pedir(admin, post("/api/admin/eventos/" + segundo + "/pases")).andExpect(status().isOk())
                .andExpect(jsonPath("$.propuestos[*].jugadorId", contains(siguiente)));

        // el admin suma pases de más al Cónclave, pero no inscripciones gratis
        String extra = "{\"eventoId\":%d,\"cantidad\":1,\"destino\":\"%s\"}";
        pedir(admin, post("/api/admin/pases/extra").content(extra.formatted(primero, "CLASIFICATORIO"))).andExpect(status().isBadRequest());
        pedir(admin, post("/api/admin/pases/extra").content(extra.formatted(primero, "CONCLAVE"))).andExpect(status().isOk());
        mvc.perform(get("/api/clasificados?destino=CONCLAVE")).andExpect(jsonPath("$", hasSize(3)));
        assertThat(especial("CONCLAVE", "Cónclave 2027")).isPositive();
    }

    @Test
    void elNacionalDaPaseAlSiguienteYAlCerrarLaTemporadaElCampeonJuegaGratisLosRegionales() throws Exception {
        long nacional = especialJugado("NACIONAL", "Nacional 2027", List.of("Ana", "Beto", "Caro", "Dani"));
        accion(nacional, "/terminar").andExpect(status().isOk());
        List<Number> orden = JsonPath.read(rondas(nacional).andReturn().getResponse().getContentAsString(), "$.jugadores[*].jugadorId");

        // campeón y subcampeón: la propuesta es para el Nacional 2028 y no cuenta para la lista de 2027
        pedir(admin, get("/api/admin/pases/para-confirmar")).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].cupos").value(2)).andExpect(jsonPath("$[0].temporada").value(2028))
                .andExpect(jsonPath("$[0].propuestos[*].posicion", contains(1, 2)));
        pedir(admin, post("/api/admin/eventos/" + nacional + "/pases")).andExpect(status().isOk());
        assertThat(jdbc.queryForList("select temporada from pase_nacional where evento_id = ?", Integer.class, nacional))
                .containsExactly(2028, 2028);
        mvc.perform(get("/api/clasificados")).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/clasificados?temporada=2028")).andExpect(jsonPath("$", hasSize(2)));
        mvc.perform(get("/api/jugadores/" + orden.get(0)))
                .andExpect(jsonPath("$.pasesNacional[0]").value("Campeón de Nacional 2027: pase directo e inscripción gratis a los Regionales de 2028"))
                .andExpect(jsonPath("$.nacional.posicion").value(1));

        // el admin cierra la temporada: abre la 2028
        pedir(dealers, post("/api/admin/temporadas/cerrar")).andExpect(status().isForbidden());
        pedir(admin, post("/api/admin/temporadas/cerrar")).andExpect(status().isOk()).andExpect(jsonPath("$.anio").value(2028));
        mvc.perform(get("/api/temporadas")).andExpect(jsonPath("$[*].anio", contains(2028, 2027)))
                .andExpect(jsonPath("$[*].abierta", contains(true, false)));
        mvc.perform(get("/api/clasificados")).andExpect(jsonPath("$", hasSize(2)));

        // en un Regional de la 2028 la tienda ve que el campeón no paga
        long regional = dato(pedir(admin, post("/api/admin/eventos").content(
                "{\"tiendaId\":%d,\"tipo\":\"REGIONAL\",\"nombre\":\"Regional Norte\",\"inicio\":\"%s\",\"cupo\":32}"
                        .formatted(dealersId, MANANA))).andExpect(status().isCreated()), "$.id");
        pedir(dealers, post("/api/tienda/eventos/" + regional + "/inscripciones").content(quien(orden.get(0))));
        pedir(dealers, post("/api/tienda/eventos/" + regional + "/inscripciones").content(quien(orden.get(3))))
                .andExpect(jsonPath("$.anotados[*].gratis", contains("por el último Nacional", null)));
    }

    @Test
    void laOficialYLaQueDaPaseLasApruebaElAdminYLaOficialTieneOchoFechas() throws Exception {
        for (RolTienda rol : List.of(RolTienda.ORGANIZADOR, RolTienda.JUEZ)) {
            String usuario = rol.name().toLowerCase();
            jugador(usuario);
            carga.sumarAlEquipo(jdbc.queryForObject("select id from usuario where username = ?", Long.class, usuario), dealersId, rol);
        }
        long liga = dato(pedir(dealers, post("/api/tienda/ligas").content("{\"nombre\":\"Oficial 2027\",\"oficial\":true}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.estado").value("PENDIENTE")), "$.id");
        long tienda = jdbc.queryForObject("select tienda_id from liga where id = ?", Long.class, liga);
        // pendiente: no se ve en público
        mvc.perform(get("/api/ligas/" + liga)).andExpect(status().isNotFound());
        mvc.perform(get("/api/tiendas/" + tienda + "/ligas")).andExpect(jsonPath("$", hasSize(0)));
        pedir(dealers, post("/api/admin/ligas/" + liga + "/aprobar")).andExpect(status().isForbidden());
        pedir(admin, get("/api/admin/ligas/pendientes")).andExpect(jsonPath("$[0].nombre").value("Oficial 2027")).andExpect(jsonPath("$[0].usuario").isNotEmpty());

        // rechazada: vuelve con el motivo; corregida, se vuelve a mandar
        pedir(admin, post("/api/admin/ligas/" + liga + "/rechazar").content("{\"motivo\":\"Faltan los premios\"}"))
                .andExpect(jsonPath("$.estado").value("RECHAZADO")).andExpect(jsonPath("$.motivoRechazo").value("Faltan los premios"));
        Mail rechazo = buzon.esperar(); // B27: al organizador; el juez no arma ligas y el dueño de prueba no tiene mail
        assertThat(rechazo.para()).isEqualTo("organizador@mail.com");
        assertThat(rechazo.texto()).contains("Oficial 2027", "Faltan los premios", "/admin/tienda/ligas");
        pedir(dealers, get("/api/tienda/ligas")).andExpect(jsonPath("$[0].motivoRechazo").value("Faltan los premios"));
        pedir(dealers, put("/api/tienda/ligas/" + liga).content("{\"nombre\":\"Oficial 2027\",\"oficial\":true}"))
                .andExpect(jsonPath("$.estado").value("PENDIENTE")).andExpect(jsonPath("$.motivoRechazo").doesNotExist());
        pedir(admin, post("/api/admin/ligas/" + liga + "/aprobar")).andExpect(jsonPath("$.estado").value("APROBADO"));
        assertThat(buzon.esperar().texto()).contains("está aprobada", "/ligas/" + liga);
        assertThat(buzon.recibir(Duration.ofMillis(300))).isNull();
        pedir(admin, post("/api/admin/ligas/" + liga + "/aprobar")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/ligas/" + liga)).andExpect(status().isOk());

        // ocho fechas, ni una más
        long novena = 0;
        for (int semana = 1; semana <= 9; semana++) {
            if (semana > 1) {
            }
            long evento = dato(pedir(dealers, post("/api/tienda/torneos")
                    .content("{\"semana\":%d,\"inicio\":\"%s\",\"cupo\":8}".formatted(semana, MANANA))).andExpect(status().isCreated()), "$.id");
            pedir(dealers, post("/api/tienda/ligas/" + liga + "/fechas/" + evento))
                    .andExpect(semana <= 8 ? status().isOk() : status().isBadRequest());
            novena = evento;
        }

        // la de tienda con pase también pasa por el admin; sin pase, arranca sola
        pedir(dealers, post("/api/tienda/ligas").content("{\"nombre\":\"Con pase\",\"paseNacional\":true}"))
                .andExpect(jsonPath("$.estado").value("PENDIENTE"));
        long suelta = dato(pedir(dealers, post("/api/tienda/ligas").content("{\"nombre\":\"Suelta\"}"))
                .andExpect(jsonPath("$.estado").value("APROBADO")), "$.id");
        pedir(dealers, put("/api/tienda/ligas/" + suelta).content("{\"nombre\":\"Suelta\",\"paseNacional\":true}"))
                .andExpect(jsonPath("$.estado").value("PENDIENTE"));

        // sin ninguna fecha jugada no se cierra
        long deTienda = dato(pedir(dealers, post("/api/tienda/ligas").content("{\"nombre\":\"De tienda\"}")), "$.id");
        pedir(dealers, post("/api/tienda/ligas/" + deTienda + "/fechas/" + novena)).andExpect(status().isOk());
        pedir(dealers, post("/api/tienda/ligas/" + deTienda + "/cerrar")).andExpect(status().isBadRequest());
    }

    @Test
    void laLigaSeCreaConSusFechasYSeCorrenSeSacanYSeAbrenDeAUna() throws Exception {
        java.time.LocalDate dia = java.time.LocalDate.now().plusDays(10);
        String cuerpo = "{\"nombre\":\"Verano\",\"formato\":\"Sellado\",\"cupo\":20,\"pideLista\":true,\"descripcion\":\" Arriba \","
                + "\"propias\":[\"Si faltás, -1\"],\"premios\":[{\"desde\":1,\"descripcion\":\"Caja\"},{\"desde\":2,\"hasta\":4,\"descripcion\":\"Sobres\"}]%s}";
        String dias = ",\"fechas\":[\"%sT19:00\",\"%sT19:00\",\"%sT19:00\"]";
        pedir(dealers, post("/api/tienda/ligas").content(cuerpo.formatted(dias.formatted(dia, dia, dia)))).andExpect(status().isBadRequest());
        pedir(dealers, post("/api/tienda/ligas").content(cuerpo.formatted(",\"formato\":\"Otro\""))).andExpect(status().isBadRequest());
        String creada = pedir(dealers, post("/api/tienda/ligas").content(cuerpo.formatted(dias.formatted(dia, dia.plusDays(7), dia.plusDays(14)))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.descripcion").value("Arriba"))
                .andExpect(jsonPath("$.pideLista").value(false)) // en Sellado no hay lista que pedir
                .andExpect(jsonPath("$.propias[0]").value("Si faltás, -1")).andExpect(jsonPath("$.premios[1].hasta").value(4))
                .andExpect(jsonPath("$.fechas[*].nombre", contains("Verano, fecha 1", "Verano, fecha 2", "Verano, fecha 3")))
                .andExpect(jsonPath("$.fechas[0].publicado").value(false)).andExpect(jsonPath("$.fechas[0].cupo").value(20))
                .andReturn().getResponse().getContentAsString();
        String base = "/api/tienda/ligas/" + JsonPath.<Number>read(creada, "$.id");
        List<Number> fechas = JsonPath.read(creada, "$.fechas[*].id");

        // la primera pasa al final: se renumeran
        String fecha = base + "/fechas/" + fechas.get(0);
        String cuando = "{\"inicio\":\"%sT20:00\"}";
        pedir(dealers, put(fecha).content(cuando.formatted(dia.plusDays(7)))).andExpect(status().isBadRequest());
        pedir(antigua, put(fecha).content(cuando.formatted(dia.plusDays(21)))).andExpect(status().isForbidden());
        pedir(dealers, put(fecha).content(cuando.formatted(dia.plusDays(21)))).andExpect(status().isOk())
                .andExpect(jsonPath("$.fechas[2].id").value(fechas.get(0))).andExpect(jsonPath("$.fechas[2].nombre").value("Verano, fecha 3"));
        pedir(dealers, post(fecha + "/abrir")).andExpect(jsonPath("$.fechas[2].publicado").value(true));
        pedir(dealers, post("/api/tienda/eventos/" + fechas.get(0) + "/inscripciones").content(quien("Ana"))).andExpect(status().isOk());
        pedir(dealers, delete(fecha)).andExpect(status().isBadRequest());
        pedir(dealers, delete(base + "/fechas/" + fechas.get(1))).andExpect(jsonPath("$.fechas", hasSize(2)))
                .andExpect(jsonPath("$.fechas[1].nombre").value("Verano, fecha 2"));
        pedir(dealers, post(base + "/fechas").content(cuando.formatted(dia.plusDays(28)))).andExpect(jsonPath("$.fechas", hasSize(3)));

        // lo que cambia en la liga pasa a las fechas que faltan; con el nombre nuevo
        pedir(dealers, put(base).content("{\"nombre\":\"Otoño\",\"cupo\":30,\"premios\":[]}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.fechas[*].cupo", contains(30, 30, 30))).andExpect(jsonPath("$.premios", hasSize(0)))
                .andExpect(jsonPath("$.fechas[0].nombre").value("Otoño, fecha 1"));

        // sin aprobar no se abre ninguna, y la tienda igual la ve
        String oficial = pedir(dealers, post("/api/tienda/ligas").content("{\"nombre\":\"Con pase\",\"paseNacional\":true"
                + dias.formatted(dia, dia.plusDays(7), dia.plusDays(14)) + "}")).andReturn().getResponse().getContentAsString();
        String suBase = "/api/tienda/ligas/" + JsonPath.<Number>read(oficial, "$.id");
        pedir(dealers, post(suBase + "/fechas/" + JsonPath.<Number>read(oficial, "$.fechas[0].id") + "/abrir")).andExpect(status().isBadRequest());
        pedir(dealers, get(suBase)).andExpect(status().isOk()).andExpect(jsonPath("$.liga.fechas", hasSize(3)));
        pedir(antigua, get(suBase)).andExpect(status().isForbidden());
    }

    @Test
    void conImparesHayByeYCuentaComoVictoria() throws Exception {
        long evento = eventoEmpezado("null", "Ana", "Beto", "Caro");
        accion(evento, "/rondas/generar").andExpect(jsonPath("$.borrador.mesas", hasSize(2)))
                .andExpect(jsonPath("$.borrador.mesas[1].b").doesNotExist())
                .andExpect(jsonPath("$.borrador.mesas[1].mesa").doesNotExist());
        accion(evento, "/rondas/publicar").andExpect(jsonPath("$.rondas[0].mesas[1].enJuego").value(false));
        String bye = JsonPath.read(rondas(evento).andReturn().getResponse().getContentAsString(), "$.rondas[0].mesas[1].a.nombre");
        rondas(evento).andExpect(jsonPath("$.jugadores[0].puntos").value(0)); // cuenta cuando cierra la ronda
        // tres jugadores: 3 rondas sin repetir y cada uno con un bye
        resolver(evento);
        rondas(evento).andExpect(jsonPath("$.jugadores[?(@.nombre == '" + bye + "')].puntos").value(3));
        for (int r = 2; r <= 3; r++) {
            accion(evento, "/rondas/generar").andExpect(jsonPath("$.borrador.repetidas", hasSize(0)));
            accion(evento, "/rondas/publicar");
            resolver(evento);
        }
        assertThat(jdbc.queryForObject("select count(distinct jugador_a_id) from partido where evento_id = ? and jugador_b_id is null",
                Long.class, evento)).isEqualTo(3);
        // sin top: termina con el suizo
        rondas(evento).andExpect(jsonPath("$.siguiente").value("TERMINAR"));
    }

    @Test
    void elJuezIntercambiaODescartaElBorradorYAvisaLosRepetidos() throws Exception {
        long evento = eventoEmpezado("null", "Ana", "Beto", "Caro", "Dani");
        String json = accion(evento, "/rondas/generar").andReturn().getResponse().getContentAsString();
        Number a = JsonPath.read(json, "$.borrador.mesas[0].a.id");
        Number b = JsonPath.read(json, "$.borrador.mesas[0].b.id");
        Number c = JsonPath.read(json, "$.borrador.mesas[1].a.id");
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/rondas/borrador/intercambio")
                .content("{\"jugadorA\":%s,\"jugadorB\":%s}".formatted(b, c)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.borrador.mesas[0].a.id").value(a))
                .andExpect(jsonPath("$.borrador.mesas[0].b.id").value(c))
                .andExpect(jsonPath("$.borrador.mesas[1].a.id").value(b));
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/rondas/borrador/intercambio")
                .content("{\"jugadorA\":%s,\"jugadorB\":%s}".formatted(a, c)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("misma mesa")));
        accion(evento, "/rondas/publicar");
        resolver(evento);

        // ronda 2: si el juez fuerza la misma mesa de la ronda 1, avisa
        String r2 = accion(evento, "/rondas/generar").andReturn().getResponse().getContentAsString();
        Number x = JsonPath.read(r2, "$.borrador.mesas[0].a.id");
        Number rivalDeX = x.equals(a) ? c : x.equals(c) ? a : x.equals(b) ? JsonPath.read(json, "$.borrador.mesas[1].b.id") : b;
        Number otro = JsonPath.read(r2, "$.borrador.mesas[0].b.id");
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/rondas/borrador/intercambio")
                .content("{\"jugadorA\":%s,\"jugadorB\":%s}".formatted(otro, rivalDeX)))
                .andExpect(jsonPath("$.borrador.repetidas", hasSize(2)));

        pedir(dealers, delete("/api/tienda/eventos/" + evento + "/rondas/borrador")).andExpect(status().isOk())
                .andExpect(jsonPath("$.siguiente").value("GENERAR")).andExpect(jsonPath("$.borrador").doesNotExist());
        accion(evento, "/rondas/generar").andExpect(jsonPath("$.borrador.repetidas", hasSize(0)));
    }

    @Test
    void elQueHaceDropNoSeEmparejaMasPeroSigueEnElStanding() throws Exception {
        long evento = eventoEmpezado("null", "Ana", "Beto", "Caro", "Dani");
        accion(evento, "/rondas/generar");
        String json = rondas(evento).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$.jugadores[?(@.nombre == 'Dani')].inscripcionId");
        Number inscripcion = ids.getFirst();
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/inscripciones/" + inscripcion + "/drop").content("{\"drop\":true}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("borrador")));
        accion(evento, "/rondas/publicar");
        resolver(evento);
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/inscripciones/" + inscripcion + "/drop").content("{\"drop\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jugadores[?(@.nombre == 'Dani')].dropEnRonda").value(1));
        accion(evento, "/rondas/generar").andExpect(jsonPath("$.borrador.mesas", hasSize(2)))
                .andExpect(jsonPath("$.borrador.mesas[1].b").doesNotExist())
                .andExpect(jsonPath("$.borrador.mesas[*].a.nombre", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("Dani"))))
                .andExpect(jsonPath("$.borrador.mesas[*].b.nombre", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("Dani"))))
                .andExpect(jsonPath("$.jugadores", hasSize(4)));
    }

    @Test
    void siQuedaUnoSoloElEventoSePuedeTerminar() throws Exception {
        long evento = eventoEmpezado("4", "Ana", "Beto", "Caro");
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar");
        resolver(evento);
        List<Number> ids = JsonPath.read(rondas(evento).andReturn().getResponse().getContentAsString(), "$.jugadores[*].inscripcionId");
        for (Number id : ids.subList(0, 2)) {
            pedir(dealers, put("/api/tienda/eventos/" + evento + "/inscripciones/" + id + "/drop").content("{\"drop\":true}"))
                    .andExpect(status().isOk());
        }
        rondas(evento).andExpect(jsonPath("$.siguiente").value("TERMINAR"))
                .andExpect(jsonPath("$.aviso").value(containsString("menos de 2 jugadores")));
        accion(evento, "/rondas/generar").andExpect(status().isBadRequest());
        accion(evento, "/terminar").andExpect(status().isOk());
    }

    @Test
    void cerrarLaLigaYArmarElRepechajeVariasVecesALaVezLoHaceUnaSola() throws Exception {
        long liga = dato(pedir(dealers, post("/api/tienda/ligas")
                .content("{\"nombre\":\"Liga con pase\",\"paseNacional\":true}")), "$.id");
        pedir(admin, post("/api/admin/ligas/" + liga + "/aprobar")).andExpect(status().isOk());
        long fecha = eventoEmpezado("null", "Ana", "Beto", "Caro", "Dani");
        pedir(dealers, post("/api/tienda/ligas/" + liga + "/fechas/" + fecha)).andExpect(status().isOk());
        jugarRondas(fecha);
        accion(fecha, "/terminar").andExpect(status().isOk());

        assertThat(aLaVez(admin, "/api/tienda/ligas/" + liga + "/cerrar", "")).containsExactlyInAnyOrder(200, 400, 400);
        assertThat(jdbc.queryForObject("select count(*) from pase_nacional", Long.class)).isOne();
        assertThat(jdbc.queryForObject("select count(*) from posicion_liga where liga_id = ?", Long.class, liga)).isEqualTo(4);
        assertThat(aLaVez(dealers, "/api/tienda/ligas/" + liga + "/repechaje", "{\"inicio\":\"" + MANANA + "\"}"))
                .containsExactlyInAnyOrder(200, 400, 400);
    }

    /** Tres pedidos iguales al mismo tiempo: los estados que devolvieron. */
    List<Integer> aLaVez(String token, String ruta, String cuerpo) throws Exception {
        try (var hilos = java.util.concurrent.Executors.newFixedThreadPool(3)) {
            java.util.concurrent.Callable<Integer> uno = () -> pedir(token, post(ruta).content(cuerpo)).andReturn().getResponse().getStatus();
            List<Integer> estados = new java.util.ArrayList<>();
            for (var f : hilos.invokeAll(List.of(uno, uno, uno))) {
                estados.add(f.get());
            }
            return estados;
        }
    }

    @Test
    void elTiempoSePausaYSePuedeTerminarSinJugarElCorte() throws Exception {
        long evento = eventoEmpezado("4", "Ana", "Beto", "Caro", "Dani");
        accion(evento, "/rondas/generar");
        // se arrepiente antes de publicar: vuelve a la lista de anotados
        pedir(dealers, delete("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isNoContent());
        pedir(dealers, get("/api/tienda/eventos/" + evento + "/inscripciones")).andExpect(jsonPath("$.abierta").value(true));
        accion(evento, "/empezar").andExpect(status().isOk());
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar");
        pedir(dealers, delete("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isBadRequest());

        accion(evento, "/rondas/reloj/pausa").andExpect(status().isBadRequest()); // todavía no arrancó
        accion(evento, "/rondas/reloj").andExpect(jsonPath("$.reloj.pausa").doesNotExist());
        accion(evento, "/rondas/reloj/pausa").andExpect(jsonPath("$.reloj.pausa").exists());
        jdbc.update("update evento set reloj_inicio = reloj_inicio - interval '15 minutes', reloj_pausa = reloj_pausa - interval '10 minutes' where id = ?", evento);
        pedir(dealers, delete("/api/tienda/eventos/" + evento + "/rondas/reloj/pausa")).andExpect(jsonPath("$.reloj.pausa").doesNotExist());
        // llevaba 5 minutos corriendo cuando se pausó: los 10 de la pausa no cuentan
        assertThat(jdbc.queryForObject("select extract(epoch from now() - reloj_inicio) from evento where id = ?", Double.class, evento)).isBetween(299.0, 330.0);

        resolver(evento);
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/terminar?sinCorte=true")).andExpect(status().isBadRequest()); // faltan rondas
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/rondas/cantidad").content("{\"rondas\":2}")).andExpect(status().isOk());
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar");
        resolver(evento);
        accion(evento, "/terminar").andExpect(status().isBadRequest());
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/terminar?sinCorte=true")).andExpect(jsonPath("$.siguiente").value("TERMINADA"));
        pedir(dealers, get("/api/tienda/eventos")).andExpect(jsonPath("$[0].jugaron").value(4)).andExpect(jsonPath("$[0].campeon").isNotEmpty());
        pedir(dealers, get("/api/tienda/eventos?terminados=true")).andExpect(jsonPath("$[*].id", contains((int) evento)));
        pedir(dealers, get("/api/tienda/eventos?terminados=false")).andExpect(jsonPath("$[*].id", not(hasItem((int) evento))));
    }

    @Test
    void elAdminVeEnQueRondaVaSuEventoYCambiaCuantasSeJuegan() throws Exception {
        long evento = especial("REGIONAL", "Regional Sur");
        for (String n : List.of("Ana", "Beto", "Caro", "Dani")) {
            pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien(n)));
        }
        pedir(admin, post("/api/tienda/eventos/" + evento + "/presentes")).andExpect(status().isOk());
        pedir(admin, post("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isOk());
        pedir(admin, get("/api/admin/eventos")).andExpect(jsonPath("$[0].ronda").doesNotExist());
        for (int r = 1; r <= 2; r++) {
            accion(evento, "/rondas/generar");
            accion(evento, "/rondas/publicar").andExpect(status().isOk());
            pedir(admin, get("/api/admin/eventos")).andExpect(jsonPath("$[0].ronda").value(String.valueOf(r)));
            resolver(evento);
        }
        pedir(admin, put("/api/tienda/eventos/" + evento + "/rondas/cantidad").content("{\"rondas\":5}")).andExpect(status().isOk());
        pedir(admin, get("/api/admin/eventos")).andExpect(jsonPath("$[0].rondasSuizas").value(5));
    }

    @Test
    void lasRondasSeAjustanYElCorteSeAchicaSiQuedanPocos() throws Exception {
        long evento = eventoEmpezado("8", "Ana", "Beto", "Caro", "Dani", "Eze", "Fede");
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/rondas/cantidad").content("{\"rondas\":1}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.evento.rondasSuizas").value(1));
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar");
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/rondas/cantidad").content("{\"rondas\":0}"))
                .andExpect(status().isBadRequest());
        resolver(evento);
        rondas(evento).andExpect(jsonPath("$.etiquetaSiguiente").value("Cuartos"))
                .andExpect(jsonPath("$.aviso").value("Quedaron 6 jugadores, así que se juega un top 6."));

        // en el corte no puede haber empate; los dos primeros pasan directo
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar").andExpect(jsonPath("$.rondas[-1:].mesas[?(@.b == null)]", hasSize(2)))
                // en el orden de las llaves: 1.º, 4.º con 5.º, 2.º, 3.º con 6.º
                .andExpect(jsonPath("$.rondas[1].mesas[0].b").doesNotExist()).andExpect(jsonPath("$.rondas[1].mesas[1].b").exists())
                .andExpect(jsonPath("$.rondas[1].mesas[2].b").doesNotExist()).andExpect(jsonPath("$.rondas[1].mesas[3].b").exists());
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/rondas/cantidad").content("{\"rondas\":2}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("top cut ya empezó")));
        jdbc.update("update partido set en_juego = false, ganador_id = null where evento_id = ? and en_juego", evento);
        rondas(evento).andExpect(jsonPath("$.siguiente").value("ESPERANDO_RESULTADOS"))
                .andExpect(jsonPath("$.aviso").value(containsString("no puede haber empates")));
    }

    @Test
    void enElTopElEmpateEmpiezaDeCeroYSiAlguienDejaPasaElRival() throws Exception {
        long evento = eventoEmpezado("4", "Ana", "Beto", "Caro", "Dani");
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/rondas/cantidad").content("{\"rondas\":1}")).andExpect(status().isOk());
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar");
        resolver(evento);
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar");
        List<Map<String, Object>> semis = jdbc.queryForList(
                "select id, jugador_a_id, jugador_b_id from partido where evento_id = ? and en_juego order by mesa", evento);

        // empate: el juez la hace empezar de cero
        long empate = ((Number) semis.get(0).get("id")).longValue();
        jdbc.update("update partido set marcador_a = 1, marcador_b = 1, vidas_a = 3, vidas_b = 7 where id = ?", empate);
        pedir(dealers, delete("/api/tienda/eventos/" + evento + "/partidos/" + empate + "/resultado")).andExpect(status().isOk());
        assertThat(jdbc.queryForMap("select marcador_a, marcador_b, vidas_a, vidas_b, en_juego from partido where id = ?", empate))
                .containsEntry("marcador_a", 0).containsEntry("marcador_b", 0)
                .containsEntry("vidas_a", 20).containsEntry("vidas_b", 20).containsEntry("en_juego", true);

        // el juez marca el drop de uno en medio de la otra semi: gana el rival
        long otra = ((Number) semis.get(1).get("id")).longValue();
        Number seVa = (Number) semis.get(1).get("jugador_a_id");
        Long inscripcion = jdbc.queryForObject("select id from inscripcion where evento_id = ? and jugador_id = ?", Long.class, evento, seVa);
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/inscripciones/" + inscripcion + "/drop").content("{\"drop\":true}"))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForMap("select en_juego, ganador_id from partido where id = ?", otra))
                .containsEntry("en_juego", false).containsEntry("ganador_id", semis.get(1).get("jugador_b_id"));
    }

    @Test
    void lasSancionesCambianLaMesaYAlSacarlasVuelveAtras() throws Exception {
        long evento = eventoEmpezado("null", "Ana", "Beto", "Caro", "Dani");
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar");
        Map<String, Object> mesa = jdbc.queryForMap(
                "select p.id, p.jugador_a_id a, p.jugador_b_id b from partido p where p.evento_id = ? order by p.mesa limit 1", evento);
        long partido = ((Number) mesa.get("id")).longValue();
        Long a = ((Number) mesa.get("a")).longValue();
        Long b = ((Number) mesa.get("b")).longValue();
        Long inscA = jdbc.queryForObject("select id from inscripcion where evento_id = ? and jugador_id = ?", Long.class, evento, a);
        String sancion = "{\"inscripcionId\":%d,\"tipo\":\"%s\",\"motivo\":\"Lenguaje\"}";
        String base = "/api/tienda/eventos/" + evento + "/sanciones";

        // advertencia: no cambia nada
        pedir(dealers, post(base).content(sancion.formatted(inscA, "ADVERTENCIA"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.sanciones[0].texto").value("Advertencia")).andExpect(jsonPath("$.sanciones[0].ronda").value(1));
        assertThat(jdbc.queryForObject("select en_juego from partido where id = ?", Boolean.class, partido)).isTrue();

        // pierde la partida con la mesa ya reportada (ganaba A): gana B; al sacarla vuelve a ganar A
        jdbc.update("update partido set en_juego = false, ganador_id = ?, games_ganador = 1, games_perdedor = 0 where id = ?", a, partido);
        long pierde = dato(pedir(dealers, post(base).content(sancion.formatted(inscA, "PIERDE_PARTIDA"))).andExpect(status().isOk()), "$.sanciones[1].id");
        assertThat(jdbc.queryForObject("select ganador_id from partido where id = ?", Long.class, partido)).isEqualTo(b);
        pedir(dealers, delete(base + "/" + pierde)).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select ganador_id from partido where id = ?", Long.class, partido)).isEqualTo(a);

        // descalificación: pierde la mesa y hace drop; al sacarla vuelve a jugar
        long dq = dato(pedir(dealers, post(base).content(sancion.formatted(inscA, "DESCALIFICACION"))).andExpect(status().isOk()), "$.sanciones[1].id");
        assertThat(jdbc.queryForObject("select drop_en_ronda from inscripcion where id = ?", Integer.class, inscA)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select ganador_id from partido where id = ?", Long.class, partido)).isEqualTo(b);
        pedir(dealers, post(base).content(sancion.formatted(inscA, "DESCALIFICACION"))).andExpect(status().isBadRequest());
        mvc.perform(get("/api/eventos/" + evento)).andExpect(jsonPath("$.standing[?(@.jugador.id == %d)].descalificado".formatted(a)).value(true));

        // con la ronda siguiente armada ya no se saca
        resolver(evento);
        accion(evento, "/rondas/generar");
        accion(evento, "/rondas/publicar");
        pedir(dealers, delete(base + "/" + dq)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("ya no se puede sacar")));
        pedir(dealers, post(base).content("{\"inscripcionId\":%d,\"tipo\":\"ADVERTENCIA\",\"motivo\":\" \"}".formatted(inscA)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void permisosYEstados() throws Exception {
        long evento = eventoEmpezado("null", "Ana", "Beto");
        pedir(antigua, get("/api/tienda/eventos/" + evento + "/rondas")).andExpect(status().isForbidden());
        pedir(antigua, post("/api/tienda/eventos/" + evento + "/rondas/generar")).andExpect(status().isForbidden());
        mvc.perform(post("/api/tienda/eventos/" + evento + "/rondas/generar")).andExpect(status().isUnauthorized());
        accion(evento, "/rondas/publicar").andExpect(status().isBadRequest());

        // un evento que todavía no empezó
        Number otra = JsonPath.read(pedir(dealers, post("/api/tienda/torneos")
                        .content("{\"semana\":2,\"inicio\":\"%s\",\"cupo\":8,\"topCut\":16}".formatted(MANANA)))
                .andReturn().getResponse().getContentAsString(), "$.id");
        accion(otra.longValue(), "/rondas/generar").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("todavía no empezó")));
        rondas(otra.longValue()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("todavía no empezó")));
        pedir(dealers, post("/api/tienda/torneos").content("{\"semana\":2,\"inicio\":\"%s\",\"cupo\":8,\"topCut\":1}".formatted(MANANA)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errores.topCut").exists());
    }
}

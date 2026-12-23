package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.mail.BuzonDePrueba;
import com.lairen.torneo.mail.Mail;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/**
 * S5: la tienda crea su evento con cupo, la gente se anota (o la agrega la tienda), la lista de espera
 * sube sola con mail, se marcan presentes y al empezar se cierra la inscripción.
 */
class InscripcionTest extends PruebaDeIntegracion {

    String dealers, antigua;

    @BeforeEach
    void setUp() throws Exception {
        dealers = crearTienda("dealers", carga.tienda(ReglaEnum.DEALERS));
        antigua = crearTienda("antigua", carga.tienda(ReglaEnum.ANTIGUA));
    }

    // ------------------------------------------------------------------ ayudas

    /** Una cuenta de jugador confirmada; devuelve su token. */
    long crearEvento(String tienda, int cupo) throws Exception {
        Number id = JsonPath.read(pedir(tienda, post("/api/tienda/torneos")
                        .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":%d}".formatted(MANANA, cupo)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    ResultActions anotarme(String jugador, long evento) throws Exception {
        return pedir(jugador, post("/api/eventos/" + evento + "/inscripcion"));
    }

    ResultActions lista(String tienda, long evento) throws Exception {
        return pedir(tienda, get("/api/tienda/eventos/" + evento + "/inscripciones"));
    }

    long inscripcionDe(String tienda, long evento, String nombre) throws Exception {
        String json = lista(tienda, evento).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$..[?(@.nombre == '" + nombre + "')].id");
        return ids.getFirst().longValue();
    }

    // ------------------------------------------------------------------ tests

    @Test
    void laTiendaCreaSuTorneo() throws Exception {
        pedir(dealers, post("/api/tienda/torneos").content("{\"inicio\":\"%s\"}".formatted(MANANA)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errores.cupo").value("poné cuántos lugares hay"));
        pedir(dealers, post("/api/tienda/torneos").content("{\"inicio\":\"2020-01-01T19:00:00\",\"cupo\":8}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("de hoy en adelante")));

        long evento = crearEvento(dealers, 8);
        pedir(dealers, get("/api/tienda/eventos")).andExpect(jsonPath("$[0].estado").value("PROXIMA"))
                .andExpect(jsonPath("$[0].cupo").value(8)).andExpect(jsonPath("$[0].dia").value(MANANA.substring(0, 10)));

        // otra tienda no puede tocarla
        lista(antigua, evento).andExpect(status().isForbidden());
        pedir(antigua, patch("/api/tienda/eventos/" + evento).content("{\"inicio\":\"%s\",\"cupo\":9}".formatted(MANANA)))
                .andExpect(status().isForbidden());
        // y aparece en las públicas
        mvc.perform(get("/api/eventos").param("estado", "PROXIMA")).andExpect(jsonPath("$[0].id").value(evento))
                .andExpect(jsonPath("$[0].cupo").value(8));
    }

    @Test
    void conElCupoLlenoQuedaEnEsperaYAlBajarseAlguienSubeElPrimeroConMail() throws Exception {
        long evento = crearEvento(dealers, 2);
        String ana = jugador("ana"), beto = jugador("beto"), caro = jugador("caro"), dani = jugador("dani");

        anotarme(ana, evento).andExpect(status().isCreated()).andExpect(jsonPath("$.lugarEspera").doesNotExist());
        anotarme(ana, evento).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value("Ya estás anotado en este evento."));
        anotarme(beto, evento).andExpect(status().isCreated());
        anotarme(caro, evento).andExpect(status().isCreated()).andExpect(jsonPath("$.lugarEspera").value(1));
        anotarme(dani, evento).andExpect(status().isCreated()).andExpect(jsonPath("$.lugarEspera").value(2));

        mvc.perform(get("/api/eventos/" + evento + "/inscriptos")).andExpect(status().isOk())
                .andExpect(jsonPath("$.cupo").value(2)).andExpect(jsonPath("$.abierta").value(true))
                .andExpect(jsonPath("$.anotados[*].nombre").value(org.hamcrest.Matchers.contains("ana Pérez", "beto Pérez")))
                .andExpect(jsonPath("$.espera[*].nombre").value(org.hamcrest.Matchers.contains("caro Pérez", "dani Pérez")));
        // el listado público cuenta solo a los que tienen lugar
        mvc.perform(get("/api/eventos?estado=PROXIMA")).andExpect(jsonPath("$[?(@.id == " + evento + ")].anotados").value(2))
                .andExpect(jsonPath("$[?(@.id == " + evento + ")].espera").value(2));
        pedir(dani, get("/api/cuenta/inscripciones")).andExpect(jsonPath("$[0].evento.id").value(evento))
                .andExpect(jsonPath("$[0].lugarEspera").value(2));

        // alguien en espera se baja: no sube nadie ni hay mail
        pedir(dani, delete("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isNoContent());
        assertThat(buzon.recibir(Duration.ofMillis(300))).isNull();
        pedir(dani, delete("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isBadRequest());

        // se baja uno con lugar: sube caro y le llega el mail
        pedir(ana, delete("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isNoContent());
        Mail mail = buzon.esperar();
        assertThat(mail.para()).isEqualTo("caro@mail.com");
        assertThat(mail.asunto()).contains("Se liberó un lugar");
        assertThat(mail.texto()).contains("/eventos/" + evento);
        pedir(caro, get("/api/cuenta/inscripciones")).andExpect(jsonPath("$[0].lugarEspera").doesNotExist());
        mvc.perform(get("/api/eventos/" + evento + "/inscriptos")).andExpect(jsonPath("$.anotados", hasSize(2)))
                .andExpect(jsonPath("$.espera", hasSize(0)));
    }

    @Test
    void siCambiaLaFechaLesAvisaALosAnotadosYALaEspera() throws Exception {
        long evento = crearEvento(dealers, 2);
        anotarme(jugador("ana"), evento).andExpect(status().isCreated());
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Sin.Cuenta")))
                .andExpect(status().isOk());
        anotarme(jugador("beto"), evento).andExpect(jsonPath("$.lugarEspera").value(1));
        buzon.vaciar();

        // cambiar otra cosa no manda nada
        String cambio = "{\"inicio\":\"%s\",\"cupo\":2,\"formato\":\"Draft\"}";
        pedir(dealers, patch("/api/tienda/eventos/" + evento).content(cambio.formatted(MANANA))).andExpect(status().isOk());
        assertThat(buzon.recibir(Duration.ofMillis(300))).isNull();

        pedir(dealers, patch("/api/tienda/eventos/" + evento).content(cambio.formatted("2099-03-07T18:30:00"))).andExpect(status().isOk());
        List<Mail> avisos = List.of(buzon.esperar(), buzon.esperar(), buzon.esperar());
        assertThat(avisos).extracting(Mail::para).containsExactlyInAnyOrder("ana@mail.com", "beto@mail.com", "sin.cuenta@mail.com");
        assertThat(avisos).allSatisfy(m -> assertThat(m.texto()).contains("sábado 7/3 a las 18:30", "/eventos/" + evento));
        assertThat(buzon.recibir(Duration.ofMillis(300))).isNull();
    }

    @Test
    void laTiendaAgregaJugadoresSinCuentaYSubirElCupoHaceSubirLaEspera() throws Exception {
        long evento = crearEvento(dealers, 2);
        jugador("lucas");

        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Lucas")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.anotados[0].nombre").value("lucas Pérez"))
                .andExpect(jsonPath("$.anotados[0].conCuenta").value(false));
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Lucas")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value("lucas Pérez ya está en la lista."));
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Nico.Nuevo")))
                .andExpect(jsonPath("$.anotados[1].nombre").value("Nico.Nuevo"));
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Otro.Mas")))
                .andExpect(jsonPath("$.espera[0].nombre").value("Otro.Mas")).andExpect(jsonPath("$.espera[0].lugarEspera").value(1));
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content("{}"))
                .andExpect(status().isBadRequest());

        // bajar el cupo por debajo de los anotados no se puede; subirlo hace subir la espera
        pedir(dealers, patch("/api/tienda/eventos/" + evento).content("{\"inicio\":\"%s\",\"cupo\":2}".formatted(MANANA)))
                .andExpect(status().isOk());
        long otro = inscripcionDe(dealers, evento, "Otro.Mas");
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/inscripciones/" + otro + "/presente").content("{\"presente\":true}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("lista de espera")));
        pedir(dealers, patch("/api/tienda/eventos/" + evento).content("{\"inicio\":\"%s\",\"cupo\":3}".formatted(MANANA)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.cupo").value(3));
        lista(dealers, evento).andExpect(jsonPath("$.anotados", hasSize(3))).andExpect(jsonPath("$.espera", hasSize(0)));
        pedir(dealers, patch("/api/tienda/eventos/" + evento).content("{\"inicio\":\"%s\",\"cupo\":2}".formatted(MANANA)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("Ya hay 3 anotados")));

        // la tienda saca a alguien
        long nico = inscripcionDe(dealers, evento, "Nico.Nuevo");
        pedir(dealers, delete("/api/tienda/eventos/" + evento + "/inscripciones/" + nico)).andExpect(status().isOk())
                .andExpect(jsonPath("$.anotados", hasSize(2)));
        pedir(antigua, delete("/api/tienda/eventos/" + evento + "/inscripciones/" + otro)).andExpect(status().isForbidden());
    }

    @Test
    void aQuienSumaLaTiendaPorMailTerminaSuCuentaConElLink() throws Exception {
        long evento = crearEvento(dealers, 4);
        String base = "/api/tienda/eventos/" + evento;
        pedir(dealers, post(base + "/cuenta").content("{\"email\":\"zoe@mail.com\"}")).andExpect(jsonPath("$.username").doesNotExist());
        pedir(dealers, post(base + "/inscripciones").content(quien("zoe"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.anotados[0].nombre").value("zoe"));
        Mail mail = buzon.esperar();
        assertThat(mail.para()).isEqualTo("zoe@mail.com");
        assertThat(mail.texto()).contains("/cuenta/terminar?codigo=", "7 días");
        String codigo = BuzonDePrueba.codigoDe(mail);
        pedir(dealers, post(base + "/cuenta").content("{\"email\":\"ZOE@mail.com\"}")).andExpect(jsonPath("$.username").value("zoe"));
        login("zoe", CLAVE).andExpect(status().isUnauthorized());
        // otro mail con ese usuario no entra
        pedir(dealers, post(base + "/inscripciones").content("{\"email\":\"otra@mail.com\",\"username\":\"Zoe\"}")).andExpect(status().isBadRequest());

        pedir(null, post("/api/cuenta/terminar/ver").content("{\"codigo\":\"" + codigo + "\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("zoe@mail.com")).andExpect(jsonPath("$.username").value("zoe"))
                .andExpect(jsonPath("$.tienda").isNotEmpty());
        String terminar = "{\"codigo\":\"%s\",\"password\":\"%s\",\"provincia\":\"CABA\"}".formatted(codigo, CLAVE);
        pedir(null, post("/api/cuenta/terminar").content(terminar)).andExpect(status().isOk());
        pedir(null, post("/api/cuenta/terminar").content(terminar)).andExpect(status().isBadRequest()); // sirve una vez
        pedir(token("zoe", CLAVE), get("/api/cuenta/inscripciones")).andExpect(jsonPath("$[0].evento.id").value(evento));
    }

    @Test
    void unEventoSinPublicarSoloLoVeLaTienda() throws Exception {
        long evento = ((Number) com.jayway.jsonpath.JsonPath.read(pedir(dealers, post("/api/tienda/torneos").content(
                "{\"inicio\":\"%s\",\"cupo\":8,\"topCut\":6,\"publicado\":false}".formatted(MANANA))).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.id")).longValue();
        String ana = jugador("ana");
        pedir(null, get("/api/eventos")).andExpect(jsonPath("$[?(@.id == " + evento + ")]").isEmpty());
        pedir(null, get("/api/eventos/" + evento)).andExpect(status().isNotFound());
        pedir(null, get("/api/eventos/" + evento + "/inscriptos")).andExpect(status().isNotFound());
        pedir(ana, post("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isNotFound());
        pedir(dealers, get("/api/tienda/eventos")).andExpect(jsonPath("$[0].id").value(evento)).andExpect(jsonPath("$[0].publicado").value(false))
                .andExpect(jsonPath("$[0].anotados").value(0));

        String editar = "{\"nombre\":\"Con nombre\",\"inicio\":\"%s\",\"cupo\":8,\"publicado\":%s}";
        pedir(dealers, patch("/api/tienda/eventos/" + evento).content(editar.formatted(MANANA, true))).andExpect(jsonPath("$.nombre").value("Con nombre"));
        // publicado no vuelve atrás: puede haber anotados
        pedir(dealers, patch("/api/tienda/eventos/" + evento).content(editar.formatted(MANANA, false))).andExpect(jsonPath("$.publicado").value(true));
        pedir(null, get("/api/eventos/" + evento)).andExpect(status().isOk());
    }

    @Test
    void presentesYEmpezarCierranLaInscripcion() throws Exception {
        long evento = crearEvento(dealers, 5);
        String ana = jugador("ana"), beto = jugador("beto");
        anotarme(ana, evento);
        anotarme(beto, evento);
        for (String mas : List.of("Caro", "Dani")) {
            pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien(mas))).andExpect(status().isOk());
        }
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("No.Vino")));

        pedir(dealers, post("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("4 jugadores presentes")));
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/presentes")).andExpect(jsonPath("$.presentes").value(5));
        long noVino = inscripcionDe(dealers, evento, "No.Vino");
        pedir(dealers, put("/api/tienda/eventos/" + evento + "/inscripciones/" + noVino + "/presente").content("{\"presente\":false}"))
                .andExpect(jsonPath("$.presentes").value(4));

        pedir(dealers, post("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("EN_CURSO"));
        lista(dealers, evento).andExpect(jsonPath("$.abierta").value(false));
        anotarme(jugador("eva"), evento).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("ya empezó")));
        pedir(ana, delete("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isBadRequest());
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/presentes")).andExpect(status().isBadRequest());
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/empezar")).andExpect(status().isBadRequest());
    }

    @Test
    void permisos() throws Exception {
        long evento = crearEvento(dealers, 4);
        String ana = jugador("ana");
        mvc.perform(post("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isUnauthorized());
        pedir(dealers, post("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isForbidden());
        pedir(ana, get("/api/tienda/eventos/" + evento + "/inscripciones")).andExpect(status().isForbidden());
        anotarme(ana, 999_999).andExpect(status().isNotFound());

        // un evento sin cupo no tiene inscripción
        long noJugada = carga.evento(carga.tienda(ReglaEnum.CITADEL), 1, EstadoEvento.TERMINADA).guardar();
        anotarme(ana, noJugada).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("En este evento no hay inscripción."));
    }

    @Test
    void dosQueSeAnotanALaVezEnElUltimoLugarNoQuedanLosDosAdentro() throws Exception {
        long evento = crearEvento(dealers, 2);
        anotarme(jugador("ana"), evento);
        List<String> tokens = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            tokens.add(jugador("jug" + i));
        }
        try (var hilos = Executors.newFixedThreadPool(tokens.size())) {
            List<Callable<Integer>> tareas = tokens.stream().<Callable<Integer>>map(t ->
                    () -> anotarme(t, evento).andReturn().getResponse().getStatus()).toList();
            for (Future<Integer> f : hilos.invokeAll(tareas)) {
                assertThat(f.get()).isEqualTo(201);
            }
        }
        assertThat(jdbc.queryForObject("select count(*) from inscripcion where evento_id = ? and not en_espera", Long.class, evento))
                .isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from inscripcion where evento_id = ? and en_espera", Long.class, evento))
                .isEqualTo(5);
    }

    @Test
    void cancelarElEventoAvisaYBorraLaListaPeroNoLasCuentas() throws Exception {
        long evento = crearEvento(dealers, 4);
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Solo.Aca")));
        String ana = jugador("ana");
        anotarme(ana, evento);
        buzon.vaciar();
        pedir(dealers, delete("/api/tienda/eventos/" + evento)).andExpect(status().isNoContent());
        List<Mail> avisos = List.of(buzon.esperar(), buzon.esperar());
        assertThat(avisos).extracting(Mail::para).containsExactlyInAnyOrder("ana@mail.com", "solo.aca@mail.com");
        assertThat(avisos).allMatch(m -> m.asunto().startsWith("Se canceló"));
        assertThat(jdbc.queryForObject("select count(*) from inscripcion", Long.class)).isZero();
        assertThat(jdbc.queryForList("select nombre from jugador", String.class)).containsExactlyInAnyOrder("ana Pérez", "Solo.Aca");
    }
}

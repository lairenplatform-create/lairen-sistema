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
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.mail.BuzonDePrueba;
import com.lairen.torneo.mail.Mail;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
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
 * S5: la tienda crea su fecha con cupo, la gente se anota (o la agrega la tienda), la lista de espera
 * sube sola con mail, se marcan presentes y al empezar se cierra la inscripción.
 */
@SpringBootTest(properties = {
        "seguridad.admins[0].usuario=admin",
        "seguridad.admins[0].clave=clave-del-admin-123",
        "seguridad.admins[1].usuario=",
        "seguridad.admins[1].clave=",
        "seguridad.limites.mails-por-ip.cantidad=1000",
        "seguridad.limites.mails-por-email.cantidad=1000",
        "seguridad.limites.login-por-ip.cantidad=1000"
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class, BuzonDePrueba.Config.class})
class InscripcionTest {

    static final String CLAVE = "clave-segura-1";
    static final String MANANA = LocalDateTime.now().plusDays(1).withHour(19).withMinute(0).withSecond(0).withNano(0).toString();

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;
    @Autowired BuzonDePrueba buzon;

    String admin, dealers, antigua;

    @BeforeEach
    void setUp() throws Exception {
        carga.limpiar();
        buzon.vaciar();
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

    ResultActions enviar(MockHttpServletRequestBuilder pedido, String json) throws Exception {
        return mvc.perform(pedido.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    ResultActions pedir(String token, MockHttpServletRequestBuilder pedido) throws Exception {
        return mvc.perform(pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + token).contentType(MediaType.APPLICATION_JSON));
    }

    String token(String usuario, String clave) throws Exception {
        return JsonPath.read(enviar(post("/api/auth/login"), "{\"username\":\"%s\",\"password\":\"%s\"}".formatted(usuario, clave))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }

    void crearTienda(String usuario, long tienda) throws Exception {
        pedir(admin, post("/api/admin/usuarios").content("""
                {"rol":"TIENDA","username":"%s","password":"clave-segura-123","tiendaId":%d}""".formatted(usuario, tienda)))
                .andExpect(status().isCreated());
    }

    /** Una cuenta de jugador confirmada; devuelve su token. */
    String jugador(String usuario) throws Exception {
        enviar(post("/api/cuenta/registro"), """
                {"nombre":"%s Pérez","username":"%s","email":"%s@mail.com","password":"%s"}""".formatted(usuario, usuario, usuario, CLAVE))
                .andExpect(status().isCreated());
        String codigo = BuzonDePrueba.codigoDe(buzon.esperar());
        return JsonPath.read(enviar(post("/api/cuenta/confirmar"), "{\"codigo\":\"" + codigo + "\"}")
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }

    long crearFecha(String tienda, int cupo) throws Exception {
        Number id = JsonPath.read(pedir(tienda, post("/api/tienda/fechas")
                        .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":%d}".formatted(MANANA, cupo)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    ResultActions anotarme(String jugador, long fecha) throws Exception {
        return pedir(jugador, post("/api/fechas/" + fecha + "/inscripcion"));
    }

    ResultActions lista(String tienda, long fecha) throws Exception {
        return pedir(tienda, get("/api/tienda/fechas/" + fecha + "/inscripciones"));
    }

    long inscripcionDe(String tienda, long fecha, String nombre) throws Exception {
        String json = lista(tienda, fecha).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(json, "$..[?(@.nombre == '" + nombre + "')].id");
        return ids.getFirst().longValue();
    }

    // ------------------------------------------------------------------ tests

    @Test
    void laTiendaCreaSuFechaEnUnaSemanaDelAdmin() throws Exception {
        pedir(dealers, get("/api/tienda/semanas")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].numero").value(1)).andExpect(jsonPath("$[0].fechaId").doesNotExist());

        pedir(dealers, post("/api/tienda/fechas").content("{\"semana\":2,\"inicio\":\"%s\",\"cupo\":8}".formatted(MANANA)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("Pedile al admin")));
        pedir(dealers, post("/api/tienda/fechas").content("{\"semana\":1,\"inicio\":\"%s\"}".formatted(MANANA)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errores.cupo").value("poné cuántos lugares hay"));
        pedir(dealers, post("/api/tienda/fechas").content("{\"semana\":1,\"inicio\":\"2020-01-01T19:00:00\",\"cupo\":8}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("de hoy en adelante")));

        long fecha = crearFecha(dealers, 8);
        pedir(dealers, get("/api/tienda/semanas")).andExpect(jsonPath("$[0].fechaId").value(fecha));
        pedir(dealers, get("/api/tienda/fechas")).andExpect(jsonPath("$[0].estado").value("PROXIMA"))
                .andExpect(jsonPath("$[0].cupo").value(8)).andExpect(jsonPath("$[0].dia").value(MANANA.substring(0, 10)));
        pedir(dealers, post("/api/tienda/fechas").content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":8}".formatted(MANANA)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value("Ya tenés una fecha en la semana 1."));

        // otra tienda no puede tocarla
        lista(antigua, fecha).andExpect(status().isForbidden());
        pedir(antigua, patch("/api/tienda/fechas/" + fecha).content("{\"inicio\":\"%s\",\"cupo\":9}".formatted(MANANA)))
                .andExpect(status().isForbidden());
        // y aparece en las públicas
        mvc.perform(get("/api/fechas").param("estado", "PROXIMA")).andExpect(jsonPath("$[0].id").value(fecha))
                .andExpect(jsonPath("$[0].cupo").value(8));
    }

    @Test
    void conElCupoLlenoQuedaEnEsperaYAlBajarseAlguienSubeElPrimeroConMail() throws Exception {
        long fecha = crearFecha(dealers, 2);
        String ana = jugador("ana"), beto = jugador("beto"), caro = jugador("caro"), dani = jugador("dani");

        anotarme(ana, fecha).andExpect(status().isCreated()).andExpect(jsonPath("$.lugarEspera").doesNotExist());
        anotarme(ana, fecha).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value("Ya estás anotado en esta fecha."));
        anotarme(beto, fecha).andExpect(status().isCreated());
        anotarme(caro, fecha).andExpect(status().isCreated()).andExpect(jsonPath("$.lugarEspera").value(1));
        anotarme(dani, fecha).andExpect(status().isCreated()).andExpect(jsonPath("$.lugarEspera").value(2));

        mvc.perform(get("/api/fechas/" + fecha + "/inscriptos")).andExpect(status().isOk())
                .andExpect(jsonPath("$.cupo").value(2)).andExpect(jsonPath("$.abierta").value(true))
                .andExpect(jsonPath("$.anotados[*].nombre").value(org.hamcrest.Matchers.contains("ana Pérez", "beto Pérez")))
                .andExpect(jsonPath("$.espera[*].nombre").value(org.hamcrest.Matchers.contains("caro Pérez", "dani Pérez")));
        pedir(dani, get("/api/cuenta/inscripciones")).andExpect(jsonPath("$[0].fecha.id").value(fecha))
                .andExpect(jsonPath("$[0].lugarEspera").value(2));

        // alguien en espera se baja: no sube nadie ni hay mail
        pedir(dani, delete("/api/fechas/" + fecha + "/inscripcion")).andExpect(status().isNoContent());
        assertThat(buzon.recibir(Duration.ofMillis(300))).isNull();
        pedir(dani, delete("/api/fechas/" + fecha + "/inscripcion")).andExpect(status().isBadRequest());

        // se baja uno con lugar: sube caro y le llega el mail
        pedir(ana, delete("/api/fechas/" + fecha + "/inscripcion")).andExpect(status().isNoContent());
        Mail mail = buzon.esperar();
        assertThat(mail.para()).isEqualTo("caro@mail.com");
        assertThat(mail.asunto()).contains("Se liberó un lugar");
        assertThat(mail.texto()).contains("/fechas/" + fecha);
        pedir(caro, get("/api/cuenta/inscripciones")).andExpect(jsonPath("$[0].lugarEspera").doesNotExist());
        mvc.perform(get("/api/fechas/" + fecha + "/inscriptos")).andExpect(jsonPath("$.anotados", hasSize(2)))
                .andExpect(jsonPath("$.espera", hasSize(0)));
    }

    @Test
    void laTiendaAgregaJugadoresSinCuentaYSubirElCupoHaceSubirLaEspera() throws Exception {
        long fecha = crearFecha(dealers, 2);
        long viejo = carga.jugador("Lucas Viejo");

        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{\"jugadorId\":" + viejo + "}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.anotados[0].nombre").value("Lucas Viejo"))
                .andExpect(jsonPath("$.anotados[0].conCuenta").value(false));
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{\"jugadorId\":" + viejo + "}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value("Lucas Viejo ya está en la lista."));
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{\"nombre\":\"  Nico   Nuevo \"}"))
                .andExpect(jsonPath("$.anotados[1].nombre").value("Nico Nuevo"));
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{\"nombre\":\"Otro Más\"}"))
                .andExpect(jsonPath("$.espera[0].nombre").value("Otro Más")).andExpect(jsonPath("$.espera[0].lugarEspera").value(1));
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{}"))
                .andExpect(status().isBadRequest());

        // bajar el cupo por debajo de los anotados no se puede; subirlo hace subir la espera
        pedir(dealers, patch("/api/tienda/fechas/" + fecha).content("{\"inicio\":\"%s\",\"cupo\":2}".formatted(MANANA)))
                .andExpect(status().isOk());
        long otro = inscripcionDe(dealers, fecha, "Otro Más");
        pedir(dealers, put("/api/tienda/fechas/" + fecha + "/inscripciones/" + otro + "/presente").content("{\"presente\":true}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("lista de espera")));
        pedir(dealers, patch("/api/tienda/fechas/" + fecha).content("{\"inicio\":\"%s\",\"cupo\":3}".formatted(MANANA)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.cupo").value(3));
        lista(dealers, fecha).andExpect(jsonPath("$.anotados", hasSize(3))).andExpect(jsonPath("$.espera", hasSize(0)));
        pedir(dealers, patch("/api/tienda/fechas/" + fecha).content("{\"inicio\":\"%s\",\"cupo\":2}".formatted(MANANA)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("Ya hay 3 anotados")));

        // la tienda saca a alguien
        long nico = inscripcionDe(dealers, fecha, "Nico Nuevo");
        pedir(dealers, delete("/api/tienda/fechas/" + fecha + "/inscripciones/" + nico)).andExpect(status().isOk())
                .andExpect(jsonPath("$.anotados", hasSize(2)));
        pedir(antigua, delete("/api/tienda/fechas/" + fecha + "/inscripciones/" + otro)).andExpect(status().isForbidden());
    }

    @Test
    void presentesYEmpezarCierranLaInscripcion() throws Exception {
        long fecha = crearFecha(dealers, 4);
        String ana = jugador("ana"), beto = jugador("beto");
        anotarme(ana, fecha);
        anotarme(beto, fecha);
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{\"nombre\":\"No Vino\"}"));

        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/empezar")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("al menos 2 presentes")));
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/presentes")).andExpect(jsonPath("$.presentes").value(3));
        long noVino = inscripcionDe(dealers, fecha, "No Vino");
        pedir(dealers, put("/api/tienda/fechas/" + fecha + "/inscripciones/" + noVino + "/presente").content("{\"presente\":false}"))
                .andExpect(jsonPath("$.presentes").value(2));

        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/empezar")).andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("EN_CURSO"));
        lista(dealers, fecha).andExpect(jsonPath("$.abierta").value(false));
        anotarme(jugador("caro"), fecha).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("ya empezó")));
        pedir(ana, delete("/api/fechas/" + fecha + "/inscripcion")).andExpect(status().isBadRequest());
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/presentes")).andExpect(status().isBadRequest());
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/empezar")).andExpect(status().isBadRequest());
    }

    @Test
    void permisos() throws Exception {
        long fecha = crearFecha(dealers, 4);
        String ana = jugador("ana");
        mvc.perform(post("/api/fechas/" + fecha + "/inscripcion")).andExpect(status().isUnauthorized());
        pedir(dealers, post("/api/fechas/" + fecha + "/inscripcion")).andExpect(status().isForbidden());
        pedir(ana, get("/api/tienda/fechas/" + fecha + "/inscripciones")).andExpect(status().isForbidden());
        anotarme(ana, 999_999).andExpect(status().isNotFound());

        // una fecha no jugada no tiene inscripción
        long noJugada = carga.fecha(carga.tienda(ReglaEnum.CITADEL), 1, EstadoFecha.NO_JUGADA).guardar();
        anotarme(ana, noJugada).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("En esta fecha no hay inscripción."));
    }

    @Test
    void dosQueSeAnotanALaVezEnElUltimoLugarNoQuedanLosDosAdentro() throws Exception {
        long fecha = crearFecha(dealers, 2);
        anotarme(jugador("ana"), fecha);
        List<String> tokens = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            tokens.add(jugador("jug" + i));
        }
        try (var hilos = Executors.newFixedThreadPool(tokens.size())) {
            List<Callable<Integer>> tareas = tokens.stream().<Callable<Integer>>map(t ->
                    () -> anotarme(t, fecha).andReturn().getResponse().getStatus()).toList();
            for (Future<Integer> f : hilos.invokeAll(tareas)) {
                assertThat(f.get()).isEqualTo(201);
            }
        }
        assertThat(jdbc.queryForObject("select count(*) from inscripcion where fecha_id = ? and not en_espera", Long.class, fecha))
                .isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from inscripcion where fecha_id = ? and en_espera", Long.class, fecha))
                .isEqualTo(5);
    }

    @Test
    void borrarLaFechaBorraLaListaYLosJugadoresQueSoloEstabanAhi() throws Exception {
        long fecha = crearFecha(dealers, 4);
        pedir(dealers, post("/api/tienda/fechas/" + fecha + "/inscripciones").content("{\"nombre\":\"Solo Acá\"}"));
        String ana = jugador("ana");
        anotarme(ana, fecha);
        pedir(dealers, delete("/api/tienda/fechas/" + fecha)).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from inscripcion", Long.class)).isZero();
        assertThat(jdbc.queryForList("select nombre from jugador", String.class)).containsExactly("ana Pérez");
    }
}

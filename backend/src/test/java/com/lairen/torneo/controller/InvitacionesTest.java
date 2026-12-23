package com.lairen.torneo.controller;

import static org.hamcrest.Matchers.contains;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.mail.Mail;
import org.junit.jupiter.api.BeforeEach;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** El equipo de una tienda (B2): invitaciones, roles y qué puede hacer cada uno. */
class InvitacionesTest extends PruebaDeIntegracion {

    long dealers;
    long antigua;
    String dueno;

    @BeforeEach
    void dealersConSuDueno() throws Exception {
        dealers = carga.tienda(ReglaEnum.DEALERS);
        antigua = carga.tienda(ReglaEnum.ANTIGUA);
        dueno = crearTienda("dealers", dealers);
    }

    ResultActions invitar(String token, String usuario, String rol) throws Exception {
        return pedir(token, post("/api/tienda/equipo/invitaciones").content("""
                {"email":"%1$s@mail.com","username":"%1$s","rol":"%2$s"}""".formatted(usuario, rol)));
    }

    long id(ResultActions respuesta) throws Exception {
        return ((Number) JsonPath.read(respuesta.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    /** Un jugador que ya está en el equipo de Dealers con ese rol; devuelve su token. */
    String delEquipo(String usuario, RolTienda rol) throws Exception {
        String token = jugador(usuario);
        carga.sumarAlEquipo(carga.usuarioId(usuario), dealers, rol);
        return token;
    }

    @Test
    void elDuenoInvitaPorMailYElJugadorAceptaDesdeSuCuenta() throws Exception {
        String lucia = jugador("lucia");
        buzon.vaciar();

        long invitacion = id(invitar(dueno, "lucia", "JUEZ").andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("lucia"))
                .andExpect(jsonPath("$.tienda").value("Magic Dealers")));
        Mail mail = buzon.esperar();
        assertThat(mail.para()).isEqualTo("lucia@mail.com");
        assertThat(mail.texto()).contains("Magic Dealers", "rol de juez", "/cuenta/invitacion/" + invitacion);

        pedir(dueno, get("/api/tienda/equipo")).andExpect(status().isOk())
                .andExpect(jsonPath("$.miRol").value("DUENO"))
                .andExpect(jsonPath("$.miembros.length()").value(1))
                .andExpect(jsonPath("$.invitaciones[0].username").value("lucia"));
        pedir(lucia, get("/api/cuenta/invitaciones")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].tienda").value("Magic Dealers"))
                .andExpect(jsonPath("$[0].rol").value("JUEZ"));
        pedir(lucia, get("/api/tienda")).andExpect(status().isForbidden()); // todavía no está

        pedir(lucia, post("/api/cuenta/invitaciones/" + invitacion + "/aceptar")).andExpect(status().isOk())
                .andExpect(jsonPath("$.modos.jugador").value(true))
                .andExpect(jsonPath("$.modos.tiendas[0].rol").value("JUEZ"));

        pedir(lucia, get("/api/cuenta/invitaciones")).andExpect(jsonPath("$.length()").value(0));
        pedir(lucia, get("/api/tienda/equipo")).andExpect(status().isOk())
                .andExpect(jsonPath("$.miRol").value("JUEZ"))
                .andExpect(jsonPath("$.miembros[1].username").value("lucia"))
                .andExpect(jsonPath("$.miembros[1].yo").value(true))
                .andExpect(jsonPath("$.invitaciones.length()").value(0));
    }

    @Test
    void laInvitacionSeRechaza() throws Exception {
        String lucia = jugador("lucia");
        long invitacion = id(invitar(dueno, "lucia", "ORGANIZADOR").andExpect(status().isCreated()));

        pedir(dueno, delete("/api/cuenta/invitaciones/" + invitacion)).andExpect(status().isForbidden()); // no es jugador
        pedir(lucia, delete("/api/cuenta/invitaciones/" + invitacion)).andExpect(status().isNoContent());

        pedir(dueno, get("/api/tienda/equipo")).andExpect(jsonPath("$.invitaciones.length()").value(0))
                .andExpect(jsonPath("$.miembros.length()").value(1));
        pedir(lucia, post("/api/cuenta/invitaciones/" + invitacion + "/aceptar")).andExpect(status().isNotFound());
    }

    @Test
    void elQueNoTieneCuentaLaTerminaYDespuesAcepta() throws Exception {
        String conCuenta = "{\"email\":\"%s@mail.com\"}";
        jugador("lucia");
        pedir(dueno, post("/api/tienda/equipo/cuenta").content(conCuenta.formatted("lucia"))).andExpect(jsonPath("$.username").value("lucia"));
        pedir(dueno, post("/api/tienda/equipo/cuenta").content(conCuenta.formatted("zoe"))).andExpect(jsonPath("$.username").doesNotExist());
        buzon.vaciar();

        long invitacion = id(invitar(dueno, "zoe", "JUEZ").andExpect(status().isCreated()).andExpect(jsonPath("$.email").value("zoe@mail.com")));
        String viejo = codigo(buzon.esperar());
        String una = "/api/tienda/equipo/invitaciones/" + invitacion;
        pedir(dueno, put(una + "/rol").content("{\"rol\":\"ORGANIZADOR\"}")).andExpect(jsonPath("$.rol").value("ORGANIZADOR"));
        pedir(dueno, post(una + "/reenviar")).andExpect(status().isNoContent());
        String codigo = codigo(buzon.esperar());

        pedir(null, post("/api/cuenta/terminar/ver").content("{\"codigo\":\"" + viejo + "\"}")).andExpect(status().isBadRequest());
        pedir(null, post("/api/cuenta/terminar/ver").content("{\"codigo\":\"" + codigo + "\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.tienda").value("Magic Dealers")).andExpect(jsonPath("$.invitacion").value(invitacion));
        String zoe = JsonPath.read(pedir(null, post("/api/cuenta/terminar").content("{\"codigo\":\"%s\",\"password\":\"%s\"}".formatted(codigo, CLAVE)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
        pedir(zoe, post("/api/cuenta/invitaciones/" + invitacion + "/aceptar")).andExpect(jsonPath("$.modos.tiendas[0].rol").value("ORGANIZADOR"));
        pedir(zoe, get("/api/tienda/equipo")).andExpect(jsonPath("$.miembros[0].email").doesNotExist()); // los emails, solo el dueño
        pedir(dueno, get("/api/tienda/equipo")).andExpect(jsonPath("$.miembros[1].email").value("zoe@mail.com"));
    }

    String codigo(Mail mail) {
        assertThat(mail.para()).isEqualTo("zoe@mail.com");
        return mail.texto().replaceAll("(?s).*codigo=([\\w-]+).*", "$1");
    }

    @Test
    void seInvitaUnaSolaVez() throws Exception {
        jugador("lucia");
        invitar(dueno, "lucia", "JUEZ").andExpect(status().isCreated());
        invitar(dueno, "lucia", "ORGANIZADOR").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Ya le mandaste una invitación")));
        invitar(dueno, "zoe", "JEFE").andExpect(status().isBadRequest());
        delEquipo("rafael", RolTienda.JUEZ);
        invitar(dueno, "rafael", "JUEZ").andExpect(status().isBadRequest());
    }

    @Test
    void elDuenoCancelaUnaInvitacion() throws Exception {
        String lucia = jugador("lucia");
        long invitacion = id(invitar(dueno, "lucia", "JUEZ"));

        pedir(dueno, delete("/api/tienda/equipo/invitaciones/" + invitacion)).andExpect(status().isNoContent());

        pedir(lucia, get("/api/cuenta/invitaciones")).andExpect(jsonPath("$.length()").value(0));
        pedir(lucia, post("/api/cuenta/invitaciones/" + invitacion + "/aceptar")).andExpect(status().isNotFound());
    }

    @Test
    void soloElDuenoArmaElEquipo() throws Exception {
        String organizador = delEquipo("tomas", RolTienda.ORGANIZADOR);
        String juez = delEquipo("rafael", RolTienda.JUEZ);
        jugador("lucia");

        for (String token : new String[] {organizador, juez}) {
            invitar(token, "lucia", "JUEZ").andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.detail").value(containsString("lo arma su dueño")));
            pedir(token, get("/api/tienda/equipo")).andExpect(status().isOk()); // verlo, sí
        }
        long rafael = idEnEquipo(pedir(juez, get("/api/tienda/equipo")).andExpect(status().isOk()), "rafael");
        pedir(organizador, put("/api/tienda/equipo/" + rafael + "/rol").content("{\"rol\":\"DUENO\"}"))
                .andExpect(status().isForbidden());
        pedir(organizador, delete("/api/tienda/equipo/" + rafael)).andExpect(status().isForbidden());
    }

    /** El id de alguien en el equipo. */
    long idEnEquipo(ResultActions equipo, String username) throws Exception {
        java.util.List<Number> ids = JsonPath.read(equipo.andReturn().getResponse().getContentAsString(),
                "$.miembros[?(@.username == '" + username + "')].id");
        return ids.getFirst().longValue();
    }

    @Test
    void elDuenoCambiaRolesYSacaGenteSinDejarLaTiendaSinDueno() throws Exception {
        String rafael = delEquipo("rafael", RolTienda.JUEZ);
        long yo = idEnEquipo(pedir(dueno, get("/api/tienda/equipo")), "dealers");
        long deRafael = idEnEquipo(pedir(dueno, get("/api/tienda/equipo")), "rafael");

        pedir(dueno, put("/api/tienda/equipo/" + yo + "/rol").content("{\"rol\":\"ORGANIZADOR\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("único dueño")));
        pedir(dueno, delete("/api/tienda/equipo/" + yo)).andExpect(status().isBadRequest());

        pedir(dueno, put("/api/tienda/equipo/" + deRafael + "/rol").content("{\"rol\":\"DUENO\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.rol").value("DUENO"));
        pedir(rafael, get("/api/auth/sesion")).andExpect(jsonPath("$.modos.tiendas[0].rol").value("DUENO"));

        // con otro dueño, el primero ya puede dejar de serlo, e irse
        pedir(dueno, put("/api/tienda/equipo/" + yo + "/rol").content("{\"rol\":\"ORGANIZADOR\"}")).andExpect(status().isOk());
        pedir(dueno, delete("/api/tienda/equipo/" + yo)).andExpect(status().isNoContent());
        pedir(dueno, get("/api/tienda")).andExpect(status().isUnauthorized()); // se quedó sin modos
        pedir(rafael, get("/api/tienda/equipo")).andExpect(jsonPath("$.miembros.length()").value(1));
    }

    @Test
    void cualquieraPuedeDejarElEquipoYAlSacarloPierdeElAccesoEnElMomento() throws Exception {
        String juez = delEquipo("rafael", RolTienda.JUEZ);
        String organizador = delEquipo("tomas", RolTienda.ORGANIZADOR);

        pedir(juez, delete("/api/tienda/equipo/" + idEnEquipo(pedir(juez, get("/api/tienda/equipo")), "rafael")))
                .andExpect(status().isNoContent());
        pedir(juez, get("/api/tienda")).andExpect(status().isForbidden());
        pedir(juez, get("/api/cuenta")).andExpect(status().isOk()); // sigue siendo jugador

        pedir(dueno, delete("/api/tienda/equipo/" + idEnEquipo(pedir(dueno, get("/api/tienda/equipo")), "tomas")))
                .andExpect(status().isNoContent());
        pedir(organizador, get("/api/tienda/eventos")).andExpect(status().isForbidden());
    }

    @Test
    void elAdminAsignaJuecesYDesplazanALosDeLaTienda() throws Exception {
        String deLaTienda = delEquipo("rafael", RolTienda.JUEZ);
        String organizador = delEquipo("tomas", RolTienda.ORGANIZADOR);
        String deAntigua = jugador("lucia");
        carga.sumarAlEquipo(carga.usuarioId("lucia"), antigua, RolTienda.JUEZ);
        String noJuez = jugador("pepe");
        long evento = id(pedir(dueno, post("/api/tienda/torneos")
                .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":8}".formatted(MANANA))).andExpect(status().isCreated()));
        String lista = "/api/tienda/eventos/" + evento + "/inscripciones";
        String jueces = "/api/admin/eventos/" + evento + "/jueces";

        // solo a quien ya es juez de alguna tienda
        pedir(admin, post(jueces).content("{\"usuario\":\"pepe\"}")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("no es juez")));
        buzon.vaciar();
        pedir(admin, post(jueces).content("{\"usuario\":\"lucia\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].aceptado").value(false));
        assertThat(buzon.esperar().texto()).contains("juez", "/cuenta");
        pedir(admin, post(jueces).content("{\"usuario\":\"lucia\"}")).andExpect(status().isBadRequest());

        // pendiente no cuenta: la de otra tienda todavía no entra y el de la tienda sí
        pedir(deAntigua, get(lista)).andExpect(status().isForbidden());
        pedir(deLaTienda, get(lista)).andExpect(status().isOk());
        pedir(deLaTienda, get("/api/tienda/eventos")).andExpect(jsonPath("$[0].id").value(evento));
        pedir(deAntigua, get("/api/tienda/eventos")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

        long asignacion = dato(pedir(deAntigua, get("/api/cuenta/jueces")).andExpect(status().isOk()), "$[0].id");
        pedir(noJuez, post("/api/cuenta/jueces/" + asignacion + "/aceptar")).andExpect(status().isNotFound());
        pedir(deAntigua, post("/api/cuenta/jueces/" + asignacion + "/aceptar")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].aceptado").value(true));

        // aceptada: lleva el evento; el juez de la tienda no; el organizador sí
        pedir(deAntigua, get(lista)).andExpect(status().isOk());
        pedir(deLaTienda, get(lista)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(containsString("asignó el admin")));
        pedir(organizador, get(lista)).andExpect(status().isOk());
        pedir(deAntigua, get("/api/tienda/eventos")).andExpect(jsonPath("$[0].id").value(evento));
        pedir(deLaTienda, get("/api/tienda/eventos")).andExpect(jsonPath("$.length()").value(0));
        pedir(deAntigua, post("/api/tienda/eventos/" + evento + "/premios").content("{\"premios\":[]}")).andExpect(status().isForbidden());
        pedir(deAntigua, get("/api/tienda/eventos/" + evento + "/premios")).andExpect(status().isForbidden());

        // el admin la saca y todo vuelve
        pedir(admin, delete("/api/admin/jueces/" + asignacion)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        pedir(deLaTienda, get(lista)).andExpect(status().isOk());
        pedir(deAntigua, get(lista)).andExpect(status().isForbidden());
    }

    @Test
    void elQueJuegaUnEventoTambienLoArbitra() throws Exception {
        // a veces faltan jugadores y juega alguien del equipo: igual lleva el evento
        String juez = delEquipo("rafael", RolTienda.JUEZ);
        long evento = id(pedir(dueno, post("/api/tienda/torneos")
                .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":8}".formatted(MANANA))).andExpect(status().isCreated()));
        String base = "/api/tienda/eventos/" + evento;

        pedir(juez, post("/api/eventos/" + evento + "/inscripcion")).andExpect(status().is2xxSuccessful());
        pedir(juez, get(base + "/inscripciones")).andExpect(status().isOk());
        pedir(juez, post(base + "/inscripciones").content(quien("Ana.Gomez"))).andExpect(status().is2xxSuccessful());
    }

    @Test
    void elJuezSumaPremiosConElEventoEnCursoYSoloSacaLosSuyos() throws Exception {
        String juez = delEquipo("rafael", RolTienda.JUEZ);
        String otroJuez = delEquipo("lucia", RolTienda.JUEZ);
        String organizador = delEquipo("tomas", RolTienda.ORGANIZADOR);
        long evento = id(pedir(organizador, post("/api/tienda/torneos")
                .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":8}".formatted(MANANA))).andExpect(status().isCreated()));
        String base = "/api/tienda/eventos/" + evento;
        pedir(juez, post(base + "/inscripciones").content(quien("Ana.Gomez"))).andExpect(status().isOk());
        for (String mas : List.of("Beto.Paz", "Caro", "Dani")) {
            pedir(juez, post(base + "/inscripciones").content(quien(mas))).andExpect(status().isOk());
        }
        String sorteo = "{\"descripcion\":\"Sorteo: playmat\",\"jugadorId\":%d}";
        long ana = jdbc.queryForObject("select id from jugador where nombre = 'Ana.Gomez'", Long.class);

        // antes de empezar, no
        pedir(juez, post(base + "/premios/juez").content(sorteo.formatted(ana))).andExpect(status().isBadRequest());
        pedir(juez, post(base + "/presentes")).andExpect(status().isOk());
        pedir(juez, post(base + "/empezar")).andExpect(status().isOk());

        pedir(juez, post(base + "/premios/juez").content(sorteo.formatted(ana))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].delJuez").value(true)).andExpect(jsonPath("$[0].jugador").value("Ana.Gomez"));
        pedir(juez, post(base + "/premios/juez").content("{\"desde\":1,\"jugadorId\":%d,\"descripcion\":\"x\"}".formatted(ana)))
                .andExpect(status().isBadRequest());
        long premio = dato(pedir(juez, post(base + "/premios/juez").content("{\"desde\":1,\"hasta\":2,\"descripcion\":\"Promo\"}"))
                .andExpect(status().isOk()), "$[1].id");

        // la tienda cambia su lista y los del juez quedan
        pedir(organizador, post(base + "/premios").content("{\"premios\":[{\"desde\":1,\"descripcion\":\"Caja\"}]}"))
                .andExpect(jsonPath("$[*].descripcion", contains("Caja", "Sorteo: playmat", "Promo")));

        // otro juez no saca lo que no sumó; el organizador sí
        pedir(otroJuez, delete(base + "/premios/juez/" + premio)).andExpect(status().isForbidden());
        pedir(organizador, delete(base + "/premios/juez/" + premio)).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].descripcion", contains("Caja", "Sorteo: playmat")));
    }

    @Test
    void elJuezLlevaElDiaPeroNoManejaLosEventosYElOrganizadorSi() throws Exception {
        String juez = delEquipo("rafael", RolTienda.JUEZ);
        String organizador = delEquipo("tomas", RolTienda.ORGANIZADOR);
        String nueva = "{\"semana\":%d,\"inicio\":\"%s\",\"cupo\":8}";

        pedir(juez, post("/api/tienda/torneos").content(nueva.formatted(1, MANANA))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(containsString("su dueño y los organizadores")));
        long evento = id(pedir(organizador, post("/api/tienda/torneos").content(nueva.formatted(1, MANANA)))
                .andExpect(status().isCreated()));

        String base = "/api/tienda/eventos/" + evento;
        pedir(juez, patch(base).content("{\"inicio\":\"%s\",\"cupo\":10}".formatted(MANANA))).andExpect(status().isForbidden());
        pedir(juez, post(base + "/premios").content("{\"premios\":[]}")).andExpect(status().isForbidden());
        pedir(juez, delete(base)).andExpect(status().isForbidden());

        // el día del evento, sí
        pedir(juez, get("/api/tienda/eventos")).andExpect(status().isOk());
        long ana = dato(pedir(juez, post(base + "/inscripciones").content(quien("Ana.Gomez")))
                .andExpect(status().isOk()), "$.anotados[0].id");
        pedir(juez, put(base + "/inscripciones/" + ana + "/presente").content("{\"presente\":true}")).andExpect(status().isOk());

        pedir(organizador, patch(base).content("{\"inicio\":\"%s\",\"cupo\":10}".formatted(MANANA))).andExpect(status().isOk());
        pedir(organizador, post(base + "/premios").content("{\"premios\":[]}")).andExpect(status().isOk());
        pedir(organizador, delete(base)).andExpect(status().isNoContent());
    }

    long dato(ResultActions respuesta, String camino) throws Exception {
        return ((Number) JsonPath.read(respuesta.andReturn().getResponse().getContentAsString(), camino)).longValue();
    }
}

package com.lairen.torneo.controller;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.service.PanelTiendaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Una cuenta con modos (B1): equipos de tienda con su rol, varias tiendas por persona y el modo admin. */
class EquiposTest extends PruebaDeIntegracion {

    long dealers;
    long antigua;
    long citadel;

    @BeforeEach
    void tiendas() {
        carga.limpiarEquipos();
        dealers = carga.tienda(ReglaEnum.DEALERS);
        antigua = carga.tienda(ReglaEnum.ANTIGUA);
        citadel = carga.tienda(ReglaEnum.CITADEL);
    }

    /** El admin crea una cuenta en el equipo de la tienda; devuelve su id. */
    long cuentaDeEquipo(String rol, String usuario, long tienda) throws Exception {
        String r = pedir(admin, post("/api/admin/usuarios").content("""
                {"rol":"%s","username":"%s","password":"%s","tiendaId":%d}""".formatted(rol, usuario, CLAVE_TIENDA, tienda)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rol").value(rol))
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(r, "$.id")).longValue();
    }

    /** Suma a una cuenta al equipo de otra tienda (hasta que el dueño pueda invitar, B2). */
    void sumarAlEquipo(long usuarioId, long tienda, String rol) {
        jdbc.update("insert into miembro_tienda (usuario_id, tienda_id, rol) values (?, ?, ?)", usuarioId, tienda, rol);
    }

    long crearFecha(String token) throws Exception {
        Number id = JsonPath.read(pedir(token, post("/api/tienda/fechas")
                        .content("{\"semana\":1,\"inicio\":\"%s\",\"cupo\":8}".formatted(MANANA)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    @Test
    void losJuecesDelEquipoEntranTodosYSoloTocanLasFechasDeSuTienda() throws Exception {
        crearSemana(1);
        String dueno = crearTienda("dealers", dealers);
        long fecha = crearFecha(dueno);
        cuentaDeEquipo("JUEZ", "juez-uno", dealers);
        cuentaDeEquipo("JUEZ", "juez-dos", dealers);
        cuentaDeEquipo("JUEZ", "juez-antigua", antigua);

        // ya no hay "juez activo": los dos jueces de Dealers entran
        for (String juez : new String[] {"juez-uno", "juez-dos"}) {
            login(juez, CLAVE_TIENDA).andExpect(status().isOk())
                    .andExpect(jsonPath("$.modos.tiendas[0].rol").value("JUEZ"));
            pedir(token(juez, CLAVE_TIENDA), get("/api/tienda/fechas/" + fecha + "/inscripciones"))
                    .andExpect(status().isOk());
        }
        pedir(token("juez-antigua", CLAVE_TIENDA), get("/api/tienda/fechas/" + fecha + "/inscripciones"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(containsString("no estás en su equipo")));
    }

    @Test
    void quienEstaEnVariosEquiposEligeLaTiendaConElHeader() throws Exception {
        long id = cuentaDeEquipo("ORGANIZADOR", "tomas", dealers);
        sumarAlEquipo(id, antigua, "JUEZ");
        String tomas = token("tomas", CLAVE_TIENDA);

        pedir(tomas, get("/api/tienda")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("elegí en cuál trabajar")));
        pedir(tomas, get("/api/tienda").header(PanelTiendaService.HEADER_TIENDA, antigua)).andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Antigua"));
        pedir(tomas, get("/api/tienda").header(PanelTiendaService.HEADER_TIENDA, citadel))
                .andExpect(status().isForbidden());
    }

    @Test
    void losModosSeActualizanSinVolverAEntrar() throws Exception {
        long id = cuentaDeEquipo("JUEZ", "rafael", dealers);
        String rafael = token("rafael", CLAVE_TIENDA);
        pedir(rafael, get("/api/auth/sesion")).andExpect(status().isOk())
                .andExpect(jsonPath("$.usuario").value("rafael"))
                .andExpect(jsonPath("$.modos.jugador").value(false))
                .andExpect(jsonPath("$.modos.admin").value(false))
                .andExpect(jsonPath("$.modos.tiendas.length()").value(1));

        sumarAlEquipo(id, citadel, "DUENO");

        pedir(rafael, get("/api/auth/sesion")).andExpect(status().isOk())
                .andExpect(jsonPath("$.modos.tiendas[1].tienda").value("Magic Dealers"))
                .andExpect(jsonPath("$.modos.tiendas[0].rol").value("DUENO"));
        pedir(rafael, get("/api/tienda").header(PanelTiendaService.HEADER_TIENDA, citadel)).andExpect(status().isOk());
        // no es admin ni jugador
        pedir(rafael, get("/api/admin/usuarios")).andExpect(status().isForbidden());
        pedir(rafael, get("/api/cuenta")).andExpect(status().isForbidden());
    }

    @Test
    void sinNingunModoNoPuedeEntrarYSuSesionSeCorta() throws Exception {
        long id = cuentaDeEquipo("JUEZ", "ivan", dealers);
        String ivan = token("ivan", CLAVE_TIENDA);

        jdbc.update("delete from miembro_tienda where usuario_id = ?", id);

        pedir(ivan, get("/api/auth/sesion")).andExpect(status().isUnauthorized());
        login("ivan", CLAVE_TIENDA).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(containsString("no está en el equipo de ninguna tienda")));
    }

    @Test
    void unJugadorEnUnEquipoTieneLosDosModosYElAdminNoManejaSuCuenta() throws Exception {
        String lucia = jugador("lucia");
        long id = jdbc.queryForObject("select id from usuario where username = 'lucia'", Long.class);
        sumarAlEquipo(id, dealers, "JUEZ");

        pedir(lucia, get("/api/auth/sesion")).andExpect(status().isOk())
                .andExpect(jsonPath("$.modos.jugador").value(true))
                .andExpect(jsonPath("$.modos.tiendas[0].rol").value("JUEZ"));
        pedir(lucia, get("/api/cuenta")).andExpect(status().isOk());
        pedir(lucia, get("/api/tienda")).andExpect(status().isOk());

        pedir(admin, get("/api/admin/usuarios")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").value("lucia"))
                .andExpect(jsonPath("$[0].deEquipo").value(false));
        pedir(admin, post("/api/admin/usuarios/" + id + "/clave").content("{\"password\":\"clave-nueva-456\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("cuenta de jugador")));
    }

    @Test
    void puedeHaberVariosDuenos() throws Exception {
        cuentaDeEquipo("DUENO", "mateo", dealers);
        cuentaDeEquipo("DUENO", "tomas", dealers);

        pedir(admin, get("/api/admin/usuarios")).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }
}

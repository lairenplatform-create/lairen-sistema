package com.lairen.torneo.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.ReglaEnum;
import java.util.List;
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

/**
 * Usuarios de tienda: el admin los crea y cada uno maneja solo las fechas de su tienda.
 * App completa y Postgres real.
 */
@SpringBootTest(properties = {
        "seguridad.admins[0].usuario=admin",
        "seguridad.admins[0].clave=clave-del-admin-123",
        "seguridad.admins[1].usuario=",
        "seguridad.admins[1].clave="
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class})
class TiendaPanelControllerTest {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;

    long dealers, antigua, citadel;
    long mateo, carlos, lucia;
    String admin, deDealers;

    @BeforeEach
    void setUp() throws Exception {
        carga.limpiar();
        jdbc.update("update tienda set juez_activo_id = null");
        jdbc.update("delete from usuario where rol in ('TIENDA', 'JUEZ')");
        dealers = carga.tienda(ReglaEnum.DEALERS);
        antigua = carga.tienda(ReglaEnum.ANTIGUA);
        citadel = carga.tienda(ReglaEnum.CITADEL);
        mateo = carga.jugador("Mateo");
        carlos = carga.jugador("Carlos");
        lucia = carga.jugador("Lucía");

        admin = login("admin", "clave-del-admin-123");
        crearUsuario("dealers", "clave-de-dealers", dealers).andExpect(status().isCreated());
        deDealers = login("dealers", "clave-de-dealers");
    }

    String login(String usuario, String clave) throws Exception {
        String json = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + usuario + "\",\"password\":\"" + clave + "\"}"))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(json, "$.token");
    }

    ResultActions pedir(String token, org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder pedido)
            throws Exception {
        return mvc.perform(pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + token).contentType(MediaType.APPLICATION_JSON));
    }

    ResultActions crearUsuario(String usuario, String clave, long tienda) throws Exception {
        return pedir(admin, post("/api/admin/usuarios").content(
                "{\"rol\":\"TIENDA\",\"username\":\"" + usuario + "\",\"password\":\"" + clave + "\",\"tiendaId\":" + tienda + "}"));
    }

    /** Una fecha terminada: Mateo 9 y Carlos 6 (y Lucía 3, si se pide). */
    long fecha(long tienda, int semana, String cargadaPor, boolean conLucia) {
        var f = carga.fecha(tienda, semana, EstadoFecha.TERMINADA).cargadaPor(cargadaPor)
                .resultado(mateo, 1, 9).resultado(carlos, 2, 6);
        if (conLucia) {
            f.resultado(lucia, 3, 3);
        }
        return f.guardar();
    }

    long altaDealers(int semana) {
        return fecha(dealers, semana, "dealers", false);
    }

    long altaAdmin(long tienda, int semana, boolean conLucia) {
        return fecha(tienda, semana, "admin", conLucia);
    }

    // ---------------------------------------------------------------- usuarios

    @Test
    void elLoginDiceElRolYLaTienda() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"dealers\",\"password\":\"clave-de-dealers\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rol").value("TIENDA"))
                .andExpect(jsonPath("$.tienda.id").value(dealers))
                .andExpect(jsonPath("$.tienda.nombre").value("Magic Dealers"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"clave-del-admin-123\"}"))
                .andExpect(jsonPath("$.rol").value("ADMIN"))
                .andExpect(jsonPath("$.tienda").doesNotExist());
    }

    @Test
    void elAdminCreaListaCambiaLaClaveYBorraUsuariosDeTienda() throws Exception {
        crearUsuario("dealers", "otra-clave-123", dealers).andExpect(status().isBadRequest()); // repetido
        crearUsuario("x", "otra-clave-123", dealers).andExpect(status().isBadRequest());        // nombre corto
        crearUsuario("antigua", "corta", antigua).andExpect(status().isBadRequest());          // clave corta
        crearUsuario("antigua", "clave-de-antigua", antigua).andExpect(status().isCreated())
                .andExpect(jsonPath("$.tienda").value("Antigua"))
                .andExpect(jsonPath("$.password").doesNotExist());

        String lista = pedir(admin, get("/api/admin/usuarios")).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].username", contains("dealers", "antigua"))) // por tienda
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(lista, "$[0].id")).longValue();

        pedir(admin, post("/api/admin/usuarios/" + id + "/clave").content("{\"password\":\"clave-nueva-456\"}"))
                .andExpect(status().isOk());
        login("dealers", "clave-nueva-456"); // entra con la nueva

        pedir(admin, delete("/api/admin/usuarios/" + id)).andExpect(status().isNoContent());
        pedir(admin, get("/api/admin/usuarios")).andExpect(jsonPath("$", hasSize(1)));
        // con un token viejo ya no puede hacer nada: el token ya no vale (401) y el front vuelve al login
        pedir(deDealers, get("/api/tienda/fechas")).andExpect(status().isUnauthorized());
    }

    // ------------------------------------------------------ sesiones (tokens)

    @Test
    void cambiarLaClaveCortaLasSesionesAbiertas() throws Exception {
        long id = idDe("dealers");
        pedir(deDealers, get("/api/tienda")).andExpect(status().isOk());

        pedir(admin, post("/api/admin/usuarios/" + id + "/clave").content("{\"password\":\"clave-nueva-456\"}"))
                .andExpect(status().isOk());

        pedir(deDealers, get("/api/tienda")).andExpect(status().isUnauthorized());
        pedir(login("dealers", "clave-nueva-456"), get("/api/tienda")).andExpect(status().isOk());
    }

    @Test
    void borrarElUsuarioCortaSusSesiones() throws Exception {
        pedir(admin, delete("/api/admin/usuarios/" + idDe("dealers"))).andExpect(status().isNoContent());

        pedir(deDealers, get("/api/tienda")).andExpect(status().isUnauthorized());
    }

    @Test
    void salirCortaSoloEsaSesion() throws Exception {
        String otraSesion = login("dealers", "clave-de-dealers");

        pedir(deDealers, post("/api/auth/logout")).andExpect(status().isNoContent());

        pedir(deDealers, get("/api/tienda")).andExpect(status().isUnauthorized());
        pedir(deDealers, post("/api/auth/logout")).andExpect(status().isUnauthorized());
        pedir(otraSesion, get("/api/tienda")).andExpect(status().isOk());
        mvc.perform(post("/api/auth/logout")).andExpect(status().isUnauthorized());
    }

    @Test
    void aLaTiendaNoSeLeMuestraElNombreDelAdmin() throws Exception {
        altaAdmin(dealers, 1, false);

        pedir(deDealers, get("/api/tienda/fechas")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].cargadaPor").value("Admin"));
        pedir(admin, get("/api/admin/usuarios")).andExpect(status().isOk()); // el admin sí sigue viendo todo
    }

    long idDe(String username) throws Exception {
        String lista = pedir(admin, get("/api/admin/usuarios")).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(lista, "$[?(@.username == '" + username + "')].id");
        return ids.getFirst().longValue();
    }

    @Test
    void cadaRolSoloEntraASuPanel() throws Exception {
        pedir(deDealers, get("/api/admin/usuarios")).andExpect(status().isForbidden());
        pedir(deDealers, post("/api/admin/semanas").content("{\"numero\":9}")).andExpect(status().isForbidden());
        pedir(admin, get("/api/tienda/fechas")).andExpect(status().isForbidden());
        mvc.perform(get("/api/tienda/fechas")).andExpect(status().isUnauthorized());
        pedir(deDealers, get("/api/tienda")).andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Magic Dealers"));
    }

    // ------------------------------------------------------------------ fechas

    @Test
    void laTiendaVeSusFechasYNoPuedeTocarLasDeOtra() throws Exception {
        long propia = altaDealers(1);
        long ajena = altaAdmin(antigua, 1, false);

        pedir(deDealers, get("/api/tienda/fechas")).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", contains((int) propia)))
                .andExpect(jsonPath("$[0].tienda").value("Magic Dealers"))
                .andExpect(jsonPath("$[0].cargadaPor").value("dealers"));

        pedir(deDealers, delete("/api/tienda/fechas/" + ajena)).andExpect(status().isForbidden());

        // no jugada: siempre en su tienda
        pedir(deDealers, post("/api/tienda/semanas/2/no-jugada")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.tienda").value("Magic Dealers"))
                .andExpect(jsonPath("$.estado").value("NO_JUGADA"));

        pedir(deDealers, delete("/api/tienda/fechas/" + propia)).andExpect(status().isNoContent());
    }

    @Test
    void conLaSemanaCerradaSoloElAdminBorra() throws Exception {
        long propia = altaDealers(1);
        altaAdmin(antigua, 1, false);
        altaAdmin(citadel, 1, false); // las tres terminadas: la semana 1 cerró

        pedir(deDealers, delete("/api/tienda/fechas/" + propia)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("ya cerró")));
        pedir(admin, delete("/api/admin/fechas/" + propia)).andExpect(status().isNoContent());
    }

    // ----------------------------------------------------------------- premios

    @Test
    void laTiendaCargaLosPremiosDeSuFechaYSeVenEnElDetalle() throws Exception {
        long propia = altaDealers(1);
        String premios = """
                {"premios":[{"posicion":2,"descripcion":"$10.000 en crédito"},
                            {"posicion":1,"descripcion":"  $20.000 en crédito  "},
                            {"posicion":3,"descripcion":"3 sobres"}]}""";
        pedir(deDealers, post("/api/tienda/fechas/" + propia + "/premios").content(premios))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].posicion", contains(1, 2, 3)))
                .andExpect(jsonPath("$[0].descripcion").value("$20.000 en crédito"));

        mvc.perform(get("/api/fechas/" + propia)).andExpect(status().isOk())
                .andExpect(jsonPath("$.premios[*].descripcion", contains("$20.000 en crédito", "$10.000 en crédito", "3 sobres")));

        // se reemplazan, y una lista vacía los borra
        pedir(deDealers, post("/api/tienda/fechas/" + propia + "/premios")
                .content("{\"premios\":[{\"posicion\":1,\"descripcion\":\"Display\"}]}"))
                .andExpect(jsonPath("$", hasSize(1)));
        pedir(deDealers, post("/api/tienda/fechas/" + propia + "/premios").content("{\"premios\":[]}"))
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/fechas/" + propia)).andExpect(jsonPath("$.premios", hasSize(0)));
    }

    @Test
    void losPremiosSeValidanYSoloSonDeLaPropiaTienda() throws Exception {
        long propia = altaDealers(1);
        long ajena = altaAdmin(antigua, 1, false);
        String uno = "{\"premios\":[{\"posicion\":1,\"descripcion\":\"Display\"}]}";

        pedir(deDealers, post("/api/tienda/fechas/" + ajena + "/premios").content(uno)).andExpect(status().isForbidden());
        pedir(admin, post("/api/admin/fechas/" + ajena + "/premios").content(uno)).andExpect(status().isOk());

        pedir(deDealers, post("/api/tienda/fechas/" + propia + "/premios").content(
                "{\"premios\":[{\"posicion\":1,\"descripcion\":\"a\"},{\"posicion\":1,\"descripcion\":\"b\"}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("repetido")));
        pedir(deDealers, post("/api/tienda/fechas/" + propia + "/premios").content(
                "{\"premios\":[{\"posicion\":0,\"descripcion\":\"a\"}]}")).andExpect(status().isBadRequest());
        pedir(deDealers, post("/api/tienda/fechas/" + propia + "/premios").content(
                "{\"premios\":[{\"posicion\":1,\"descripcion\":\"  \"}]}")).andExpect(status().isBadRequest());

        String r = pedir(deDealers, post("/api/tienda/semanas/2/no-jugada")).andReturn().getResponse().getContentAsString();
        long noJugada = ((Number) JsonPath.read(r, "$.id")).longValue();
        pedir(deDealers, post("/api/tienda/fechas/" + noJugada + "/premios").content(uno)).andExpect(status().isBadRequest());

        // al borrar la fecha se van sus premios
        pedir(admin, delete("/api/admin/fechas/" + ajena)).andExpect(status().isNoContent());
    }

    // ------------------------------------------------------------ estadísticas

    @Test
    void lasEstadisticasCuentanAsistenciaNuevosYHabituales() throws Exception {
        altaDealers(1);                // Mateo y Carlos
        altaAdmin(dealers, 2, true);   // Mateo, Carlos y Lucía (nueva)
        pedir(deDealers, post("/api/tienda/semanas/3/no-jugada")).andExpect(status().isCreated());
        altaAdmin(antigua, 1, true);   // de otra tienda: no cuenta

        pedir(deDealers, get("/api/tienda/estadisticas")).andExpect(status().isOk())
                .andExpect(jsonPath("$.fechasJugadas").value(2))
                .andExpect(jsonPath("$.fechasNoJugadas").value(1))
                .andExpect(jsonPath("$.jugadoresDistintos").value(3))
                .andExpect(jsonPath("$.asistenciaPromedio").value(2.5))
                .andExpect(jsonPath("$.asistenciaMaxima").value(3))
                .andExpect(jsonPath("$.asistencia[*].jugadores", contains(2, 3)))
                .andExpect(jsonPath("$.asistencia[*].nuevos", contains(2, 1)))
                .andExpect(jsonPath("$.habituales[*].jugador.nombre", contains("Carlos", "Mateo", "Lucía")))
                .andExpect(jsonPath("$.habituales[*].fechas", contains(2, 2, 1)));
    }
}

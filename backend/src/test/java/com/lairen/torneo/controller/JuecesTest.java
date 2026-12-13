package com.lairen.torneo.controller;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Jueces (S2): los crea el admin, cada tienda tiene un solo juez activo (el único que entra) y, si se
 * saca al activo, hay que elegir quién lo reemplaza (otro juez o la propia tienda).
 */
@SpringBootTest(properties = {
        "seguridad.admins[0].usuario=admin",
        "seguridad.admins[0].clave=clave-del-admin-123",
        "seguridad.admins[1].usuario=",
        "seguridad.admins[1].clave="
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class})
class JuecesTest {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;

    long dealers, antigua;
    String admin, deDealers;

    @BeforeEach
    void setUp() throws Exception {
        carga.limpiar();
        jdbc.update("update tienda set juez_activo_id = null");
        jdbc.update("delete from usuario where rol in ('TIENDA', 'JUEZ')");
        dealers = carga.tienda(ReglaEnum.DEALERS);
        antigua = carga.tienda(ReglaEnum.ANTIGUA);
        admin = token("admin", "clave-del-admin-123");
        crear("TIENDA", "dealers", null, dealers).andExpect(status().isCreated());
        deDealers = token("dealers", "clave-segura-123");
    }

    ResultActions login(String usuario, String clave) throws Exception {
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"" + usuario + "\",\"password\":\"" + clave + "\"}"));
    }

    String token(String usuario, String clave) throws Exception {
        return JsonPath.read(login(usuario, clave).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.token");
    }

    ResultActions pedir(String token, MockHttpServletRequestBuilder pedido) throws Exception {
        return mvc.perform(pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON));
    }

    ResultActions crear(String rol, String usuario, String nombre, long tienda) throws Exception {
        String json = "{\"rol\":\"" + rol + "\",\"username\":\"" + usuario + "\",\"password\":\"clave-segura-123\""
                + (nombre == null ? "" : ",\"nombre\":\"" + nombre + "\"") + ",\"tiendaId\":" + tienda + "}";
        return pedir(admin, post("/api/admin/usuarios").content(json));
    }

    long crearJuez(String usuario, String nombre, long tienda) throws Exception {
        String r = crear("JUEZ", usuario, nombre, tienda).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(r, "$.id")).longValue();
    }

    @Test
    void elAdminCreaJuecesYElPrimeroQuedaActivo() throws Exception {
        crear("JUEZ", "juez-sin-nombre", null, dealers).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Falta el nombre completo del juez"));

        long martin = crearJuez("martin", "Martín López", dealers);
        long sofia = crearJuez("sofia", "Sofía Pérez", dealers);

        pedir(admin, get("/api/admin/tiendas/" + dealers + "/jueces")).andExpect(status().isOk())
                .andExpect(jsonPath("$.juezActivoId").value(martin))
                .andExpect(jsonPath("$.jueces[*].nombre").value(org.hamcrest.Matchers.contains("Martín López", "Sofía Pérez")));
        pedir(admin, get("/api/admin/usuarios")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + martin + ")].juezActivo").value(org.hamcrest.Matchers.contains(true)))
                .andExpect(jsonPath("$[?(@.id == " + sofia + ")].juezActivo").value(org.hamcrest.Matchers.contains(false)))
                .andExpect(jsonPath("$[0].rol").value("TIENDA")); // primero el usuario de la tienda
    }

    @Test
    void soloElJuezActivoPuedeEntrarYManejaLasFechasDeSuTienda() throws Exception {
        crearJuez("martin", "Martín López", dealers);
        crearJuez("sofia", "Sofía Pérez", dealers);

        login("sofia", "clave-segura-123").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(containsString("No sos el juez activo de Magic Dealers")));
        String deMartin = JsonPath.read(login("martin", "clave-segura-123").andExpect(status().isOk())
                .andExpect(jsonPath("$.rol").value("JUEZ"))
                .andExpect(jsonPath("$.tienda.nombre").value("Magic Dealers"))
                .andReturn().getResponse().getContentAsString(), "$.token");

        pedir(deMartin, get("/api/tienda/fechas")).andExpect(status().isOk());
        pedir(deMartin, post("/api/tienda/semanas/3/no-jugada")).andExpect(status().isCreated());
        pedir(deMartin, get("/api/tienda/jueces")).andExpect(status().isOk());
        // elegir al juez activo es solo de la tienda; y el panel de admin, del admin
        pedir(deMartin, post("/api/tienda/juez").content("{\"juezId\":null}")).andExpect(status().isForbidden());
        pedir(deMartin, get("/api/admin/usuarios")).andExpect(status().isForbidden());
    }

    @Test
    void alCambiarDeJuezElAnteriorQuedaAfueraEnElMomento() throws Exception {
        crearJuez("martin", "Martín López", dealers);
        long sofia = crearJuez("sofia", "Sofía Pérez", dealers);
        String deMartin = token("martin", "clave-segura-123");

        pedir(deDealers, post("/api/tienda/juez").content("{\"juezId\":" + sofia + "}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.juezActivoId").value(sofia));

        pedir(deMartin, get("/api/tienda/fechas")).andExpect(status().isUnauthorized());
        login("martin", "clave-segura-123").andExpect(status().isForbidden());
        pedir(token("sofia", "clave-segura-123"), get("/api/tienda/fechas")).andExpect(status().isOk());

        // juez de tienda: ningún juez puede entrar
        pedir(deDealers, post("/api/tienda/juez").content("{\"juezId\":null}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.juezActivoId").doesNotExist());
        login("sofia", "clave-segura-123").andExpect(status().isForbidden());
    }

    @Test
    void sacarAlJuezActivoObligaAElegirReemplazo() throws Exception {
        long martin = crearJuez("martin", "Martín López", dealers);
        long sofia = crearJuez("sofia", "Sofía Pérez", dealers);

        pedir(admin, post("/api/admin/usuarios/" + martin + "/desactivar")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("elegí quién queda como juez")));
        pedir(admin, delete("/api/admin/usuarios/" + martin)).andExpect(status().isBadRequest());

        pedir(admin, post("/api/admin/usuarios/" + martin + "/desactivar").param("reemplazo", String.valueOf(sofia)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activo").value(false));
        pedir(admin, get("/api/admin/tiendas/" + dealers + "/jueces")).andExpect(jsonPath("$.juezActivoId").value(sofia));
        login("martin", "clave-segura-123").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(containsString("desactivado")));

        // un juez desactivado no se puede elegir hasta reactivarlo
        pedir(deDealers, post("/api/tienda/juez").content("{\"juezId\":" + martin + "}")).andExpect(status().isBadRequest());
        pedir(admin, post("/api/admin/usuarios/" + martin + "/activar")).andExpect(status().isOk());

        // borrar al activo dejando a la tienda como juez
        pedir(admin, delete("/api/admin/usuarios/" + sofia).param("reemplazo", "tienda")).andExpect(status().isNoContent());
        pedir(admin, get("/api/admin/tiendas/" + dealers + "/jueces"))
                .andExpect(jsonPath("$.juezActivoId").doesNotExist())
                .andExpect(jsonPath("$.jueces.length()").value(1));
        // sacar a un juez que no es el activo no pide reemplazo
        pedir(admin, delete("/api/admin/usuarios/" + martin)).andExpect(status().isNoContent());
    }

    @Test
    void noSePuedeElegirUnJuezDeOtraTienda() throws Exception {
        long deAntigua = crearJuez("juez-antigua", "Ana Gómez", antigua);

        pedir(deDealers, post("/api/tienda/juez").content("{\"juezId\":" + deAntigua + "}")).andExpect(status().isBadRequest());
        pedir(admin, post("/api/admin/tiendas/" + dealers + "/juez").content("{\"juezId\":" + deAntigua + "}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unaTiendaTieneUnSoloUsuarioYElAdminPuedeDesactivarlo() throws Exception {
        crear("TIENDA", "dealers-2", null, dealers).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Magic Dealers ya tiene su usuario de tienda"));

        String lista = pedir(admin, get("/api/admin/usuarios")).andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(lista, "$[0].id")).longValue();

        pedir(admin, post("/api/admin/usuarios/" + id + "/desactivar")).andExpect(status().isOk());
        pedir(deDealers, get("/api/tienda/fechas")).andExpect(status().isUnauthorized());
        login("dealers", "clave-segura-123").andExpect(status().isForbidden());

        pedir(admin, post("/api/admin/usuarios/" + id + "/activar")).andExpect(status().isOk());
        pedir(token("dealers", "clave-segura-123"), get("/api/tienda/fechas")).andExpect(status().isOk());
    }

    @Test
    void desdeElPanelNoSeCreanAdminsNiJugadores() throws Exception {
        crear("ADMIN", "otro-admin", null, dealers).andExpect(status().isBadRequest());
        crear("JUGADOR", "un-jugador", "Juan", dealers).andExpect(status().isBadRequest());
    }
}

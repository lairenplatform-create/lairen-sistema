package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.mail.Mail;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** Tiendas que se registran solas (B3): el pedido, la aprobación o el rechazo, y que quedan fuera del torneo. */
class PedidosTiendaTest extends PruebaDeIntegracion {

    static final String DRAGON = """
            {"nombre":"  Dragon Shop ","diasJuego":["Viernes","Martes","Martes"],"direccion":"Av. Corrientes 1234",
             "provincia":"CABA","ciudad":"Almagro","whatsapp":"+54 9 11 5555-1234","instagram":"@dragonshop"}""";

    ResultActions pedirTienda(String token, String datos) throws Exception {
        return pedir(token, post("/api/cuenta/tienda").content(datos));
    }

    long id(ResultActions respuesta) throws Exception {
        return ((Number) JsonPath.read(respuesta.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    @Test
    void unJugadorPideSuTiendaYElAdminLaAprueba() throws Exception {
        jugador("ana");
        carga.hacerAdmin("ana");
        String lucia = jugador("lucia");
        buzon.vaciar();

        long pedido = id(pedirTienda(lucia, DRAGON).andExpect(status().isCreated())
                .andExpect(jsonPath("$.nombre").value("Dragon Shop"))
                .andExpect(jsonPath("$.diasJuego[0]").value("Martes"))
                .andExpect(jsonPath("$.diasJuego[1]").value("Viernes"))
                .andExpect(jsonPath("$.diasJuego.length()").value(2))
                .andExpect(jsonPath("$.instagram").value("dragonshop"))
                .andExpect(jsonPath("$.estado").value("PENDIENTE")));
        Mail aviso = buzon.esperar();
        assertThat(aviso.para()).isEqualTo("ana@mail.com"); // a los admins con mail
        assertThat(aviso.texto()).contains("Dragon Shop", "lucia", "/admin/tiendas");

        pedir(lucia, get("/api/cuenta/tienda")).andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("PENDIENTE"));
        pedir(admin, get("/api/admin/pedidos-tienda")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nombre").value("Dragon Shop"))
                .andExpect(jsonPath("$[0].whatsapp").value("+54 9 11 5555-1234"))
                .andExpect(jsonPath("$[0].usuario").value("lucia"))
                .andExpect(jsonPath("$[0].email").value("lucia@mail.com"));

        pedir(admin, post("/api/admin/pedidos-tienda/" + pedido + "/aprobar")).andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("APROBADO"))
                .andExpect(jsonPath("$.tiendaId").isNumber());
        Mail aprobada = buzon.esperar();
        assertThat(aprobada.para()).isEqualTo("lucia@mail.com");
        assertThat(aprobada.texto()).contains("Dragon Shop", "/cuenta");

        // ya es su dueña, con el modo tienda, en una tienda fuera del torneo
        pedir(lucia, get("/api/auth/sesion")).andExpect(status().isOk())
                .andExpect(jsonPath("$.modos.jugador").value(true))
                .andExpect(jsonPath("$.modos.tiendas[0].tienda").value("Dragon Shop"))
                .andExpect(jsonPath("$.modos.tiendas[0].rol").value("DUENO"))
                .andExpect(jsonPath("$.modos.tiendas[0].enTorneo").value(false));
        pedir(lucia, get("/api/tienda/equipo")).andExpect(status().isOk())
                .andExpect(jsonPath("$.tienda").value("Dragon Shop"))
                .andExpect(jsonPath("$.miRol").value("DUENO"));
        pedir(lucia, get("/api/cuenta/tienda")).andExpect(jsonPath("$.estado").value("APROBADO"));
        pedir(admin, get("/api/admin/pedidos-tienda")).andExpect(jsonPath("$.length()").value(0));
        pedir(admin, get("/api/admin/tiendas")).andExpect(jsonPath("$.length()").value(4))
                .andExpect(jsonPath("$[?(@.nombre == 'Dragon Shop')].diaJuego").value("Martes, Viernes"))
                .andExpect(jsonPath("$[?(@.nombre == 'Dragon Shop')].enTorneo").value(false));
    }

    @Test
    void laTiendaNuevaQuedaFueraDelTorneo() throws Exception {
        String lucia = jugador("lucia");
        long pedido = id(pedirTienda(lucia, DRAGON));
        pedir(admin, post("/api/admin/pedidos-tienda/" + pedido + "/aprobar")).andExpect(status().isOk());
        crearSemana(1);

        pedir(null, get("/api/tiendas")).andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].enTorneo").value(true));
        pedir(lucia, get("/api/tienda/semanas")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("no juega el torneo Entretienda")));
        pedir(lucia, post("/api/tienda/eventos").content("""
                {"semana":1,"inicio":"2026-12-20T19:00","cupo":16,"topCut":null}""")).andExpect(status().isBadRequest());
        pedir(lucia, post("/api/tienda/semanas/1/no-jugada")).andExpect(status().isBadRequest());
        pedir(lucia, get("/api/tienda/eventos")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void elAdminLaRechazaConUnMotivoYSeCorrige() throws Exception {
        String lucia = jugador("lucia");
        long pedido = id(pedirTienda(lucia, DRAGON));
        buzon.vaciar();

        pedir(admin, post("/api/admin/pedidos-tienda/" + pedido + "/rechazar").content("{\"motivo\":\" \"}"))
                .andExpect(status().isBadRequest());
        pedir(admin, post("/api/admin/pedidos-tienda/" + pedido + "/rechazar")
                .content("{\"motivo\":\"No encontramos la dirección\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RECHAZADO"));
        Mail rechazo = buzon.esperar();
        assertThat(rechazo.para()).isEqualTo("lucia@mail.com");
        assertThat(rechazo.texto()).contains("No encontramos la dirección", "/tiendas/registrar");

        pedir(lucia, get("/api/cuenta/tienda")).andExpect(jsonPath("$.estado").value("RECHAZADO"))
                .andExpect(jsonPath("$.motivo").value("No encontramos la dirección"));
        pedir(admin, post("/api/admin/pedidos-tienda/" + pedido + "/aprobar")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("falta que lo corrijan")));
        pedir(admin, get("/api/admin/pedidos-tienda")).andExpect(jsonPath("$[0].estado").value("RECHAZADO"));

        pedir(lucia, put("/api/cuenta/tienda").content(DRAGON.replace("Av. Corrientes 1234", "Av. Corrientes 1500")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("PENDIENTE"))
                .andExpect(jsonPath("$.direccion").value("Av. Corrientes 1500"))
                .andExpect(jsonPath("$.motivo").doesNotExist());
        pedir(admin, post("/api/admin/pedidos-tienda/" + pedido + "/aprobar")).andExpect(status().isOk());
    }

    @Test
    void elAdminPausaYReactivaUnaTiendaNueva() throws Exception {
        String lucia = jugador("lucia");
        long tienda = ((Number) JsonPath.read(pedir(admin, post("/api/admin/pedidos-tienda/"
                + id(pedirTienda(lucia, DRAGON)) + "/aprobar")).andReturn().getResponse().getContentAsString(),
                "$.tiendaId")).longValue();

        pedir(lucia, post("/api/admin/tiendas/" + tienda + "/pausar")).andExpect(status().isForbidden());
        pedir(admin, post("/api/admin/tiendas/" + tienda + "/pausar")).andExpect(status().isOk())
                .andExpect(jsonPath("$.pausada").value(true));
        // sigue siendo jugadora, pero sin el modo tienda ni su panel
        pedir(lucia, get("/api/auth/sesion")).andExpect(status().isOk())
                .andExpect(jsonPath("$.modos.jugador").value(true))
                .andExpect(jsonPath("$.modos.tiendas.length()").value(0));
        pedir(lucia, get("/api/tienda/equipo")).andExpect(status().isForbidden());

        pedir(admin, post("/api/admin/tiendas/" + tienda + "/reactivar")).andExpect(status().isOk())
                .andExpect(jsonPath("$.pausada").value(false));
        pedir(lucia, get("/api/tienda/equipo")).andExpect(status().isOk());

        pedir(admin, post("/api/admin/tiendas/" + carga.tienda(ReglaEnum.ANTIGUA) + "/pausar"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("no se puede pausar")));
    }

    @Test
    void laCiudadYElInstagramSonOpcionales() throws Exception {
        String lucia = jugador("lucia");
        pedirTienda(lucia, DRAGON.replace("\"Almagro\"", "\"\"").replace("\"@dragonshop\"", "\"\""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ciudad").doesNotExist())
                .andExpect(jsonPath("$.instagram").doesNotExist());
    }

    @Test
    void sePuedeCancelarYVolverAPedir() throws Exception {
        String lucia = jugador("lucia");
        pedirTienda(lucia, DRAGON).andExpect(status().isCreated());
        pedirTienda(lucia, DRAGON).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Ya pediste una tienda")));

        pedir(lucia, delete("/api/cuenta/tienda")).andExpect(status().isNoContent());
        pedir(lucia, get("/api/cuenta/tienda")).andExpect(status().isNoContent());
        pedir(lucia, delete("/api/cuenta/tienda")).andExpect(status().isNotFound());
        pedirTienda(lucia, DRAGON).andExpect(status().isCreated());
    }

    @Test
    void validaLosDatosYElNombre() throws Exception {
        carga.tienda(ReglaEnum.ANTIGUA);
        String lucia = jugador("lucia");
        String tomas = jugador("tomas");

        pedirTienda(lucia, DRAGON.replace("Dragon Shop", "ANTIGUA")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("pedile a su dueño que te invite")));
        pedirTienda(lucia, DRAGON.replace("\"Viernes\"", "\"Feriado\"")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("no es un día de la semana")));
        pedirTienda(lucia, DRAGON.replace("+54 9 11 5555-1234", "")).andExpect(status().isBadRequest());
        pedirTienda(lucia, DRAGON.replace("+54 9 11 5555-1234", "llamame")).andExpect(status().isBadRequest());
        pedirTienda(lucia, DRAGON.replace("@dragonshop", "no vale con espacios")).andExpect(status().isBadRequest());
        pedirTienda(lucia, DRAGON.replace("[\"Viernes\",\"Martes\",\"Martes\"]", "[]")).andExpect(status().isBadRequest());

        pedirTienda(lucia, DRAGON).andExpect(status().isCreated());
        pedirTienda(tomas, DRAGON.replace("Dragon Shop", "dragon shop")).andExpect(status().isBadRequest()); // ya la pidió otro
        assertThat(buzon.recibir(Duration.ofMillis(300))).isNull(); // el admin de las pruebas no tiene mail
    }

    @Test
    void soloLasPideUnJugadorYSoloLasRevisaElAdmin() throws Exception {
        String dueno = crearTienda("dealers", carga.tienda(ReglaEnum.DEALERS));
        String lucia = jugador("lucia");

        pedirTienda(dueno, DRAGON).andExpect(status().isForbidden());
        pedirTienda(admin, DRAGON).andExpect(status().isForbidden());
        pedirTienda(null, DRAGON).andExpect(status().isUnauthorized());
        pedir(lucia, get("/api/admin/pedidos-tienda")).andExpect(status().isForbidden());
        pedir(dueno, get("/api/admin/tiendas")).andExpect(status().isForbidden());
    }
}

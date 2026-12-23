package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.mail.Mail;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Sumar a una cuenta lo que se jugó sin ella: lo pide la persona y lo resuelve el admin. */
class HistorialTest extends PruebaDeIntegracion {

    long viejo;
    long antigua;

    @BeforeEach
    void unoQueJugoSinCuenta() {
        antigua = carga.tienda(ReglaEnum.ANTIGUA);
        viejo = carga.jugador("Lucía P.");
        long otro = carga.jugador("Otro");
        carga.evento(antigua, 1, EstadoEvento.TERMINADA).resultado(viejo, 1, 9).resultado(otro, 2, 6).guardar();
    }

    long jugadorDe(String usuario) {
        return jdbc.queryForObject("select jugador_id from usuario where username = ?", Long.class, usuario);
    }

    void pedirElViejo(String token) throws Exception {
        pedir(token, post("/api/cuenta/historial").content("{\"jugadorId\":" + viejo + "}")).andExpect(status().isOk());
    }

    long pedidoPendiente() throws Exception {
        return ((Number) JsonPath.read(pedir(admin, get("/api/admin/historiales")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$[0].id")).longValue();
    }

    @Test
    void loPideYElAdminSeLoSuma() throws Exception {
        String lucia = jugador("lucia");
        pedir(lucia, get("/api/cuenta/historial")).andExpect(status().isNoContent());
        // sin tildes; ella tiene cuenta, así que no sale
        pedir(lucia, get("/api/cuenta/historial/buscar").param("q", "luci")).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].jugadorId").value(viejo)).andExpect(jsonPath("$[0].eventos").value(1))
                .andExpect(jsonPath("$[0].tiendas[0]").value("Antigua")).andExpect(jsonPath("$[0].desde").isNotEmpty());
        pedir(lucia, get("/api/cuenta/historial/buscar").param("q", " ")).andExpect(jsonPath("$.length()").value(0));

        pedirElViejo(lucia);
        pedir(lucia, post("/api/cuenta/historial").content("{\"jugadorId\":" + viejo + "}")).andExpect(status().isBadRequest());
        pedir(lucia, get("/api/cuenta/historial")).andExpect(jsonPath("$.nombre").value("Lucía P."));
        pedir(lucia, get("/api/admin/historiales")).andExpect(status().isForbidden());
        pedir(admin, get("/api/admin/historiales")).andExpect(jsonPath("$[0].username").value("lucia"))
                .andExpect(jsonPath("$[0].jugadorId").value(jugadorDe("lucia"))).andExpect(jsonPath("$[0].choque").isEmpty())
                .andExpect(jsonPath("$[0].quiere[0].puesto").value(1)).andExpect(jsonPath("$[0].tiene.length()").value(0));

        buzon.vaciar();
        pedir(admin, post("/api/admin/historiales/" + pedidoPendiente() + "/aprobar")).andExpect(status().isNoContent());
        Mail aviso = buzon.esperar();
        assertThat(aviso.para()).isEqualTo("lucia@mail.com");
        pedir(null, get("/api/jugadores/" + jugadorDe("lucia"))).andExpect(jsonPath("$.historial.length()").value(1))
                .andExpect(jsonPath("$.historial[0].jugaron").value(2)).andExpect(jsonPath("$.temporada").isNumber());
        pedir(lucia, get("/api/cuenta/historial")).andExpect(status().isNoContent());
        pedir(lucia, get("/api/cuenta/historial/buscar").param("q", "lucia")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void elAdminVeLaCuentaYLeSumaSinPedido() throws Exception {
        String lucia = jugador("lucia");
        pedirElViejo(lucia);
        long suyo = jugadorDe("lucia");
        pedir(lucia, get("/api/admin/jugadores")).andExpect(status().isForbidden());
        pedir(admin, get("/api/admin/jugadores")).andExpect(jsonPath("$[0].username").value("lucia")).andExpect(jsonPath("$[0].sanciones").value(0));
        pedir(admin, get("/api/admin/jugadores/sin-cuenta")).andExpect(jsonPath("$.length()").value(2));

        pedir(admin, post("/api/admin/jugadores/merge").content("{\"origenId\":" + viejo + ",\"destinoId\":" + suyo + "}")).andExpect(status().isOk());
        pedir(admin, get("/api/admin/historiales")).andExpect(jsonPath("$.length()").value(0)); // ya no hace falta
        pedir(admin, get("/api/admin/jugadores/" + suyo)).andExpect(jsonPath("$.email").value("lucia@mail.com"))
                .andExpect(jsonPath("$.jugados[0].evento").value("Semana 1")).andExpect(jsonPath("$.sanciones.length()").value(0))
                .andExpect(jsonPath("$.sumados[0].nombre").value("Lucía P.")).andExpect(jsonPath("$.sumados[0].eventos").value(1));
        pedir(admin, get("/api/admin/jugadores/" + viejo)).andExpect(status().isNotFound());
    }

    @Test
    void siLoPidieronDosSoloSeSumaAUno() throws Exception {
        String lucia = jugador("lucia");
        String luz = jugador("luz");
        pedirElViejo(lucia);
        pedirElViejo(luz);
        pedir(admin, post("/api/admin/historiales/" + pedidoPendiente() + "/aprobar")).andExpect(status().isNoContent());
        pedir(admin, post("/api/admin/historiales/" + pedidoPendiente() + "/aprobar")).andExpect(status().isBadRequest());
        pedir(luz, delete("/api/cuenta/historial")).andExpect(status().isNoContent());
        pedir(admin, get("/api/admin/historiales")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void siJugaronElMismoEventoNoSeSumaYSeRechazaConMotivo() throws Exception {
        String lucia = jugador("lucia");
        carga.evento(antigua, 2, EstadoEvento.TERMINADA).resultado(jugadorDe("lucia"), 1, 9).resultado(viejo, 2, 6).guardar();
        pedirElViejo(lucia);
        long pedido = pedidoPendiente();
        pedir(admin, get("/api/admin/historiales")).andExpect(jsonPath("$[0].choque").value("Semana 2"));
        pedir(admin, post("/api/admin/historiales/" + pedido + "/aprobar")).andExpect(status().isBadRequest());
        pedir(admin, post("/api/admin/historiales/" + pedido + "/rechazar").content("{\"motivo\":\" \"}")).andExpect(status().isBadRequest());
        buzon.vaciar();
        pedir(admin, post("/api/admin/historiales/" + pedido + "/rechazar").content("{\"motivo\":\"Jugaron los dos\"}")).andExpect(status().isNoContent());
        assertThat(buzon.esperar().texto()).contains("Jugaron los dos", "/cuenta/historial");
        pedirElViejo(lucia); // lo puede volver a pedir
    }
}

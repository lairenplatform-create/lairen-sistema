package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.ReglaEnum;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** Tipos de evento (B6): las tiendas crean torneos, el admin los especiales, y nada de eso suma en las tablas. */
class EventosTest extends PruebaDeIntegracion {

    long id(ResultActions respuesta) throws Exception {
        return ((Number) JsonPath.read(respuesta.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    @Test
    void unaTiendaNuevaCreaSuTorneoYSeVeEnEventos() throws Exception {
        String lucia = jugador("lucia");
        long pedido = id(pedir(lucia, post("/api/cuenta/tienda").content(PedidosTiendaTest.DRAGON)));
        pedir(admin, post("/api/admin/pedidos-tienda/" + pedido + "/aprobar")).andExpect(status().isOk());

        long torneo = id(pedir(lucia, post("/api/tienda/torneos")
                        .content("{\"nombre\":\" \",\"inicio\":\"%s\",\"cupo\":16,\"topCut\":4}".formatted(MANANA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo").value("TORNEO"))
                .andExpect(jsonPath("$.nombre").value("Torneo de Dragon Shop"))
                .andExpect(jsonPath("$.mejorDeSuizo").value(1)) // B7: a 1 salvo que digan otra cosa
                .andExpect(jsonPath("$.mejorDeTop").value(1)));
        // B7: el top se elige aparte, el formato es texto libre y solo se juega a 1 o a 3
        pedir(lucia, post("/api/tienda/torneos").content(
                        "{\"inicio\":\"%s\",\"cupo\":16,\"topCut\":4,\"mejorDeTop\":3,\"formato\":\" Sealed \"}".formatted(MANANA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mejorDeSuizo").value(1))
                .andExpect(jsonPath("$.mejorDeTop").value(3))
                .andExpect(jsonPath("$.formato").value("Sealed"));
        pedir(lucia, post("/api/tienda/torneos").content(
                        "{\"inicio\":\"%s\",\"cupo\":16,\"mejorDeSuizo\":2}".formatted(MANANA)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Se juega a 1 o al mejor de 3."));

        // van antes que la liga; el de Sealed es a la misma hora y se creó después
        pedir(null, get("/api/eventos")).andExpect(jsonPath("$[1].id").value(torneo))
                .andExpect(jsonPath("$[1].tipo").value("TORNEO"));
        pedir(lucia, post("/api/tienda/eventos/" + torneo + "/inscripciones").content("{\"nombre\":\"Ana\"}"))
                .andExpect(status().isOk());
        // un torneo de tienda no lo lleva el admin
        pedir(admin, post("/api/tienda/eventos/" + torneo + "/inscripciones").content("{\"nombre\":\"Beto\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void elAdminCreaUnEspecialEnUnaConvencion() throws Exception {
        String especial = "{\"convencion\":{\"nombre\":\"Comic-Con\",\"direccion\":\"Costa Salguero\"},\"tipo\":\"COPA\",\"inicio\":\"%s\",\"cupo\":32}";
        long copa = id(pedir(admin, post("/api/admin/eventos").content(especial.formatted(MANANA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tienda").value("Comic-Con"))
                .andExpect(jsonPath("$.nombre").value("Copa de Comic-Con")));
        // otro evento en la misma convención usa el mismo lugar
        pedir(admin, post("/api/admin/eventos").content(especial.formatted(MANANA))).andExpect(status().isCreated());
        assertThat(jdbc.queryForObject("select count(*) from tienda where convencion", Long.class)).isEqualTo(1);

        // no es una tienda: no aparece en las listas, y la lleva el admin
        pedir(null, get("/api/tiendas/todas")).andExpect(jsonPath("$[?(@.nombre == 'Comic-Con')]").isEmpty());
        pedir(admin, post("/api/tienda/eventos/" + copa + "/inscripciones").content("{\"nombre\":\"Ana\"}"))
                .andExpect(status().isOk());

        pedir(admin, post("/api/admin/eventos").content("{\"tipo\":\"COPA\",\"inicio\":\"%s\",\"cupo\":8}".formatted(MANANA)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Elegí una tienda o poné los datos de la convención."));
    }

    @Test
    void elAdminCreaUnEspecialYLoLlevanElYLaTienda() throws Exception {
        long dealers = carga.tienda(ReglaEnum.DEALERS);
        String tienda = crearTienda("dealers", dealers);
        String especial = "{\"tiendaId\":%d,\"tipo\":\"%s\",\"nombre\":\"Regional Buenos Aires\",\"inicio\":\"%s\",\"cupo\":32}";

        long regional = id(pedir(admin, post("/api/admin/eventos").content(especial.formatted(dealers, "REGIONAL", MANANA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo").value("REGIONAL"))
                .andExpect(jsonPath("$.nombre").value("Regional Buenos Aires")));
        pedir(admin, post("/api/admin/eventos").content(especial.formatted(dealers, "TORNEO", MANANA)))
                .andExpect(status().isBadRequest());
        pedir(tienda, post("/api/admin/eventos").content(especial.formatted(dealers, "COPA", MANANA)))
                .andExpect(status().isForbidden());

        pedir(admin, post("/api/tienda/eventos/" + regional + "/inscripciones").content("{\"nombre\":\"Ana\"}"))
                .andExpect(status().isOk());
        pedir(tienda, post("/api/tienda/eventos/" + regional + "/inscripciones").content("{\"nombre\":\"Beto\"}"))
                .andExpect(status().isOk());
        pedir(tienda, get("/api/tienda/eventos")).andExpect(jsonPath("$[0].id").value(regional));
    }

    @Test
    void loQueSeJuegaFueraDeLaLigaVaAlPerfilPeroNoALasTablas() throws Exception {
        long antigua = carga.tienda(ReglaEnum.ANTIGUA);
        long mateo = carga.jugador("Mateo");
        long liga = carga.evento(antigua, 1, EstadoEvento.TERMINADA).resultado(mateo, 1, 9).guardar();
        long copa = carga.evento(antigua, 2, EstadoEvento.TERMINADA).resultado(mateo, 2, 6).guardar();
        jdbc.update("update evento set liga_id = null, tipo = 'COPA', nombre = 'Copa Antigua' where id = ?", copa);

        pedir(null, get("/api/tablas/general")).andExpect(jsonPath("$.filas[0].total").value(9));
        pedir(null, get("/api/jugadores/" + mateo))
                .andExpect(jsonPath("$.historial.length()").value(2))
                .andExpect(jsonPath("$.historial[?(@.eventoId == " + copa + ")].nombre").value("Copa Antigua"))
                .andExpect(jsonPath("$.historial[?(@.eventoId == " + liga + ")].tipo").value("TORNEO"))
                .andExpect(jsonPath("$.porTienda[?(@.tiendaId == " + antigua + ")].puntosBrutos").value(9));
    }
}

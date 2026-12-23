package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.ReglaEnum;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** B8: la deck list se pega tal cual; la ven el juez y el rival, y los subtipos salen al terminar. */
class DeckListTest extends PruebaDeIntegracion {

    static final String LISTA = """
            Subtipos: DEMONIO INSECTO
            Reino: (total: 45)
            CONSQUITO x4
            Bóveda: (total: 15)
            RELIQUIA DEL DOLOR x1
            """;

    ResultActions cargar(String jugador, long evento, String texto) throws Exception {
        return pedir(jugador, put("/api/eventos/" + evento + "/inscripcion/lista")
                .content("{\"texto\":%s}".formatted(texto == null ? "null" : "\"" + texto.replace("\n", "\\n") + "\"")));
    }

    @Test
    void elJuezYElRivalVenLaListaYLosSubtiposSalenAlTerminar() throws Exception {
        String dealers = crearTienda("dealers", carga.tienda(ReglaEnum.DEALERS));
        Number id = JsonPath.read(pedir(dealers, post("/api/tienda/torneos").content(
                        "{\"inicio\":\"%s\",\"cupo\":16,\"pideLista\":true,\"verMazo\":true}".formatted(MANANA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.pideLista").value(true))
                .andExpect(jsonPath("$.verMazo").value(true))
                .andReturn().getResponse().getContentAsString(), "$.id");
        long evento = id.longValue();
        String ana = jugador("jugana");
        String beto = jugador("jugbeto");

        cargar(ana, evento, LISTA).andExpect(status().isBadRequest()); // primero se anota
        for (String j : new String[] {ana, beto}) {
            pedir(j, post("/api/eventos/" + evento + "/inscripcion")).andExpect(status().isCreated());
        }
        cargar(ana, evento, LISTA).andExpect(status().isNoContent());
        cargar(beto, evento, "Subtipos: DRAGON\nReino: (total: 45)").andExpect(status().isNoContent());
        pedir(ana, get("/api/cuenta/inscripciones")).andExpect(jsonPath("$[0].deckList").value(LISTA.strip()));
        // a quien suma la tienda le llega el mail para terminar la cuenta y cargarla
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Caro"))).andExpect(status().isOk());
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/inscripciones").content(quien("Dani")))
                .andExpect(status().isOk());
        // el juez la ve; el público no
        pedir(dealers, get("/api/tienda/eventos/" + evento + "/inscripciones"))
                .andExpect(jsonPath("$.anotados[?(@.nombre == 'jugana Pérez')].deckList").value(LISTA.strip()));
        pedir(null, get("/api/eventos/" + evento + "/inscriptos"))
                .andExpect(jsonPath("$..deckList").isEmpty());

        // la tienda les avisa a los que faltan, una vez por hora
        buzon.vaciar();
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/avisar-mazo")).andExpect(status().isNoContent());
        assertThat(java.util.List.of(buzon.esperar().asunto(), buzon.esperar().asunto())).allMatch(a -> a.startsWith("Falta tu mazo"));
        assertThat(buzon.recibir(java.time.Duration.ofMillis(300))).isNull();
        pedir(dealers, post("/api/tienda/eventos/" + evento + "/avisar-mazo")).andExpect(status().isTooManyRequests());

        // pasado el plazo no se cambia
        jdbc.update("update evento set lista_hasta = now() - interval '1 minute' where id = ?", evento);
        cargar(ana, evento, "otra").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Ya cerró la carga de listas: si hace falta cambiarla, hablá con el juez."));

        String juez = "/api/tienda/eventos/" + evento;
        pedir(dealers, post(juez + "/presentes")).andExpect(status().isOk());
        pedir(dealers, post(juez + "/empezar")).andExpect(status().isOk());
        pedir(dealers, post(juez + "/rondas/generar")).andExpect(status().isOk());
        // ana y beto en la misma mesa
        long rivalDeAna = jdbc.queryForObject("""
                select case when m.jugador_a_id = j.id then m.jugador_b_id else m.jugador_a_id end from emparejamiento m
                join jugador j on j.id in (m.jugador_a_id, m.jugador_b_id) where j.nombre = 'jugana Pérez'""", Long.class);
        long idBeto = jdbc.queryForObject("select id from jugador where nombre = 'jugbeto Pérez'", Long.class);
        if (rivalDeAna != idBeto) {
            pedir(dealers, post(juez + "/rondas/borrador/intercambio")
                    .content("{\"jugadorA\":%d,\"jugadorB\":%d}".formatted(rivalDeAna, idBeto))).andExpect(status().isOk());
        }
        pedir(dealers, post(juez + "/rondas/publicar")).andExpect(status().isOk());
        // B9: la lista del rival se ve solo en los 5 minutos de ver el mazo, que arrancan con el reloj
        pedir(ana, get("/api/cuenta/mesa")).andExpect(jsonPath("$.listaRival").doesNotExist());
        pedir(dealers, post(juez + "/rondas/reloj")).andExpect(status().isOk());
        pedir(ana, get("/api/cuenta/mesa")).andExpect(jsonPath("$.listaRival").value("Subtipos: DRAGON\nReino: (total: 45)"))
                .andExpect(jsonPath("$.reloj.finMazo").exists());
        jdbc.update("update evento set reloj_inicio = now() - interval '6 minutes' where id = ?", evento);
        pedir(ana, get("/api/cuenta/mesa")).andExpect(jsonPath("$.listaRival").doesNotExist())
                .andExpect(jsonPath("$.reloj.finPartida").exists());
        pedir(ana, post("/api/cuenta/mesa/reporte").content("{\"gamesMios\":1,\"gamesRival\":0}")).andExpect(status().isOk());
        pedir(null, get("/api/eventos/" + evento)).andExpect(jsonPath("$.standing[0].subtipos").doesNotExist());

        jdbc.update("update evento set estado = 'TERMINADA' where id = ?", evento);
        pedir(null, get("/api/eventos/" + evento))
                .andExpect(jsonPath("$.standing[0].jugador.nombre").value("jugana Pérez"))
                .andExpect(jsonPath("$.standing[0].subtipos").value("DEMONIO INSECTO"))
                .andExpect(jsonPath("$.standing[1].subtipos").value("DRAGON"));
    }
}

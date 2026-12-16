package com.lairen.torneo.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.service.JugadorService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Endpoints públicos con datos cargados directo en la base (CargaDePrueba):
 *
 * Semana 1
 *   Dealers (terminada): Mateo 9, Carlos 6, Lucía 3
 *     R1 Mateo le gana 2-1 a Carlos (mesa 1); Lucía bye
 *     R2 Carlos y Lucía empatan
 *     Finals Mateo le gana 2-0 a Lucía
 *   Antigua (EN CURSO): Carlos 3, Mateo 0
 *     R1 Carlos le gana 2-0 a Mateo; R2 Mateo vs Carlos en juego
 *   Citadel (terminada): "Mateo 2da cuenta" 6, Carlos 3   <- después se une a Mateo
 *     R1 Mateo 2da le gana 2-1 a Carlos
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class})
class PublicoControllerTest {

    @Autowired MockMvc mvc;
    @Autowired CargaDePrueba carga;
    @Autowired JugadorService jugadorService;

    long dealers, antigua, citadel;
    long eventoDealers, eventoAntigua, eventoCitadel;
    long mateo, carlos, lucia, mateoSegunda;

    @BeforeEach
    void setUp() {
        carga.limpiar();
        dealers = carga.tienda(ReglaEnum.DEALERS);
        antigua = carga.tienda(ReglaEnum.ANTIGUA);
        citadel = carga.tienda(ReglaEnum.CITADEL);
        mateo = carga.jugador("Mateo");
        carlos = carga.jugador("Carlos");
        lucia = carga.jugador("Lucía");
        mateoSegunda = carga.jugador("Mateo 2da cuenta");

        eventoDealers = carga.evento(dealers, 1, EstadoEvento.TERMINADA)
                .resultado(mateo, 1, 9).resultado(carlos, 2, 6).resultado(lucia, 3, 3)
                .ganada(1, 1, mateo, carlos, 2, 1)
                .bye(1, lucia)
                .empate(2, 1, carlos, lucia)
                .partido(3, "Finals", 1, mateo, lucia, mateo, 2, 0, false)
                .guardar();
        eventoAntigua = carga.evento(antigua, 1, EstadoEvento.EN_CURSO)
                .resultado(carlos, 1, 3).resultado(mateo, 2, 0)
                .ganada(1, 1, carlos, mateo, 2, 0)
                .enJuego(2, 1, mateo, carlos)
                .guardar();
        eventoCitadel = carga.evento(citadel, 1, EstadoEvento.TERMINADA)
                .resultado(mateoSegunda, 1, 6).resultado(carlos, 2, 3)
                .ganada(1, 1, mateoSegunda, carlos, 2, 1)
                .guardar();

        jugadorService.unir(mateoSegunda, mateo);
    }

    @Test
    void listaLasTiendas() throws Exception {
        mvc.perform(get("/api/tiendas"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].nombre", contains("Magic Dealers", "Antigua", "Card Citadel")))
                .andExpect(jsonPath("$[*].diaJuego", contains("Lunes", "Martes", "Viernes")))
                .andExpect(jsonPath("$[1].direccion").value("Av. Cabildo 3652, C1429AAU Cdad. Autónoma de Buenos Aires"));
    }

    @Test
    void laTablaGeneralIncluyeElEventoEnCursoYLasCuentasUnidas() throws Exception {
        // semana abierta (Antigua en curso): sin descarte. Mateo 9 + 0 + 6 = 15; Carlos 6 + 3 + 3 = 12
        mvc.perform(get("/api/tablas/general"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.provisoria").value(true))
                .andExpect(jsonPath("$.filas[*].jugador.nombre", contains("Mateo", "Carlos", "Lucía")))
                .andExpect(jsonPath("$.filas[*].total", contains(15, 12, 3)))
                .andExpect(jsonPath("$.filas[0].jugador.id").value(mateo));
    }

    @Test
    void laTablaDeTiendaSumaSusEventos() throws Exception {
        mvc.perform(get("/api/tablas/tiendas/" + dealers))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tienda").value("Magic Dealers"))
                .andExpect(jsonPath("$.regla").value("DEALERS"))
                .andExpect(jsonPath("$.provisoria").value(false))
                .andExpect(jsonPath("$.filas[*].total", contains(9, 6, 3))); // todas las tiendas suman igual, sin extras

        mvc.perform(get("/api/tablas/tiendas/9999")).andExpect(status().isNotFound());
    }

    @Test
    void listaLosEventosConFiltros() throws Exception {
        mvc.perform(get("/api/eventos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].id").value(eventoCitadel)) // la más reciente primero
                .andExpect(jsonPath("$[0].cargadaPor").doesNotExist());
        mvc.perform(get("/api/eventos").param("estado", "EN_CURSO"))
                .andExpect(jsonPath("$[*].id", contains((int) eventoAntigua)))
                .andExpect(jsonPath("$[0].provisoria").value(true));
        mvc.perform(get("/api/eventos").param("tienda", String.valueOf(dealers)))
                .andExpect(jsonPath("$[*].id", contains((int) eventoDealers)));
    }

    @Test
    void elDetalleDeUnEventoTraeStandingConRecordYRondas() throws Exception {
        mvc.perform(get("/api/eventos/" + eventoDealers))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.evento.estado").value("TERMINADA"))
                .andExpect(jsonPath("$.rondaActual").value(3))
                .andExpect(jsonPath("$.standing[*].jugador.nombre", contains("Mateo", "Carlos", "Lucía")))
                .andExpect(jsonPath("$.standing[0].record.victorias").value(2))
                .andExpect(jsonPath("$.standing[2].record.byes").value(1))
                .andExpect(jsonPath("$.standing[2].record.empates").value(1))
                .andExpect(jsonPath("$.rondas[*].etiqueta", contains("1", "2", "Finals")))
                .andExpect(jsonPath("$.rondas[0].partidos[0].mesa").value(1))
                .andExpect(jsonPath("$.rondas[0].partidos[0].gamesGanador").value(2))
                .andExpect(jsonPath("$.rondas[0].partidos[1].resultado").value("BYE"))
                .andExpect(jsonPath("$.rondas[1].partidos[0].resultado").value("EMPATE"));
    }

    @Test
    void enElEventoEnCursoUnPartidoSinResultadoEstaEnJuegoNoEmpatado() throws Exception {
        mvc.perform(get("/api/eventos/" + eventoAntigua))
                .andExpect(jsonPath("$.evento.provisoria").value(true))
                .andExpect(jsonPath("$.rondaActual").value(2))
                .andExpect(jsonPath("$.rondas[1].partidos[0].resultado").value("EN_JUEGO"));

        mvc.perform(get("/api/eventos/999999")).andExpect(status().isNotFound());
    }

    @Test
    void elBuscadorIgnoraAcentosYNoMuestraCuentasUnidas() throws Exception {
        mvc.perform(get("/api/jugadores").param("buscar", "LUCIA"))
                .andExpect(jsonPath("$[*].nombre", contains("Lucía")))
                .andExpect(jsonPath("$[0].posicionGeneral").value(3));
        mvc.perform(get("/api/jugadores").param("buscar", "mateo"))
                .andExpect(jsonPath("$[*].nombre", contains("Mateo")));
        mvc.perform(get("/api/jugadores"))
                .andExpect(jsonPath("$", hasSize(3)));
    }

    @Test
    void elPerfilDeUnaCuentaUnidaEsElDelPrincipalConTodosSusDatos() throws Exception {
        mvc.perform(get("/api/jugadores/" + mateoSegunda))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(mateo))
                .andExpect(jsonPath("$.nombre").value("Mateo"))
                .andExpect(jsonPath("$.posicionGeneral").value(1))
                .andExpect(jsonPath("$.totalGeneral").value(15))
                .andExpect(jsonPath("$.eventosJugados").value(3))
                .andExpect(jsonPath("$.eventosDisputados").value(3))
                // Dealers 2V, Antigua 1D (+1 en juego, no cuenta), Citadel 1V
                .andExpect(jsonPath("$.record.victorias").value(3))
                .andExpect(jsonPath("$.record.derrotas").value(1))
                .andExpect(jsonPath("$.porcentajeVictorias").value(75.0))
                // puntos brutos: Dealers 9 (60 %), Antigua 0, Citadel 6 (40 %)
                .andExpect(jsonPath("$.porTienda[*].puntosBrutos", contains(9, 0, 6)))
                .andExpect(jsonPath("$.porTienda[0].porcentaje").value(60.0))
                .andExpect(jsonPath("$.porTienda[0].totalTabla").value(9))
                .andExpect(jsonPath("$.porTienda[0].posicionTabla").value(1))
                .andExpect(jsonPath("$.porTienda[1].posicionTabla", nullValue())) // Antigua en curso: no entra
                .andExpect(jsonPath("$.historial", hasSize(3)));

        mvc.perform(get("/api/jugadores/999999")).andExpect(status().isNotFound());
    }

    @Test
    void losPartidosDelJugadorSeFiltranPorTienda() throws Exception {
        mvc.perform(get("/api/jugadores/" + mateo + "/partidos").param("tienda", String.valueOf(dealers)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].etiquetaRonda").value("Finals")) // lo más reciente primero
                .andExpect(jsonPath("$[0].rival.nombre").value("Lucía"))
                .andExpect(jsonPath("$[0].resultado").value("VICTORIA"))
                .andExpect(jsonPath("$[0].gamesAFavor").value(2))
                .andExpect(jsonPath("$[0].gamesEnContra").value(0));
        mvc.perform(get("/api/jugadores/" + mateo + "/partidos"))
                .andExpect(jsonPath("$", hasSize(5))); // incluye el de la cuenta unida
    }

    @Test
    void elCaraACaraJuntaLasCuentasUnidas() throws Exception {
        // Mateo-Carlos: Dealers (gana Mateo), Antigua R1 (gana Carlos) y R2 (en juego), Citadel (gana Mateo 2da)
        mvc.perform(get("/api/jugadores/" + mateo + "/vs/" + carlos))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jugador.jugador.nombre").value("Mateo"))
                .andExpect(jsonPath("$.jugador.victorias").value(2))
                .andExpect(jsonPath("$.rival.victorias").value(1))
                .andExpect(jsonPath("$.empates").value(0))
                .andExpect(jsonPath("$.partidos", hasSize(4)));

        mvc.perform(get("/api/jugadores/" + mateo + "/vs/" + mateoSegunda)).andExpect(status().isBadRequest());
    }
}

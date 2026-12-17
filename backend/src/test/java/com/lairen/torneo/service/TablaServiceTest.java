package com.lairen.torneo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.groups.Tuple.tuple;

import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Entretienda;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.service.tabla.ReglasLiga;
import java.time.LocalDate;
import java.util.List;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.service.tabla.FilaTablaGeneral;
import com.lairen.torneo.service.tabla.TablaGeneral;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.context.annotation.Import;

/**
 * Arma la tabla de un Entretienda desde la base (Postgres real con Testcontainers). Cada tienda tiene su liga y
 * el Entretienda suma las tres (B19). Las semanas salen del día de cada fecha (lunes a domingo).
 *
 * Semana del 24/11/2025 (cerrada), ejemplo del README:
 *   Antigua  Carlos 12, Mateo 10
 *   Dealers  Mateo 15, Carlos 10
 *   Citadel  "Mateo (2da cuenta)" 15, Carlos 9   <- unido a Mateo
 * Semana del 1/12/2025 (abierta):
 *   Dealers  EN CURSO: Carlos 6, Mateo 3 (provisorio)
 *   Antigua  PRÓXIMA (todavía no se jugó)
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({
        TestcontainersConfiguration.class, TablaService.class,
        TiendaRepository.class, EventoRepository.class, JugadorRepository.class,
        ResultadoEventoRepository.class, PartidoRepository.class
})
class TablaServiceTest {

    static final LocalDate JUEVES = LocalDate.of(2025, 11, 27);

    @Autowired TablaService servicio;
    @Autowired TestEntityManager em;
    @Autowired TiendaRepository tiendas;

    Tienda dealers, antigua, citadel;
    Jugador mateo, carlos, mateoSegundaCuenta;
    Entretienda temporada;

    @BeforeEach
    void setUp() {
        dealers = tiendas.buscarPorRegla(ReglaEnum.DEALERS).orElseThrow();
        antigua = tiendas.buscarPorRegla(ReglaEnum.ANTIGUA).orElseThrow();
        citadel = tiendas.buscarPorRegla(ReglaEnum.CITADEL).orElseThrow();
        temporada = new Entretienda("Temporada I", null);
        temporada.cambiarLigas(List.of(liga(dealers), liga(antigua), liga(citadel)));
        em.persist(temporada);

        mateo = em.persist(new Jugador("Mateo"));
        carlos = em.persist(new Jugador("Carlos"));
        mateoSegundaCuenta = new Jugador("Mateo (2da cuenta)");
        mateoSegundaCuenta.setUnidoA(mateo);
        em.persist(mateoSegundaCuenta);

        Evento antigua1 = fecha(antigua, JUEVES.minusDays(1), EstadoEvento.TERMINADA);
        resultado(antigua1, carlos, 1, 12);
        resultado(antigua1, mateo, 2, 10);
        Evento dealers1 = fecha(dealers, JUEVES, EstadoEvento.TERMINADA);
        resultado(dealers1, mateo, 1, 15);
        resultado(dealers1, carlos, 2, 10);
        em.persist(new Partido(dealers1, 1, "1", mateo, carlos, mateo, false));
        Evento citadel1 = fecha(citadel, JUEVES.plusDays(2), EstadoEvento.TERMINADA);
        resultado(citadel1, mateoSegundaCuenta, 1, 15);
        resultado(citadel1, carlos, 2, 9);

        Evento dealers2 = fecha(dealers, JUEVES.plusWeeks(1), EstadoEvento.EN_CURSO);
        em.persist(new ResultadoEvento(dealers2, carlos, 1, 6, new BigDecimal("0.5"), true));
        em.persist(new ResultadoEvento(dealers2, mateo, 2, 3, new BigDecimal("0.5"), true));
        fecha(antigua, JUEVES.plusWeeks(1).plusDays(1), EstadoEvento.PROXIMA);

        em.flush();
        em.clear();
    }

    Liga liga(Tienda tienda) {
        return em.persist(new Liga(tienda, "Liga de " + tienda.getNombre(), new ReglasLiga(3, 1, 0, 0, 0, 0), false, false, null));
    }

    Evento fecha(Tienda tienda, LocalDate dia, EstadoEvento estado) {
        Evento f = new Evento(tienda, TipoEvento.TORNEO, null, null);
        f.setEstado(estado);
        f.setDia(dia);
        f.setDefinitiva(estado == EstadoEvento.TERMINADA);
        f.setLiga(temporada.getLigas().stream().filter(l -> l.getTienda().equals(tienda)).findFirst().orElseThrow());
        return em.persist(f);
    }

    void resultado(Evento evento, Jugador jugador, int posicion, int puntos) {
        em.persist(new ResultadoEvento(evento, jugador, posicion, puntos, new BigDecimal("0.5"), false));
    }

    TablaGeneral tabla() {
        return servicio.tablaGeneral(em.find(Entretienda.class, temporada.getId()));
    }

    @Test
    void laGeneralSumaLaSemanaCerradaConDescarteYLaAbiertaConElEventoEnCurso() {
        TablaGeneral tabla = tabla();

        assertThat(tabla.provisoria()).isTrue();
        // Mateo 30 (semana 1) + 3 (en curso) = 33; Carlos 22 + 6 = 28
        assertThat(tabla.filas())
                .extracting(FilaTablaGeneral::posicion, FilaTablaGeneral::nombre, FilaTablaGeneral::total,
                        FilaTablaGeneral::eventosJugados)
                .containsExactly(tuple(1, "Mateo", 33, 4), tuple(2, "Carlos", 28, 4));
        assertThat(tabla.filas().get(0).semanas())
                .extracting(FilaTablaGeneral.SemanaDeJugador::numero, FilaTablaGeneral.SemanaDeJugador::cerrada)
                .containsExactly(tuple(1, true), tuple(2, false));
    }

    @Test
    void elJugadorUnidoSeCuentaComoElDestinoYNoApareceSolo() {
        assertThat(tabla().filas()).extracting(FilaTablaGeneral::jugadorId)
                .containsExactlyInAnyOrder(mateo.getId(), carlos.getId());
    }

    @Test
    void soloSumaLasLigasDelEntretiendaYSinEntretiendaEstaVacia() {
        Entretienda soloAntigua = new Entretienda("Solo Antigua", null);
        soloAntigua.cambiarLigas(List.of(em.find(Entretienda.class, temporada.getId()).getLigas().get(1)));
        em.persist(soloAntigua);

        assertThat(servicio.tablaGeneral(soloAntigua).filas()).extracting(FilaTablaGeneral::nombre, FilaTablaGeneral::total)
                .containsExactly(tuple("Carlos", 12), tuple("Mateo", 10));
        assertThat(servicio.tablaGeneral(null).filas()).isEmpty();
    }
}

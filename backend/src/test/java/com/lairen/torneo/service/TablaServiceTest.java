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
import com.lairen.torneo.entity.Semana;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.SemanaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.FilaTablaGeneral;
import com.lairen.torneo.service.tabla.TablaGeneral;
import com.lairen.torneo.service.tabla.TablaTienda;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.context.annotation.Import;

/**
 * Arma las tablas desde la base (Postgres real con Testcontainers):
 *
 * Semana 1 (cerrada), ejemplo del README:
 *   Antigua  Carlos 12, Mateo 10
 *   Dealers  Mateo 15, Carlos 10
 *   Citadel  "Mateo (2da cuenta)" 15, Carlos 9   <- unido a Mateo
 * Semana 2 (abierta):
 *   Dealers  EN CURSO: Carlos 6, Mateo 3 (provisorio)
 *   Antigua  NO JUGADA
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({
        TestcontainersConfiguration.class, TablaService.class,
        TiendaRepository.class, SemanaRepository.class, EventoRepository.class, JugadorRepository.class,
        ResultadoEventoRepository.class, PartidoRepository.class
})
class TablaServiceTest {

    @Autowired TablaService servicio;
    @Autowired TestEntityManager em;
    @Autowired TiendaRepository tiendas;

    Tienda dealers, antigua, citadel;
    Jugador mateo, carlos, mateoSegundaCuenta;

    @BeforeEach
    void setUp() {
        dealers = tiendas.buscarPorRegla(ReglaEnum.DEALERS).orElseThrow();
        antigua = tiendas.buscarPorRegla(ReglaEnum.ANTIGUA).orElseThrow();
        citadel = tiendas.buscarPorRegla(ReglaEnum.CITADEL).orElseThrow();

        mateo = em.persist(new Jugador("Mateo"));
        carlos = em.persist(new Jugador("Carlos"));
        mateoSegundaCuenta = new Jugador("Mateo (2da cuenta)");
        mateoSegundaCuenta.setUnidoA(mateo);
        em.persist(mateoSegundaCuenta);

        Semana s1 = em.persist(new Semana(1));
        Evento antigua1 = terminado(antigua, s1);
        resultado(antigua1, carlos, 1, 12);
        resultado(antigua1, mateo, 2, 10);
        Evento dealers1 = terminado(dealers, s1);
        resultado(dealers1, mateo, 1, 15);
        resultado(dealers1, carlos, 2, 10);
        em.persist(new Partido(dealers1, 1, "1", mateo, carlos, mateo, false));
        Evento citadel1 = terminado(citadel, s1);
        resultado(citadel1, mateoSegundaCuenta, 1, 15);
        resultado(citadel1, carlos, 2, 9);

        Semana s2 = em.persist(new Semana(2));
        Evento dealers2 = em.persist(new Evento(dealers, s2, EstadoEvento.EN_CURSO, null));
        em.persist(new ResultadoEvento(dealers2, carlos, 1, 6, new BigDecimal("0.5"), true));
        em.persist(new ResultadoEvento(dealers2, mateo, 2, 3, new BigDecimal("0.5"), true));
        em.persist(Evento.noJugado(antigua, s2, null));

        em.flush();
        em.clear();
    }

    Evento terminado(Tienda tienda, Semana semana) {
        Evento f = new Evento(tienda, semana, EstadoEvento.TERMINADA, null);
        f.setDefinitiva(true);
        return em.persist(f);
    }

    void resultado(Evento evento, Jugador jugador, int posicion, int puntos) {
        em.persist(new ResultadoEvento(evento, jugador, posicion, puntos, new BigDecimal("0.5"), false));
    }

    @Test
    void laGeneralSumaLaSemanaCerradaConDescarteYLaAbiertaConElEventoEnCurso() {
        TablaGeneral tabla = servicio.tablaGeneral();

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
        TablaGeneral tabla = servicio.tablaGeneral();

        assertThat(tabla.filas()).extracting(FilaTablaGeneral::jugadorId)
                .containsExactlyInAnyOrder(mateo.getId(), carlos.getId());
    }

    @Test
    void laTablaDeTiendaUsaSoloLasTerminadasYAvisaSiHayUnaEnCurso() {
        TablaTienda tabla = servicio.tablaTienda(dealers.getId());

        assertThat(tabla.tienda()).isEqualTo("Magic Dealers");
        assertThat(tabla.provisoria()).isTrue();
        // solo el evento terminado: Mateo 15, Carlos 10
        assertThat(tabla.filas()).extracting(FilaTabla::nombre, FilaTabla::total, FilaTabla::eventosJugados)
                .containsExactly(tuple("Mateo", 15, 1), tuple("Carlos", 10, 1));
    }

    @Test
    void unEventoNoJugadoNoCuentaEnLaTablaDeSuTienda() {
        TablaTienda tabla = servicio.tablaTienda(antigua.getId());

        assertThat(tabla.provisoria()).isFalse();
        assertThat(tabla.filas()).extracting(FilaTabla::nombre, FilaTabla::total)
                .containsExactly(tuple("Carlos", 12), tuple("Mateo", 10));
        assertThat(tabla.filas()).allSatisfy(f -> assertThat(f.eventos()).hasSize(1));
    }

    @Test
    void laTablaDeTiendaTambienResuelveLosMerges() {
        TablaTienda tabla = servicio.tablaTienda(citadel.getId());

        assertThat(tabla.filas()).extracting(FilaTabla::jugadorId, FilaTabla::nombre, FilaTabla::total)
                .containsExactly(tuple(mateo.getId(), "Mateo", 15), tuple(carlos.getId(), "Carlos", 9));
    }

    @Test
    void unaTiendaInexistenteEsNoEncontrada() {
        assertThatThrownBy(() -> servicio.tablaTienda(9999))
                .isInstanceOf(NoEncontradoException.class);
    }
}

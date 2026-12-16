package com.lairen.torneo.repository;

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
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.persistence.autoconfigure.PersistenceExceptionTranslationAutoConfiguration;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;

/**
 * Verifica la migración V1 y los repositorios contra un Postgres real (Testcontainers):
 * datos iniciales, consultas HQL, restricciones y borrado en cascada.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
// El slice @DataJpaTest no trae la traducción de excepciones que la app sí tiene:
// sin esto los @Repository propios lanzarían la excepción cruda de Hibernate.
@ImportAutoConfiguration(PersistenceExceptionTranslationAutoConfiguration.class)
@Import({
        TestcontainersConfiguration.class,
        TiendaRepository.class,
        SemanaRepository.class,
        JugadorRepository.class,
        EventoRepository.class,
        ResultadoEventoRepository.class,
        PartidoRepository.class
})
class EsquemaTest {

    @Autowired TestEntityManager em;
    @Autowired TiendaRepository tiendas;
    @Autowired SemanaRepository semanas;
    @Autowired JugadorRepository jugadores;
    @Autowired EventoRepository eventos;
    @Autowired ResultadoEventoRepository resultados;
    @Autowired PartidoRepository partidos;

    Tienda dealers;
    Tienda antigua;
    Semana semana1;
    Jugador mateo;
    Jugador carlos;

    @BeforeEach
    void setUp() {
        dealers = tiendas.buscarPorRegla(ReglaEnum.DEALERS).orElseThrow();
        antigua = tiendas.buscarPorRegla(ReglaEnum.ANTIGUA).orElseThrow();
        semana1 = semanas.guardar(new Semana(1));
        mateo = jugadores.guardar(new Jugador("Mateo"));
        carlos = jugadores.guardar(new Jugador("Carlos"));
    }

    @Test
    void lasTresTiendasVienenCargadasPorLaMigracion() {
        assertThat(tiendas.listarTodos())
                .extracting(Tienda::getNombre, Tienda::getRegla)
                .containsExactly(
                        tuple("Magic Dealers", ReglaEnum.DEALERS),
                        tuple("Antigua", ReglaEnum.ANTIGUA),
                        tuple("Card Citadel", ReglaEnum.CITADEL));
    }

    @Test
    void buscaPorNumeroDeSemana() {
        assertThat(semanas.buscarPorNumero(1)).contains(semana1);
        assertThat(semanas.buscarPorNumero(2)).isEmpty();
    }

    @Test
    void guardaUnEventoConResultadosYPartidos() {
        Evento evento = eventos.guardar(new Evento(dealers, semana1, EstadoEvento.TERMINADA, null));
        resultados.guardar(new ResultadoEvento(evento, carlos, 2, 6, new BigDecimal("0.5000"), false));
        resultados.guardar(new ResultadoEvento(evento, mateo, 1, 9, new BigDecimal("0.6250"), false));
        partidos.guardar(new Partido(evento, 2, "2", carlos, null, carlos, false)); // bye
        partidos.guardar(new Partido(evento, 1, "1", mateo, carlos, mateo, false));
        em.flush();
        em.clear();

        assertThat(resultados.listarPorEvento(evento.getId()))
                .extracting(r -> r.getJugador().getNombre(), ResultadoEvento::getPuntos, ResultadoEvento::getDatoOponente)
                .containsExactly(
                        tuple("Mateo", 9, new BigDecimal("0.6250000000")),
                        tuple("Carlos", 6, new BigDecimal("0.5000000000")));
        assertThat(partidos.listarPorEvento(evento.getId()))
                .extracting(Partido::getRonda, Partido::esBye)
                .containsExactly(tuple(1, false), tuple(2, true));
    }

    @Test
    void unEventoNoJugadoNaceDefinitiva() {
        Evento noJugado = eventos.guardar(Evento.noJugado(antigua, semana1, null));
        eventos.flush();

        assertThat(noJugado.getEstado()).isEqualTo(EstadoEvento.NO_JUGADA);
        assertThat(noJugado.isDefinitiva()).isTrue();
        assertThat(eventos.listarPorSemana(semana1.getId())).containsExactly(noJugado);
    }

    @Test
    void noPuedeHaberDosEventosDeLaMismaTiendaEnUnaSemana() {
        eventos.guardar(new Evento(dealers, semana1, EstadoEvento.TERMINADA, null));

        // con IDs IDENTITY, Hibernate hace el INSERT en el persist: el error salta en guardar()
        assertThatThrownBy(() -> eventos.guardar(new Evento(dealers, semana1, EstadoEvento.PROXIMA, null)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void elGanadorTieneQueSerUnoDeLosDosJugadores() {
        Jugador otro = jugadores.guardar(new Jugador("Otro"));
        Evento evento = eventos.guardar(new Evento(dealers, semana1, EstadoEvento.EN_CURSO, null));

        assertThatThrownBy(() -> partidos.guardar(new Partido(evento, 1, "1", mateo, carlos, otro, true)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void borrarPorEventoReemplazaLosResultadosDeEsaEvento() {
        Evento evento = eventos.guardar(new Evento(dealers, semana1, EstadoEvento.EN_CURSO, null));
        resultados.guardar(new ResultadoEvento(evento, mateo, 1, 3, null, true));
        partidos.guardar(new Partido(evento, 1, "1", mateo, carlos, mateo, true));
        em.flush();

        assertThat(resultados.borrarPorEvento(evento.getId())).isEqualTo(1);
        assertThat(partidos.borrarPorEvento(evento.getId())).isEqualTo(1);
        assertThat(resultados.contar()).isZero();
        assertThat(partidos.contar()).isZero();
    }

    @Test
    void borrarUnEventoBorraSusResultadosYPartidos() {
        Evento evento = eventos.guardar(new Evento(dealers, semana1, EstadoEvento.TERMINADA, null));
        resultados.guardar(new ResultadoEvento(evento, mateo, 1, 9, null, false));
        partidos.guardar(new Partido(evento, 1, "1", mateo, carlos, null, false)); // empate
        em.flush();
        em.clear();

        eventos.borrar(evento);
        eventos.flush();

        assertThat(eventos.contar()).isZero();
        assertThat(resultados.contar()).isZero();
        assertThat(partidos.contar()).isZero();
    }
}

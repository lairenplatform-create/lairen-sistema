package com.lairen.torneo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.SemanaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.context.annotation.Import;

/** Evento no jugado, resumen y borrado de eventos, contra Postgres real. */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({
        TestcontainersConfiguration.class, CargaDePrueba.class, EventoService.class,
        TiendaRepository.class, SemanaRepository.class, EventoRepository.class, JugadorRepository.class,
        ResultadoEventoRepository.class, PartidoRepository.class, UsuarioRepository.class, MiembroTiendaRepository.class
})
class EventoServiceTest {

    @Autowired EventoService servicio;
    @Autowired CargaDePrueba carga;
    @Autowired TestEntityManager em;
    @Autowired EventoRepository eventos;
    @Autowired SemanaRepository semanas;
    @Autowired JugadorRepository jugadores;
    @Autowired ResultadoEventoRepository resultados;
    @Autowired PartidoRepository partidos;

    long dealers, antigua;
    long mateo, carlos, lucia;

    @BeforeEach
    void setUp() {
        dealers = carga.tienda(ReglaEnum.DEALERS);
        antigua = carga.tienda(ReglaEnum.ANTIGUA);
        mateo = carga.jugador("Mateo");
        carlos = carga.jugador("Carlos");
        lucia = carga.jugador("Lucía");
    }

    /** Dealers, semana 1, terminada: Mateo, Carlos y Lucía, con un partido y un bye. */
    long eventoDeDealers() {
        return carga.evento(dealers, 1, EstadoEvento.TERMINADA)
                .resultado(mateo, 1, 6).resultado(carlos, 2, 3).resultado(lucia, 3, 3)
                .ganada(1, 1, mateo, carlos, 2, 1)
                .bye(1, lucia)
                .guardar();
    }

    @Test
    void marcarNoJugadaCreaLaSemanaYElEvento() {
        long id = servicio.marcarNoJugada(antigua, 2, null);

        Evento evento = eventos.buscarPorId(id).orElseThrow();
        assertThat(evento.getEstado()).isEqualTo(EstadoEvento.NO_JUGADA);
        assertThat(evento.isDefinitiva()).isTrue();
        assertThat(semanas.buscarPorNumero(2)).isPresent();
    }

    @Test
    void noSePuedeMarcarNoJugadaSiLaTiendaYaTieneEventoEsaSemana() {
        servicio.marcarNoJugada(antigua, 2, null);

        assertThatThrownBy(() -> servicio.marcarNoJugada(antigua, 2, null))
                .isInstanceOf(DatoInvalidoException.class)
                .hasMessageContaining("ya tiene un evento de Antigua");
        assertThatThrownBy(() -> servicio.marcarNoJugada(antigua, 0, null))
                .isInstanceOf(DatoInvalidoException.class);
        assertThatThrownBy(() -> servicio.marcarNoJugada(9999, 3, null))
                .isInstanceOf(NoEncontradoException.class);
    }

    @Test
    void elResumenTraeTiendaSemanaYEstado() {
        long id = eventoDeDealers();

        EventoResponse resumen = servicio.resumen(id);

        assertThat(resumen.tienda()).isEqualTo("Magic Dealers");
        assertThat(resumen.semana()).isEqualTo(1);
        assertThat(resumen.estado()).isEqualTo(EstadoEvento.TERMINADA);
        assertThat(resumen.definitiva()).isTrue();
        assertThat(resumen.dia()).isEqualTo(CargaDePrueba.DIA);
        assertThatThrownBy(() -> servicio.resumen(999999)).isInstanceOf(NoEncontradoException.class);
    }

    @Test
    void borrarUnEventoBorraSusResultadosPartidosYJugadoresSinResultados() {
        long id = eventoDeDealers();
        em.flush();
        em.clear();

        servicio.borrar(id);
        em.flush();

        assertThat(eventos.contar()).isZero();
        assertThat(resultados.contar()).isZero();
        assertThat(partidos.contar()).isZero();
        assertThat(jugadores.contar()).isZero(); // solo jugaban ese evento: no quedan en el buscador
        assertThatThrownBy(() -> servicio.borrar(id)).isInstanceOf(NoEncontradoException.class);
    }

    @Test
    void alBorrarUnEventoQuedanLosJugadoresQueJugaronOtras() {
        long dealers1 = eventoDeDealers();
        carga.evento(antigua, 1, EstadoEvento.TERMINADA).resultado(mateo, 1, 3).guardar();
        em.flush();
        em.clear();

        servicio.borrar(dealers1);
        em.flush();

        assertThat(jugadores.listarTodos()).extracting(Jugador::getNombre).containsExactly("Mateo");
    }

    @Test
    void alBorrarUnEventoNoSePierdenLasUnionesDeJugadores() {
        long id = eventoDeDealers();
        // Lucía tiene una segunda cuenta, unida a ella, sin resultados propios
        Jugador segunda = jugadores.guardar(new Jugador("Lucía (2)"));
        segunda.setUnidoA(jugadores.referencia(lucia));
        em.flush();
        em.clear();

        servicio.borrar(id);
        em.flush();
        em.clear();

        // Mateo y Carlos se borran; Lucía y su cuenta unida quedan, para no perder la unión
        assertThat(jugadores.listarTodos()).extracting(Jugador::getNombre)
                .containsExactlyInAnyOrder("Lucía", "Lucía (2)");
        assertThat(jugadores.buscarPorId(segunda.getId()).orElseThrow().getUnidoA().getId()).isEqualTo(lucia);
    }
}

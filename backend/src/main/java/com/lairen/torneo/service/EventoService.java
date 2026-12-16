package com.lairen.torneo.service;

import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Semana;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.SemanaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Eventos: consulta para el panel, evento no jugado y borrado (RF-07, RF-09).
 * El alta y la gestión de un evento jugado (inscripción, rondas, resultados) llegan en S5 a S7.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class EventoService {

    private final EventoRepository eventos;
    private final TiendaRepository tiendas;
    private final SemanaRepository semanas;
    private final JugadorRepository jugadores;
    private final UsuarioRepository usuarios;

    /** Un evento lista para devolver en la API. */
    @Transactional(readOnly = true)
    public EventoResponse resumen(long eventoId) {
        return eventos.buscarConDetalle(eventoId)
                .map(EventoResponse::de)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
    }

    /** Igual que {@link #resumen}, para el panel de una tienda (sin nombres de admin). */
    @Transactional(readOnly = true)
    public EventoResponse resumenParaTienda(long eventoId) {
        return eventos.buscarConDetalle(eventoId)
                .map(EventoResponse::paraTienda)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
    }

    /** Los eventos y las semanas son del torneo Entretienda: una tienda que no lo juega no tiene (B3). */
    public static Tienda delTorneo(Tienda tienda) {
        if (!tienda.isEnTorneo()) {
            throw new DatoInvalidoException(tienda.getNombre()
                    + " no juega el torneo Entretienda: sus propios torneos y ligas llegan más adelante.");
        }
        return tienda;
    }

    /** La tienda no hizo su evento esa semana (RF-09): vale 0 para todos. Devuelve el id del evento. */
    public long marcarNoJugada(long tiendaId, int numeroSemana, Long usuarioId) {
        Tienda tienda = delTorneo(tiendas.buscarPorId(tiendaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId)));
        Semana semana = semanaObtenerOCrear(numeroSemana);
        verificarQueLaTiendaNoTengaEvento(semana, tienda);
        Usuario usuario = usuarioId == null ? null : usuarios.referencia(usuarioId);
        Evento evento = eventos.guardar(Evento.noJugado(tienda, semana, usuario));
        log.info("{} marcada como no jugada en la semana {}", tienda.getNombre(), numeroSemana);
        return evento.getId();
    }

    /**
     * Borra el evento; sus resultados, partidos y premios se borran en cascada (RF-07). Después borra
     * los jugadores que quedaron sin ningún resultado (solo jugaban ese evento), para que no sigan
     * apareciendo en el buscador.
     */
    public void borrar(long eventoId) {
        Evento evento = eventos.buscarPorId(eventoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        eventos.borrar(evento);
        eventos.flush(); // el borrado en cascada ocurre en la base: hay que enviarlo antes de mirar huérfanos
        int jugadoresBorrados = jugadores.borrarSinResultados();
        log.info("Evento {} borrado ({} jugadores sin resultados borrados)", eventoId, jugadoresBorrados);
    }

    private Semana semanaObtenerOCrear(int numero) {
        if (numero <= 0) {
            throw new DatoInvalidoException("El número de semana tiene que ser mayor que 0");
        }
        return semanas.buscarPorNumero(numero).orElseGet(() -> {
            log.info("Semana {} creada", numero);
            return semanas.guardar(new Semana(numero));
        });
    }

    private void verificarQueLaTiendaNoTengaEvento(Semana semana, Tienda tienda) {
        if (semana.getId() != null && eventos.listarPorSemana(semana.getId()).stream()
                .anyMatch(f -> f.getTienda().equals(tienda))) {
            throw new DatoInvalidoException("La semana " + semana.getNumero() + " ya tiene un evento de "
                    + tienda.getNombre());
        }
    }
}

package com.lairen.torneo.service;

import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.LigaRepository;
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
    private final InscripcionRepository inscripciones;
    private final TiendaRepository tiendas;
    private final JugadorRepository jugadores;
    private final UsuarioRepository usuarios;
    private final LigaRepository ligas;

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

    /**
     * Borra el evento; sus resultados, partidos y premios se borran en cascada (RF-07). Después borra
     * los jugadores que quedaron sin ningún resultado (solo jugaban ese evento), para que no sigan
     * apareciendo en el buscador.
     */
    public void borrar(long eventoId) {
        Evento evento = eventos.buscarPorId(eventoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        ligas.buscarPorRepechaje(eventoId).ifPresent(l -> { // B20: se puede volver a armar
            l.setRepechaje(null);
            l.setRepechajeArmado(false);
        });
        inscripciones.listarDeEvento(eventoId).forEach(inscripciones::borrar); // cargadas en la sesión: Hibernate no deja que apunten a un evento borrado
        eventos.borrar(evento);
        eventos.flush(); // el borrado en cascada ocurre en la base: hay que enviarlo antes de mirar huérfanos
        int jugadoresBorrados = jugadores.borrarSinResultados();
        log.info("Evento {} borrado ({} jugadores sin resultados borrados)", eventoId, jugadoresBorrados);
    }
}

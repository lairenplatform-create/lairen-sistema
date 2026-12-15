package com.lairen.torneo.service;

import com.lairen.torneo.dto.FechaResponse;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Semana;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.SemanaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Fechas: consulta para el panel, fecha no jugada y borrado (RF-07, RF-09).
 * El alta y la gestión de una fecha jugada (inscripción, rondas, resultados) llegan en S5 a S7.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class FechaService {

    private final FechaRepository fechas;
    private final TiendaRepository tiendas;
    private final SemanaRepository semanas;
    private final JugadorRepository jugadores;
    private final UsuarioRepository usuarios;

    /** Una fecha lista para devolver en la API. */
    @Transactional(readOnly = true)
    public FechaResponse resumen(long fechaId) {
        return fechas.buscarConDetalle(fechaId)
                .map(FechaResponse::de)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
    }

    /** Igual que {@link #resumen}, para el panel de una tienda (sin nombres de admin). */
    @Transactional(readOnly = true)
    public FechaResponse resumenParaTienda(long fechaId) {
        return fechas.buscarConDetalle(fechaId)
                .map(FechaResponse::paraTienda)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
    }

    /** Las fechas y las semanas son del torneo Entretienda: una tienda que no lo juega no tiene (B3). */
    public static Tienda delTorneo(Tienda tienda) {
        if (!tienda.isEnTorneo()) {
            throw new DatoInvalidoException(tienda.getNombre()
                    + " no juega el torneo Entretienda: sus propios torneos y ligas llegan más adelante.");
        }
        return tienda;
    }

    /** La tienda no hizo su fecha esa semana (RF-09): vale 0 para todos. Devuelve el id de la fecha. */
    public long marcarNoJugada(long tiendaId, int numeroSemana, Long usuarioId) {
        Tienda tienda = delTorneo(tiendas.buscarPorId(tiendaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId)));
        Semana semana = semanaObtenerOCrear(numeroSemana);
        verificarQueLaTiendaNoTengaFecha(semana, tienda);
        Usuario usuario = usuarioId == null ? null : usuarios.referencia(usuarioId);
        Fecha fecha = fechas.guardar(Fecha.noJugada(tienda, semana, usuario));
        log.info("{} marcada como no jugada en la semana {}", tienda.getNombre(), numeroSemana);
        return fecha.getId();
    }

    /**
     * Borra la fecha; sus resultados, partidos y premios se borran en cascada (RF-07). Después borra
     * los jugadores que quedaron sin ningún resultado (solo jugaban esa fecha), para que no sigan
     * apareciendo en el buscador.
     */
    public void borrar(long fechaId) {
        Fecha fecha = fechas.buscarPorId(fechaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        fechas.borrar(fecha);
        fechas.flush(); // el borrado en cascada ocurre en la base: hay que enviarlo antes de mirar huérfanos
        int jugadoresBorrados = jugadores.borrarSinResultados();
        log.info("Fecha {} borrada ({} jugadores sin resultados borrados)", fechaId, jugadoresBorrados);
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

    private void verificarQueLaTiendaNoTengaFecha(Semana semana, Tienda tienda) {
        if (semana.getId() != null && fechas.listarPorSemana(semana.getId()).stream()
                .anyMatch(f -> f.getTienda().equals(tienda))) {
            throw new DatoInvalidoException("La semana " + semana.getNumero() + " ya tiene una fecha de "
                    + tienda.getNombre());
        }
    }
}

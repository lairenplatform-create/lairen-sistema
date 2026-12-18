package com.lairen.torneo.service;

import com.lairen.torneo.dto.PasesEventoResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.OrigenPase;
import com.lairen.torneo.entity.PaseNacional;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.TipoSancion;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.SancionRepository;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.PaseNacionalRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** B20: los pases al Nacional. Un jugador tiene pase si tiene alguno, por cualquier vía; el pase baja en cascada. */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class PaseService {

    private final PaseNacionalRepository pases;
    private final LigaRepository ligas;
    private final EventoRepository eventos;
    private final ResultadoEventoRepository resultados;
    private final SancionRepository sanciones;

    /** B21: los que dan pases que confirma el admin. */
    static final List<TipoEvento> CON_PASES = List.of(TipoEvento.REGIONAL, TipoEvento.WINTER_CUP, TipoEvento.SUMMER_CUP);

    /** B21: cuántos pases da según los que jugaron. */
    static int cupos(TipoEvento tipo, int jugaron) {
        return switch (tipo) {
            case REGIONAL -> jugaron <= 8 ? 1 : jugaron <= 16 ? 2 : jugaron <= 50 ? 4 : jugaron <= 100 ? 8 : 16;
            case WINTER_CUP, SUMMER_CUP -> 4;
            default -> 0;
        };
    }

    @Transactional(readOnly = true)
    public List<PasesEventoResponse> paraConfirmar() {
        Set<Long> tienen = conPase();
        return eventos.listarPasesSinConfirmar(CON_PASES).stream().map(e -> {
            List<ResultadoEvento> orden = resultados.listarPorEvento(e.getId());
            return respuesta(e, orden, elegidos(e, orden, tienen));
        }).toList();
    }

    /** Da los pases de la propuesta (una sola vez) y deja el evento marcado. */
    public PasesEventoResponse confirmar(long eventoId) {
        Evento evento = eventos.bloquear(eventoId).orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        if (!CON_PASES.contains(evento.getTipo()) || evento.getEstado() != EstadoEvento.TERMINADA || evento.isPasesConfirmados()) {
            throw new DatoInvalidoException(evento.isPasesConfirmados() ? "Los pases de este evento ya están confirmados."
                    : "Solo se confirman los pases de un regional o una Winter/Summer Cup terminados.");
        }
        List<ResultadoEvento> orden = resultados.listarPorEvento(eventoId);
        List<ResultadoEvento> elegidos = elegidos(evento, orden, conPase());
        elegidos.forEach(r -> dar(r.getJugador(), OrigenPase.EVENTO, null, evento, "Puesto " + r.getPosicion() + " en " + evento.getNombre()));
        evento.setPasesConfirmados(true);
        return respuesta(evento, orden, elegidos);
    }

    /** En el orden final, los primeros sin pase y sin descalificación, hasta llenar los cupos (cascada). */
    private List<ResultadoEvento> elegidos(Evento evento, List<ResultadoEvento> orden, Set<Long> tienen) {
        Set<Long> afuera = new HashSet<>(tienen);
        sanciones.listarPorEvento(evento.getId()).stream().filter(s -> s.getTipo() == TipoSancion.DESCALIFICACION)
                .forEach(s -> afuera.add(s.getInscripcion().getJugador().principal().getId()));
        return orden.stream().filter(r -> afuera.add(r.getJugador().principal().getId()))
                .limit(cupos(evento.getTipo(), orden.size())).toList();
    }

    private static PasesEventoResponse respuesta(Evento evento, List<ResultadoEvento> orden, List<ResultadoEvento> elegidos) {
        return new PasesEventoResponse(evento.getId(), evento.getNombre(), evento.getTienda().getNombre(), evento.getTipo(),
                orden.size(), cupos(evento.getTipo(), orden.size()), elegidos.stream()
                .map(r -> new PasesEventoResponse.Propuesto(r.getPosicion(), r.getJugador().principal().getId(),
                        r.getJugador().principal().getNombre())).toList(), evento.isPasesConfirmados());
    }

    /** Los ids (principales, siguiendo las uniones) de los que ya tienen pase. */
    @Transactional(readOnly = true)
    public Set<Long> conPase() {
        return pases.listarConJugador().stream().map(p -> p.getJugador().principal().getId()).collect(Collectors.toSet());
    }

    public void dar(Jugador jugador, OrigenPase origen, Liga liga, Evento evento, String motivo) {
        pases.guardar(new PaseNacional(jugador.principal(), origen, liga, evento, motivo));
        log.info("Pase al Nacional para {}: {}", jugador.principal().getNombre(), motivo);
    }

    /** Cascada: el pase va al primero del orden que todavía no tenga. Null si todos tienen. */
    public Jugador darEnCascada(List<Jugador> enOrden, OrigenPase origen, Liga liga, Evento evento, String motivo) {
        Set<Long> tienen = conPase();
        Jugador elegido = enOrden.stream().map(Jugador::principal).filter(j -> !tienen.contains(j.getId())).findFirst().orElse(null);
        if (elegido != null) {
            dar(elegido, origen, liga, evento, motivo);
        }
        return elegido;
    }

    /** Al terminar un repechaje, su pase va al primero sin pase del orden final (el campeón, si no sacó otro). */
    public void alTerminar(Evento evento, List<Jugador> enOrden) {
        if (evento.getTipo() != TipoEvento.REPECHAJE) {
            return;
        }
        Liga liga = ligas.buscarPorRepechaje(evento.getId()).orElse(null);
        darEnCascada(enOrden, OrigenPase.REPECHAJE, liga, evento,
                "Repechaje de " + (liga == null ? evento.getNombre() : liga.getNombre()));
    }
}

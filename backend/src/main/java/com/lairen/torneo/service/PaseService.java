package com.lairen.torneo.service;

import com.lairen.torneo.dto.PasesEventoResponse;
import com.lairen.torneo.dto.PasesExtraRequest;
import com.lairen.torneo.dto.publico.ClasificadoResponse;
import com.lairen.torneo.dto.publico.PerfilResponse;
import com.lairen.torneo.dto.publico.TemporadaResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.OrigenPase;
import com.lairen.torneo.entity.PaseNacional;
import com.lairen.torneo.entity.PosicionLiga;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Temporada;
import com.lairen.torneo.entity.TipoSancion;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PosicionLigaRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.SancionRepository;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.PaseNacionalRepository;
import com.lairen.torneo.repository.TemporadaRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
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
    private final PosicionLigaRepository posiciones;
    private final JugadorRepository jugadores;
    private final TemporadaRepository temporadas;

    /** B22: la lista pública de una temporada (B23; por defecto la abierta), el más reciente primero. */
    @Transactional(readOnly = true)
    public List<ClasificadoResponse> clasificados(Integer temporada) {
        return pases.listarDeTemporada(temporada == null ? abierta() : temporada).stream().map(ClasificadoResponse::de).toList();
    }

    /** B22: los motivos de sus pases (con sus cuentas unidas) de la temporada abierta o la siguiente, para su perfil. */
    @Transactional(readOnly = true)
    public List<String> motivosDe(Set<Long> cuentas) {
        int desde = abierta();
        return pases.listarConJugador().stream().filter(p -> p.getTemporada() >= desde && cuentas.contains(p.getJugador().getId()))
                .map(PaseNacional::getMotivo).toList();
    }

    // ------------------------------------------------------------------ B23: temporadas

    @Transactional(readOnly = true)
    public int abierta() {
        return temporadas.abierta().getAnio();
    }

    @Transactional(readOnly = true)
    public List<TemporadaResponse> temporadas() {
        return temporadas.listarTodos().stream().map(TemporadaResponse::de).toList();
    }

    /** El admin cierra la abierta y abre la siguiente: lo que se juegue desde ahora cuenta para ese Nacional. */
    public TemporadaResponse cerrarTemporada() {
        Temporada vieja = temporadas.bloquearAbierta();
        vieja.cerrar();
        Temporada nueva = temporadas.guardar(new Temporada(vieja.getAnio() + 1));
        log.info("Temporada {} cerrada; abierta la {}", vieja.getAnio(), nueva.getAnio());
        return TemporadaResponse.de(nueva);
    }

    /** Campeón y subcampeón del último Nacional: inscripción gratis a los Regionales de la temporada abierta. */
    @Transactional(readOnly = true)
    public Set<Long> conRegionalGratis() {
        return pases.listarDeTemporada(abierta()).stream().filter(p -> p.getOrigen() == OrigenPase.NACIONAL)
                .map(p -> p.getJugador().principal().getId()).collect(Collectors.toSet());
    }

    /** Su puesto en el último Nacional terminado, solo si quedó entre los 32 primeros. */
    @Transactional(readOnly = true)
    public PerfilResponse.Nacional puestoEnNacional(Set<Long> cuentas) {
        return eventos.ultimoTerminado(TipoEvento.NACIONAL).flatMap(e -> resultados.listarPorEvento(e.getId()).stream()
                        .filter(r -> r.getPosicion() <= 32 && cuentas.contains(r.getJugador().getId())).findFirst()
                        .map(r -> new PerfilResponse.Nacional(e.getId(), e.getNombre(), r.getPosicion())))
                .orElse(null);
    }

    /** B22: pases de más del admin, en cascada: a los siguientes sin pase de un evento terminado o una liga cerrada. */
    public List<ClasificadoResponse> extra(PasesExtraRequest pedido) {
        if ((pedido.eventoId() == null) == (pedido.ligaId() == null)) {
            throw new DatoInvalidoException("Elegí un evento o una liga.");
        }
        Set<Long> tienen = conPase();
        Liga liga = null;
        Evento evento = null;
        List<Jugador> elegidos;
        if (pedido.eventoId() != null) {
            evento = eventos.bloquear(pedido.eventoId()).orElseThrow(() -> new NoEncontradoException("No existe el evento " + pedido.eventoId()));
            if (evento.getEstado() != EstadoEvento.TERMINADA || (CON_PASES.contains(evento.getTipo()) && !evento.isPasesConfirmados())) {
                throw new DatoInvalidoException(evento.getEstado() != EstadoEvento.TERMINADA ? "El evento todavía no terminó."
                        : "Confirmá primero los pases de " + evento.getNombre() + ".");
            }
            elegidos = elegidos(evento, resultados.listarPorEvento(evento.getId()), tienen, pedido.cantidad()).stream()
                    .map(ResultadoEvento::getJugador).toList();
        } else {
            liga = ligas.buscarConTienda(pedido.ligaId()).orElseThrow(() -> new NoEncontradoException("No existe la liga " + pedido.ligaId()));
            if (!liga.cerrada()) {
                throw new DatoInvalidoException("La liga todavía no está cerrada.");
            }
            Set<Long> afuera = new HashSet<>(tienen);
            elegidos = posiciones.listarDeLiga(liga.getId()).stream().map(PosicionLiga::getJugadorId).filter(Objects::nonNull)
                    .map(id -> jugadores.buscarPorId(id).orElseThrow().principal())
                    .filter(j -> afuera.add(j.getId())).limit(pedido.cantidad()).toList();
        }
        String de = evento != null ? evento.getNombre() : liga.getNombre();
        if (elegidos.isEmpty()) {
            throw new DatoInvalidoException("En " + de + " no queda nadie sin pase.");
        }
        String motivo = "Pase extra en " + de + (pedido.motivo() == null || pedido.motivo().isBlank() ? "" : ": " + pedido.motivo().strip());
        Liga deLiga = liga;
        Evento deEvento = evento;
        elegidos.forEach(j -> dar(j, OrigenPase.EXTRA, deLiga, deEvento, motivo));
        return elegidos.stream().map(j -> new ClasificadoResponse(j.principal().getId(), j.principal().getNombre(), OrigenPase.EXTRA,
                motivo, null)).toList();
    }

    /** B21: los que dan pases que confirma el admin (B23: también el Nacional, para el siguiente). */
    static final List<TipoEvento> CON_PASES = List.of(TipoEvento.REGIONAL, TipoEvento.WINTER_CUP, TipoEvento.SUMMER_CUP,
            TipoEvento.NACIONAL);

    /** B21: cuántos pases da según los que jugaron. */
    static int cupos(TipoEvento tipo, int jugaron) {
        return switch (tipo) {
            case REGIONAL -> jugaron <= 8 ? 1 : jugaron <= 16 ? 2 : jugaron <= 50 ? 4 : jugaron <= 100 ? 8 : 16;
            case WINTER_CUP, SUMMER_CUP -> 4;
            case NACIONAL -> 2;
            default -> 0;
        };
    }

    @Transactional(readOnly = true)
    public List<PasesEventoResponse> paraConfirmar() {
        int abierta = abierta();
        return eventos.listarPasesSinConfirmar(CON_PASES).stream().map(e -> {
            List<ResultadoEvento> orden = resultados.listarPorEvento(e.getId());
            int temporada = paraTemporada(e, abierta);
            return respuesta(e, orden, elegidos(e, orden, conPase(temporada), cupos(e.getTipo(), orden.size())), temporada);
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
        int temporada = paraTemporada(evento, abierta());
        List<ResultadoEvento> elegidos = elegidos(evento, orden, conPase(temporada), cupos(evento.getTipo(), orden.size()));
        for (int i = 0; i < elegidos.size(); i++) {
            ResultadoEvento r = elegidos.get(i);
            if (evento.getTipo() == TipoEvento.NACIONAL) {
                dar(r.getJugador(), OrigenPase.NACIONAL, null, evento, (i == 0 ? "Campeón" : "Subcampeón") + " de " + evento.getNombre()
                        + ": pase directo e inscripción gratis a los Regionales de " + temporada, temporada);
            } else {
                dar(r.getJugador(), OrigenPase.EVENTO, null, evento, "Puesto " + r.getPosicion() + " en " + evento.getNombre(), temporada);
            }
        }
        evento.setPasesConfirmados(true);
        return respuesta(evento, orden, elegidos, temporada);
    }

    /** El Nacional da pases para la temporada siguiente; el resto, para la abierta. */
    private static int paraTemporada(Evento evento, int abierta) {
        return evento.getTipo() == TipoEvento.NACIONAL ? abierta + 1 : abierta;
    }

    /** En el orden final, los primeros sin pase y sin descalificación, hasta llenar los cupos (cascada). */
    private List<ResultadoEvento> elegidos(Evento evento, List<ResultadoEvento> orden, Set<Long> tienen, int cupos) {
        Set<Long> afuera = new HashSet<>(tienen);
        sanciones.listarPorEvento(evento.getId()).stream().filter(s -> s.getTipo() == TipoSancion.DESCALIFICACION)
                .forEach(s -> afuera.add(s.getInscripcion().getJugador().principal().getId()));
        return orden.stream().filter(r -> afuera.add(r.getJugador().principal().getId()))
                .limit(cupos).toList();
    }

    private static PasesEventoResponse respuesta(Evento evento, List<ResultadoEvento> orden, List<ResultadoEvento> elegidos,
                                                 int temporada) {
        return new PasesEventoResponse(evento.getId(), evento.getNombre(), evento.getTienda().getNombre(), evento.getTipo(),
                orden.size(), cupos(evento.getTipo(), orden.size()), elegidos.stream()
                .map(r -> new PasesEventoResponse.Propuesto(r.getPosicion(), r.getJugador().principal().getId(),
                        r.getJugador().principal().getNombre())).toList(), evento.isPasesConfirmados(), temporada);
    }

    /** Los ids (principales, siguiendo las uniones) de los que ya tienen pase al Nacional de la temporada abierta. */
    @Transactional(readOnly = true)
    public Set<Long> conPase() {
        return conPase(abierta());
    }

    private Set<Long> conPase(int temporada) {
        return pases.listarDeTemporada(temporada).stream().map(p -> p.getJugador().principal().getId()).collect(Collectors.toSet());
    }

    /** Un pase al Nacional de la temporada abierta. */
    public void dar(Jugador jugador, OrigenPase origen, Liga liga, Evento evento, String motivo) {
        dar(jugador, origen, liga, evento, motivo, abierta());
    }

    private void dar(Jugador jugador, OrigenPase origen, Liga liga, Evento evento, String motivo, int temporada) {
        pases.guardar(new PaseNacional(jugador.principal(), origen, liga, evento, motivo, temporada));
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

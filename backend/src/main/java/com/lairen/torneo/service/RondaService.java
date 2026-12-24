package com.lairen.torneo.service;

import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.dto.RelojResponse;
import com.lairen.torneo.dto.RondasResponse;
import com.lairen.torneo.dto.SancionResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.Emparejamiento;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.repository.EmparejamientoRepository;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.SancionRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.suizo.Azar;
import com.lairen.torneo.suizo.Corte;
import com.lairen.torneo.suizo.Emparejador;
import com.lairen.torneo.suizo.FilaSuizo;
import com.lairen.torneo.suizo.Mesa;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * S6: las rondas de un evento en curso. El sistema arma cada ronda (suizo y después el top cut si la
 * tienda lo eligió), queda en borrador para que el juez la revise (puede intercambiar jugadores o
 * volver a sortear) y al publicarla pasa a partidos. Los resultados los cargan los jugadores y el
 * juez en S7; acá se usan para el standing y para armar la ronda siguiente.
 *
 * Después de cada cambio se recalcula el standing del evento (resultado_evento), que es lo que usan
 * las tablas y la vista en vivo: los puntos son los del suizo y el corte define los primeros puestos.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class RondaService {

    public static final String GENERAR = "GENERAR";
    public static final String BORRADOR = "BORRADOR";
    public static final String ESPERANDO = "ESPERANDO_RESULTADOS";
    public static final String TERMINAR = "TERMINAR";
    public static final String TERMINADA = "TERMINADA";

    private final EventoRepository eventos;
    private final InscripcionRepository inscripciones;
    private final PartidoRepository partidos;
    private final EmparejamientoRepository borradores;
    private final ResultadoEventoRepository resultados;
    private final PanelTiendaService panel;
    private final Azar azar;
    private final UsuarioRepository usuarios;
    private final SancionRepository sanciones;
    private final PaseService pases;

    private static final String SIN_EMPEZAR = "El evento todavía no empezó: empezalo desde la lista de anotados.";

    // ------------------------------------------------------------------ consultas

    @Transactional(readOnly = true)
    public RondasResponse ver(Long usuarioId, long eventoId) {
        Evento evento = panel.propio(usuarioId, eventoId, Tarea.EL_DIA);
        if (evento.getEstado() == EstadoEvento.PROXIMA) {
            throw new DatoInvalidoException(SIN_EMPEZAR);
        }
        return respuesta(situacion(evento));
    }

    // ------------------------------------------------------------------ acciones

    /** Arma la ronda que toca (suiza o del corte) y la deja en borrador. */
    public RondasResponse generar(Long usuarioId, long eventoId) {
        SituacionEvento s = situacion(enCurso(usuarioId, eventoId));
        if (!GENERAR.equals(s.siguiente)) {
            throw new DatoInvalidoException(motivoNoGenerar(s));
        }
        RondaNueva nueva = proximaRonda(s);
        guardarBorrador(s, nueva);
        log.info("Evento {}: ronda {} armada en borrador ({} mesas)", eventoId, nueva.etiqueta(), nueva.mesas().size());
        return respuesta(situacion(s.evento));
    }

    private record RondaNueva(int ronda, String etiqueta, List<Mesa> mesas) {
    }

    /** La ronda que toca: otra del suizo, la primera del corte (y fija el corte) o la siguiente del corte. */
    private RondaNueva proximaRonda(SituacionEvento s) {
        Evento evento = s.evento;
        List<Long> activosEnOrden = s.standing.stream().map(FilaSuizo::jugadorId).filter(s::activo).toList();
        if (s.swissJugadas < evento.getRondasSuizas()) {
            int ronda = s.swissJugadas + 1;
            return new RondaNueva(ronda, String.valueOf(ronda),
                    Emparejador.armar(activosEnOrden, s.rivales(), s.conBye(), ronda == 1, azar.nuevo()).mesas());
        }
        if (evento.getCorte() == null) {
            int corte = Corte.llave(s.corteDisponible);
            evento.setCorte(corte);
            List<Mesa> mesas = evento.getTipo() == TipoEvento.REPECHAJE ? Corte.sorteo(activosEnOrden, corte, azar.nuevo())
                    : Corte.primeraRonda(activosEnOrden.stream().limit(s.corteDisponible).toList());
            return new RondaNueva(evento.getRondasSuizas() + 1, Corte.etiqueta(corte), mesas);
        }
        List<Partido> ultima = s.rondasTop().getLast();
        return new RondaNueva(ultima.getFirst().getRonda() + 1, Corte.etiqueta(ultima.size()),
                Corte.siguiente(ultima.stream().map(p -> p.getGanador().getId()).toList()));
    }

    /** Guarda las mesas en borrador, numeradas; el bye va sin número. */
    private void guardarBorrador(SituacionEvento s, RondaNueva nueva) {
        Map<Long, Jugador> porId = s.jugadoresPorId();
        int numero = 1;
        for (Mesa m : nueva.mesas()) {
            boolean bye = m.b() == null;
            borradores.guardar(new Emparejamiento(s.evento, nueva.ronda(), nueva.etiqueta(), bye ? null : numero++,
                    porId.get(m.a()), bye ? null : porId.get(m.b())));
        }
        borradores.flush();
    }

    /** Cambia de lugar a dos jugadores de la ronda en borrador. */
    public RondasResponse intercambiar(Long usuarioId, long eventoId, long jugadorA, long jugadorB) {
        Evento evento = enCurso(usuarioId, eventoId);
        List<Emparejamiento> borrador = borradores.listarDeEvento(eventoId);
        if (borrador.isEmpty()) {
            throw new DatoInvalidoException("No hay ninguna ronda en borrador.");
        }
        Emparejamiento conA = buscarEn(borrador, jugadorA);
        Emparejamiento conB = buscarEn(borrador, jugadorB);
        Jugador a = conA.getJugadorA().getId() == jugadorA ? conA.getJugadorA() : conA.getJugadorB();
        Jugador b = conB.getJugadorA().getId() == jugadorB ? conB.getJugadorA() : conB.getJugadorB();
        if (conA == conB) {
            throw new DatoInvalidoException(a.getNombre() + " y " + b.getNombre() + " ya juegan en la misma mesa.");
        }
        poner(conA, a, b);
        poner(conB, b, a);
        borradores.flush();
        return respuesta(situacion(evento));
    }

    /** Descarta la ronda en borrador (para volver a armarla). */
    public RondasResponse descartar(Long usuarioId, long eventoId) {
        Evento evento = enCurso(usuarioId, eventoId);
        SituacionEvento s = situacion(evento);
        if (s.borrador.isEmpty()) {
            throw new DatoInvalidoException("No hay ninguna ronda en borrador.");
        }
        if (evento.getCorte() != null && s.rondasTop().isEmpty()) {
            evento.setCorte(null); // se descartó la primera ronda del corte: todavía no empezó
        }
        borradores.borrarDeEvento(eventoId);
        return respuesta(situacion(evento));
    }

    /** Vuelve a la lista de anotados: el evento se empezó pero todavía no se publicó ninguna ronda. */
    public void noEmpezar(Long usuarioId, long eventoId) {
        Evento evento = enCurso(usuarioId, eventoId);
        if (!situacion(evento).partidos.isEmpty()) {
            throw new DatoInvalidoException("Ya se publicó una ronda: el evento no puede volver atrás.");
        }
        borradores.borrarDeEvento(eventoId);
        evento.setCorte(null);
        evento.setRondasSuizas(null);
        evento.setEstado(EstadoEvento.PROXIMA);
        log.info("Evento {}: volvió a la lista de anotados", eventoId);
    }

    /** Publica la ronda en borrador: pasa a partidos y la ven todos. */
    public RondasResponse publicar(Long usuarioId, long eventoId) {
        Evento evento = enCurso(usuarioId, eventoId);
        List<Emparejamiento> borrador = borradores.listarDeEvento(eventoId);
        if (borrador.isEmpty()) {
            throw new DatoInvalidoException("No hay ninguna ronda en borrador para publicar.");
        }
        for (Emparejamiento e : borrador) {
            Partido p = new Partido(evento, e.getRonda(), e.getEtiquetaRonda(), e.getJugadorA(), e.getJugadorB(),
                    null, true);
            p.setMesa(e.getMesa());
            if (e.getJugadorB() == null) { // bye: victoria 2-0 (1-0 si se juega a 1)
                p.setGanador(e.getJugadorA());
                p.setGamesGanador(p.gamesParaGanar());
                p.setGamesPerdedor(0);
            } else {
                p.setEnJuego(true);
            }
            partidos.guardar(p);
        }
        borradores.borrarDeEvento(eventoId);
        partidos.flush();
        log.info("Evento {}: ronda {} publicada", eventoId, borrador.getFirst().getEtiquetaRonda());
        SituacionEvento s = situacion(evento);
        recalcular(s);
        return respuesta(s);
    }

    /** Larga el reloj de la última ronda publicada: 35 minutos de partida y después el tiempo adicional. */
    public RondasResponse largarReloj(Long usuarioId, long eventoId) {
        Evento evento = enCurso(usuarioId, eventoId);
        SituacionEvento s = situacion(evento);
        if (s.porRonda.isEmpty()) {
            throw new DatoInvalidoException("Primero publicá una ronda.");
        }
        int ultima = s.partidos.getLast().getRonda();
        if (Integer.valueOf(ultima).equals(evento.getRelojRonda())) {
            throw new DatoInvalidoException("El tiempo de esta ronda ya está corriendo.");
        }
        evento.setRelojRonda(ultima);
        evento.setRelojInicio(ahora());
        evento.setRelojPausa(null);
        log.info("Evento {}: largó el tiempo de la ronda {}", eventoId, ultima);
        return respuesta(situacion(evento));
    }

    /** Para el reloj o lo sigue desde donde estaba: al seguir, el inicio se corre lo que duró la pausa. */
    public RondasResponse pausarReloj(Long usuarioId, long eventoId, boolean pausa) {
        Evento evento = enCurso(usuarioId, eventoId);
        SituacionEvento s = situacion(evento);
        if (s.partidos.isEmpty() || !Integer.valueOf(s.partidos.getLast().getRonda()).equals(evento.getRelojRonda())) {
            throw new DatoInvalidoException("El tiempo de esta ronda todavía no arrancó.");
        }
        if (pausa && evento.getRelojPausa() == null) {
            evento.setRelojPausa(ahora());
        } else if (!pausa && evento.getRelojPausa() != null) {
            evento.setRelojInicio(evento.getRelojInicio().plus(Duration.between(evento.getRelojPausa(), ahora())));
            evento.setRelojPausa(null);
        }
        return respuesta(s);
    }

    /** Con milisegundos: la base guarda microsegundos. */
    private static Instant ahora() {
        return Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }

    /**
     * El juez carga o corrige el resultado de una mesa. En el suizo, cualquier ronda (cambia el standing,
     * no las mesas ya armadas); en el top cut, solo la última ronda, porque el ganador ya pasó a la
     * siguiente. Con una ronda en borrador no se puede: se armó con el standing de antes.
     */
    public RondasResponse resultado(Long usuarioId, long eventoId, long partidoId, Integer gamesA, Integer gamesB) {
        Evento evento = enCurso(usuarioId, eventoId);
        SituacionEvento s = situacion(evento);
        Partido p = s.partidos.stream().filter(x -> x.getId() == partidoId).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Esa mesa no es de este evento."));
        if (p.esBye()) {
            throw new DatoInvalidoException("Es un bye: no tiene resultado para cargar.");
        }
        if (!s.borrador.isEmpty()) {
            throw new DatoInvalidoException("Hay una ronda en borrador: descartala antes de corregir un resultado.");
        }
        boolean corte = p.esCorte();
        if (corte && p.getRonda() != s.partidos.getLast().getRonda()) {
            throw new DatoInvalidoException("Esa ronda del top cut ya tiene la siguiente armada: no se puede cambiar.");
        }
        if (gamesA == null) {
            Resultados.borrar(p);
        } else {
            Resultados.registrar(p, gamesA, gamesB, usuarios.referencia(usuarioId));
        }
        partidos.flush();
        log.info("Evento {} mesa {}: el juez {} el resultado", eventoId, p.getMesa(), gamesA == null ? "borró" : "cargó");
        SituacionEvento despues = situacion(evento);
        recalcular(despues);
        return respuesta(despues);
    }

    /** Cambia cuántas rondas suizas se juegan (antes de empezar el corte). */
    public RondasResponse cantidad(Long usuarioId, long eventoId, int rondas) {
        Evento evento = enCurso(usuarioId, eventoId);
        SituacionEvento s = situacion(evento);
        if (evento.getCorte() != null || evento.getTipo() == TipoEvento.REPECHAJE) {
            throw new DatoInvalidoException(evento.getCorte() != null ? "El top cut ya empezó: no se pueden cambiar las rondas suizas."
                    : "El repechaje es eliminación directa: no tiene suizo.");
        }
        int minimo = Math.max(s.swissJugadas, s.borrador.isEmpty() ? 0 : s.borrador.getFirst().getRonda());
        if (rondas < minimo) {
            throw new DatoInvalidoException("Ya se armaron " + minimo + " rondas: no pueden ser menos.");
        }
        evento.setRondasSuizas(rondas);
        return respuesta(situacion(evento));
    }

    /** El jugador deja de jugar (drop) o vuelve. Sigue en el standing con lo que jugó. */
    public RondasResponse drop(Long usuarioId, long eventoId, long inscripcionId, boolean drop) {
        Evento evento = enCurso(usuarioId, eventoId);
        SituacionEvento s = situacion(evento);
        Inscripcion inscripcion = s.inscriptos.stream().filter(i -> i.getId() == inscripcionId).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Esa persona no juega este evento."));
        if (!s.borrador.isEmpty()) {
            throw new DatoInvalidoException("Hay una ronda en borrador: publicala o descartala antes de cambiar un drop.");
        }
        inscripcion.setDropEnRonda(drop ? s.rondasPublicadas : null);
        log.info("Evento {}: {} {}", eventoId, inscripcion.getJugador().getNombre(), drop ? "hizo drop" : "vuelve a jugar");
        Jugador seVa = inscripcion.getJugador();
        Partido mesaAbierta = !drop ? null : s.partidos.stream()
                .filter(p -> p.isEnJuego() && p.esCorte() && !p.esBye()
                        && (seVa.getId().equals(p.getJugadorA().getId()) || seVa.getId().equals(p.getJugadorB().getId())))
                .findFirst().orElse(null);
        if (mesaAbierta != null) { // B10: deja en medio del top, el rival pasa
            Resultados.ganaElRival(mesaAbierta, seVa, usuarios.referencia(usuarioId));
            partidos.flush();
        }
        inscripciones.flush();
        SituacionEvento despues = situacion(evento);
        if (mesaAbierta != null) {
            recalcular(despues);
        }
        return respuesta(despues);
    }

    /**
     * Cierra el evento: queda terminada y definitiva, y cuenta en las tablas.
     *
     * @param sinCorte terminar con el suizo en lugar de armar el corte final
     */
    public RondasResponse terminar(Long usuarioId, long eventoId, boolean sinCorte) {
        Evento evento = enCurso(usuarioId, eventoId);
        SituacionEvento s = situacion(evento);
        boolean antesDelCorte = GENERAR.equals(s.siguiente) && s.corteDisponible != null && evento.getTipo() != TipoEvento.REPECHAJE;
        if (!TERMINAR.equals(s.siguiente) && !(sinCorte && antesDelCorte)) {
            throw new DatoInvalidoException("Todavía no se puede terminar: " + motivoNoGenerar(s));
        }
        evento.setEstado(EstadoEvento.TERMINADA);
        evento.setDefinitiva(true);
        s.partidos.forEach(p -> p.setProvisorio(false));
        recalcular(s);
        Map<Long, Jugador> porId = s.jugadoresPorId();
        pases.alTerminar(evento, s.posicionesFinales().stream().map(f -> porId.get(f.jugadorId())).toList());
        log.info("Evento {} terminado", eventoId);
        return respuesta(situacion(evento));
    }

    /** El standing guardado cambia recién con el último resultado de la ronda (lo llama S7, con el evento bloqueado). */
    public void recalcularSiCerro(Evento evento) {
        if (!partidos.hayEnJuego(evento.getId())) {
            recalcular(situacion(evento));
        }
    }

    // ------------------------------------------------------------------ interno

    /** Después de cambiar mesas desde afuera (sanciones, B13). */
    RondasResponse recalcularYResponder(Evento evento) {
        partidos.flush();
        inscripciones.flush();
        SituacionEvento s = situacion(evento);
        recalcular(s);
        return respuesta(s);
    }

    private void recalcular(SituacionEvento s) {
        resultados.borrarPorEvento(s.evento.getId());
        resultados.flush();
        Map<Long, Jugador> porId = s.jugadoresPorId();
        int posicion = 1;
        for (FilaSuizo f : s.posicionesFinales()) {
            resultados.guardar(new ResultadoEvento(s.evento, porId.get(f.jugadorId()), posicion++, f.puntos(),
                    BigDecimal.valueOf(f.omw()).setScale(10, RoundingMode.HALF_UP), !s.evento.isDefinitiva()));
        }
    }

    Evento enCurso(Long usuarioId, long eventoId) {
        Evento evento = panel.propioBloqueado(usuarioId, eventoId, Tarea.EL_DIA);
        if (evento.getEstado() != EstadoEvento.EN_CURSO || evento.getRondasSuizas() == null) {
            throw new DatoInvalidoException(evento.getEstado() == EstadoEvento.TERMINADA
                    ? "El evento ya terminó." : SIN_EMPEZAR);
        }
        return evento;
    }

    private static String motivoNoGenerar(SituacionEvento s) {
        return switch (s.siguiente) {
            case BORRADOR -> "hay una ronda en borrador: publicala o descartala.";
            case ESPERANDO -> s.aviso != null ? s.aviso : "faltan resultados de la ronda " + s.ultimaEtiqueta() + ".";
            case TERMINAR -> "ya se jugaron todas las rondas: terminá el evento.";
            case TERMINADA -> "el evento ya terminó.";
            default -> "no hay nada para armar.";
        };
    }

    private static Emparejamiento buscarEn(List<Emparejamiento> borrador, long jugador) {
        return borrador.stream()
                .filter(e -> e.getJugadorA().getId() == jugador || (e.getJugadorB() != null && e.getJugadorB().getId() == jugador))
                .findFirst()
                .orElseThrow(() -> new DatoInvalidoException("Ese jugador no está en la ronda en borrador."));
    }

    /** En la mesa, pone a {@code nuevo} en el lugar de {@code viejo}. */
    private static void poner(Emparejamiento mesa, Jugador viejo, Jugador nuevo) {
        if (mesa.getJugadorA().equals(viejo)) {
            mesa.setJugadorA(nuevo);
        } else {
            mesa.setJugadorB(nuevo);
        }
    }

    private RondasResponse respuesta(SituacionEvento s) {
        return new RondasResponse(EventoResponse.paraTienda(s.evento), s.siguiente, s.etiquetaSiguiente, s.aviso,
                s.swissJugadas, rondas(s), borrador(s), jugadores(s),
                RelojResponse.de(s.evento, s.partidos.isEmpty() ? null : s.partidos.getLast().getRonda()),
                sanciones.listarPorEvento(s.evento.getId()).stream().map(SancionResponse::de).toList());
    }

    /** Las rondas publicadas, cada una con sus mesas en el orden en que se armaron: en el corte es el de las llaves. */
    private static List<RondasResponse.Ronda> rondas(SituacionEvento s) {
        return s.porRonda.values().stream()
                .map(ps -> new RondasResponse.Ronda(ps.getFirst().getRonda(), ps.getFirst().getEtiquetaRonda(), ps.stream()
                        .map(p -> new RondasResponse.Mesa(p.getMesa(), ref(p.getJugadorA()), ref(p.getJugadorB()),
                                p.getGanador() == null ? null : p.getGanador().getId(), p.isEnJuego(), p.getId(),
                                p.gamesDe(true), p.gamesDe(false), p.quienReporto()))
                        .toList()))
                .toList();
    }

    /** La ronda en borrador (null si no hay), con los cruces que ya se jugaron antes. */
    private static RondasResponse.Borrador borrador(SituacionEvento s) {
        if (s.borrador.isEmpty()) {
            return null;
        }
        Map<Long, Set<Long>> rivales = s.rivales();
        List<String> repetidas = s.borrador.stream()
                .filter(e -> e.getJugadorB() != null
                        && rivales.getOrDefault(e.getJugadorA().getId(), Set.of()).contains(e.getJugadorB().getId()))
                .map(e -> e.getJugadorA().getNombre() + " vs " + e.getJugadorB().getNombre())
                .toList();
        Emparejamiento primera = s.borrador.getFirst();
        return new RondasResponse.Borrador(primera.getRonda(), primera.getEtiquetaRonda(), s.borrador.stream()
                .map(e -> new RondasResponse.Mesa(e.getMesa(), ref(e.getJugadorA()), ref(e.getJugadorB()), null, false,
                        null, null, null, null))
                .toList(), repetidas);
    }

    /** Los jugadores en el orden final (con el top cut primero si ya se jugó). */
    private static List<RondasResponse.Jugador> jugadores(SituacionEvento s) {
        Map<Long, Inscripcion> porJugador = s.inscriptos.stream()
                .collect(Collectors.toMap(i -> i.getJugador().getId(), i -> i));
        List<RondasResponse.Jugador> jugadores = new ArrayList<>();
        int posicion = 1;
        for (FilaSuizo f : s.posicionesFinales()) {
            Inscripcion i = porJugador.get(f.jugadorId());
            jugadores.add(new RondasResponse.Jugador(i.getId(), f.jugadorId(), i.getJugador().getNombre(), posicion++,
                    f.puntos(), f.victorias(), f.derrotas(), f.empates(),
                    BigDecimal.valueOf(f.omw()).setScale(4, RoundingMode.HALF_UP), i.getDropEnRonda()));
        }
        return jugadores;
    }

    private static JugadorRef ref(Jugador j) {
        return j == null ? null : new JugadorRef(j.getId(), j.getNombre());
    }

    /** Carga lo que hace falta para decidir qué sigue en el evento. */
    SituacionEvento situacion(Evento evento) {
        long id = evento.getId();
        return new SituacionEvento(evento, inscripciones.listarDeEvento(id), partidos.listarPorEvento(id), borradores.listarDeEvento(id));
    }
}

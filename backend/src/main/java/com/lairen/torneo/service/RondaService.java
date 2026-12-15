package com.lairen.torneo.service;

import com.lairen.torneo.dto.FechaResponse;
import com.lairen.torneo.dto.RelojResponse;
import com.lairen.torneo.dto.RondasResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.Emparejamiento;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.ResultadoFecha;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.repository.EmparejamientoRepository;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoFechaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.suizo.Azar;
import com.lairen.torneo.suizo.Corte;
import com.lairen.torneo.suizo.Emparejador;
import com.lairen.torneo.suizo.FilaSuizo;
import com.lairen.torneo.suizo.Mesa;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * S6: las rondas de una fecha en curso. El sistema arma cada ronda (suizo y después el top cut si la
 * tienda lo eligió), queda en borrador para que el juez la revise (puede intercambiar jugadores o
 * volver a sortear) y al publicarla pasa a partidos. Los resultados los cargan los jugadores y el
 * juez en S7; acá se usan para el standing y para armar la ronda siguiente.
 *
 * Después de cada cambio se recalcula el standing de la fecha (resultado_fecha), que es lo que usan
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

    private final FechaRepository fechas;
    private final InscripcionRepository inscripciones;
    private final PartidoRepository partidos;
    private final EmparejamientoRepository borradores;
    private final ResultadoFechaRepository resultados;
    private final PanelTiendaService panel;
    private final Azar azar;
    private final UsuarioRepository usuarios;

    // ------------------------------------------------------------------ consultas

    @Transactional(readOnly = true)
    public RondasResponse ver(Long usuarioId, long fechaId) {
        Fecha fecha = panel.propia(usuarioId, fechaId, Tarea.EL_DIA);
        return respuesta(situacion(fecha));
    }

    // ------------------------------------------------------------------ acciones

    /** Arma la ronda que toca (suiza o del corte) y la deja en borrador. */
    public RondasResponse generar(Long usuarioId, long fechaId) {
        SituacionFecha s = situacion(enCurso(usuarioId, fechaId));
        if (!GENERAR.equals(s.siguiente)) {
            throw new DatoInvalidoException(motivoNoGenerar(s));
        }
        RondaNueva nueva = proximaRonda(s);
        guardarBorrador(s, nueva);
        log.info("Fecha {}: ronda {} armada en borrador ({} mesas)", fechaId, nueva.etiqueta(), nueva.mesas().size());
        return respuesta(situacion(s.fecha));
    }

    private record RondaNueva(int ronda, String etiqueta, List<Mesa> mesas) {
    }

    /** La ronda que toca: otra del suizo, la primera del corte (y fija el corte) o la siguiente del corte. */
    private RondaNueva proximaRonda(SituacionFecha s) {
        Fecha fecha = s.fecha;
        List<Long> activosEnOrden = s.standing.stream().map(FilaSuizo::jugadorId).filter(s::activo).toList();
        if (s.swissJugadas < fecha.getRondasSuizas()) {
            int ronda = s.swissJugadas + 1;
            return new RondaNueva(ronda, String.valueOf(ronda),
                    Emparejador.armar(activosEnOrden, s.rivales(), s.conBye(), ronda == 1, azar.nuevo()).mesas());
        }
        if (fecha.getCorte() == null) {
            int corte = s.corteDisponible;
            fecha.setCorte(corte);
            return new RondaNueva(fecha.getRondasSuizas() + 1, Corte.etiqueta(corte),
                    Corte.primeraRonda(activosEnOrden.stream().limit(corte).toList()));
        }
        List<Partido> ultima = s.rondasTop().getLast();
        return new RondaNueva(ultima.getFirst().getRonda() + 1, Corte.etiqueta(ultima.size()),
                Corte.siguiente(ultima.stream().map(p -> p.getGanador().getId()).toList()));
    }

    /** Guarda las mesas en borrador, numeradas; el bye va sin número. */
    private void guardarBorrador(SituacionFecha s, RondaNueva nueva) {
        Map<Long, Jugador> porId = s.jugadoresPorId();
        int numero = 1;
        for (Mesa m : nueva.mesas()) {
            boolean bye = m.b() == null;
            borradores.guardar(new Emparejamiento(s.fecha, nueva.ronda(), nueva.etiqueta(), bye ? null : numero++,
                    porId.get(m.a()), bye ? null : porId.get(m.b())));
        }
        borradores.flush();
    }

    /** Cambia de lugar a dos jugadores de la ronda en borrador. */
    public RondasResponse intercambiar(Long usuarioId, long fechaId, long jugadorA, long jugadorB) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        List<Emparejamiento> borrador = borradores.listarDeFecha(fechaId);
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
        return respuesta(situacion(fecha));
    }

    /** Descarta la ronda en borrador (para volver a armarla). */
    public RondasResponse descartar(Long usuarioId, long fechaId) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        SituacionFecha s = situacion(fecha);
        if (s.borrador.isEmpty()) {
            throw new DatoInvalidoException("No hay ninguna ronda en borrador.");
        }
        if (fecha.getCorte() != null && s.rondasTop().isEmpty()) {
            fecha.setCorte(null); // se descartó la primera ronda del corte: todavía no empezó
        }
        borradores.borrarDeFecha(fechaId);
        return respuesta(situacion(fecha));
    }

    /** Publica la ronda en borrador: pasa a partidos y la ven todos. */
    public RondasResponse publicar(Long usuarioId, long fechaId) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        List<Emparejamiento> borrador = borradores.listarDeFecha(fechaId);
        if (borrador.isEmpty()) {
            throw new DatoInvalidoException("No hay ninguna ronda en borrador para publicar.");
        }
        for (Emparejamiento e : borrador) {
            Partido p = new Partido(fecha, e.getRonda(), e.getEtiquetaRonda(), e.getJugadorA(), e.getJugadorB(),
                    null, true);
            p.setMesa(e.getMesa());
            if (e.getJugadorB() == null) { // bye: victoria 2-0
                p.setGanador(e.getJugadorA());
                p.setGamesGanador(2);
                p.setGamesPerdedor(0);
            } else {
                p.setEnJuego(true);
            }
            partidos.guardar(p);
        }
        borradores.borrarDeFecha(fechaId);
        partidos.flush();
        log.info("Fecha {}: ronda {} publicada", fechaId, borrador.getFirst().getEtiquetaRonda());
        SituacionFecha s = situacion(fecha);
        recalcular(s);
        return respuesta(s);
    }

    /** Larga el reloj de la última ronda publicada: 35 minutos de partida y después el tiempo adicional. */
    public RondasResponse largarReloj(Long usuarioId, long fechaId) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        SituacionFecha s = situacion(fecha);
        if (s.porRonda.isEmpty()) {
            throw new DatoInvalidoException("Primero publicá una ronda.");
        }
        int ultima = s.partidos.getLast().getRonda();
        if (Integer.valueOf(ultima).equals(fecha.getRelojRonda())) {
            throw new DatoInvalidoException("El tiempo de esta ronda ya está corriendo.");
        }
        fecha.setRelojRonda(ultima);
        fecha.setRelojInicio(java.time.Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS)); // la base guarda microsegundos
        log.info("Fecha {}: largó el tiempo de la ronda {}", fechaId, ultima);
        return respuesta(situacion(fecha));
    }

    /**
     * El juez carga o corrige el resultado de una mesa. En el suizo, cualquier ronda (cambia el standing,
     * no las mesas ya armadas); en el top cut, solo la última ronda, porque el ganador ya pasó a la
     * siguiente. Con una ronda en borrador no se puede: se armó con el standing de antes.
     */
    public RondasResponse resultado(Long usuarioId, long fechaId, long partidoId, Integer gamesA, Integer gamesB) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        SituacionFecha s = situacion(fecha);
        Partido p = s.partidos.stream().filter(x -> x.getId() == partidoId).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Esa mesa no es de esta fecha."));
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
            Resultados.registrar(p, gamesA, gamesB, corte, usuarios.referencia(usuarioId));
        }
        partidos.flush();
        log.info("Fecha {} mesa {}: el juez {} el resultado", fechaId, p.getMesa(), gamesA == null ? "borró" : "cargó");
        SituacionFecha despues = situacion(fecha);
        recalcular(despues);
        return respuesta(despues);
    }

    /** Cambia cuántas rondas suizas se juegan (antes de empezar el corte). */
    public RondasResponse cantidad(Long usuarioId, long fechaId, int rondas) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        SituacionFecha s = situacion(fecha);
        if (fecha.getCorte() != null) {
            throw new DatoInvalidoException("El top cut ya empezó: no se pueden cambiar las rondas suizas.");
        }
        int minimo = Math.max(s.swissJugadas, s.borrador.isEmpty() ? 0 : s.borrador.getFirst().getRonda());
        if (rondas < minimo) {
            throw new DatoInvalidoException("Ya se armaron " + minimo + " rondas: no pueden ser menos.");
        }
        fecha.setRondasSuizas(rondas);
        return respuesta(situacion(fecha));
    }

    /** El jugador deja de jugar (drop) o vuelve. Sigue en el standing con lo que jugó. */
    public RondasResponse drop(Long usuarioId, long fechaId, long inscripcionId, boolean drop) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        SituacionFecha s = situacion(fecha);
        Inscripcion inscripcion = s.inscriptos.stream().filter(i -> i.getId() == inscripcionId).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Esa persona no juega esta fecha."));
        if (!s.borrador.isEmpty()) {
            throw new DatoInvalidoException("Hay una ronda en borrador: publicala o descartala antes de cambiar un drop.");
        }
        inscripcion.setDropEnRonda(drop ? s.rondasPublicadas : null);
        log.info("Fecha {}: {} {}", fechaId, inscripcion.getJugador().getNombre(), drop ? "hizo drop" : "vuelve a jugar");
        inscripciones.flush();
        return respuesta(situacion(fecha));
    }

    /** Cierra la fecha: queda terminada y definitiva, y cuenta en las tablas. */
    public RondasResponse terminar(Long usuarioId, long fechaId) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        SituacionFecha s = situacion(fecha);
        if (!TERMINAR.equals(s.siguiente)) {
            throw new DatoInvalidoException("Todavía no se puede terminar: " + motivoNoGenerar(s));
        }
        fecha.setEstado(EstadoFecha.TERMINADA);
        fecha.setDefinitiva(true);
        s.partidos.forEach(p -> p.setProvisorio(false));
        recalcular(s);
        log.info("Fecha {} terminada", fechaId);
        return respuesta(situacion(fecha));
    }

    /** Recalcula el standing guardado de la fecha (lo llama también S7 al cargar un resultado). */
    public void recalcular(long fechaId) {
        Fecha fecha = fechas.buscarPorId(fechaId).orElseThrow();
        recalcular(situacion(fecha));
    }

    // ------------------------------------------------------------------ interno

    private void recalcular(SituacionFecha s) {
        resultados.borrarPorFecha(s.fecha.getId());
        resultados.flush();
        Map<Long, Jugador> porId = s.jugadoresPorId();
        int posicion = 1;
        for (FilaSuizo f : s.posicionesFinales()) {
            resultados.guardar(new ResultadoFecha(s.fecha, porId.get(f.jugadorId()), posicion++, f.puntos(),
                    BigDecimal.valueOf(f.omw()).setScale(10, RoundingMode.HALF_UP), !s.fecha.isDefinitiva()));
        }
    }

    private Fecha enCurso(Long usuarioId, long fechaId) {
        Fecha fecha = panel.propiaBloqueada(usuarioId, fechaId, Tarea.EL_DIA);
        if (fecha.getEstado() != EstadoFecha.EN_CURSO || fecha.getRondasSuizas() == null) {
            throw new DatoInvalidoException(fecha.getEstado() == EstadoFecha.TERMINADA
                    ? "La fecha ya terminó." : "La fecha todavía no empezó: empezala desde la lista de anotados.");
        }
        return fecha;
    }

    private static String motivoNoGenerar(SituacionFecha s) {
        return switch (s.siguiente) {
            case BORRADOR -> "hay una ronda en borrador: publicala o descartala.";
            case ESPERANDO -> s.aviso != null ? s.aviso : "faltan resultados de la ronda " + s.ultimaEtiqueta() + ".";
            case TERMINAR -> "ya se jugaron todas las rondas: terminá la fecha.";
            case TERMINADA -> "la fecha ya terminó.";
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

    private RondasResponse respuesta(SituacionFecha s) {
        return new RondasResponse(FechaResponse.paraTienda(s.fecha), s.siguiente, s.etiquetaSiguiente, s.aviso,
                s.swissJugadas, rondas(s), borrador(s), jugadores(s),
                RelojResponse.de(s.fecha, s.partidos.isEmpty() ? null : s.partidos.getLast().getRonda()));
    }

    /** Las rondas publicadas, cada una con sus mesas en orden. */
    private static List<RondasResponse.Ronda> rondas(SituacionFecha s) {
        return s.porRonda.values().stream()
                .map(ps -> new RondasResponse.Ronda(ps.getFirst().getRonda(), ps.getFirst().getEtiquetaRonda(), ps.stream()
                        .sorted(Comparator.comparing(Partido::getMesa, Comparator.nullsLast(Comparator.naturalOrder())))
                        .map(p -> new RondasResponse.Mesa(p.getMesa(), ref(p.getJugadorA()), ref(p.getJugadorB()),
                                p.getGanador() == null ? null : p.getGanador().getId(), p.isEnJuego(), p.getId(),
                                p.gamesDe(true), p.gamesDe(false), p.quienReporto()))
                        .toList()))
                .toList();
    }

    /** La ronda en borrador (null si no hay), con los cruces que ya se jugaron antes. */
    private static RondasResponse.Borrador borrador(SituacionFecha s) {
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
    private static List<RondasResponse.Jugador> jugadores(SituacionFecha s) {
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

    /** Carga lo que hace falta para decidir qué sigue en la fecha. */
    private SituacionFecha situacion(Fecha fecha) {
        long id = fecha.getId();
        return new SituacionFecha(fecha, inscripciones.listarDeFecha(id), partidos.listarPorFecha(id), borradores.listarDeFecha(id));
    }
}

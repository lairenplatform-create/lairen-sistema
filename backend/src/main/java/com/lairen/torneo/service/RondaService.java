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
import com.lairen.torneo.repository.EmparejamientoRepository;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoFechaRepository;
import com.lairen.torneo.suizo.Azar;
import com.lairen.torneo.suizo.Corte;
import com.lairen.torneo.suizo.Emparejador;
import com.lairen.torneo.suizo.FilaSuizo;
import com.lairen.torneo.suizo.Mesa;
import com.lairen.torneo.suizo.PartidoSuizo;
import com.lairen.torneo.suizo.Standing;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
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
    private final com.lairen.torneo.repository.UsuarioRepository usuarios;

    // ------------------------------------------------------------------ consultas

    @Transactional(readOnly = true)
    public RondasResponse ver(Long usuarioId, long fechaId) {
        Fecha fecha = panel.propia(usuarioId, fechaId);
        return respuesta(new Situacion(fecha));
    }

    // ------------------------------------------------------------------ acciones

    /** Arma la ronda que toca (suiza o del corte) y la deja en borrador. */
    public RondasResponse generar(Long usuarioId, long fechaId) {
        Situacion s = new Situacion(enCurso(usuarioId, fechaId));
        if (!GENERAR.equals(s.siguiente)) {
            throw new DatoInvalidoException(motivoNoGenerar(s));
        }
        Fecha fecha = s.fecha;
        List<Mesa> mesas;
        int ronda;
        String etiqueta;
        if (s.swissJugadas < fecha.getRondasSuizas()) {
            ronda = s.swissJugadas + 1;
            etiqueta = String.valueOf(ronda);
            List<Long> orden = s.standing.stream().map(FilaSuizo::jugadorId).filter(s::activo).toList();
            mesas = Emparejador.armar(orden, s.rivales(), s.conBye(), ronda == 1, azar.nuevo()).mesas();
        } else if (fecha.getCorte() == null) {
            int corte = s.corteDisponible;
            fecha.setCorte(corte);
            ronda = fecha.getRondasSuizas() + 1;
            etiqueta = Corte.etiqueta(corte);
            List<Long> clasificados = s.standing.stream().map(FilaSuizo::jugadorId).filter(s::activo).limit(corte).toList();
            mesas = Corte.primeraRonda(clasificados);
        } else {
            List<Partido> ultima = s.rondasTop().getLast();
            ronda = ultima.getFirst().getRonda() + 1;
            etiqueta = Corte.etiqueta(ultima.size());
            mesas = Corte.siguiente(ultima.stream().map(p -> p.getGanador().getId()).toList());
        }

        Map<Long, Jugador> porId = s.jugadoresPorId();
        int numero = 1;
        for (Mesa m : mesas) {
            borradores.guardar(new Emparejamiento(fecha, ronda, etiqueta, m.b() == null ? null : numero++,
                    porId.get(m.a()), m.b() == null ? null : porId.get(m.b())));
        }
        log.info("Fecha {}: ronda {} armada en borrador ({} mesas)", fechaId, etiqueta, mesas.size());
        borradores.flush();
        return respuesta(new Situacion(fecha));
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
        return respuesta(new Situacion(fecha));
    }

    /** Descarta la ronda en borrador (para volver a armarla). */
    public RondasResponse descartar(Long usuarioId, long fechaId) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        Situacion s = new Situacion(fecha);
        if (s.borrador.isEmpty()) {
            throw new DatoInvalidoException("No hay ninguna ronda en borrador.");
        }
        if (fecha.getCorte() != null && s.rondasTop().isEmpty()) {
            fecha.setCorte(null); // se descartó la primera ronda del corte: todavía no empezó
        }
        borradores.borrarDeFecha(fechaId);
        return respuesta(new Situacion(fecha));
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
        Situacion s = new Situacion(fecha);
        recalcular(s);
        return respuesta(s);
    }

    /** Larga el reloj de la última ronda publicada: 35 minutos de partida y después el tiempo adicional. */
    public RondasResponse largarReloj(Long usuarioId, long fechaId) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        Situacion s = new Situacion(fecha);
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
        return respuesta(new Situacion(fecha));
    }

    /**
     * El juez carga o corrige el resultado de una mesa. En el suizo, cualquier ronda (cambia el standing,
     * no las mesas ya armadas); en el top cut, solo la última ronda, porque el ganador ya pasó a la
     * siguiente. Con una ronda en borrador no se puede: se armó con el standing de antes.
     */
    public RondasResponse resultado(Long usuarioId, long fechaId, long partidoId, Integer gamesA, Integer gamesB) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        Situacion s = new Situacion(fecha);
        Partido p = s.partidos.stream().filter(x -> x.getId() == partidoId).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Esa mesa no es de esta fecha."));
        if (p.esBye()) {
            throw new DatoInvalidoException("Es un bye: no tiene resultado para cargar.");
        }
        if (!s.borrador.isEmpty()) {
            throw new DatoInvalidoException("Hay una ronda en borrador: descartala antes de corregir un resultado.");
        }
        boolean corte = p.getRonda() > fecha.getRondasSuizas();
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
        Situacion despues = new Situacion(fecha);
        recalcular(despues);
        return respuesta(despues);
    }

    /** Cambia cuántas rondas suizas se juegan (antes de empezar el corte). */
    public RondasResponse cantidad(Long usuarioId, long fechaId, int rondas) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        Situacion s = new Situacion(fecha);
        if (fecha.getCorte() != null) {
            throw new DatoInvalidoException("El top cut ya empezó: no se pueden cambiar las rondas suizas.");
        }
        int minimo = Math.max(s.swissJugadas, s.borrador.isEmpty() ? 0 : s.borrador.getFirst().getRonda());
        if (rondas < minimo) {
            throw new DatoInvalidoException("Ya se armaron " + minimo + " rondas: no pueden ser menos.");
        }
        fecha.setRondasSuizas(rondas);
        return respuesta(new Situacion(fecha));
    }

    /** El jugador deja de jugar (drop) o vuelve. Sigue en el standing con lo que jugó. */
    public RondasResponse drop(Long usuarioId, long fechaId, long inscripcionId, boolean drop) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        Situacion s = new Situacion(fecha);
        Inscripcion inscripcion = s.inscriptos.stream().filter(i -> i.getId() == inscripcionId).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Esa persona no juega esta fecha."));
        if (!s.borrador.isEmpty()) {
            throw new DatoInvalidoException("Hay una ronda en borrador: publicala o descartala antes de cambiar un drop.");
        }
        inscripcion.setDropEnRonda(drop ? s.rondasPublicadas : null);
        log.info("Fecha {}: {} {}", fechaId, inscripcion.getJugador().getNombre(), drop ? "hizo drop" : "vuelve a jugar");
        inscripciones.flush();
        return respuesta(new Situacion(fecha));
    }

    /** Cierra la fecha: queda terminada y definitiva, y cuenta en las tablas. */
    public RondasResponse terminar(Long usuarioId, long fechaId) {
        Fecha fecha = enCurso(usuarioId, fechaId);
        Situacion s = new Situacion(fecha);
        if (!TERMINAR.equals(s.siguiente)) {
            throw new DatoInvalidoException("Todavía no se puede terminar: " + motivoNoGenerar(s));
        }
        fecha.setEstado(EstadoFecha.TERMINADA);
        fecha.setDefinitiva(true);
        s.partidos.forEach(p -> p.setProvisorio(false));
        recalcular(s);
        log.info("Fecha {} terminada", fechaId);
        return respuesta(new Situacion(fecha));
    }

    /** Recalcula el standing guardado de la fecha (lo llama también S7 al cargar un resultado). */
    public void recalcular(long fechaId) {
        Fecha fecha = fechas.buscarPorId(fechaId).orElseThrow();
        recalcular(new Situacion(fecha));
    }

    // ------------------------------------------------------------------ interno

    private void recalcular(Situacion s) {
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
        Long tiendaId = panel.tiendaDe(usuarioId).getId();
        Fecha fecha = fechas.bloquear(fechaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        if (!fecha.getTienda().getId().equals(tiendaId)) {
            throw new SinPermisoException("Esa fecha es de " + fecha.getTienda().getNombre() + ", no de tu tienda");
        }
        if (fecha.getEstado() != EstadoFecha.EN_CURSO || fecha.getRondasSuizas() == null) {
            throw new DatoInvalidoException(fecha.getEstado() == EstadoFecha.TERMINADA
                    ? "La fecha ya terminó." : "La fecha todavía no empezó: empezala desde la lista de anotados.");
        }
        return fecha;
    }

    private static String motivoNoGenerar(Situacion s) {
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

    private RondasResponse respuesta(Situacion s) {
        Function<Jugador, JugadorRef> ref = j -> j == null ? null : new JugadorRef(j.getId(), j.getNombre());
        List<RondasResponse.Ronda> rondas = s.porRonda.values().stream()
                .map(ps -> new RondasResponse.Ronda(ps.getFirst().getRonda(), ps.getFirst().getEtiquetaRonda(), ps.stream()
                        .sorted(Comparator.comparing(Partido::getMesa, Comparator.nullsLast(Comparator.naturalOrder())))
                        .map(p -> new RondasResponse.Mesa(p.getMesa(), ref.apply(p.getJugadorA()), ref.apply(p.getJugadorB()),
                                p.getGanador() == null ? null : p.getGanador().getId(), p.isEnJuego(), p.getId(),
                                gamesDe(p, true), gamesDe(p, false),
                                p.getReportadoPor() == null ? null : p.getReportadoPor().esJugador() ? p.getReportadoPor().getNombre() : "el juez"))
                        .toList()))
                .toList();

        RondasResponse.Borrador borrador = null;
        if (!s.borrador.isEmpty()) {
            Map<Long, Set<Long>> rivales = s.rivales();
            List<String> repetidas = s.borrador.stream()
                    .filter(e -> e.getJugadorB() != null
                            && rivales.getOrDefault(e.getJugadorA().getId(), Set.of()).contains(e.getJugadorB().getId()))
                    .map(e -> e.getJugadorA().getNombre() + " vs " + e.getJugadorB().getNombre())
                    .toList();
            Emparejamiento primera = s.borrador.getFirst();
            borrador = new RondasResponse.Borrador(primera.getRonda(), primera.getEtiquetaRonda(), s.borrador.stream()
                    .map(e -> new RondasResponse.Mesa(e.getMesa(), ref.apply(e.getJugadorA()), ref.apply(e.getJugadorB()), null, false,
                            null, null, null, null))
                    .toList(), repetidas);
        }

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
        return new RondasResponse(FechaResponse.paraTienda(s.fecha), s.siguiente, s.etiquetaSiguiente, s.aviso,
                s.swissJugadas, rondas, borrador, jugadores,
                RelojResponse.de(s.fecha, s.partidos.isEmpty() ? null : s.partidos.getLast().getRonda()));
    }

    /** Games del jugador A (o B): los del resultado, o los que lleva en vivo si la mesa sigue en juego. */
    private static Integer gamesDe(Partido p, boolean deA) {
        if (p.isEnJuego()) {
            return deA ? p.getMarcadorA() : p.getMarcadorB();
        }
        Jugador quien = deA ? p.getJugadorA() : p.getJugadorB();
        if (p.getGamesGanador() == null || quien == null) {
            return null;
        }
        boolean gano = p.getGanador() != null && p.getGanador().getId().equals(quien.getId());
        boolean empate = p.getGanador() == null;
        return gano || empate ? p.getGamesGanador() : p.getGamesPerdedor();
    }

    /** Todo lo que hace falta saber de una fecha en curso para decidir qué sigue. */
    private final class Situacion {
        final Fecha fecha;
        final List<Inscripcion> inscriptos;
        final List<Partido> partidos;
        final Map<Integer, List<Partido>> porRonda;
        final List<Emparejamiento> borrador;
        final List<FilaSuizo> standing;
        final int swissJugadas;
        final int rondasPublicadas;
        Integer corteDisponible;
        String siguiente;
        String etiquetaSiguiente;
        String aviso;

        Situacion(Fecha fecha) {
            this.fecha = fecha;
            long id = fecha.getId();
            this.inscriptos = inscripciones.listarDeFecha(id).stream().filter(Inscripcion::isPresente).toList();
            this.partidos = RondaService.this.partidos.listarPorFecha(id);
            this.porRonda = partidos.stream()
                    .collect(Collectors.groupingBy(Partido::getRonda, LinkedHashMap::new, Collectors.toList()));
            this.borrador = borradores.listarDeFecha(id);
            int suizas = fecha.getRondasSuizas() == null ? 0 : fecha.getRondasSuizas();
            this.swissJugadas = (int) porRonda.keySet().stream().filter(r -> r <= suizas).count();
            this.rondasPublicadas = porRonda.size();
            this.standing = Standing.calcular(inscriptos.stream().map(i -> i.getJugador().getId()).toList(),
                    partidos.stream().filter(p -> p.getRonda() <= suizas).map(RondaService::suizo).toList());
            decidir();
        }

        boolean activo(long jugadorId) {
            return inscriptos.stream().anyMatch(i -> i.getJugador().getId() == jugadorId && i.getDropEnRonda() == null);
        }

        Map<Long, Jugador> jugadoresPorId() {
            Map<Long, Jugador> m = new HashMap<>();
            inscriptos.forEach(i -> m.put(i.getJugador().getId(), i.getJugador()));
            return m;
        }

        Map<Long, Set<Long>> rivales() {
            Map<Long, Set<Long>> m = new HashMap<>();
            for (Partido p : partidos) {
                if (p.getJugadorB() != null) {
                    m.computeIfAbsent(p.getJugadorA().getId(), k -> new HashSet<>()).add(p.getJugadorB().getId());
                    m.computeIfAbsent(p.getJugadorB().getId(), k -> new HashSet<>()).add(p.getJugadorA().getId());
                }
            }
            return m;
        }

        Set<Long> conBye() {
            return partidos.stream().filter(Partido::esBye).map(p -> p.getJugadorA().getId()).collect(Collectors.toSet());
        }

        List<List<Partido>> rondasTop() {
            int suizas = fecha.getRondasSuizas() == null ? 0 : fecha.getRondasSuizas();
            return porRonda.entrySet().stream().filter(e -> e.getKey() > suizas).map(Map.Entry::getValue).toList();
        }

        String ultimaEtiqueta() {
            return porRonda.isEmpty() ? "" : porRonda.values().stream().reduce((a, b) -> b).orElseThrow().getFirst().getEtiquetaRonda();
        }

        private void decidir() {
            if (fecha.getEstado() == EstadoFecha.TERMINADA) {
                siguiente = TERMINADA;
                return;
            }
            if (!borrador.isEmpty()) {
                siguiente = BORRADOR;
                return;
            }
            if (!porRonda.isEmpty()) {
                List<Partido> ultima = porRonda.values().stream().reduce((a, b) -> b).orElseThrow();
                if (ultima.stream().anyMatch(Partido::isEnJuego)) {
                    siguiente = ESPERANDO;
                    return;
                }
                if (ultima.getFirst().getRonda() > fecha.getRondasSuizas()
                        && ultima.stream().anyMatch(p -> !p.esBye() && p.getGanador() == null)) {
                    siguiente = ESPERANDO;
                    aviso = "En el top cut no puede haber empates: corregí el resultado de la ronda " + ultima.getFirst().getEtiquetaRonda() + ".";
                    return;
                }
            }
            if (swissJugadas < fecha.getRondasSuizas()) {
                siguiente = GENERAR;
                etiquetaSiguiente = "Ronda " + (swissJugadas + 1);
                return;
            }
            if (fecha.getCorte() == null) {
                long activos = inscriptos.stream().filter(i -> i.getDropEnRonda() == null).count();
                corteDisponible = Corte.tamano(fecha.getTopCut(), (int) activos);
                if (corteDisponible == null) {
                    siguiente = TERMINAR;
                    if (fecha.getTopCut() != null) {
                        aviso = "Quedaron muy pocos jugadores para el top cut: la fecha termina con el suizo.";
                    }
                    return;
                }
                siguiente = GENERAR;
                etiquetaSiguiente = Corte.etiqueta(corteDisponible);
                if (!corteDisponible.equals(fecha.getTopCut())) {
                    aviso = "Quedaron " + activos + " jugadores: el top " + fecha.getTopCut() + " se juega como "
                            + Corte.etiqueta(corteDisponible).toLowerCase() + ".";
                }
                return;
            }
            List<List<Partido>> top = rondasTop();
            if (top.size() < Corte.rondas(fecha.getCorte())) {
                siguiente = GENERAR;
                etiquetaSiguiente = Corte.etiqueta(top.getLast().size());
                return;
            }
            siguiente = TERMINAR;
        }

        /**
         * El puesto de cada uno: los del corte primero (el que llegó más lejos arriba; a igual ronda, el
         * mejor del suizo), después el resto en el orden del suizo.
         */
        List<FilaSuizo> posicionesFinales() {
            List<List<Partido>> top = rondasTop();
            if (fecha.getCorte() == null || top.isEmpty()) {
                return standing;
            }
            Map<Long, Integer> llego = new HashMap<>();
            for (List<Partido> ronda : top) {
                for (Partido p : ronda) {
                    llego.merge(p.getJugadorA().getId(), 1, Integer::sum);
                    if (p.getJugadorB() != null) {
                        llego.merge(p.getJugadorB().getId(), 1, Integer::sum);
                    }
                }
            }
            Partido final_ = top.size() == Corte.rondas(fecha.getCorte()) ? top.getLast().getFirst() : null;
            if (final_ != null && final_.getGanador() != null) {
                llego.merge(final_.getGanador().getId(), 1, Integer::sum);
            }
            List<FilaSuizo> orden = new ArrayList<>(standing);
            Map<Long, Integer> suizo = new HashMap<>();
            for (int i = 0; i < standing.size(); i++) {
                suizo.put(standing.get(i).jugadorId(), i);
            }
            orden.sort(Comparator.<FilaSuizo>comparingInt(f -> -llego.getOrDefault(f.jugadorId(), 0))
                    .thenComparingInt(f -> suizo.get(f.jugadorId())));
            return orden;
        }
    }

    static PartidoSuizo suizo(Partido p) {
        return new PartidoSuizo(p.getRonda(), p.getJugadorA().getId(),
                p.getJugadorB() == null ? null : p.getJugadorB().getId(),
                p.getGanador() == null ? null : p.getGanador().getId(),
                p.getGamesGanador(), p.getGamesPerdedor(), p.isEnJuego());
    }
}

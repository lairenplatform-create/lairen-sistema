package com.lairen.torneo.service;

import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.service.tabla.CalculadoraTablaGeneral;
import com.lairen.torneo.service.tabla.CalculadoraTablaLiga;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.ReglasLiga;
import com.lairen.torneo.service.tabla.CalculadoraTablaTienda;
import com.lairen.torneo.service.tabla.EventoParaTabla;
import com.lairen.torneo.service.tabla.PartidoParaTabla;
import com.lairen.torneo.service.tabla.ResultadoEnEvento;
import com.lairen.torneo.service.tabla.SemanaParaTabla;
import com.lairen.torneo.service.tabla.TablaGeneral;
import com.lairen.torneo.service.tabla.TablaTienda;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.BinaryOperator;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Arma las tablas a partir de lo guardado en la base. Las tablas no se guardan: se calculan en
 * cada consulta, así una re-sincronización o un borrado se reflejan solos.
 *
 * Qué eventos entran:
 * - General: terminadas, en curso (con resultados provisorios) y no jugadas (0 para todos).
 * - Tienda: solo las terminadas de esa tienda; una no jugada no cuenta.
 *
 * Los jugadores unidos (unidoA) se cuentan como el jugador destino.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TablaService {

    private static final Set<EstadoEvento> ENTRAN_EN_GENERAL =
            Set.of(EstadoEvento.TERMINADA, EstadoEvento.EN_CURSO, EstadoEvento.NO_JUGADA);

    private final TiendaRepository tiendas;
    private final EventoRepository eventos;
    private final JugadorRepository jugadores;
    private final ResultadoEventoRepository resultados;
    private final PartidoRepository partidos;

    public TablaGeneral tablaGeneral() {
        long cantidadTiendas = tiendas.contarDelTorneo();
        List<Evento> incluidas = eventos.listarDeLaLiga().stream()
                .filter(f -> ENTRAN_EN_GENERAL.contains(f.getEstado()))
                .toList();
        Datos datos = cargar(incluidas);

        // agrupar por semana, respetando el orden
        Map<Integer, List<Evento>> porSemana = new LinkedHashMap<>();
        incluidas.forEach(f -> porSemana.computeIfAbsent(f.getSemana().getNumero(), n -> new ArrayList<>()).add(f));

        List<SemanaParaTabla> semanas = new ArrayList<>();
        boolean provisoria = false;
        for (Map.Entry<Integer, List<Evento>> semana : porSemana.entrySet()) {
            List<Evento> suyas = semana.getValue();
            boolean cerrada = suyas.size() == cantidadTiendas && suyas.stream().allMatch(Evento::isDefinitiva);
            provisoria |= !cerrada;
            semanas.add(new SemanaParaTabla(semana.getKey(), cerrada,
                    suyas.stream().map(f -> datos.paraTabla(f.getId())).toList()));
        }

        return new TablaGeneral(provisoria,
                CalculadoraTablaGeneral.calcular(semanas, datos.partidos(), datos.nombres()));
    }

    public TablaTienda tablaTienda(long tiendaId) {
        Tienda tienda = tiendas.buscarPorId(tiendaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId));

        List<Evento> deLaTienda = eventos.listarDeLaLiga().stream()
                .filter(f -> f.getTienda().getId() == tiendaId)
                .toList();
        List<Evento> terminadas = deLaTienda.stream().filter(f -> f.getEstado() == EstadoEvento.TERMINADA).toList();
        boolean provisoria = deLaTienda.stream().anyMatch(f -> f.getEstado() == EstadoEvento.EN_CURSO);
        Datos datos = cargar(terminadas);

        return new TablaTienda(tienda.getId(), tienda.getNombre(), tienda.getRegla(), provisoria,
                CalculadoraTablaTienda.calcular(
                        terminadas.stream().map(f -> datos.paraTabla(f.getId())).toList(),
                        datos.partidos(), datos.nombres()));
    }

    /**
     * B16: la tabla de una liga. Los puntos de cada fecha salen de sus partidas del suizo con las reglas de la
     * liga (no del standing, que es 3/1/0); los ajustes se suman al final.
     *
     * @param fechas  las terminadas, en orden
     * @param ajustes jugadorId → puntos de cada ajuste (se suman los del mismo jugador)
     */
    public List<FilaTabla> tablaLiga(ReglasLiga reglas, List<Evento> fechas, List<Map.Entry<Long, Integer>> ajustes) {
        Datos datos = cargar(fechas);
        Map<Long, List<PartidoParaTabla>> suizo = partidos.listarPorEventos(fechas.stream().map(Evento::getId).toList())
                .stream()
                .filter(p -> p.getEvento().getRondasSuizas() == null || p.getRonda() == null
                        || p.getRonda() <= p.getEvento().getRondasSuizas())
                .collect(Collectors.groupingBy(p -> p.getEvento().getId(),
                        Collectors.mapping(p -> aCalculo(p, datos.destino()), Collectors.toList())));
        List<EventoParaTabla> conPuntos = fechas.stream().map(f -> new EventoParaTabla(f.getId(),
                datos.porEvento().getOrDefault(f.getId(), List.of()).stream()
                        .map(r -> new ResultadoEnEvento(r.jugadorId(), r.posicion(),
                                reglas.puntos(r.jugadorId(), suizo.getOrDefault(f.getId(), List.of()), r.posicion()),
                                r.datoOponente()))
                        .toList())).toList();
        Map<Long, Integer> porJugador = new HashMap<>();
        ajustes.forEach(a -> porJugador.merge(datos.destino().get(a.getKey()), a.getValue(), Integer::sum));
        return CalculadoraTablaLiga.calcular(conPuntos, datos.partidos(), datos.nombres(), reglas.descartes(), porJugador);
    }

    /** Lo necesario para calcular una tabla, con los merges ya resueltos. */
    private record Datos(Map<Long, List<ResultadoEnEvento>> porEvento, List<PartidoParaTabla> partidos,
                         Map<Long, String> nombres, Map<Long, Long> destino) {

        EventoParaTabla paraTabla(long eventoId) {
            return new EventoParaTabla(eventoId, porEvento.getOrDefault(eventoId, List.of()));
        }
    }

    private Datos cargar(List<Evento> incluidas) {
        List<Long> eventoIds = incluidas.stream().map(Evento::getId).toList();
        List<Jugador> todos = jugadores.listarTodos();
        Map<Long, Long> destino = destinos(todos);

        Map<Long, String> nombres = new HashMap<>();
        for (Jugador j : todos) {
            if (j.getUnidoA() == null) {
                nombres.put(j.getId(), j.getNombre());
            }
        }

        // si dos registros unidos jugaron el mismo evento, queda el mejor puesto
        BinaryOperator<ResultadoEnEvento> mejorPuesto =
                (a, b) -> a.posicion() <= b.posicion() ? a : b;
        Map<Long, List<ResultadoEnEvento>> porEvento = resultados.listarPorEventos(eventoIds).stream()
                .collect(Collectors.groupingBy(r -> r.getEvento().getId(), Collectors.collectingAndThen(
                        Collectors.toMap(r -> destino.get(r.getJugador().getId()),
                                r -> aCalculo(r, destino), mejorPuesto),
                        m -> m.values().stream()
                                .sorted(Comparator.comparingInt(ResultadoEnEvento::posicion))
                                .toList())));

        List<PartidoParaTabla> partidosParaTabla = partidos.listarPorEventos(eventoIds).stream()
                .map(p -> aCalculo(p, destino))
                .toList();

        return new Datos(porEvento, partidosParaTabla, nombres, destino);
    }

    /** Para cada jugador, el id del jugador que lo representa (él mismo, o el destino de su merge). */
    private static Map<Long, Long> destinos(List<Jugador> todos) {
        return Jugador.principales(todos).entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().getId()));
    }

    private static ResultadoEnEvento aCalculo(ResultadoEvento r, Map<Long, Long> destino) {
        return new ResultadoEnEvento(destino.get(r.getJugador().getId()), r.getPosicion(), r.getPuntos(),
                r.getDatoOponente());
    }

    private static PartidoParaTabla aCalculo(Partido p, Map<Long, Long> destino) {
        return new PartidoParaTabla(
                destino.get(p.getJugadorA().getId()),
                p.getJugadorB() == null ? null : destino.get(p.getJugadorB().getId()),
                p.getGanador() == null ? null : destino.get(p.getGanador().getId()));
    }
}

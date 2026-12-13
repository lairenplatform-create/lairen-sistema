package com.lairen.torneo.service;

import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.ResultadoFecha;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoFechaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.service.regla.ReglasTienda;
import com.lairen.torneo.service.tabla.CalculadoraTablaGeneral;
import com.lairen.torneo.service.tabla.CalculadoraTablaTienda;
import com.lairen.torneo.service.tabla.FechaParaTabla;
import com.lairen.torneo.service.tabla.PartidoParaTabla;
import com.lairen.torneo.service.tabla.ResultadoEnFecha;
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
 * Qué fechas entran:
 * - General: terminadas, en curso (con resultados provisorios) y no jugadas (0 para todos).
 * - Tienda: solo las terminadas de esa tienda; una no jugada no cuenta.
 *
 * Los jugadores unidos (unidoA) se cuentan como el jugador destino.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TablaService {

    private static final Set<EstadoFecha> ENTRAN_EN_GENERAL =
            Set.of(EstadoFecha.TERMINADA, EstadoFecha.EN_CURSO, EstadoFecha.NO_JUGADA);

    private final TiendaRepository tiendas;
    private final FechaRepository fechas;
    private final JugadorRepository jugadores;
    private final ResultadoFechaRepository resultados;
    private final PartidoRepository partidos;
    private final ReglasTienda reglas;

    public TablaGeneral tablaGeneral() {
        long cantidadTiendas = tiendas.contar();
        List<Fecha> incluidas = fechas.listarTodasEnOrden().stream()
                .filter(f -> ENTRAN_EN_GENERAL.contains(f.getEstado()))
                .toList();
        Datos datos = cargar(incluidas);

        // agrupar por semana, respetando el orden
        Map<Integer, List<Fecha>> porSemana = new LinkedHashMap<>();
        incluidas.forEach(f -> porSemana.computeIfAbsent(f.getSemana().getNumero(), n -> new ArrayList<>()).add(f));

        List<SemanaParaTabla> semanas = new ArrayList<>();
        boolean provisoria = false;
        for (Map.Entry<Integer, List<Fecha>> semana : porSemana.entrySet()) {
            List<Fecha> suyas = semana.getValue();
            boolean cerrada = suyas.size() == cantidadTiendas && suyas.stream().allMatch(Fecha::isDefinitiva);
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

        List<Fecha> deLaTienda = fechas.listarTodasEnOrden().stream()
                .filter(f -> f.getTienda().getId() == tiendaId)
                .toList();
        List<Fecha> terminadas = deLaTienda.stream().filter(f -> f.getEstado() == EstadoFecha.TERMINADA).toList();
        boolean provisoria = deLaTienda.stream().anyMatch(f -> f.getEstado() == EstadoFecha.EN_CURSO);
        Datos datos = cargar(terminadas);

        return new TablaTienda(tienda.getId(), tienda.getNombre(), tienda.getRegla(), provisoria,
                CalculadoraTablaTienda.calcular(reglas.de(tienda.getRegla()),
                        terminadas.stream().map(f -> datos.paraTabla(f.getId())).toList(),
                        datos.partidos(), datos.nombres()));
    }

    /** Lo necesario para calcular una tabla, con los merges ya resueltos. */
    private record Datos(Map<Long, List<ResultadoEnFecha>> porFecha, List<PartidoParaTabla> partidos,
                         Map<Long, String> nombres) {

        FechaParaTabla paraTabla(long fechaId) {
            return new FechaParaTabla(fechaId, porFecha.getOrDefault(fechaId, List.of()));
        }
    }

    private Datos cargar(List<Fecha> incluidas) {
        List<Long> fechaIds = incluidas.stream().map(Fecha::getId).toList();
        List<Jugador> todos = jugadores.listarTodos();
        Map<Long, Long> destino = destinos(todos);

        Map<Long, String> nombres = new HashMap<>();
        for (Jugador j : todos) {
            if (j.getUnidoA() == null) {
                nombres.put(j.getId(), j.getNombre());
            }
        }

        // si dos registros unidos jugaron la misma fecha, queda el mejor puesto
        BinaryOperator<ResultadoEnFecha> mejorPuesto =
                (a, b) -> a.posicion() <= b.posicion() ? a : b;
        Map<Long, List<ResultadoEnFecha>> porFecha = resultados.listarPorFechas(fechaIds).stream()
                .collect(Collectors.groupingBy(r -> r.getFecha().getId(), Collectors.collectingAndThen(
                        Collectors.toMap(r -> destino.get(r.getJugador().getId()),
                                r -> aCalculo(r, destino), mejorPuesto),
                        m -> m.values().stream()
                                .sorted(Comparator.comparingInt(ResultadoEnFecha::posicion))
                                .toList())));

        List<PartidoParaTabla> partidosParaTabla = partidos.listarPorFechas(fechaIds).stream()
                .map(p -> aCalculo(p, destino))
                .toList();

        return new Datos(porFecha, partidosParaTabla, nombres);
    }

    /** Para cada jugador, el id del jugador que lo representa (él mismo, o el destino de su merge). */
    private static Map<Long, Long> destinos(List<Jugador> todos) {
        return Jugador.principales(todos).entrySet().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().getId()));
    }

    private static ResultadoEnFecha aCalculo(ResultadoFecha r, Map<Long, Long> destino) {
        return new ResultadoEnFecha(destino.get(r.getJugador().getId()), r.getPosicion(), r.getPuntos(),
                r.getDatoOponente());
    }

    private static PartidoParaTabla aCalculo(Partido p, Map<Long, Long> destino) {
        return new PartidoParaTabla(
                destino.get(p.getJugadorA().getId()),
                p.getJugadorB() == null ? null : destino.get(p.getJugadorB().getId()),
                p.getGanador() == null ? null : destino.get(p.getGanador().getId()));
    }
}

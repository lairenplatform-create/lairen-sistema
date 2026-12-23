package com.lairen.torneo.service;

import com.lairen.torneo.dto.EventoDeTiendaResponse;
import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.dto.PremioJuezRequest;
import com.lairen.torneo.dto.PremiosRequest.Premio;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.JuezEvento;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.JuezEventoRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lo que puede hacer el equipo de una tienda (dueños, organizadores y jueces): lo mismo que el admin con
 * los eventos, pero solo con los de su tienda.
 *
 * Una persona puede estar en varios equipos (B1). En los pedidos de un evento manda la tienda del evento;
 * en los demás, la que eligió en el front (header X-Tienda), o la única si está en un solo equipo.
 * El equipo sale siempre de la base (no del token): sacar a alguien corta sus permisos en el momento.
 *
 * Cada pedido dice qué tarea es (B2): el día del evento lo lleva todo el equipo; los eventos, el dueño y los
 * organizadores; el equipo, solo el dueño.
 */
@Service
@RequiredArgsConstructor
public class PanelTiendaService {

    /** La tienda en la que trabaja la persona, cuando está en varios equipos. */
    public static final String HEADER_TIENDA = "X-Tienda";

    private final MiembroTiendaRepository miembros;
    private final EventoRepository eventos;
    private final TiendaRepository tiendas;
    private final EventoService eventoService;
    private final PremioService premioService;
    private final UsuarioRepository usuarios;
    private final JuezEventoRepository jueces;
    private final InscripcionRepository inscripciones;
    private final PartidoRepository partidos;
    private final ResultadoEventoRepository resultados;

    /**
     * La tienda en la que trabaja la persona logueada, si su rol puede hacer esa tarea.
     *
     * @param tiendaId la que eligió (header X-Tienda); null si está en un solo equipo
     */
    public Tienda tiendaDe(Long usuarioId, Long tiendaId, Tarea tarea) {
        return miembroDe(usuarioId, tiendaId, tarea).getTienda();
    }

    /** Su lugar en el equipo de la tienda en la que trabaja, si su rol puede hacer esa tarea. */
    public MiembroTienda miembroDe(Long usuarioId, Long tiendaId, Tarea tarea) {
        List<MiembroTienda> equipos = usuarioId == null ? List.of()
                : miembros.listarDe(usuarioId).stream().filter(MiembroTienda::activo).toList();
        if (equipos.isEmpty()) {
            throw new SinPermisoException("No estás en el equipo de ninguna tienda. Pedile ayuda al admin.");
        }
        if (tiendaId == null && equipos.size() > 1) {
            throw new DatoInvalidoException("Estás en el equipo de varias tiendas: elegí en cuál trabajar.");
        }
        MiembroTienda miembro = tiendaId == null ? equipos.getFirst() : equipos.stream()
                .filter(m -> m.getTienda().getId().equals(tiendaId)).findFirst()
                .orElseThrow(() -> new SinPermisoException("No estás en el equipo de esa tienda."));
        return controlar(miembro, tarea);
    }

    /** Los datos de la tienda en la que trabaja. */
    @Transactional(readOnly = true)
    public TiendaResponse miTienda(Long usuarioId, Long tiendaId) {
        return TiendaResponse.de(tiendaDe(usuarioId, tiendaId, Tarea.EL_DIA));
    }

    /** Los de la tienda; a un juez, los que le faltan arbitrar, sean de la tienda que sean. */
    @Transactional(readOnly = true)
    public List<EventoDeTiendaResponse> eventos(Long usuarioId, Long tiendaId) {
        MiembroTienda miembro = miembroDe(usuarioId, tiendaId, Tarea.EL_DIA);
        List<Evento> suyos = miembro.getRol() == RolTienda.JUEZ ? eventos.listarParaArbitrar(usuarioId)
                : eventos.listarDeTienda(miembro.getTienda().getId());
        Map<Long, Long> anotados = inscripciones.contarDeProximos(false);
        List<Long> terminados = idsDe(suyos, EstadoEvento.TERMINADA);
        Map<Long, Integer> jugaron = resultados.contarPorEvento(terminados);
        Map<Long, String> campeones = resultados.campeones(terminados);
        Map<Long, String> rondas = partidos.listarPorEventos(idsDe(suyos, EstadoEvento.EN_CURSO)).stream()
                .collect(Collectors.toMap(p -> p.getEvento().getId(), Function.identity(), BinaryOperator.maxBy(Comparator.comparing(Partido::getRonda))))
                .entrySet().stream().collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().getEtiquetaRonda()));
        return suyos.stream().map(e -> new EventoDeTiendaResponse(EventoResponse.paraTienda(e), anotados.getOrDefault(e.getId(), 0L),
                rondas.get(e.getId()), jugaron.get(e.getId()), campeones.get(e.getId()))).toList();
    }

    private static List<Long> idsDe(List<Evento> eventos, EstadoEvento estado) {
        return eventos.stream().filter(e -> e.getEstado() == estado).map(Evento::getId).toList();
    }

    public void borrar(Long usuarioId, long eventoId) {
        propio(usuarioId, eventoId, Tarea.EVENTOS);
        eventoService.borrar(eventoId);
    }

    /** Los premios del evento, también si todavía no se publicó. */
    public List<PremioResponse> premios(Long usuarioId, long eventoId) {
        propio(usuarioId, eventoId, Tarea.EVENTOS);
        return premioService.de(eventoId);
    }

    /** Los premios se pueden cargar o corregir siempre: no cambian ninguna tabla. */
    public List<PremioResponse> guardarPremios(Long usuarioId, long eventoId, List<Premio> premios) {
        propio(usuarioId, eventoId, Tarea.EVENTOS);
        return premioService.guardar(eventoId, premios);
    }

    /** B12: el juez suma un premio propio, solo con el evento en curso. */
    public List<PremioResponse> agregarPremioJuez(Long usuarioId, long eventoId, PremioJuezRequest pedido) {
        Evento evento = propio(usuarioId, eventoId, Tarea.EL_DIA);
        enCurso(evento);
        return premioService.agregarDelJuez(evento, usuarios.referencia(usuarioId), pedido);
    }

    /**
     * B12: el juez saca uno de los suyos, con el evento en curso. El dueño y los organizadores sacan
     * cualquiera del juez, siempre (para corregir después).
     */
    public List<PremioResponse> quitarPremioJuez(Long usuarioId, long eventoId, long premioId) {
        Evento evento = propio(usuarioId, eventoId, Tarea.EL_DIA);
        boolean organiza = puede(usuarioId, eventoId, Tarea.EVENTOS);
        if (!organiza) {
            enCurso(evento);
        }
        return premioService.quitarDelJuez(eventoId, premioId, usuarioId, !organiza);
    }

    private static void enCurso(Evento evento) {
        if (evento.getEstado() != EstadoEvento.EN_CURSO) {
            throw new DatoInvalidoException("Los premios del juez se suman o se sacan con el evento en curso");
        }
    }

    private boolean puede(Long usuarioId, long eventoId, Tarea tarea) {
        try {
            propio(usuarioId, eventoId, tarea);
            return true;
        } catch (SinPermisoException e) {
            return false;
        }
    }

    /** El evento, si es de una tienda en cuyo equipo está y su rol puede esa tarea (con tienda y quién lo cargó). */
    public Evento propio(Long usuarioId, long eventoId, Tarea tarea) {
        return deSuTienda(usuarioId, eventos.buscarConDetalle(eventoId), eventoId, tarea);
    }

    /**
     * El evento bloqueado para escribir, si es de una tienda en cuyo equipo está y su rol puede esa tarea. Primero
     * bloquea, así el estado que se mira después es el último.
     */
    public Evento propioBloqueado(Long usuarioId, long eventoId, Tarea tarea) {
        return deSuTienda(usuarioId, eventos.bloquear(eventoId), eventoId, tarea);
    }

    private Evento deSuTienda(Long usuarioId, Optional<Evento> buscada, long eventoId, Tarea tarea) {
        Evento evento = buscada.orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        if (evento.getTipo().especial() && esAdmin(usuarioId)) {
            return evento; // los especiales los lleva también el admin (B6)
        }
        if (tarea == Tarea.EL_DIA && usuarioId != null
                && jueces.buscar(eventoId, usuarioId).filter(JuezEvento::isAceptado).isPresent()) {
            return evento; // B15: un juez que asignó el admin, aunque sea de otra tienda
        }
        MiembroTienda miembro = (usuarioId == null ? Optional.<MiembroTienda>empty()
                : miembros.buscar(usuarioId, evento.getTienda().getId()))
                .orElseThrow(() -> new SinPermisoException(
                        "Ese evento es de " + evento.getTienda().getNombre() + " y no estás en su equipo"));
        controlar(miembro, tarea);
        if (tarea == Tarea.EL_DIA && miembro.getRol() == RolTienda.JUEZ && jueces.hayAceptados(eventoId)) {
            throw new SinPermisoException("Este evento lo llevan los jueces que asignó el admin.");
        }
        return evento;
    }

    /** B16: que pueda hacer la tarea en esa tienda (las ligas); el admin puede siempre. */
    public void controlarEnTienda(Long usuarioId, Tienda tienda, Tarea tarea) {
        if (esAdmin(usuarioId)) {
            return;
        }
        controlar((usuarioId == null ? Optional.<MiembroTienda>empty() : miembros.buscar(usuarioId, tienda.getId()))
                .orElseThrow(() -> new SinPermisoException("Eso es de " + tienda.getNombre() + " y no estás en su equipo")), tarea);
    }

    public boolean esAdmin(Long usuarioId) {
        return usuarioId != null && usuarios.buscarPorId(usuarioId).map(Usuario::esAdmin).orElse(false);
    }

    /** Que su rol pueda hacer la tarea. */
    private static MiembroTienda controlar(MiembroTienda miembro, Tarea tarea) {
        if (!miembro.activo()) {
            throw new SinPermisoException(miembro.getTienda().getNombre() + " está pausada: hablá con el admin.");
        }
        if (!miembro.getRol().puede(tarea)) {
            String tienda = miembro.getTienda().getNombre();
            throw new SinPermisoException(switch (tarea) {
                case EQUIPO -> "El equipo de " + tienda + " lo arma su dueño.";
                case EVENTOS -> "Los eventos de " + tienda + " los manejan su dueño y los organizadores.";
                case EL_DIA -> "No podés llevar los eventos de " + tienda + ".";
                case PAGINA -> "La página de " + tienda + " la edita su dueño.";
            });
        }
        return miembro;
    }
}

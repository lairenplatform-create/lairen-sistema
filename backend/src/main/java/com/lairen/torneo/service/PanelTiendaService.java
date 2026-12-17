package com.lairen.torneo.service;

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
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.JuezEventoRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lo que puede hacer el equipo de una tienda (dueños, organizadores y jueces): lo mismo que el admin con
 * los eventos, pero solo con las de su tienda. Además, una vez que la semana cierra (las tres tiendas con
 * su evento definitivo), ya no puede borrar su evento: eso queda para el admin.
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
    private final InscripcionRepository inscripciones;
    private final JuezEventoRepository jueces;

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

    @Transactional(readOnly = true)
    public List<EventoResponse> eventos(Long usuarioId, Long tiendaId) {
        return eventos.listarDeTienda(tiendaDe(usuarioId, tiendaId, Tarea.EL_DIA).getId()).stream()
                .map(EventoResponse::paraTienda).toList();
    }

    public void borrar(Long usuarioId, long eventoId) {
        Evento evento = propio(usuarioId, eventoId, Tarea.EVENTOS);
        if (evento.getSemana() != null && semanaCerrada(evento)) {
            throw new SinPermisoException("La semana " + evento.getSemana().getNumero()
                    + " ya cerró: para borrar este evento hablá con el admin");
        }
        eventoService.borrar(eventoId);
    }

    /** Los premios se pueden cargar o corregir siempre, aun con la semana cerrada: no cambian ninguna tabla. */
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

    /** B14: el que juega un evento no lo puede arbitrar. */
    private boolean juega(Long usuarioId, long eventoId) {
        return usuarioId != null && usuarios.buscarPorId(usuarioId).map(Usuario::getJugador)
                .flatMap(j -> inscripciones.buscar(eventoId, j.getId())).isPresent();
    }

    private boolean puede(Long usuarioId, long eventoId, Tarea tarea) {
        try {
            propio(usuarioId, eventoId, tarea);
            return true;
        } catch (SinPermisoException e) {
            return false;
        }
    }

    /** @return id del evento no jugado */
    public long marcarNoJugada(Long usuarioId, Long tiendaId, int semana) {
        return eventoService.marcarNoJugada(delTorneo(usuarioId, tiendaId, Tarea.EVENTOS).getId(), semana, usuarioId);
    }

    /** Su tienda, si juega el torneo Entretienda: los eventos y las semanas son del torneo (B3). */
    public Tienda delTorneo(Long usuarioId, Long tiendaId, Tarea tarea) {
        return EventoService.delTorneo(tiendaDe(usuarioId, tiendaId, tarea));
    }

    /** El evento, si es de una tienda en cuyo equipo está y su rol puede esa tarea (con tienda, semana y quién la cargó). */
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
        if (tarea == Tarea.EL_DIA && juega(usuarioId, eventoId)) {
            throw new SinPermisoException("Jugás este evento: no lo podés arbitrar.");
        }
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

    private boolean esAdmin(Long usuarioId) {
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

    /** Igual que en las tablas: un evento por tienda y todas definitivas. */
    private boolean semanaCerrada(Evento evento) {
        List<Evento> deLaSemana = eventos.listarPorSemana(evento.getSemana().getId());
        return deLaSemana.size() == tiendas.contarDelTorneo() && deLaSemana.stream().allMatch(Evento::isDefinitiva);
    }
}

package com.lairen.torneo.service;

import com.lairen.torneo.dto.AjusteLigaRequest;
import com.lairen.torneo.dto.LigaRequest;
import com.lairen.torneo.dto.LigaResponse;
import com.lairen.torneo.entity.AjusteLiga;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.EstadoPedido;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.OrigenPase;
import com.lairen.torneo.entity.PosicionLiga;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.Mail;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.AjusteLigaRepository;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.PosicionLigaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.BiFunction;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * B16: la liga de una tienda. La arman el dueño, los organizadores o el admin: reglas, fechas (torneos de la tienda)
 * y ajustes. Las reglas no se cambian una vez arrancada. La tabla es pública y se calcula en cada consulta.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class LigaService {

    private final LigaRepository ligas;
    private final AjusteLigaRepository ajustes;
    private final EventoRepository eventos;
    private final JugadorRepository jugadores;
    private final UsuarioRepository usuarios;
    private final PanelTiendaService panel;
    private final TablaService tablas;
    private final PosicionLigaRepository posiciones;
    private final PaseService pases;
    private final MiembroTiendaRepository miembros;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    // ------------------------------------------------------------------ público

    /** Las aprobadas: las pendientes o rechazadas no se ven en público (B17). */
    @Transactional(readOnly = true)
    public List<LigaResponse> deTienda(long tiendaId) {
        return ligas.listarDeTienda(tiendaId).stream().filter(Liga::aprobada).map(this::respuesta).toList();
    }

    // shortcut: calcula la tabla de cada liga en cada pedido, guardarla cuando haya decenas de ligas abiertas
    @Transactional(readOnly = true)
    public List<LigaResponse.Tabla> abiertas() {
        return ligas.listarPorEstado(EstadoPedido.APROBADO).stream().filter(l -> !l.cerrada()).map(this::tabla).toList();
    }

    @Transactional(readOnly = true)
    public LigaResponse.Tabla tabla(long ligaId) {
        Liga liga = liga(ligaId);
        if (!liga.aprobada()) {
            throw new NoEncontradoException("No existe la liga " + ligaId);
        }
        return tabla(liga);
    }

    private LigaResponse.Tabla tabla(Liga liga) {
        long ligaId = liga.getId();
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        List<AjusteLiga> suyos = ajustes.listarDeLiga(ligaId);
        List<LigaResponse.Ajuste> conMotivo = suyos.stream().map(LigaResponse.Ajuste::de).toList();
        if (liga.cerrada()) {
            return new LigaResponse.Tabla(LigaResponse.de(liga, fechas), calcular(liga, fechas, suyos), conMotivo,
                    posiciones.listarDeLiga(ligaId).stream().map(LigaResponse.Final::de).toList());
        }
        return new LigaResponse.Tabla(LigaResponse.de(liga, fechas), calcular(liga, fechas, suyos), conMotivo, List.of());
    }

    private List<FilaTabla> calcular(Liga liga, List<Evento> fechas, List<AjusteLiga> suyos) {
        List<Evento> terminadas = fechas.stream().filter(f -> f.getEstado() == EstadoEvento.TERMINADA).toList();
        return tablas.tablaLiga(liga.reglas(), terminadas,
                suyos.stream().map(a -> Map.entry(a.getJugador().getId(), a.getPuntos())).toList());
    }

    // ------------------------------------------------------------------ la tienda

    @Transactional(readOnly = true)
    public List<LigaResponse> mias(Long usuarioId, Long tiendaId) {
        return ligas.listarDeTienda(panel.tiendaDe(usuarioId, tiendaId, Tarea.EVENTOS).getId()).stream()
                .map(this::respuesta).toList();
    }

    public LigaResponse crear(Long usuarioId, Long tiendaId, LigaRequest pedido) {
        Liga liga = ligas.guardar(new Liga(panel.tiendaDe(usuarioId, tiendaId, Tarea.EVENTOS), pedido.nombre().strip(),
                pedido.reglas(), pedido.esOficial(), pedido.daPase(), usuarios.referencia(usuarioId)));
        liga.setClasifican(clasifican(pedido));
        log.info("Liga {} creada en {}", liga.getNombre(), liga.getTienda().getNombre());
        return respuesta(liga);
    }

    public LigaResponse editar(Long usuarioId, long ligaId, LigaRequest pedido) {
        Liga liga = abierta(usuarioId, ligaId);
        boolean cambia = !pedido.reglas().equals(liga.reglas()) || pedido.esOficial() != liga.isOficial()
                || pedido.daPase() != liga.isPaseNacional() || !Objects.equals(clasifican(pedido), liga.getClasifican());
        if (cambia) {
            List<Evento> fechas = eventos.listarFechasDe(ligaId);
            if (LigaResponse.arrancada(fechas)) {
                throw new DatoInvalidoException("La liga ya arrancó: las reglas no se cambian.");
            }
            if (pedido.esOficial() && fechas.size() > Liga.FECHAS_OFICIAL) {
                throw new DatoInvalidoException("Una liga oficial tiene " + Liga.FECHAS_OFICIAL + " fechas: sacá las que sobran.");
            }
            liga.cambiarReglas(pedido.reglas(), pedido.esOficial(), pedido.daPase());
            liga.setClasifican(clasifican(pedido));
        }
        liga.setNombre(pedido.nombre().strip());
        if (cambia || liga.getEstado() == EstadoPedido.RECHAZADO) {
            liga.mandar(); // corregida: vuelve a revisión (o arranca sola si ya no la necesita)
        }
        return respuesta(liga);
    }

    public void borrar(Long usuarioId, long ligaId) {
        Liga liga = abierta(usuarioId, ligaId);
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        if (LigaResponse.arrancada(fechas)) {
            throw new DatoInvalidoException("La liga ya arrancó: no se puede borrar.");
        }
        fechas.forEach(f -> f.setLiga(null));
        ligas.borrar(liga);
    }

    /** Suma un torneo de la tienda como fecha de la liga. */
    public LigaResponse sumarFecha(Long usuarioId, long ligaId, long eventoId) {
        Liga liga = abierta(usuarioId, ligaId);
        Evento evento = eventos.buscarPorId(eventoId).orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        if (!evento.getTienda().equals(liga.getTienda())
                || evento.getTipo() != TipoEvento.TORNEO) {
            throw new DatoInvalidoException("Solo los torneos de " + liga.getTienda().getNombre() + " pueden ser fechas de su liga.");
        }
        if (liga.isOficial() && evento.getLiga() == null && eventos.listarFechasDe(ligaId).size() >= Liga.FECHAS_OFICIAL) {
            throw new DatoInvalidoException("Una liga oficial tiene " + Liga.FECHAS_OFICIAL + " fechas, ni más ni menos.");
        }
        if (evento.getLiga() != null && !evento.getLiga().equals(liga)) {
            throw new DatoInvalidoException("Ese evento ya es fecha de " + evento.getLiga().getNombre() + ".");
        }
        evento.setLiga(liga);
        eventos.flush();
        return respuesta(liga);
    }

    public LigaResponse sacarFecha(Long usuarioId, long ligaId, long eventoId) {
        Liga liga = abierta(usuarioId, ligaId);
        Evento evento = eventos.listarFechasDe(ligaId).stream().filter(f -> f.getId() == eventoId).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Ese evento no es fecha de " + liga.getNombre()));
        if (evento.getEstado() == EstadoEvento.EN_CURSO || evento.getEstado() == EstadoEvento.TERMINADA) {
            throw new DatoInvalidoException("Esa fecha ya se jugó: no se puede sacar de la liga.");
        }
        evento.setLiga(null);
        eventos.flush();
        return respuesta(liga);
    }

    public LigaResponse.Tabla ajustar(Long usuarioId, long ligaId, AjusteLigaRequest pedido) {
        Liga liga = abierta(usuarioId, ligaId);
        if (pedido.puntos() == 0) {
            throw new DatoInvalidoException("El ajuste tiene que sumar o restar algo.");
        }
        var jugador = jugadores.buscarPorId(pedido.jugadorId())
                .orElseThrow(() -> new NoEncontradoException("No existe el jugador " + pedido.jugadorId()));
        ajustes.guardar(new AjusteLiga(liga, jugador, pedido.puntos(), pedido.motivo().strip(), usuarios.referencia(usuarioId)));
        ajustes.flush();
        return tabla(liga);
    }

    public LigaResponse.Tabla quitarAjuste(Long usuarioId, long ligaId, long ajusteId) {
        Liga liga = abierta(usuarioId, ligaId);
        AjusteLiga ajuste = ajustes.buscarPorId(ajusteId).filter(a -> a.getLiga().getId() == ligaId)
                .orElseThrow(() -> new NoEncontradoException("No existe ese ajuste en la liga"));
        ajustes.borrar(ajuste);
        ajustes.flush();
        return tabla(liga);
    }

    /**
     * B18: guarda la tabla final y marca a los primeros N sin pase si da pase (B22: cascada). La de tienda sin pase la cierra la tienda, sin
     * fechas pendientes; la oficial o con pase, el admin, que la puede cerrar aunque quede alguna.
     */
    public LigaResponse.Tabla cerrar(Long usuarioId, long ligaId) {
        Liga liga = paraCambiar(ligaId);
        boolean admin = panel.esAdmin(usuarioId);
        if (liga.necesitaAprobacion() && !admin) {
            throw new SinPermisoException("Las ligas oficiales o con pase las cierra el admin.");
        }
        if (!admin) {
            panel.controlarEnTienda(usuarioId, liga.getTienda(), Tarea.EVENTOS);
        }
        if (liga.cerrada() || !liga.aprobada()) {
            throw new DatoInvalidoException(liga.cerrada() ? "La liga ya está cerrada." : "La liga todavía no está aprobada.");
        }
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        boolean pendientes = fechas.stream().anyMatch(f -> f.getEstado() == EstadoEvento.PROXIMA || f.getEstado() == EstadoEvento.EN_CURSO);
        if (pendientes && !admin) {
            throw new DatoInvalidoException("Quedan fechas sin jugar: terminalas o sacalas antes de cerrar.");
        }
        int cupos = liga.isPaseNacional() && liga.getClasifican() != null ? liga.getClasifican() : 0;
        Set<Long> tienen = new HashSet<>(pases.conPase());
        for (FilaTabla f : calcular(liga, fechas, ajustes.listarDeLiga(ligaId))) {
            Jugador jugador = jugadores.buscarPorId(f.jugadorId()).map(Jugador::principal).orElse(null);
            // B22: cascada: el que ya tiene pase no ocupa lugar, baja al siguiente
            boolean clasificado = cupos > 0 && jugador != null && tienen.add(jugador.getId());
            if (clasificado) {
                cupos--;
                pases.dar(jugador, OrigenPase.LIGA, liga, null, "Clasificado en " + liga.getNombre());
            }
            posiciones.guardar(new PosicionLiga(liga, f.posicion(), f.jugadorId(), f.nombre(), f.total(), f.eventosJugados(), clasificado));
        }
        liga.cerrar();
        posiciones.flush();
        log.info("Liga {} de {} cerrada", liga.getNombre(), liga.getTienda().getNombre());
        return tabla(liga);
    }

    // ------------------------------------------------------------------ el admin (B17)

    /** B19: todas las aprobadas, para armar un Entretienda. */
    @Transactional(readOnly = true)
    public List<LigaResponse> aprobadas() {
        return ligas.listarPorEstado(EstadoPedido.APROBADO).stream().map(this::respuesta).toList();
    }

    /** B18: las oficiales o con pase aprobadas y sin cerrar: las cierra el admin. */
    @Transactional(readOnly = true)
    public List<LigaResponse> paraCerrar() {
        return ligas.listarPorEstado(EstadoPedido.APROBADO).stream()
                .filter(l -> l.necesitaAprobacion() && !l.cerrada()).map(this::respuesta).toList();
    }

    @Transactional(readOnly = true)
    public List<LigaResponse> pendientes() {
        return ligas.listarPorEstado(EstadoPedido.PENDIENTE).stream().map(this::respuesta).toList();
    }

    public LigaResponse aprobar(long ligaId) {
        Liga liga = pendiente(ligaId);
        liga.aprobar();
        avisarEquipo(liga, correos::ligaAprobada);
        log.info("Liga {} de {} aprobada", liga.getNombre(), liga.getTienda().getNombre());
        return respuesta(liga);
    }

    public LigaResponse rechazar(long ligaId, String motivo) {
        Liga liga = pendiente(ligaId);
        if (motivo.strip().length() > 200) {
            throw new DatoInvalidoException("El motivo puede tener hasta 200 letras.");
        }
        liga.rechazar(motivo.strip());
        avisarEquipo(liga, correos::ligaRechazada);
        return respuesta(liga);
    }

    /** B27: a los que arman las ligas de la tienda (dueño y organizadores) que tengan mail. */
    private void avisarEquipo(Liga liga, BiFunction<Usuario, Liga, Mail> mail) {
        miembros.listarDeTienda(liga.getTienda().getId()).stream()
                .filter(m -> m.getRol().puede(Tarea.EVENTOS) && m.getUsuario().getEmail() != null)
                .forEach(m -> publicador.publishEvent(new MailPendiente(mail.apply(m.getUsuario(), liga))));
    }

    private Liga pendiente(long ligaId) {
        Liga liga = paraCambiar(ligaId);
        if (liga.getEstado() != EstadoPedido.PENDIENTE) {
            throw new DatoInvalidoException("Esa liga no está esperando aprobación.");
        }
        return liga;
    }

    // ------------------------------------------------------------------ interno

    private Liga liga(long ligaId) {
        return ligas.buscarConTienda(ligaId).orElseThrow(() -> new NoEncontradoException("No existe la liga " + ligaId));
    }

    private Liga paraCambiar(long ligaId) {
        return ligas.bloquear(ligaId).orElseThrow(() -> new NoEncontradoException("No existe la liga " + ligaId));
    }

    /** Cuántos clasifican: obligatorio si da pase (B18). */
    private static Integer clasifican(LigaRequest pedido) {
        if (pedido.daPase() && pedido.clasifican() == null) {
            throw new DatoInvalidoException("Decí cuántos clasifican al Nacional.");
        }
        return pedido.clasificanSiDaPase();
    }

    /** La propia, si todavía no se cerró: cerrada no se toca (B18). */
    private Liga abierta(Long usuarioId, long ligaId) {
        Liga liga = propia(usuarioId, ligaId);
        if (liga.cerrada()) {
            throw new DatoInvalidoException("La liga está cerrada: ya no se cambia.");
        }
        return liga;
    }

    private Liga propia(Long usuarioId, long ligaId) {
        Liga liga = paraCambiar(ligaId);
        panel.controlarEnTienda(usuarioId, liga.getTienda(), Tarea.EVENTOS);
        return liga;
    }

    private LigaResponse respuesta(Liga liga) {
        return LigaResponse.de(liga, eventos.listarFechasDe(liga.getId()));
    }
}

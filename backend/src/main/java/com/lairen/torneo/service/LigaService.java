package com.lairen.torneo.service;

import com.lairen.torneo.dto.AjusteLigaRequest;
import com.lairen.torneo.dto.LigaRequest;
import com.lairen.torneo.dto.LigaResponse;
import com.lairen.torneo.dto.PremiosRequest.Premio;
import com.lairen.torneo.entity.AjusteLiga;
import com.lairen.torneo.entity.Cada;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.EstadoPedido;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.OrigenPase;
import com.lairen.torneo.entity.PosicionLiga;
import com.lairen.torneo.entity.PremioLiga;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.Mail;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.AjusteLigaRepository;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.PosicionLigaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.time.LocalDate;
import java.time.LocalDateTime;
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
    private final InscripcionRepository anotados;
    private final InscripcionService inscripciones;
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

    /** Arma la tabla de cada una: la página la pide por LigasAbiertas, que la guarda unos segundos. */
    @Transactional(readOnly = true)
    public List<LigaResponse.Tabla> abiertas() {
        Map<Long, Long> van = anotados.contarDeProximos(false);
        return ligas.listarPorEstado(EstadoPedido.APROBADO).stream().filter(l -> !l.cerrada()).map(l -> tabla(l, van)).toList();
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
        return tabla(liga, anotados.contarDeProximos(false));
    }

    /** @param van los anotados de cada evento próximo */
    private LigaResponse.Tabla tabla(Liga liga, Map<Long, Long> van) {
        long ligaId = liga.getId();
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        List<AjusteLiga> suyos = ajustes.listarDeLiga(ligaId);
        List<LigaResponse.Ajuste> conMotivo = suyos.stream().map(LigaResponse.Ajuste::de).toList();
        if (liga.cerrada()) {
            return new LigaResponse.Tabla(LigaResponse.de(liga, fechas, van), calcular(liga, fechas, suyos), conMotivo,
                    posiciones.listarDeLiga(ligaId).stream().map(LigaResponse.Final::de).toList());
        }
        return new LigaResponse.Tabla(LigaResponse.de(liga, fechas, van), calcular(liga, fechas, suyos), conMotivo, List.of());
    }

    private List<FilaTabla> calcular(Liga liga, List<Evento> fechas, List<AjusteLiga> suyos) {
        List<Evento> terminadas = fechas.stream().filter(f -> f.getEstado() == EstadoEvento.TERMINADA).toList();
        return tablas.tablaLiga(liga.reglas(), terminadas,
                suyos.stream().map(a -> Map.entry(a.getJugador().getId(), a.getPuntos())).toList());
    }

    // ------------------------------------------------------------------ la tienda

    @Transactional(readOnly = true)
    public List<LigaResponse.DeTienda> mias(Long usuarioId, Long tiendaId) {
        return ligas.listarDeTienda(panel.tiendaDe(usuarioId, tiendaId, Tarea.EVENTOS).getId()).stream().map(this::conPuntero).toList();
    }

    private LigaResponse.DeTienda conPuntero(Liga liga) {
        LigaResponse.Tabla tabla = tabla(liga);
        List<String> nombres = liga.cerrada() ? tabla.finales().stream().map(LigaResponse.Final::nombre).toList()
                : tabla.filas().stream().map(FilaTabla::nombre).toList();
        return new LigaResponse.DeTienda(tabla.liga(), nombres.isEmpty() ? null : nombres.getFirst(), nombres.size());
    }

    /** La tabla para la tienda: también la de una liga que todavía no se aprobó. */
    @Transactional(readOnly = true)
    public LigaResponse.Tabla miTabla(Long usuarioId, long ligaId) {
        Liga liga = liga(ligaId);
        panel.controlarEnTienda(usuarioId, liga.getTienda(), Tarea.EVENTOS);
        return tabla(liga);
    }

    public LigaResponse crear(Long usuarioId, Long tiendaId, LigaRequest pedido) {
        Liga liga = new Liga(panel.tiendaDe(usuarioId, tiendaId, Tarea.EVENTOS), pedido.nombre().strip(),
                pedido.reglas(), pedido.esOficial(), pedido.daPase(), usuarios.referencia(usuarioId));
        poner(liga, pedido);
        ligas.guardar(liga);
        ponerFechas(liga, pedido.fechas(), usuarioId);
        log.info("Liga {} creada en {}", liga.getNombre(), liga.getTienda().getNombre());
        return respuesta(liga);
    }

    /** Las reglas y los días, solo antes de arrancar; el resto, siempre (y pasa a las fechas que faltan). */
    public LigaResponse editar(Long usuarioId, long ligaId, LigaRequest pedido) {
        Liga liga = abierta(usuarioId, ligaId);
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        boolean otroTipo = pedido.esOficial() != liga.isOficial() || pedido.daPase() != liga.isPaseNacional();
        if (otroTipo || !pedido.reglas().equals(liga.reglas()) || pedido.fechas() != null) {
            if (LigaResponse.arrancada(fechas)) {
                throw new DatoInvalidoException("La liga ya arrancó: las reglas y los días no se cambian desde acá.");
            }
            if (pedido.esOficial() && pedido.fechas() == null && fechas.size() > Liga.FECHAS_OFICIAL) {
                throw new DatoInvalidoException("Una liga oficial tiene " + Liga.FECHAS_OFICIAL + " fechas: sacá las que sobran.");
            }
            liga.cambiarReglas(pedido.reglas(), pedido.esOficial(), pedido.daPase());
        }
        liga.setNombre(pedido.nombre().strip());
        if (poner(liga, pedido)) {
            fechas.stream().filter(f -> f.getEstado() == EstadoEvento.PROXIMA).forEach(inscripciones::comoLaLiga);
        }
        ponerFechas(liga, pedido.fechas(), usuarioId);
        if (otroTipo || liga.getEstado() == EstadoPedido.RECHAZADO) {
            liga.mandar(); // corregida: vuelve a revisión (o arranca sola si ya no la necesita)
        }
        return respuesta(liga);
    }

    /** Lo que no son las reglas de puntos. Devuelve si cambió cómo se juegan las fechas. */
    private static boolean poner(Liga liga, LigaRequest pedido) {
        List<Object> antes = juego(liga);
        liga.setDescripcion(pedido.descripcion() == null || pedido.descripcion().isBlank() ? null : pedido.descripcion().strip());
        liga.setFormato(Objects.requireNonNullElse(pedido.formato(), "Construido"));
        liga.setCada(Objects.requireNonNullElse(pedido.cada(), Cada.SEMANA));
        liga.setCupo(Objects.requireNonNullElse(pedido.cupo(), 16));
        liga.setMejorDe(InscripcionService.mejorDe(pedido.mejorDe()));
        liga.setPideLista(Boolean.TRUE.equals(pedido.pideLista()) && liga.getFormato().equals("Construido"));
        liga.getReglasPropias().clear();
        Objects.requireNonNullElse(pedido.propias(), List.<String>of()).forEach(r -> liga.getReglasPropias().add(r.strip()));
        liga.getPremios().clear();
        Objects.requireNonNullElse(pedido.premios(), List.<Premio>of()).forEach(p -> liga.getPremios().add(premio(p)));
        return !juego(liga).equals(antes);
    }

    private static List<Object> juego(Liga liga) {
        return List.of(liga.getFormato(), liga.getCupo(), liga.getMejorDe(), liga.isPideLista());
    }

    private static PremioLiga premio(Premio p) {
        int hasta = p.hasta() == null ? p.desde() : p.hasta();
        if (hasta < p.desde()) {
            throw new DatoInvalidoException("El premio va del puesto más alto al más bajo.");
        }
        return new PremioLiga(p.desde(), hasta, p.descripcion().strip());
    }

    // ------------------------------------------------------------------ las fechas

    /** Las de una liga que no arrancó: corre las que hay, crea las que faltan y saca las que sobran. */
    private void ponerFechas(Liga liga, List<LocalDateTime> inicios, Long usuarioId) {
        if (inicios != null) {
            if (liga.isOficial() && inicios.size() != Liga.FECHAS_OFICIAL) {
                throw new DatoInvalidoException("Una liga oficial tiene " + Liga.FECHAS_OFICIAL + " fechas, ni más ni menos.");
            }
            if (inicios.stream().map(LocalDateTime::toLocalDate).distinct().count() < inicios.size()) {
                throw new DatoInvalidoException("La liga tiene dos fechas el mismo día.");
            }
            List<Evento> hay = eventos.listarFechasDe(liga.getId());
            List<LocalDateTime> nuevas = inicios.stream().sorted().toList();
            for (int i = 0; i < nuevas.size(); i++) {
                if (i < hay.size()) {
                    inscripciones.cambiarFecha(hay.get(i), nuevas.get(i));
                } else {
                    inscripciones.crearFecha(liga, nuevas.get(i), usuarioId);
                }
            }
            hay.stream().skip(nuevas.size()).forEach(this::sacar);
        }
        numerar(liga);
    }

    /** "Liga de verano, fecha 3": se numeran por día, así que cambian al agregar, mover o sacar una. */
    private void numerar(Liga liga) {
        eventos.flush();
        List<Evento> fechas = eventos.listarFechasDe(liga.getId());
        for (int i = 0; i < fechas.size(); i++) {
            if (fechas.get(i).getNombre().matches(".*, fecha \\d+")) {
                fechas.get(i).setNombre(liga.getNombre() + ", fecha " + (i + 1));
            }
        }
        eventos.flush();
    }

    public LigaResponse agregarFecha(Long usuarioId, long ligaId, LocalDateTime inicio) {
        Liga liga = abierta(usuarioId, ligaId);
        conLugar(liga);
        controlarDia(liga, inicio.toLocalDate(), null);
        inscripciones.crearFecha(liga, inicio, usuarioId);
        numerar(liga);
        return respuesta(liga);
    }

    public LigaResponse moverFecha(Long usuarioId, long ligaId, long eventoId, LocalDateTime inicio) {
        Liga liga = abierta(usuarioId, ligaId);
        Evento evento = porJugar(liga, eventoId);
        controlarDia(liga, inicio.toLocalDate(), evento);
        inscripciones.cambiarFecha(evento, inicio);
        numerar(liga);
        return respuesta(liga);
    }

    public LigaResponse abrirFecha(Long usuarioId, long ligaId, long eventoId) {
        Liga liga = abierta(usuarioId, ligaId);
        inscripciones.publicar(porJugar(liga, eventoId));
        return respuesta(liga);
    }

    public LigaResponse sacarFecha(Long usuarioId, long ligaId, long eventoId) {
        Liga liga = abierta(usuarioId, ligaId);
        sacar(porJugar(liga, eventoId));
        numerar(liga);
        return respuesta(liga);
    }

    private void sacar(Evento fecha) {
        if (!anotados.listarDeEvento(fecha.getId()).isEmpty()) {
            throw new DatoInvalidoException("Ya hay anotados en " + fecha.getNombre() + ": cambiale el día en vez de sacarla.");
        }
        eventos.borrar(fecha);
    }

    private Evento porJugar(Liga liga, long eventoId) {
        return eventos.bloquear(eventoId).filter(f -> liga.equals(f.getLiga()) && f.getEstado() == EstadoEvento.PROXIMA)
                .orElseThrow(() -> new DatoInvalidoException("Esa fecha ya se jugó o no es de " + liga.getNombre() + "."));
    }

    private void conLugar(Liga liga) {
        if (liga.isOficial() && eventos.listarFechasDe(liga.getId()).size() >= Liga.FECHAS_OFICIAL) {
            throw new DatoInvalidoException("Una liga oficial tiene " + Liga.FECHAS_OFICIAL + " fechas, ni más ni menos.");
        }
    }

    /** Después de la última jugada y sin otra fecha de la liga ese día. */
    private void controlarDia(Liga liga, LocalDate dia, Evento esta) {
        for (Evento otra : eventos.listarFechasDe(liga.getId())) {
            if (otra.equals(esta) || otra.getDia() == null) {
                continue;
            }
            if (otra.getDia().equals(dia)) {
                throw new DatoInvalidoException("La liga ya tiene una fecha ese día.");
            }
            if (otra.getEstado() != EstadoEvento.PROXIMA && dia.isBefore(otra.getDia())) {
                throw new DatoInvalidoException("Tiene que ser después de la última fecha jugada.");
            }
        }
    }

    /** Solo si no arrancó. Sus fechas se cancelan y les avisa a los anotados. */
    public void borrar(Long usuarioId, long ligaId) {
        Liga liga = abierta(usuarioId, ligaId);
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        if (LigaResponse.arrancada(fechas)) {
            throw new DatoInvalidoException("La liga ya arrancó: no se puede borrar.");
        }
        fechas.forEach(inscripciones::cancelar);
        eventos.flush(); // las fechas apuntan a la liga: se borran antes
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
        if (evento.getLiga() == null) {
            conLugar(liga);
        }
        if (evento.getLiga() != null && !evento.getLiga().equals(liga)) {
            throw new DatoInvalidoException("Ese evento ya es fecha de " + evento.getLiga().getNombre() + ".");
        }
        evento.setLiga(liga);
        numerar(liga);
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
     * Guarda la tabla final y, si da pase, se lo da al campeón (B22: si ya tenía, al siguiente). Las fechas que faltan se
     * cancelan y les avisa a los anotados.
     */
    public LigaResponse.Tabla cerrar(Long usuarioId, long ligaId) {
        Liga liga = abierta(usuarioId, ligaId);
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        if (fechas.stream().anyMatch(f -> f.getEstado() == EstadoEvento.EN_CURSO)) {
            throw new DatoInvalidoException("Hay una fecha en juego: terminala antes de cerrar la liga.");
        }
        if (!LigaResponse.arrancada(fechas) || !liga.aprobada()) {
            throw new DatoInvalidoException("Todavía no se jugó ninguna fecha.");
        }
        fechas.stream().filter(f -> f.getEstado() == EstadoEvento.PROXIMA).forEach(inscripciones::cancelar);
        int cupos = liga.clasificanDirecto();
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

    /** Vuelve a estar en juego: se borra la tabla final y se quitan sus pases. Si el repechaje ya empezó, no se puede. */
    public LigaResponse.Tabla reabrir(Long usuarioId, long ligaId) {
        Liga liga = propia(usuarioId, ligaId);
        if (!liga.cerrada()) {
            throw new DatoInvalidoException("La liga no está cerrada.");
        }
        Evento repechaje = liga.getRepechaje();
        if (repechaje != null && repechaje.getEstado() != EstadoEvento.PROXIMA) {
            throw new DatoInvalidoException("El repechaje ya empezó: la liga no se puede reabrir.");
        }
        pases.quitarDeLiga(ligaId);
        liga.reabrir();
        if (repechaje != null) {
            inscripciones.cancelar(repechaje);
        }
        eventos.flush();
        posiciones.borrarDeLiga(ligaId);
        return tabla(liga);
    }

    // ------------------------------------------------------------------ el admin (B17)

    /** B19: todas las aprobadas, para armar un Entretienda. */
    @Transactional(readOnly = true)
    public List<LigaResponse> aprobadas() {
        return ligas.listarPorEstado(EstadoPedido.APROBADO).stream().map(this::respuesta).toList();
    }

    @Transactional(readOnly = true)
    public List<LigaResponse.Pedida> pendientes() {
        return ligas.listarPorEstado(EstadoPedido.PENDIENTE).stream().map(l -> {
            Usuario quien = l.getCreadaPor(); // null si borró su cuenta
            return new LigaResponse.Pedida(respuesta(l), quien == null ? null : quien.getUsername(),
                    quien == null ? null : quien.getEmail(), l.getCreadaEn());
        }).toList();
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
        return LigaResponse.de(liga, eventos.listarFechasDe(liga.getId()), anotados.contarDeProximos(false));
    }
}

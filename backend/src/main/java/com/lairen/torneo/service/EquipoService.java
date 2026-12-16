package com.lairen.torneo.service;

import com.lairen.torneo.dto.EquipoResponse;
import com.lairen.torneo.dto.InvitacionResponse;
import com.lairen.torneo.dto.MiembroResponse;
import com.lairen.torneo.dto.SesionResponse;
import com.lairen.torneo.entity.InvitacionTienda;
import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.InvitacionTiendaRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.Comparator;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * El equipo de una tienda (B2). El dueño invita a cuentas que ya existen (por mail o usuario), cambia roles
 * y saca gente; el admin también puede invitar a cualquier tienda. La persona invitada acepta o rechaza
 * desde Mi cuenta. Cualquiera puede dejar un equipo, y una tienda nunca se queda sin dueño.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class EquipoService {

    private final PanelTiendaService panel;
    private final MiembroTiendaRepository miembros;
    private final InvitacionTiendaRepository invitaciones;
    private final UsuarioRepository usuarios;
    private final TiendaRepository tiendas;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    // ------------------------------------------------------------------ el equipo, desde el panel

    /** Lo ve todo el equipo; solo el dueño lo cambia. */
    @Transactional(readOnly = true)
    public EquipoResponse equipo(Long usuarioId, Long tiendaId) {
        MiembroTienda yo = panel.miembroDe(usuarioId, tiendaId, Tarea.EL_DIA);
        Tienda tienda = yo.getTienda();
        List<MiembroResponse> equipo = miembros.listarDeTienda(tienda.getId()).stream()
                .sorted(Comparator.comparing(MiembroTienda::getRol))   // dueños, organizadores, jueces
                .map(m -> MiembroResponse.de(m, usuarioId)).toList();
        List<InvitacionResponse> pendientes = invitaciones.listarDeTienda(tienda.getId()).stream()
                .map(InvitacionResponse::de).toList();
        return new EquipoResponse(tienda.getId(), tienda.getNombre(), yo.getRol(), equipo, pendientes);
    }

    public InvitacionResponse invitar(Long usuarioId, Long tiendaId, String usuarioOEmail, RolTienda rol) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.EQUIPO);
        return invitar(tienda, usuarios.referencia(usuarioId), usuarioOEmail, rol);
    }

    public void cancelarInvitacion(Long usuarioId, Long tiendaId, long invitacionId) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.EQUIPO);
        InvitacionTienda invitacion = invitacion(invitacionId);
        if (!invitacion.getTienda().equals(tienda)) {
            throw new NoEncontradoException("No existe esa invitación en el equipo de " + tienda.getNombre());
        }
        invitaciones.borrar(invitacion);
    }

    public MiembroResponse cambiarRol(Long usuarioId, Long tiendaId, long miembroId, RolTienda rol) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.EQUIPO);
        MiembroTienda miembro = delEquipo(tienda, miembroId);
        if (miembro.getRol() == RolTienda.DUENO && rol != RolTienda.DUENO) {
            controlarQueQuedeDueno(miembro);
        }
        miembro.setRol(rol);
        log.info("{} ahora es {} en {}", miembro.getUsuario().getUsername(), rol.nombre(), tienda.getNombre());
        return MiembroResponse.de(miembro, usuarioId);
    }

    /** El dueño saca a alguien; cualquiera puede sacarse a sí mismo (dejar el equipo). */
    public void sacar(Long usuarioId, Long tiendaId, long miembroId) {
        MiembroTienda yo = panel.miembroDe(usuarioId, tiendaId, Tarea.EL_DIA);
        MiembroTienda miembro = delEquipo(yo.getTienda(), miembroId);
        if (!miembro.equals(yo)) {
            panel.miembroDe(usuarioId, tiendaId, Tarea.EQUIPO);
        }
        if (miembro.getRol() == RolTienda.DUENO) {
            controlarQueQuedeDueno(miembro);
        }
        miembros.borrar(miembro);
        log.info("{} salió del equipo de {}", miembro.getUsuario().getUsername(), yo.getTienda().getNombre());
    }

    // ------------------------------------------------------------------ la persona invitada

    @Transactional(readOnly = true)
    public List<InvitacionResponse> misInvitaciones(Long usuarioId) {
        return invitaciones.listarDe(usuarioId).stream().map(InvitacionResponse::de).toList();
    }

    /** Pasa al equipo con el rol de la invitación. Devuelve sus modos nuevos. */
    public SesionResponse aceptar(Long usuarioId, long invitacionId) {
        InvitacionTienda invitacion = suya(usuarioId, invitacionId);
        Usuario usuario = invitacion.getUsuario();
        if (miembros.buscar(usuarioId, invitacion.getTienda().getId()).isEmpty()) {
            MiembroTienda miembro = miembros.guardar(invitacion.aceptar());
            usuario.getEquipos().add(miembro);
        }
        invitaciones.borrar(invitacion);
        log.info("{} entró al equipo de {} como {}", usuario.getUsername(), invitacion.getTienda().getNombre(),
                invitacion.getRol().nombre());
        return SesionResponse.de(usuario);
    }

    public void rechazar(Long usuarioId, long invitacionId) {
        invitaciones.borrar(suya(usuarioId, invitacionId));
    }

    // ------------------------------------------------------------------ el admin

    @Transactional(readOnly = true)
    public List<InvitacionResponse> todasLasInvitaciones() {
        return invitaciones.listarTodasConDatos().stream().map(InvitacionResponse::de).toList();
    }

    /** El admin invita a cualquier tienda (por ejemplo, a su primer dueño). */
    public InvitacionResponse invitarComoAdmin(Long adminId, long tiendaId, String usuarioOEmail, RolTienda rol) {
        Tienda tienda = tiendas.buscarPorId(tiendaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId));
        return invitar(tienda, usuarios.referencia(adminId), usuarioOEmail, rol);
    }

    public void cancelarComoAdmin(long invitacionId) {
        invitaciones.borrar(invitacion(invitacionId));
    }

    // ------------------------------------------------------------------ interno

    private InvitacionResponse invitar(Tienda tienda, Usuario invitador, String usuarioOEmail, RolTienda rol) {
        Usuario invitado = invitable(usuarioOEmail.trim());
        if (miembros.buscar(invitado.getId(), tienda.getId()).isPresent()) {
            throw new DatoInvalidoException(invitado.getUsername() + " ya está en el equipo de " + tienda.getNombre() + ".");
        }
        if (invitaciones.buscar(tienda.getId(), invitado.getId()).isPresent()) {
            throw new DatoInvalidoException(invitado.getUsername() + " ya tiene una invitación pendiente: "
                    + "si te equivocaste de rol, cancelala y mandá otra.");
        }
        InvitacionTienda invitacion = invitaciones.guardar(new InvitacionTienda(tienda, invitado, rol, invitador));
        publicador.publishEvent(new MailPendiente(correos.invitacionEquipo(invitacion)));
        log.info("{} invitado al equipo de {} como {}", invitado.getUsername(), tienda.getNombre(), rol.nombre());
        return InvitacionResponse.de(invitacion);
    }

    /** Una cuenta que existe, tiene mail confirmado y está activa: así le llega el mail y la puede aceptar. */
    private Usuario invitable(String usuarioOEmail) {
        Usuario usuario = usuarios.buscarParaLogin(usuarioOEmail).orElseThrow(() -> new DatoInvalidoException(
                "No hay ninguna cuenta con ese mail o usuario. Pedile que se registre primero."));
        if (!usuario.esJugador() || usuario.faltaConfirmarEmail()) {
            throw new DatoInvalidoException(usuario.esJugador()
                    ? usuario.getUsername() + " todavía no confirmó su mail: pedile que lo confirme y volvé a invitarlo."
                    : usuario.getUsername() + " no tiene mail: pedile que se registre con su mail.");
        }
        if (!usuario.isActivo()) {
            throw new DatoInvalidoException("La cuenta " + usuario.getUsername() + " está desactivada.");
        }
        return usuario;
    }

    private void controlarQueQuedeDueno(MiembroTienda dueno) {
        Tienda tienda = dueno.getTienda();
        if (miembros.contarConRol(tienda.getId(), RolTienda.DUENO) <= 1) {
            throw new DatoInvalidoException(dueno.getUsuario().nombreParaMostrar() + " es el único dueño de "
                    + tienda.getNombre() + ": primero sumá a otro dueño.");
        }
    }

    private MiembroTienda delEquipo(Tienda tienda, long miembroId) {
        return miembros.buscarConDatos(miembroId).filter(m -> m.getTienda().equals(tienda))
                .orElseThrow(() -> new NoEncontradoException("Esa persona no está en el equipo de " + tienda.getNombre()));
    }

    private InvitacionTienda suya(Long usuarioId, long invitacionId) {
        return invitaciones.buscarConDatos(invitacionId).filter(i -> i.getUsuario().getId().equals(usuarioId))
                .orElseThrow(() -> new NoEncontradoException("No tenés esa invitación: puede que la hayan cancelado."));
    }

    private InvitacionTienda invitacion(long invitacionId) {
        return invitaciones.buscarConDatos(invitacionId)
                .orElseThrow(() -> new NoEncontradoException("No existe la invitación " + invitacionId));
    }
}

package com.lairen.torneo.service;

import com.lairen.torneo.dto.EquipoResponse;
import com.lairen.torneo.dto.InvitacionResponse;
import com.lairen.torneo.dto.InvitarRequest;
import com.lairen.torneo.dto.MiembroResponse;
import com.lairen.torneo.dto.SesionResponse;
import com.lairen.torneo.dto.UsuarioDelEmailResponse;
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
import com.lairen.torneo.repository.UsuarioRepository;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * El equipo de una tienda (B2). El dueño invita por email (si no tiene cuenta, primero la termina), cambia
 * roles y saca gente. La persona invitada acepta o rechaza con el link del mail o desde Mi cuenta. Cualquiera puede dejar un equipo, y una tienda nunca se queda sin dueño.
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
    private final CuentaService cuentas;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    // ------------------------------------------------------------------ el equipo, desde el panel

    /** Lo ve todo el equipo; solo el dueño lo cambia. */
    @Transactional(readOnly = true)
    public EquipoResponse equipo(Long usuarioId, Long tiendaId) {
        MiembroTienda yo = panel.miembroDe(usuarioId, tiendaId, Tarea.EL_DIA);
        Tienda tienda = yo.getTienda();
        boolean conEmail = yo.getRol() == RolTienda.DUENO;
        List<MiembroResponse> equipo = miembros.listarDeTienda(tienda.getId()).stream()
                .sorted(Comparator.comparing(MiembroTienda::getRol))   // dueños, organizadores, jueces
                .map(m -> MiembroResponse.de(m, usuarioId, conEmail)).toList();
        List<InvitacionResponse> pendientes = invitaciones.listarDeTienda(tienda.getId()).stream()
                .map(i -> InvitacionResponse.de(i, conEmail)).toList();
        return new EquipoResponse(tienda.getId(), tienda.getNombre(), yo.getRol(), equipo, pendientes);
    }

    /** El usuario de la cuenta con ese email, para completarlo al invitar; null si no tiene. */
    @Transactional(readOnly = true)
    public UsuarioDelEmailResponse usuarioDe(Long usuarioId, Long tiendaId, String email) {
        panel.tiendaDe(usuarioId, tiendaId, Tarea.EQUIPO);
        return new UsuarioDelEmailResponse(usuarios.buscarPorEmail(CuentaService.normalizarEmail(email)).map(Usuario::getUsername).orElse(null));
    }

    public InvitacionResponse invitar(Long usuarioId, Long tiendaId, InvitarRequest pedido) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.EQUIPO);
        Usuario invitado = invitable(cuentas.paraSumar(pedido.email(), pedido.username()));
        if (miembros.buscar(invitado.getId(), tienda.getId()).isPresent()) {
            throw new DatoInvalidoException(invitado.getUsername() + " ya está en el equipo.");
        }
        if (invitaciones.buscar(tienda.getId(), invitado.getId()).isPresent()) {
            throw new DatoInvalidoException("Ya le mandaste una invitación a " + invitado.getUsername() + ".");
        }
        InvitacionTienda invitacion = invitaciones.guardar(new InvitacionTienda(tienda, invitado, pedido.rol(), usuarios.referencia(usuarioId)));
        mandar(invitacion);
        log.info("{} invitado al equipo de {} como {}", invitado.getUsername(), tienda.getNombre(), pedido.rol().nombre());
        return InvitacionResponse.de(invitacion, true);
    }

    public void reenviarInvitacion(Long usuarioId, Long tiendaId, long invitacionId) {
        InvitacionTienda invitacion = deLaTienda(usuarioId, tiendaId, invitacionId);
        if (!mandar(invitacion)) {
            throw new DatoInvalidoException("Ya le mandamos varios mails a " + invitacion.getUsuario().getUsername() + ". Probá más tarde.");
        }
    }

    public InvitacionResponse cambiarRolInvitacion(Long usuarioId, Long tiendaId, long invitacionId, RolTienda rol) {
        InvitacionTienda invitacion = deLaTienda(usuarioId, tiendaId, invitacionId);
        invitacion.setRol(rol);
        return InvitacionResponse.de(invitacion, true);
    }

    public void cancelarInvitacion(Long usuarioId, Long tiendaId, long invitacionId) {
        invitaciones.borrar(deLaTienda(usuarioId, tiendaId, invitacionId));
    }

    public MiembroResponse cambiarRol(Long usuarioId, Long tiendaId, long miembroId, RolTienda rol) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.EQUIPO);
        MiembroTienda miembro = delEquipo(tienda, miembroId);
        if (miembro.getRol() == RolTienda.DUENO && rol != RolTienda.DUENO) {
            controlarQueQuedeDueno(miembro);
        }
        miembro.setRol(rol);
        log.info("{} ahora es {} en {}", miembro.getUsuario().getUsername(), rol.nombre(), tienda.getNombre());
        return MiembroResponse.de(miembro, usuarioId, true);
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
        return invitaciones.listarDe(usuarioId).stream().map(i -> InvitacionResponse.de(i, true)).toList();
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
        InvitacionTienda invitacion = suya(usuarioId, invitacionId);
        Usuario avisar = invitacion.getInvitadoPor();
        if (avisar != null && avisar.getEmail() != null) {
            publicador.publishEvent(new MailPendiente(correos.invitacionRechazada(avisar, invitacion)));
        }
        invitaciones.borrar(invitacion);
    }

    // ------------------------------------------------------------------ interno

    /** Al que tiene cuenta, el link de la invitación; al que no, el de terminarla. Devuelve si salió el mail. */
    private boolean mandar(InvitacionTienda invitacion) {
        Usuario invitado = invitacion.getUsuario();
        boolean porTerminar = CuentaService.porTerminar(invitado);
        if (!porTerminar) { // cuenta aparte de sus mails de cuenta: invitarlo no le traba "Me olvidé la contraseña"
            cuentas.limitarMails("invitación " + invitado.getEmail());
        }
        if (!cuentas.mailDeTienda(invitacion.getTienda())) {
            throw new DemasiadosIntentosException("Tu tienda ya mandó muchas invitaciones hoy. Probá mañana.", Duration.ofDays(1));
        }
        if (porTerminar) {
            return cuentas.mandarTerminar(invitado, codigo -> correos.invitacionEquipo(invitacion, codigo));
        }
        publicador.publishEvent(new MailPendiente(correos.invitacionEquipo(invitacion, null)));
        return true;
    }

    /** Una cuenta activa que, si ya eligió su contraseña, confirmó su mail: así nadie la acepta en su lugar. */
    private static Usuario invitable(Usuario usuario) {
        if (usuario.faltaConfirmarEmail() && !CuentaService.porTerminar(usuario)) {
            throw new DatoInvalidoException(usuario.getUsername() + " todavía no confirmó su mail: pedile que lo confirme y volvé a invitarlo.");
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

    private InvitacionTienda deLaTienda(Long usuarioId, Long tiendaId, long invitacionId) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.EQUIPO);
        return invitaciones.buscarConDatos(invitacionId).filter(i -> i.getTienda().equals(tienda))
                .orElseThrow(() -> new NoEncontradoException("Esa invitación ya no está: puede que la hayan respondido."));
    }
}

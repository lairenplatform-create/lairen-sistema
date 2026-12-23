package com.lairen.torneo.service;

import com.lairen.torneo.dto.JuezEventoResponse;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.JuezEvento;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JuezEventoRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * B15: el admin asigna jueces a un evento (solo a quien ya es juez de alguna tienda). Cada uno recibe un mail y
 * acepta o rechaza desde su cuenta. Con alguno aceptado, los jueces de la tienda no llevan ese evento
 * (lo controla {@link PanelTiendaService}).
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class JuezEventoService {

    private final JuezEventoRepository jueces;
    private final EventoRepository eventos;
    private final UsuarioRepository usuarios;
    private final MiembroTiendaRepository miembros;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    // ------------------------------------------------------------------ el admin

    @Transactional(readOnly = true)
    public List<JuezEventoResponse> deEvento(long eventoId) {
        return jueces.listarDeEvento(eventoId).stream().map(JuezEventoResponse::de).toList();
    }

    /** Los jueces del evento pasan a ser esos. A los nuevos les llega el mail, o cuando se publique. */
    void dejar(Evento evento, Long adminId, List<Long> usuarioIds) {
        List<JuezEvento> estaban = jueces.listarDeEvento(evento.getId());
        estaban.stream().filter(j -> !usuarioIds.contains(j.getUsuario().getId())).forEach(jueces::borrar);
        jueces.flush();
        usuarioIds.stream().distinct().filter(id -> estaban.stream().noneMatch(j -> j.getUsuario().getId().equals(id)))
                .forEach(id -> nuevo(evento, adminId, usuarios.buscarPorId(id)
                        .orElseThrow(() -> new DatoInvalidoException("Uno de los jueces ya no tiene cuenta."))));
    }

    private void nuevo(Evento evento, Long adminId, Usuario juez) {
        boolean esJuez = miembros.listarDe(juez.getId()).stream().anyMatch(m -> m.activo() && m.getRol() == RolTienda.JUEZ);
        if (!esJuez) {
            throw new DatoInvalidoException(juez.getUsername() + " no es juez de ninguna tienda: primero tiene que estar en un equipo como juez.");
        }
        JuezEvento asignacion = jueces.guardar(new JuezEvento(evento, juez, usuarios.referencia(adminId)));
        if (evento.isPublicado()) {
            publicador.publishEvent(new MailPendiente(correos.juezAsignado(asignacion)));
        }
        log.info("{} asignado como juez de {}", juez.getUsername(), evento.getNombre());
    }

    public List<JuezEventoResponse> asignar(Long adminId, long eventoId, String usuarioOEmail) {
        Evento evento = eventos.buscarConDetalle(eventoId).orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        Usuario juez = usuarios.buscarParaLogin(usuarioOEmail.trim())
                .orElseThrow(() -> new DatoInvalidoException("No hay ninguna cuenta con ese mail o usuario."));
        if (jueces.buscar(eventoId, juez.getId()).isPresent()) {
            throw new DatoInvalidoException(juez.getUsername() + " ya está asignado a este evento.");
        }
        nuevo(evento, adminId, juez);
        return deEvento(eventoId);
    }

    public List<JuezEventoResponse> quitar(long asignacionId) {
        JuezEvento asignacion = jueces.buscarPorId(asignacionId)
                .orElseThrow(() -> new NoEncontradoException("No existe esa asignación"));
        long eventoId = asignacion.getEvento().getId();
        jueces.borrar(asignacion);
        jueces.flush();
        return deEvento(eventoId);
    }

    // ------------------------------------------------------------------ el juez

    @Transactional(readOnly = true)
    public List<JuezEventoResponse> mias(Long usuarioId) {
        return jueces.listarDe(usuarioId).stream().map(JuezEventoResponse::de).toList();
    }

    public List<JuezEventoResponse> aceptar(Long usuarioId, long asignacionId) {
        suya(usuarioId, asignacionId).setAceptado(true);
        return mias(usuarioId);
    }

    public List<JuezEventoResponse> rechazar(Long usuarioId, long asignacionId) {
        JuezEvento asignacion = suya(usuarioId, asignacionId);
        Usuario admin = asignacion.getAsignadoPor();
        if (admin != null && admin.getEmail() != null) {
            publicador.publishEvent(new MailPendiente(correos.juezRechazo(admin, asignacion)));
        }
        jueces.borrar(asignacion);
        jueces.flush();
        return mias(usuarioId);
    }

    private JuezEvento suya(Long usuarioId, long asignacionId) {
        return jueces.buscarPorId(asignacionId).filter(j -> j.getUsuario().getId().equals(usuarioId))
                .orElseThrow(() -> new NoEncontradoException("No tenés esa asignación: puede que el admin la haya sacado."));
    }
}

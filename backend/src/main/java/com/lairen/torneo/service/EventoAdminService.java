package com.lairen.torneo.service;

import com.lairen.torneo.dto.EventoDelAdminRequest;
import com.lairen.torneo.dto.EventoDelAdminResponse;
import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.dto.JuezEventoResponse;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.Mail;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.JuezEventoRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Los eventos que arma el admin para que los maneje una tienda: dónde, los jueces y los pases. */
@Service
@RequiredArgsConstructor
@Transactional
public class EventoAdminService {

    private final EventoRepository eventos;
    private final TiendaRepository tiendas;
    private final UsuarioRepository usuarios;
    private final MiembroTiendaRepository miembros;
    private final InscripcionRepository inscripciones;
    private final PartidoRepository partidos;
    private final JuezEventoRepository jueces;
    private final InscripcionService inscripcion;
    private final JuezEventoService juecesDelEvento;
    private final EventoService borrador;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    /** Los que no terminaron, de todas las tiendas. */
    @Transactional(readOnly = true)
    public List<EventoDelAdminResponse> listar() {
        List<Evento> todos = eventos.listarSinTerminar();
        Map<Long, Long> anotados = inscripciones.contarDeProximos(false);
        Map<Long, List<JuezEventoResponse>> asignados = jueces.listarDeEventos(todos.stream().map(Evento::getId).toList()).stream()
                .map(JuezEventoResponse::de).collect(Collectors.groupingBy(JuezEventoResponse::eventoId));
        Map<Long, String> rondas = partidos.rondaActual(todos.stream().map(Evento::getId).toList());
        return todos.stream().map(e -> {
            long van = anotados.getOrDefault(e.getId(), 0L);
            return new EventoDelAdminResponse(EventoResponse.de(e), van, rondas.get(e.getId()), e.getLiga() == null ? null : e.getLiga().getId(),
                    e.getPasesExtra(), e.getPasesMotivo(), PaseService.cupos(e, (int) van),
                    asignados.getOrDefault(e.getId(), List.of()));
        }).toList();
    }

    public EventoResponse crear(Long adminId, EventoDelAdminRequest pedido) {
        if (pedido.tipo() == TipoEvento.REPECHAJE) {
            throw new DatoInvalidoException("El repechaje lo arma la tienda al cerrar su liga.");
        }
        Evento evento = new Evento(activa(pedido.tiendaId()), pedido.tipo(), pedido.nombre(), usuarios.referencia(adminId));
        completar(evento, pedido);
        EventoResponse creado = inscripcion.crearEvento(evento, pedido);
        asignar(evento, adminId, pedido);
        if (evento.isPublicado()) {
            avisarALaTienda(evento, d -> correos.eventoAsignado(d, evento));
        }
        return creado;
    }

    /** Antes de que empiece. Si cambia la tienda, a la nueva le llega el mail. */
    public EventoResponse editar(Long adminId, long eventoId, EventoDelAdminRequest pedido) {
        Evento evento = InscripcionService.abierto(eventos.bloquear(eventoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId)));
        Tienda antes = evento.getTienda();
        boolean publicado = evento.isPublicado();
        if (!antes.getId().equals(pedido.tiendaId()) || evento.getTipo() != pedido.tipo()) {
            if (evento.getLiga() != null || evento.getTipo() == TipoEvento.REPECHAJE || pedido.tipo() == TipoEvento.REPECHAJE) {
                throw new DatoInvalidoException("Es de una liga: no se le puede cambiar la tienda ni el tipo.");
            }
            evento.setTienda(antes.getId().equals(pedido.tiendaId()) ? antes : activa(pedido.tiendaId()));
            evento.setTipo(pedido.tipo());
        }
        completar(evento, pedido);
        asignar(evento, adminId, pedido);
        EventoResponse cambiado = inscripcion.cambiar(evento, pedido.nombre(), pedido);
        if (evento.isPublicado() && (!publicado || !antes.equals(evento.getTienda()))) {
            avisarALaTienda(evento, d -> correos.eventoAsignado(d, evento));
        }
        return cambiado;
    }

    /** Lo borra. Si estaba publicado y no empezó, les avisa a los anotados y a la tienda. */
    public void cancelar(long eventoId) {
        Evento evento = eventos.buscarConDetalle(eventoId).orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        if (evento.inscripcionAbierta() && evento.isPublicado()) {
            inscripcion.avisarATodos(evento, u -> correos.eventoCancelado(u, evento));
            avisarALaTienda(evento, d -> correos.eventoCancelado(d, evento));
        }
        borrador.borrar(eventoId);
    }

    private Tienda activa(long tiendaId) {
        Tienda tienda = tiendas.buscarPorId(tiendaId).orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId));
        if (tienda.isPausada()) {
            throw new DatoInvalidoException(tienda.getNombre() + " está pausada: reactivala antes de armarle un evento.");
        }
        return tienda;
    }

    private static void completar(Evento evento, EventoDelAdminRequest pedido) {
        evento.setDireccion(textoONada(pedido.direccion()));
        EventoDelAdminRequest.Pases p = pedido.pases();
        evento.setPasesDestino(p == null ? pedido.tipo().daPaseA() : p.destino());
        evento.setPasesExtra(p == null || p.destino() == null ? 0 : p.extra());
        evento.setPasesMotivo(evento.getPasesExtra() == 0 ? null : textoONada(p.motivo()));
    }

    private static String textoONada(String texto) {
        return texto == null || texto.isBlank() ? null : texto.strip();
    }

    /** Solo un especial tiene jueces del admin: si deja de serlo, se sacan. */
    private void asignar(Evento evento, Long adminId, EventoDelAdminRequest pedido) {
        if (!pedido.tipo().especial()) {
            juecesDelEvento.dejar(evento, adminId, List.of());
        } else if (pedido.jueces() != null) {
            juecesDelEvento.dejar(evento, adminId, pedido.jueces());
        }
    }

    private void avisarALaTienda(Evento evento, Function<Usuario, Mail> mail) {
        miembros.listarDeTienda(evento.getTienda().getId()).stream().filter(m -> m.getRol() == RolTienda.DUENO && m.getUsuario().getEmail() != null)
                .forEach(m -> publicador.publishEvent(new MailPendiente(mail.apply(m.getUsuario()))));
    }
}

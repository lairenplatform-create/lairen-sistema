package com.lairen.torneo.service;

import com.lairen.torneo.dto.PedidoTiendaRequest;
import com.lairen.torneo.dto.PedidoTiendaResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.PedidoTienda;
import com.lairen.torneo.entity.PedidoTienda.DatosTienda;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.PedidoTiendaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Las tiendas que se registran solas (B3). Una persona con cuenta pide su tienda; el admin la aprueba (se crea
 * la tienda y esa persona queda de dueña) o la rechaza con un motivo. Un pedido
 * rechazado se corrige y vuelve a esperar. Cada persona tiene a lo sumo un pedido sin aprobar.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class PedidoTiendaService {

    /** Los días que se pueden elegir, en orden de la semana. */
    static final List<String> DIAS = List.of("Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo");

    private final PedidoTiendaRepository pedidos;
    private final TiendaRepository tiendas;
    private final MiembroTiendaRepository miembros;
    private final UsuarioRepository usuarios;
    private final PaginaTiendaService paginas;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    // ------------------------------------------------------------------ quien pide la tienda

    /** Su último pedido (el abierto, si tiene uno); vacío si nunca pidió. */
    @Transactional(readOnly = true)
    public Optional<PedidoTiendaResponse> miPedido(Long usuarioId) {
        return pedidos.ultimoDe(usuarioId).map(PedidoTiendaResponse::de);
    }

    public PedidoTiendaResponse pedir(Long usuarioId, PedidoTiendaRequest datos) {
        if (pedidos.abiertoDe(usuarioId).isPresent()) {
            throw new DatoInvalidoException("Ya pediste una tienda: corregí ese pedido o cancelalo antes de pedir otra.");
        }
        DatosTienda limpios = limpiar(datos);
        controlarNombre(limpios.nombre(), usuarioId);
        PedidoTienda pedido = pedidos.guardar(new PedidoTienda(usuarios.referencia(usuarioId), limpios));
        avisarAdmins(pedido, false);
        log.info("Pidieron la tienda {} (pedido {})", pedido.getNombre(), pedido.getId());
        return PedidoTiendaResponse.de(pedido);
    }

    /** Lo corrige mientras espera, o después de que se lo rechazaron: vuelve a esperar al admin. */
    public PedidoTiendaResponse corregir(Long usuarioId, PedidoTiendaRequest datos) {
        PedidoTienda pedido = abierto(usuarioId);
        boolean estabaRechazado = !pedido.pendiente();
        DatosTienda limpios = limpiar(datos);
        controlarNombre(limpios.nombre(), usuarioId);
        pedido.corregir(limpios);
        if (estabaRechazado) {
            avisarAdmins(pedido, true);
        }
        return PedidoTiendaResponse.de(pedido);
    }

    public void cancelar(Long usuarioId) {
        pedidos.borrar(abierto(usuarioId));
    }

    // ------------------------------------------------------------------ el admin

    /** Los sin aprobar: primero los que esperan, después los rechazados que todavía no corrigieron. */
    @Transactional(readOnly = true)
    public List<PedidoTiendaResponse> abiertos() {
        return pedidos.listarAbiertos().stream().map(PedidoTiendaResponse::de).toList();
    }

    /** Crea la tienda y deja a quien la pidió de dueño. */
    public PedidoTiendaResponse aprobar(long pedidoId) {
        PedidoTienda pedido = pendiente(pedidoId);
        if (tiendas.existeConNombre(pedido.getNombre())) {
            throw new DatoInvalidoException("Ya hay una tienda que se llama " + pedido.getNombre()
                    + ": rechazá el pedido y pedile que le cambie el nombre.");
        }
        Tienda tienda = tiendas.guardar(Tienda.nueva(pedido));
        Usuario duenio = pedido.getUsuario();
        miembros.guardar(new MiembroTienda(duenio, tienda, RolTienda.DUENO));
        pedido.aprobar(tienda);
        if (pedido.getLogo() != null) {
            paginas.subirLogo(tienda.getId(), pedido.getLogo());
        }
        publicador.publishEvent(new MailPendiente(correos.tiendaAprobada(pedido)));
        log.info("Aprobada la tienda {} ({}), dueño {}", tienda.getNombre(), tienda.getId(), duenio.getUsername());
        return PedidoTiendaResponse.de(pedido);
    }

    public PedidoTiendaResponse rechazar(long pedidoId, String motivo) {
        PedidoTienda pedido = pendiente(pedidoId);
        pedido.rechazar(motivo.strip());
        publicador.publishEvent(new MailPendiente(correos.tiendaRechazada(pedido)));
        log.info("Rechazado el pedido de la tienda {} ({})", pedido.getNombre(), pedido.getId());
        return PedidoTiendaResponse.de(pedido);
    }

    /** Todas las tiendas, por nombre. */
    @Transactional(readOnly = true)
    public List<TiendaResponse> todasLasTiendas() {
        return tiendas.listarPorNombre().stream().map(TiendaResponse::de).toList();
    }

    /** Pausa o reactiva una tienda. */
    public TiendaResponse pausar(long tiendaId, boolean pausar) {
        Tienda tienda = tiendas.buscarPorId(tiendaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId));
        tienda.pausar(pausar);
        log.info("{} la tienda {} ({})", pausar ? "Pausada" : "Reactivada", tienda.getNombre(), tienda.getId());
        return TiendaResponse.de(tienda);
    }

    // ------------------------------------------------------------------ piezas

    private PedidoTienda abierto(Long usuarioId) {
        return pedidos.abiertoDe(usuarioId)
                .orElseThrow(() -> new NoEncontradoException("No tenés ningún pedido de tienda sin aprobar."));
    }

    private PedidoTienda pendiente(long pedidoId) {
        PedidoTienda pedido = pedidos.buscarConUsuario(pedidoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el pedido " + pedidoId));
        if (!pedido.pendiente()) {
            throw new DatoInvalidoException("El pedido de " + pedido.getNombre() + " ya no está esperando: "
                    + (pedido.getTienda() == null ? "lo rechazaste y falta que lo corrijan." : "ya lo aprobaste."));
        }
        return pedido;
    }

    /** Que el nombre no lo tenga otra tienda ni otro pedido que espera. */
    private void controlarNombre(String nombre, Long usuarioId) {
        if (tiendas.existeConNombre(nombre) || pedidos.nombreEnOtroPedido(nombre, usuarioId)) {
            throw new DatoInvalidoException("Ya hay una tienda que se llama " + nombre + ". Si es la tuya, "
                    + "pedile a su dueño que te invite al equipo; si no, usá otro nombre.");
        }
    }

    private void avisarAdmins(PedidoTienda pedido, boolean corregido) {
        usuarios.listarAdmins().stream()
                .filter(Usuario::esJugador)
                .forEach(admin -> publicador.publishEvent(new MailPendiente(correos.pedidoTienda(admin, pedido, corregido))));
    }

    /** Sin espacios de más, los días en orden y sin repetir, Instagram sin la arroba. */
    static DatosTienda limpiar(PedidoTiendaRequest d) {
        return new DatosTienda(d.nombre().strip(), dias(d.diasJuego()), d.direccion().strip(), d.provincia().strip(),
                vacioANull(d.ciudad()), d.whatsapp().strip(),
                d.instagram() == null ? null : vacioANull(d.instagram().strip().replaceFirst("^@", "")), logo(d.logo()));
    }

    private static byte[] logo(byte[] datos) {
        if (datos == null || datos.length == 0) {
            return null;
        }
        PaginaTiendaService.controlarLogo(datos);
        return datos;
    }

    static String dias(Collection<String> elegidos) {
        List<String> limpios = elegidos.stream().map(String::strip).toList();
        limpios.stream().filter(d -> !DIAS.contains(d)).findFirst().ifPresent(d -> {
            throw new DatoInvalidoException("\"" + d + "\" no es un día de la semana.");
        });
        return String.join(", ", DIAS.stream().filter(limpios::contains).toList());
    }

    static String vacioANull(String texto) {
        return texto == null || texto.isBlank() ? null : texto.strip();
    }
}

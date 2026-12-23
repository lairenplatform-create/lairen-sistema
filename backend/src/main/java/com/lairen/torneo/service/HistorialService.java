package com.lairen.torneo.service;

import com.lairen.torneo.dto.HistorialSinCuenta;
import com.lairen.torneo.dto.Jugado;
import com.lairen.torneo.dto.PedidoHistorialResponse;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.PedidoHistorial;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PedidoHistorialRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Sumar a una cuenta lo que la persona jugó antes de tenerla: ella lo pide y un admin revisa que sea la misma. */
@Service
@RequiredArgsConstructor
@Transactional
public class HistorialService {

    private static final int MAXIMO = 20;

    private final PedidoHistorialRepository pedidos;
    private final JugadorRepository jugadores;
    private final ResultadoEventoRepository resultados;
    private final CuentaService cuentas;
    private final JugadorService uniones;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    // ------------------------------------------------------------------ la persona

    /** Los que jugaron y no tienen cuenta, con ese texto en el nombre. */
    @Transactional(readOnly = true)
    public List<HistorialSinCuenta> buscar(String texto) {
        String buscado = JugadorConsultaService.normalizar(texto);
        if (buscado.isEmpty()) {
            return List.of();
        }
        return conResultados(jugadores.listarSinCuenta().stream()
                .filter(j -> !j.getNombre().equals(MisDatosService.SIN_NOMBRE))
                .filter(j -> JugadorConsultaService.normalizar(j.getNombre()).contains(buscado)).limit(MAXIMO).toList());
    }

    @Transactional(readOnly = true)
    public Optional<HistorialSinCuenta> miPedido(Long usuarioId) {
        return pedidos.buscarDe(usuarioId).map(p -> conResultados(List.of(p.getJugador())).getFirst());
    }

    public HistorialSinCuenta pedir(Long usuarioId, long jugadorId) {
        if (pedidos.buscarDe(usuarioId).isPresent()) {
            throw new DatoInvalidoException("Ya pediste sumar un historial: esperá a que lo revise un admin o cancelalo.");
        }
        Usuario usuario = cuentas.cuenta(usuarioId);
        if (usuario.getJugador() == null) {
            throw new DatoInvalidoException("Esta cuenta no juega torneos.");
        }
        Jugador jugador = jugadores.listarSinCuenta().stream().filter(j -> j.getId() == jugadorId).findFirst()
                .orElseThrow(() -> new DatoInvalidoException("Ese nombre ya es de una cuenta."));
        pedidos.guardar(new PedidoHistorial(usuario, jugador));
        return conResultados(List.of(jugador)).getFirst();
    }

    public void cancelar(Long usuarioId) {
        pedidos.buscarDe(usuarioId).ifPresent(pedidos::borrar);
    }

    // ------------------------------------------------------------------ el admin

    /** Todos los que jugaron y no tienen cuenta, para sumárselos a alguien. */
    @Transactional(readOnly = true)
    public List<HistorialSinCuenta> sinCuenta() {
        return conResultados(jugadores.listarSinCuenta().stream().filter(j -> !j.getNombre().equals(MisDatosService.SIN_NOMBRE)).toList());
    }

    @Transactional(readOnly = true)
    public List<PedidoHistorialResponse> pendientes() {
        return pedidos.listarPorAntiguedad().stream().map(this::respuesta).toList();
    }

    /** Une los resultados a su cuenta (si no jugaron los dos el mismo evento). */
    public void aprobar(long pedidoId) {
        PedidoHistorial pedido = pedido(pedidoId);
        if (pedido.getJugador().getUnidoA() != null) { // otro lo pidió antes
            throw new DatoInvalidoException("Lo que jugó " + pedido.getJugador().getNombre() + " ya se sumó a otra cuenta.");
        }
        uniones.unir(pedido.getJugador().getId(), pedido.getUsuario().getJugador().getId()); // también borra el pedido
        publicador.publishEvent(new MailPendiente(correos.historialSumado(pedido.getUsuario(), pedido.getJugador())));
    }

    public void rechazar(long pedidoId, String motivo) {
        PedidoHistorial pedido = pedido(pedidoId);
        pedidos.borrar(pedido);
        publicador.publishEvent(new MailPendiente(correos.historialRechazado(pedido.getUsuario(), pedido.getJugador(), motivo.strip())));
    }

    // ------------------------------------------------------------------ piezas

    private PedidoHistorial pedido(long id) {
        return pedidos.buscarPorId(id).orElseThrow(() -> new NoEncontradoException("Ese pedido ya no está: lo resolvieron o lo cancelaron."));
    }

    private PedidoHistorialResponse respuesta(PedidoHistorial p) {
        Usuario u = p.getUsuario();
        Jugador suyo = u.getJugador().principal();
        return new PedidoHistorialResponse(p.getId(), u.getNombre(), u.getUsername(), u.getEmail(), suyo.getId(),
                conResultados(List.of(p.getJugador())).getFirst(), jugados(uniones.conSusUnidos(p.getJugador())), jugados(uniones.conSusUnidos(suyo)),
                uniones.eventoEnComun(p.getJugador(), suyo).map(Evento::getNombre).orElse(null), u.getCreadoEn(), p.getCreadoEn());
    }

    /** Lo que jugaron esos jugadores, del más viejo al más nuevo. */
    List<Jugado> jugados(Collection<Long> jugadorIds) {
        return resultados.listarDeJugadores(jugadorIds).stream().map(Jugado::de)
                .sorted(Comparator.comparing(Jugado::dia, Comparator.nullsLast(Comparator.naturalOrder())).thenComparing(Jugado::eventoId)).toList();
    }

    List<HistorialSinCuenta> conResultados(List<Jugador> cuales) {
        if (cuales.isEmpty()) {
            return List.of();
        }
        Map<Long, List<Evento>> jugados = resultados.listarDeJugadores(cuales.stream().map(Jugador::getId).toList()).stream()
                .collect(Collectors.groupingBy(r -> r.getJugador().getId(), Collectors.mapping(ResultadoEvento::getEvento, Collectors.toList())));
        return cuales.stream().map(j -> resumen(j, jugados.getOrDefault(j.getId(), List.of()))).toList();
    }

    private static HistorialSinCuenta resumen(Jugador jugador, List<Evento> eventos) {
        List<LocalDate> dias = eventos.stream().map(Evento::getDia).filter(Objects::nonNull).sorted().toList();
        return new HistorialSinCuenta(jugador.getId(), jugador.getNombre(),
                eventos.stream().map(e -> e.getTienda().getNombre()).distinct().sorted().toList(), eventos.size(),
                dias.isEmpty() ? null : dias.getFirst(), dias.isEmpty() ? null : dias.getLast());
    }
}

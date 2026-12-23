package com.lairen.torneo.service;

import com.lairen.torneo.dto.CuentaResponse;
import com.lairen.torneo.dto.MisDatosRequest;
import com.lairen.torneo.dto.PrivacidadDto;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.FotoDeUsuario;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.TipoCodigo;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.CodigoCuentaRepository;
import com.lairen.torneo.repository.FotoDeUsuarioRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.InvitacionTiendaRepository;
import com.lairen.torneo.repository.JuezEventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PedidoHistorialRepository;
import com.lairen.torneo.repository.PedidoTiendaRepository;
import com.lairen.torneo.repository.PosicionLigaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.TiendaSeguidaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lo que cada uno maneja de su cuenta: sus datos, su foto, qué ven los demás y borrarla. */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class MisDatosService {

    static final int MAX_FOTO = 300 * 1024;
    static final String SIN_NOMBRE = "Jugador borrado";

    private final CuentaService cuentas;
    private final InscripcionService inscripcionesDeEventos;
    private final UsuarioRepository usuarios;
    private final FotoDeUsuarioRepository fotos;
    private final CodigoCuentaRepository codigos;
    private final JugadorRepository jugadores;
    private final TiendaRepository tiendas;
    private final InscripcionRepository inscripciones;
    private final InvitacionTiendaRepository invitaciones;
    private final JuezEventoRepository jueces;
    private final PedidoTiendaRepository pedidos;
    private final PedidoHistorialRepository historiales;
    private final TiendaSeguidaRepository seguidas;
    private final PosicionLigaRepository posiciones;
    private final PasswordEncoder encoder;

    public CuentaResponse guardar(Long usuarioId, MisDatosRequest pedido, String ip) {
        Usuario usuario = cuentas.cuenta(usuarioId);
        cambiarNombre(usuario, CuentaService.validarNombre(pedido.nombre()));
        cambiarUsername(usuario, pedido.username());
        usuario.setProvincia(pedido.provincia() == null || pedido.provincia().isBlank() ? null : pedido.provincia().strip());
        usuario.setTiendaSiempre(pedido.tiendaId() == null ? null : tiendas.buscarPorId(pedido.tiendaId())
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + pedido.tiendaId())));
        cuentas.pedirCambioDeEmail(usuario, pedido.email(), ip);
        return CuentaResponse.de(usuario);
    }

    public CuentaResponse subirFoto(Long usuarioId, byte[] datos) {
        String tipo = PaginaTiendaService.tipoDeImagen(datos);
        if (datos.length > MAX_FOTO) {
            throw new DatoInvalidoException("La foto tiene que pesar menos de 300 KB.");
        }
        Usuario usuario = cuentas.cuenta(usuarioId);
        FotoDeUsuario foto = fotos.buscarDe(usuarioId).orElseGet(() -> new FotoDeUsuario(usuario));
        foto.cambiar(tipo, datos);
        fotos.guardar(foto);
        return CuentaResponse.de(usuario);
    }

    public CuentaResponse sacarFoto(Long usuarioId) {
        Usuario usuario = cuentas.cuenta(usuarioId);
        fotos.buscarDe(usuarioId).ifPresent(fotos::borrar);
        usuario.setFotoVersion(null);
        return CuentaResponse.de(usuario);
    }

    @Transactional(readOnly = true)
    public FotoDeUsuario foto(long jugadorId) {
        return fotos.buscarDeJugador(jugadorId).orElseThrow(() -> new NoEncontradoException("El jugador no tiene foto."));
    }

    public CuentaResponse privacidad(Long usuarioId, PrivacidadDto pedido) {
        Usuario usuario = cuentas.cuenta(usuarioId);
        usuario.setVerResultados(pedido.resultados());
        usuario.setVerRivales(pedido.rivales());
        usuario.setVerLugar(pedido.lugar());
        return CuentaResponse.de(usuario);
    }

    /**
     * Borra los datos de la persona. La fila de la cuenta queda vacía y desactivada, porque los partidos y las
     * sanciones que cargó la nombran; sus resultados quedan en las tablas como "Jugador borrado".
     */
    public void borrar(Long usuarioId) {
        Usuario usuario = cuentas.cuenta(usuarioId);
        controlarQueSePuedaBorrar(usuario);
        if (usuario.getJugador() != null) {
            dejarEventos(usuario);
            anonimizar(usuario);
        }
        borrarLoSuyo(usuarioId);
        vaciar(usuario);
        log.info("La cuenta {} se borró a pedido de su dueño", usuarioId);
    }

    // ------------------------------------------------------------------ piezas

    private void cambiarNombre(Usuario usuario, String nombre) {
        usuario.setNombre(nombre);
        if (usuario.getJugador() == null) {
            return;
        }
        usuario.getJugador().setNombre(nombre);
        Jugador principal = usuario.getJugador().principal();
        if (!esDeOtraCuenta(principal, usuario)) {
            principal.setNombre(nombre);
        }
    }

    /** Dos cuentas unidas: el nombre del principal es el de la otra. */
    private boolean esDeOtraCuenta(Jugador jugador, Usuario usuario) {
        return usuarios.buscarPorJugador(jugador.getId()).filter(u -> !u.equals(usuario)).isPresent();
    }

    private void cambiarUsername(Usuario usuario, String username) {
        if (usuario.getUsername().equals(username)) {
            return;
        }
        if (usuario.esAdmin()) { // ADMINS nombra a los admins por su usuario: si lo suelta, otro podría tomarlo y ser admin
            throw new DatoInvalidoException("Sos admin: tu usuario no se puede cambiar desde acá.");
        }
        if (!usuario.getUsername().equalsIgnoreCase(username)) {
            cuentas.controlarUsernameLibre(username);
        }
        usuario.setUsername(username);
    }

    private void controlarQueSePuedaBorrar(Usuario usuario) {
        if (usuario.esAdmin()) {
            throw new DatoInvalidoException("Sos admin: primero hay que sacarte ese permiso.");
        }
        usuario.getEquipos().stream().findFirst().map(MiembroTienda::getTienda).ifPresent(t -> {
            throw new DatoInvalidoException("Primero salí del equipo de " + t.getNombre() + ".");
        });
    }

    /** Se baja de lo que todavía no empezó (sube el primero de la espera). En medio de un evento no se puede. */
    private void dejarEventos(Usuario usuario) {
        for (Inscripcion i : inscripciones.listarVigentesDeJugador(usuario.getJugador().principal().getId())) {
            if (i.getEvento().getEstado() == EstadoEvento.EN_CURSO) {
                throw new DatoInvalidoException("Estás jugando " + i.getEvento().getNombre() + ": esperá a que termine.");
            }
            inscripcionesDeEventos.bajarme(usuario.getId(), i.getEvento().getId());
        }
    }

    private void anonimizar(Usuario usuario) {
        Unidos unidos = Unidos.de(jugadores.listarTodos());
        Set<Long> suyos = unidos.cuentasDe(usuario.getJugador().principal());
        for (Long id : suyos) {
            Jugador jugador = jugadores.buscarPorId(id).orElseThrow();
            if (!esDeOtraCuenta(jugador, usuario)) {
                jugador.setNombre(SIN_NOMBRE);
                posiciones.renombrar(id, SIN_NOMBRE);
            }
        }
    }

    private void borrarLoSuyo(Long usuarioId) {
        for (TipoCodigo tipo : TipoCodigo.values()) {
            codigos.borrarDe(usuarioId, tipo);
        }
        fotos.buscarDe(usuarioId).ifPresent(fotos::borrar);
        seguidas.borrarDe(usuarioId);
        invitaciones.listarDe(usuarioId).forEach(invitaciones::borrar);
        jueces.listarDe(usuarioId).stream().filter(j -> j.getEvento().getEstado() != EstadoEvento.TERMINADA).forEach(jueces::borrar);
        pedidos.abiertoDe(usuarioId).ifPresent(pedidos::borrar);
        historiales.buscarDe(usuarioId).ifPresent(historiales::borrar);
    }

    private void vaciar(Usuario usuario) {
        usuario.setUsername("borrado-" + UUID.randomUUID());
        usuario.setPasswordHash(encoder.encode(UUID.randomUUID().toString())); // la base pide una clave si no hay Google
        usuario.setGoogleSub(null);
        usuario.setNombre(null);
        usuario.setEmail(null);
        usuario.setEmailNuevo(null);
        usuario.setProvincia(null);
        usuario.setTiendaSiempre(null);
        usuario.setFotoVersion(null);
        usuario.setJugador(null);
        usuario.setActivo(false);
        usuario.invalidarTokens();
    }
}

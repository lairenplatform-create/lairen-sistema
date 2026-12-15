package com.lairen.torneo.service;

import com.lairen.torneo.dto.UsuarioResponse;
import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Los equipos de las tiendas, desde el panel del admin (B1). El admin ve a todos y puede crear cuentas
 * con usuario y contraseña para el equipo de una tienda; esas cuentas (sin email) las maneja él.
 * Las cuentas de jugador se manejan solas: el admin no les cambia la clave ni las borra.
 * El modo admin no se toca desde acá: lo dicen las variables de entorno (InicializadorAdmins).
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class UsuarioService {

    private final UsuarioRepository usuarios;
    private final MiembroTiendaRepository miembros;
    private final TiendaRepository tiendas;
    private final PasswordEncoder encoder;

    @Transactional(readOnly = true)
    public List<UsuarioResponse> listar() {
        return miembros.listarTodosConDatos().stream().map(UsuarioResponse::de).toList();
    }

    /** Alta de una cuenta con usuario y contraseña, ya en el equipo de la tienda. */
    public UsuarioResponse crear(RolTienda rol, String username, String password, String nombre, long tiendaId) {
        if (usuarios.buscarPorUsername(username).isPresent()) {
            throw new DatoInvalidoException("Ya existe un usuario " + username);
        }
        Tienda tienda = tiendas.buscarPorId(tiendaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId));
        String limpio = nombre == null || nombre.isBlank() ? null : nombre.trim();
        Usuario usuario = usuarios.guardar(Usuario.deEquipo(username, encoder.encode(password), limpio));
        MiembroTienda miembro = miembros.guardar(new MiembroTienda(usuario, tienda, rol));
        log.info("Cuenta {} creada en el equipo de {} ({})", username, tienda.getNombre(), rol);
        return UsuarioResponse.de(miembro);
    }

    public UsuarioResponse cambiarClave(long id, String password) {
        Usuario usuario = deEquipo(id);
        usuario.setPasswordHash(encoder.encode(password));
        usuario.invalidarTokens();   // las sesiones abiertas con la clave vieja se cortan
        return respuesta(usuario);
    }

    public UsuarioResponse activar(long id) {
        Usuario usuario = deEquipo(id);
        usuario.setActivo(true);
        return respuesta(usuario);
    }

    /** Desactiva la cuenta (no puede entrar; no se borra nada) y corta sus sesiones. */
    public UsuarioResponse desactivar(long id) {
        Usuario usuario = deEquipo(id);
        usuario.setActivo(false);
        usuario.invalidarTokens();
        log.info("Usuario {} desactivado", usuario.getUsername());
        return respuesta(usuario);
    }

    /** Las fechas que cargó quedan, sin "cargada por". Su lugar en los equipos se borra con la cuenta. */
    public void borrar(long id) {
        Usuario usuario = deEquipo(id);
        usuario.getEquipos().forEach(miembros::borrar);
        usuarios.borrar(usuario);
        log.info("Usuario {} borrado", usuario.getUsername());
    }

    /** La primera fila del equipo de la cuenta (para responder lo mismo que el listado). */
    private static UsuarioResponse respuesta(Usuario usuario) {
        return UsuarioResponse.de(usuario.getEquipos().stream()
                .min((a, b) -> a.getTienda().getNombre().compareTo(b.getTienda().getNombre())).orElseThrow());
    }

    /** Una cuenta creada por el admin para un equipo: sin email (las de jugador no se manejan desde acá). */
    private Usuario deEquipo(long id) {
        Usuario usuario = usuarios.buscarConEquipos(id)
                .orElseThrow(() -> new NoEncontradoException("No existe el usuario " + id));
        if (usuario.esJugador() || usuario.getEquipos().isEmpty()) {
            throw new DatoInvalidoException(usuario.esJugador()
                    ? "Esa es la cuenta de jugador de una persona: la maneja ella"
                    : "Ese usuario no es de ningún equipo de tienda");
        }
        return usuario;
    }
}

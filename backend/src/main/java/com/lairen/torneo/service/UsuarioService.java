package com.lairen.torneo.service;

import com.lairen.torneo.dto.JuecesResponse;
import com.lairen.torneo.dto.UsuarioResponse;
import com.lairen.torneo.entity.RolUsuario;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Usuarios de tienda y jueces (S2). Los maneja un admin; la tienda elige a su juez activo.
 * Los admins no se tocan desde acá: salen de las variables de entorno (InicializadorAdmins).
 *
 * Juez activo: cada tienda tiene como mucho uno, el único juez que puede entrar. Si no hay, arbitra la
 * propia tienda ("juez de tienda"). Cuando se desactiva o se borra al juez activo, hay que decir en el
 * mismo pedido quién lo reemplaza (otro juez o la tienda): nunca queda sin definir.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class UsuarioService {

    /** Valor del reemplazo que deja a la propia tienda como juez. */
    public static final String REEMPLAZO_TIENDA = "tienda";

    private final UsuarioRepository usuarios;
    private final TiendaRepository tiendas;
    private final PasswordEncoder encoder;

    @Transactional(readOnly = true)
    public List<UsuarioResponse> listar() {
        return usuarios.listarDelPanel().stream().map(UsuarioResponse::de).toList();
    }

    /** Alta de un usuario de tienda (uno por tienda) o de un juez. */
    public UsuarioResponse crear(RolUsuario rol, String username, String password, String nombre, long tiendaId) {
        if (rol != RolUsuario.TIENDA && rol != RolUsuario.JUEZ) {
            throw new DatoInvalidoException("Desde el panel solo se crean usuarios de tienda y jueces");
        }
        if (usuarios.buscarPorUsername(username).isPresent()) {
            throw new DatoInvalidoException("Ya existe un usuario " + username);
        }
        Tienda tienda = tienda(tiendaId);
        String hash = encoder.encode(password);
        Usuario usuario;
        if (rol == RolUsuario.TIENDA) {
            if (usuarios.buscarUsuarioDeTienda(tiendaId).isPresent()) {
                throw new DatoInvalidoException(tienda.getNombre() + " ya tiene su usuario de tienda");
            }
            usuario = usuarios.guardar(Usuario.deTienda(username, hash, tienda));
        } else {
            if (nombre == null || nombre.isBlank()) {
                throw new DatoInvalidoException("Falta el nombre completo del juez");
            }
            usuario = usuarios.guardar(Usuario.juez(username, hash, nombre.trim(), tienda));
            // el primer juez de una tienda que arbitraba sola queda como activo
            if (tienda.getJuezActivo() == null && usuarios.listarJuecesDe(tiendaId).size() == 1) {
                tienda.setJuezActivo(usuario);
                log.info("{}: {} queda como juez activo (primer juez)", tienda.getNombre(), username);
            }
        }
        log.info("Usuario {} ({}) creado para {}", username, rol, tienda.getNombre());
        return UsuarioResponse.de(usuario);
    }

    public UsuarioResponse cambiarClave(long id, String password) {
        Usuario usuario = delPanel(id);
        usuario.setPasswordHash(encoder.encode(password));
        usuario.invalidarTokens();   // las sesiones abiertas con la clave vieja se cortan
        return UsuarioResponse.de(usuario);
    }

    public UsuarioResponse activar(long id) {
        Usuario usuario = delPanel(id);
        usuario.setActivo(true);
        return UsuarioResponse.de(usuario);
    }

    /**
     * Desactiva al usuario (no puede entrar; no se borra nada) y corta sus sesiones.
     *
     * @param reemplazo si es el juez activo: el id de otro juez o "tienda"
     */
    public UsuarioResponse desactivar(long id, String reemplazo) {
        Usuario usuario = delPanel(id);
        reemplazarSiEsElJuezActivo(usuario, reemplazo);
        usuario.setActivo(false);
        usuario.invalidarTokens();
        log.info("Usuario {} desactivado", usuario.getUsername());
        return UsuarioResponse.de(usuario);
    }

    /**
     * Las fechas que cargó quedan, sin "cargada por".
     *
     * @param reemplazo si es el juez activo: el id de otro juez o "tienda"
     */
    public void borrar(long id, String reemplazo) {
        Usuario usuario = delPanel(id);
        reemplazarSiEsElJuezActivo(usuario, reemplazo);
        usuarios.borrar(usuario);
        log.info("Usuario {} borrado", usuario.getUsername());
    }

    /** Los jueces de una tienda y cuál es el activo. */
    @Transactional(readOnly = true)
    public JuecesResponse jueces(long tiendaId) {
        Tienda tienda = tienda(tiendaId);
        return new JuecesResponse(tienda.getJuezActivo() == null ? null : tienda.getJuezActivo().getId(),
                usuarios.listarJuecesDe(tiendaId).stream()
                        .map(j -> new JuecesResponse.Juez(j.getId(), j.getUsername(), j.getNombre(), j.isActivo()))
                        .toList());
    }

    /**
     * Elige al juez activo de una tienda; el anterior deja de poder entrar en el momento.
     *
     * @param juezId un juez activo de esa tienda, o null para que arbitre la propia tienda
     */
    public JuecesResponse elegirJuez(long tiendaId, Long juezId) {
        Tienda tienda = tienda(tiendaId);
        Usuario nuevo = null;
        if (juezId != null) {
            nuevo = usuarios.buscarConTienda(juezId)
                    .filter(u -> u.esJuez() && u.getTienda().getId().equals(tiendaId))
                    .orElseThrow(() -> new DatoInvalidoException("Ese juez no es de " + tienda.getNombre()));
            if (!nuevo.isActivo()) {
                throw new DatoInvalidoException(nuevo.getNombre() + " está desactivado: primero hay que activarlo");
            }
        }
        Usuario anterior = tienda.getJuezActivo();
        if (anterior != null && !anterior.equals(nuevo)) {
            anterior.invalidarTokens();
        }
        tienda.setJuezActivo(nuevo);
        log.info("{}: juez activo {}", tienda.getNombre(), nuevo == null ? "la tienda" : nuevo.getUsername());
        return jueces(tiendaId);
    }

    private void reemplazarSiEsElJuezActivo(Usuario usuario, String reemplazo) {
        Tienda tienda = usuario.getTienda();
        if (!usuario.esJuez() || tienda.getJuezActivo() == null || !tienda.getJuezActivo().equals(usuario)) {
            return;
        }
        if (reemplazo == null || reemplazo.isBlank()) {
            throw new DatoInvalidoException(usuario.getNombre() + " es el juez activo de " + tienda.getNombre()
                    + ": elegí quién queda como juez (otro juez o la tienda)");
        }
        Long nuevo;
        if (REEMPLAZO_TIENDA.equalsIgnoreCase(reemplazo.trim())) {
            nuevo = null;
        } else {
            try {
                nuevo = Long.valueOf(reemplazo.trim());
            } catch (NumberFormatException e) {
                throw new DatoInvalidoException("El reemplazo tiene que ser el id de un juez o \"tienda\"");
            }
            if (nuevo.equals(usuario.getId())) {
                throw new DatoInvalidoException("El reemplazo tiene que ser otro juez");
            }
        }
        elegirJuez(tienda.getId(), nuevo);
    }

    private Tienda tienda(long tiendaId) {
        return tiendas.buscarPorId(tiendaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId));
    }

    /** Un usuario de tienda o un juez (los admins y los jugadores no se manejan desde acá). */
    private Usuario delPanel(long id) {
        Usuario usuario = usuarios.buscarConTienda(id)
                .orElseThrow(() -> new NoEncontradoException("No existe el usuario " + id));
        if (usuario.getRol() != RolUsuario.TIENDA && usuario.getRol() != RolUsuario.JUEZ) {
            throw new DatoInvalidoException(usuario.esAdmin()
                    ? "Los admins se manejan con las variables de entorno, no desde el panel"
                    : "Ese usuario no es de una tienda");
        }
        return usuario;
    }
}

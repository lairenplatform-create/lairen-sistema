package com.lairen.torneo.service;

import com.lairen.torneo.dto.SesionResponse;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.security.TokenService.Token;
import com.lairen.torneo.repository.TokenRevocadoRepository;
import com.lairen.torneo.security.LimitadorPorClave;
import com.lairen.torneo.security.LimitesProperties;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Login y logout de todos: admins, tiendas, jueces y jugadores (estos, con usuario o email).
 *
 * Contra la fuerza bruta hay cuatro límites (seguridad.limites en application.yml):
 * - por IP: cuántos intentos puede hacer una misma IP;
 * - por usuario e IP: cuántos logins fallidos se aceptan contra un mismo usuario desde una IP;
 * - por usuario: lo mismo sumando todas las IPs, más alto, por si lo atacan desde muchas;
 * - global: un fusible alto, por si llegan intentos desde muchas IPs a muchos usuarios.
 * Un atacante que los agota solo se bloquea a sí mismo; para dejar afuera a otro necesita muchas IPs.
 */
@Slf4j
@Service
public class AuthService {

    private final UsuarioRepository usuarios;
    private final TokenRevocadoRepository revocados;
    private final PasswordEncoder encoder;
    private final TokenService tokens;
    private final LimitesProperties limites;

    private final LimitadorPorClave porIp;
    private final LimitadorPorClave fallosPorUsuario;
    private final LimitadorPorClave fallosEnTotal;
    private final LimitadorPorClave global;

    /** Hash BCrypt real de una clave cualquiera, para comparar aunque el usuario no exista. */
    private final String hashDeRelleno;

    public AuthService(UsuarioRepository usuarios, TokenRevocadoRepository revocados, PasswordEncoder encoder,
                       TokenService tokens, LimitesProperties limites) {
        this.usuarios = usuarios;
        this.revocados = revocados;
        this.encoder = encoder;
        this.tokens = tokens;
        this.limites = limites;
        this.porIp = limites.loginPorIp().limitador();
        this.fallosPorUsuario = limites.fallosPorUsuario().limitador();
        this.fallosEnTotal = limites.fallosPorUsuarioEnTotal().limitador();
        this.global = limites.loginGlobal().limitador();
        this.hashDeRelleno = encoder.encode("relleno-para-usuarios-inexistentes");
    }

    /**
     * Devuelve un JWT si usuario y contraseña son correctos.
     *
     * @param ip de dónde viene el pedido (IpCliente), para el límite por IP
     * @throws CredencialesInvalidasException mismo error si el usuario no existe o la clave está mal
     * @throws DemasiadosIntentosException    si se pasó alguno de los límites
     */
    public Token login(String username, String password, String ip) {
        // el mismo usuario o email con otras mayúsculas cuenta como el mismo para el límite
        String clave = username.trim().toLowerCase(Locale.ROOT);
        controlarLimites(clave, ip);

        Optional<Usuario> usuario = usuarios.buscarParaLogin(username.trim());
        // se compara siempre, exista o no el usuario, para no revelar cuáles existen por el tiempo de respuesta
        // una cuenta creada con Google no tiene contraseña: se compara igual (con el relleno) y falla
        String hash = usuario.filter(Usuario::tieneClave).map(Usuario::getPasswordHash).orElse(hashDeRelleno);
        boolean coincide = encoder.matches(password, hash) && usuario.filter(Usuario::tieneClave).isPresent();
        if (usuario.isEmpty() || !coincide) {
            fallosPorUsuario.registrar(clave + " " + ip);
            fallosEnTotal.registrar(clave);
            // lo que escribió no se anota si no existe: a veces es la contraseña puesta en el lugar del usuario
            log.warn("Login fallido desde {} contra {}", ip, usuario.map(Usuario::getUsername).orElse("un usuario que no existe"));
            throw new CredencialesInvalidasException();
        }
        fallosPorUsuario.olvidar(clave + " " + ip); // el total no: si no, cada vez que entra el dueño el atacante arranca de cero
        controlarQuePuedeEntrar(usuario.get());
        return tokens.emitir(usuario.get());
    }

    /** Los límites de intentos: entre todos, por IP y por usuario. */
    private void controlarLimites(String clave, String ip) {
        if (!global.consumir("login")) {
            log.warn("Login frenado: se llegó al tope entre todos");
            throw new DemasiadosIntentosException("Hay demasiados intentos de login en este momento. "
                    + "Probá de nuevo en un minuto.", limites.loginGlobal().ventana());
        }
        if (!porIp.consumir(ip)) {
            log.warn("Login frenado: demasiados intentos desde {}", ip);
            throw new DemasiadosIntentosException("Demasiados intentos de login. Probá de nuevo en un minuto.",
                    limites.loginPorIp().ventana());
        }
        // se mira antes de comparar la clave: con el usuario bloqueado ni la correcta entra hasta que pase la espera
        if (fallosPorUsuario.agotado(clave + " " + ip) || fallosEnTotal.agotado(clave)) {
            log.warn("Login frenado desde {}: demasiadas contraseñas mal contra un usuario", ip);
            throw new DemasiadosIntentosException("Demasiados intentos fallidos con ese usuario. "
                    + "Probá de nuevo en unos minutos.", limites.fallosPorUsuario().ventana());
        }
    }

    /**
     * Con la clave ya correcta, por qué no puede entrar (así no se revela nada a quien no sabe la clave).
     */
    private static void controlarQuePuedeEntrar(Usuario usuario) {
        if (usuario.faltaConfirmarEmail()) {
            throw new EmailSinConfirmarException(usuario.getEmail());
        }
        if (!usuario.puedeEntrar()) {
            throw new SinPermisoException(usuario.isActivo()
                    ? "Tu usuario ya no está en el equipo de ninguna tienda. Pedile ayuda al admin."
                    : "Tu usuario está desactivado. Pedile ayuda al admin.");
        }
    }

    /** Quién está logueado y sus modos de ahora (pueden haber cambiado desde el login). */
    @Transactional(readOnly = true)
    public SesionResponse sesion(Long usuarioId) {
        return usuarios.buscarConEquipos(usuarioId).map(SesionResponse::de)
                .orElseThrow(() -> new NoEncontradoException("Tu usuario ya no existe"));
    }

    /**
     * Cierra esta sesión: el token queda anulado hasta que vence. Las otras sesiones del mismo usuario
     * (otro celular, otra compu) siguen abiertas. De paso borra los anulados que ya vencieron.
     */
    @Transactional
    public void logout(String jti, Instant expiraEn) {
        revocados.borrarVencidos(Instant.now());
        if (jti != null && expiraEn != null) {
            revocados.revocar(jti, expiraEn);
        }
    }
}

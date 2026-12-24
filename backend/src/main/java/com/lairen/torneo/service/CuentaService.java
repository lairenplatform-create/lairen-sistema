package com.lairen.torneo.service;

import com.lairen.torneo.dto.UsuarioDelEmailResponse;
import java.time.Duration;
import com.lairen.torneo.dto.CuentaPorTerminarResponse;
import com.lairen.torneo.entity.CodigoCuenta;
import com.lairen.torneo.entity.InvitacionTienda;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.TipoCodigo;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.Mail;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.CodigoCuentaRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.InvitacionTiendaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.security.LimitadorPorClave;
import com.lairen.torneo.security.LimitesProperties;
import com.lairen.torneo.security.TokenService.Token;
import com.lairen.torneo.security.TokenService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;
import java.util.function.Function;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cuentas de jugador (S3): registro, confirmación del email, recuperar la contraseña y cambiarla.
 *
 * Los links de los mails llevan un código al azar de 256 bits; en la base queda solo su SHA-256.
 * Cada código sirve una vez, vence (TipoCodigo) y pedir otro anula el anterior. "Olvidé mi contraseña"
 * y "reenviar confirmación" responden siempre igual, exista o no la cuenta, y los mails se mandan en
 * otro hilo: no se puede averiguar qué emails tienen cuenta por la respuesta ni por el tiempo.
 */
@Service
public class CuentaService {

    private static final int BYTES_CODIGO = 32;

    private final UsuarioRepository usuarios;
    private final CodigoCuentaRepository codigos;
    private final JugadorRepository jugadores;
    private final InscripcionRepository inscripciones;
    private final InvitacionTiendaRepository invitaciones;
    private final PasswordEncoder encoder;
    private final TokenService tokens;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;
    private final LimitesProperties limites;
    private final LimitadorPorClave mailsPorIp;
    private final LimitadorPorClave mailsPorEmail;
    private final LimitadorPorClave mailsPorTienda;
    private final LimitadorPorClave clavesMal;
    private final LimitadorPorClave emailsMirados = new LimitadorPorClave(200, Duration.ofHours(1));
    private final SecureRandom azar = new SecureRandom();

    public CuentaService(UsuarioRepository usuarios, CodigoCuentaRepository codigos, JugadorRepository jugadores,
                         InscripcionRepository inscripciones, InvitacionTiendaRepository invitaciones,
                         PasswordEncoder encoder, TokenService tokens, CorreosCuenta correos,
                         ApplicationEventPublisher publicador, LimitesProperties limites) {
        this.usuarios = usuarios;
        this.codigos = codigos;
        this.jugadores = jugadores;
        this.inscripciones = inscripciones;
        this.invitaciones = invitaciones;
        this.encoder = encoder;
        this.tokens = tokens;
        this.correos = correos;
        this.publicador = publicador;
        this.limites = limites;
        this.mailsPorIp = limites.mailsPorIp().limitador();
        this.mailsPorEmail = limites.mailsPorEmail().limitador();
        this.mailsPorTienda = limites.mailsPorTienda().limitador();
        this.clavesMal = limites.fallosPorUsuario().limitador();
    }

    /**
     * Crea la cuenta (sin confirmar) y manda el mail con el link para confirmarla. Si ese email ya tiene cuenta
     * responde igual, y se lo dice solo al dueño, por mail: así nadie averigua quién tiene cuenta.
     *
     * @return el email, normalizado
     */
    @Transactional
    public String registrar(String nombre, String username, String email, String password, String provincia, String ip) {
        String mail = normalizarEmail(email);
        validarClave(password);
        String[] limpios = validarNombreYUsuario(nombre, username);
        String nombreLimpio = limpios[0];
        String usuarioLimpio = limpios[1];
        limitarMails(ip, mail); // recién acá: un error de tipeo no gasta los mails permitidos
        String hash = encoder.encode(password); // antes de mirar el email: si no, lo delata el tiempo de respuesta
        Optional<Usuario> existente = usuarios.buscarPorEmail(mail);
        if (existente.isPresent()) {
            publicador.publishEvent(new MailPendiente(correos.yaTenesCuenta(existente.get())));
            return mail;
        }
        Usuario usuario = usuarios.guardar(Usuario.jugador(usuarioLimpio, hash, nombreLimpio, mail));
        usuario.setProvincia(PedidoTiendaService.vacioANull(provincia));
        mandarCodigo(usuario, TipoCodigo.CONFIRMAR_EMAIL);
        return mail;
    }

    /**
     * Confirma el email con el código del link y lo deja logueado. Si es una cuenta nueva, crea su jugador de
     * las tablas; si pidió cambiar el email, desde ahora vale el nuevo.
     */
    @Transactional
    public Token confirmar(String codigo) {
        if (codigos.buscarPorHash(hash(codigo.trim()), TipoCodigo.CAMBIAR_EMAIL).isPresent()) {
            return estrenarEmail(usar(codigo, TipoCodigo.CAMBIAR_EMAIL));
        }
        Usuario usuario = usar(codigo, TipoCodigo.CONFIRMAR_EMAIL);
        confirmarEmail(usuario);
        return entrar(usuario);
    }

    /** El usuario de la cuenta con ese email, para completarlo al sumar a alguien; null si no tiene. */
    @Transactional(readOnly = true)
    public UsuarioDelEmailResponse usuarioDelEmail(Long quien, String email) {
        if (!emailsMirados.consumir(quien.toString())) {
            throw new DemasiadosIntentosException("Buscaste demasiados emails. Probá más tarde.", Duration.ofHours(1));
        }
        return new UsuarioDelEmailResponse(usuarios.buscarPorEmail(normalizarEmail(email)).map(Usuario::getUsername).orElse(null));
    }

    /** La cuenta de quien suma una tienda, con su jugador: la que tiene ese email o una nueva, que queda por terminar. */
    @Transactional
    public Usuario paraSumar(String email, String username) {
        String mail = normalizarEmail(email);
        Usuario usuario = usuarios.buscarPorEmail(mail).orElseGet(() -> {
            controlarUsernameLibre(username);
            return usuarios.guardar(Usuario.jugador(username, null, username, mail));
        });
        if (usuario.getJugador() == null) {
            usuario.setJugador(jugadores.guardar(new Jugador(usuario.getNombre())));
        }
        return usuario;
    }

    /**
     * Le manda el link para terminar su cuenta, que vence en 7 días. No hace nada si ya la terminó o si ese email
     * llegó al límite de mails (sigue valiendo el link anterior).
     *
     * @param armar el mail, con el código del link
     * @return si lo mandó
     */
    @Transactional
    public boolean mandarTerminar(Usuario usuario, Function<String, Mail> armar) {
        if (!porTerminar(usuario) || !mailsPorEmail.consumir(usuario.getEmail())) {
            return false;
        }
        publicador.publishEvent(new MailPendiente(armar.apply(nuevoCodigo(usuario, TipoCodigo.TERMINAR_CUENTA))));
        return true;
    }

    /** Para repetir un mail a pedido de la tienda: corta si ese email ya recibió varios. */
    void limitarMails(String email) {
        if (!mailsPorEmail.consumir(email)) {
            throw new DemasiadosIntentosException("Ya mandamos varios mails a ese email. Revisá spam o probá más tarde.",
                    limites.mailsPorEmail().ventana());
        }
    }

    /** Cuenta un mail que hace mandar una tienda. Los especiales son del admin: no tienen tope. @return false si llegó al tope del día */
    boolean mailDeTienda(Tienda tienda) {
        return tienda.isConvencion() || mailsPorTienda.consumir(tienda.getId().toString());
    }

    static boolean porTerminar(Usuario usuario) {
        return usuario.faltaConfirmarEmail() && !usuario.tieneClave();
    }

    /** Lo que ya cargó la tienda, para la pantalla de terminar la cuenta. */
    @Transactional(readOnly = true)
    public CuentaPorTerminarResponse porTerminar(String codigo) {
        Usuario usuario = buscarCodigo(codigo, TipoCodigo.TERMINAR_CUENTA).getUsuario();
        Optional<InvitacionTienda> invitacion = invitaciones.listarDe(usuario.getId()).stream().findFirst();
        String tienda = invitacion.map(InvitacionTienda::getTienda)
                .or(() -> inscripciones.ultimaDe(usuario.getJugador().getId()).map(i -> i.getEvento().getTienda()))
                .map(Tienda::getNombre).orElse(null);
        return new CuentaPorTerminarResponse(usuario.getEmail(), usuario.getUsername(), tienda,
                invitacion.map(InvitacionTienda::getId).orElse(null));
    }

    /** Elige su contraseña y queda logueado: el link llegó a su email, así que también queda confirmado. */
    @Transactional
    public Token terminar(String codigo, String password, String provincia) {
        validarClave(password);
        Usuario usuario = usar(codigo, TipoCodigo.TERMINAR_CUENTA);
        usuario.setPasswordHash(encoder.encode(password));
        usuario.setProvincia(PedidoTiendaService.vacioANull(provincia));
        confirmarEmail(usuario);
        return entrar(usuario);
    }

    /** Si el email es de una cuenta sin confirmar, le manda otro link (el anterior deja de valer). */
    @Transactional
    public void reenviarConfirmacion(String email, String ip) {
        String mail = normalizarEmail(email);
        limitarMails(ip, mail);
        usuarios.buscarPorEmail(mail)
                .filter(Usuario::faltaConfirmarEmail)
                .ifPresent(u -> mandarCodigo(u, TipoCodigo.CONFIRMAR_EMAIL));
    }

    /** Si el email es de un jugador, le manda un link para elegir una contraseña nueva. */
    @Transactional
    public void olvideClave(String email, String ip) {
        String mail = normalizarEmail(email);
        limitarMails(ip, mail);
        usuarios.buscarPorEmail(mail)
                .filter(u -> u.esJugador() && u.isActivo())
                .ifPresent(u -> mandarCodigo(u, TipoCodigo.NUEVA_CLAVE));
    }

    /**
     * Cambia la contraseña con el código del link y lo deja logueado. Cierra todas las otras sesiones.
     * Como el link llegó a su email, si no lo había confirmado, queda confirmado.
     */
    @Transactional
    public Token nuevaClave(String codigo, String password) {
        validarClave(password);
        Usuario usuario = usar(codigo, TipoCodigo.NUEVA_CLAVE);
        usuario.setPasswordHash(encoder.encode(password));
        usuario.invalidarTokens();
        anularCambioDeEmail(usuario);
        confirmarEmail(usuario);
        return entrar(usuario);
    }

    @Transactional(readOnly = true)
    public Usuario cuenta(Long usuarioId) {
        return usuarios.buscarConJugador(usuarioId)
                .orElseThrow(() -> new NoEncontradoException("No existe la cuenta"));
    }

    /** El jugador cambia su contraseña sabiendo la actual. Cierra las otras sesiones y devuelve un token nuevo. */
    @Transactional
    public Token cambiarClave(Long usuarioId, String actual, String nueva) {
        Usuario usuario = cuenta(usuarioId);
        controlarClave(usuario, actual);
        validarClave(nueva);
        usuario.setPasswordHash(encoder.encode(nueva));
        usuario.invalidarTokens();
        anularCambioDeEmail(usuario);
        return entrar(usuario);
    }

    /** Para lo delicado no alcanza la sesión: tiene que saber la contraseña. Con muchos errores hay que esperar. */
    void controlarClave(Usuario usuario, String clave) {
        if (!usuario.tieneClave()) {
            throw new DatoInvalidoException("Tu cuenta entra con Google y todavía no tiene contraseña. "
                    + "Para ponerle una, usá \"Me olvidé la contraseña\" con tu email.");
        }
        String cuenta = usuario.getId().toString();
        if (clavesMal.agotado(cuenta)) {
            throw new DemasiadosIntentosException("Demasiadas contraseñas incorrectas. Probá de nuevo en unos minutos.",
                    limites.fallosPorUsuario().ventana());
        }
        if (clave == null || !encoder.matches(clave, usuario.getPasswordHash())) {
            clavesMal.registrar(cuenta);
            throw new DatoInvalidoException("La contraseña actual no es correcta");
        }
        clavesMal.olvidar(cuenta);
    }

    /** Mínimo 8 caracteres (hasta 72, el límite de BCrypt), con letras y números. */
    public static void validarClave(String clave) {
        if (clave == null || clave.length() < 8 || clave.length() > 72) {
            throw new DatoInvalidoException("La contraseña tiene que tener entre 8 y 72 caracteres");
        }
        if (clave.codePoints().noneMatch(Character::isLetter) || clave.codePoints().noneMatch(Character::isDigit)) {
            throw new DatoInvalidoException("La contraseña tiene que tener letras y números");
        }
    }

    /** Valida y limpia nombre y usuario de una cuenta nueva (registro o primera vez con Google). */
    String[] validarNombreYUsuario(String nombre, String username) {
        String nombreLimpio = validarNombre(nombre);
        String usuarioLimpio = username == null ? "" : username.trim();
        controlarUsernameLibre(usuarioLimpio);
        return new String[] {nombreLimpio, usuarioLimpio};
    }

    static String validarNombre(String nombre) {
        String limpio = nombre == null ? "" : nombre.trim().replaceAll("\\s+", " ");
        if (limpio.length() < 3) {
            throw new DatoInvalidoException("Poné tu nombre y apellido");
        }
        if (limpio.length() > 120) {
            throw new DatoInvalidoException("El nombre puede tener hasta 120 caracteres");
        }
        return limpio;
    }

    void controlarUsernameLibre(String username) {
        if (usuarios.buscarPorUsername(username).isPresent()) {
            throw new DatoInvalidoException("El usuario " + username + " ya está en uso. Probá con otro.");
        }
    }

    /** Si el email cambió, manda el link al nuevo; si volvió a poner el de siempre, anula el cambio pedido. */
    void pedirCambioDeEmail(Usuario usuario, String email, String clave, String ip) {
        String nuevo = normalizarEmail(email);
        if (nuevo.equalsIgnoreCase(usuario.getEmail())) {
            anularCambioDeEmail(usuario);
            return;
        }
        if (usuario.esAdmin()) { // ADMINS nombra a los admins por su email
            throw new DatoInvalidoException("Sos admin: tu email no se puede cambiar desde acá.");
        }
        controlarClave(usuario, clave);
        limitarMails(ip, nuevo); // antes de decir si está libre: así no se prueban emails sin límite
        controlarEmailLibre(nuevo);
        usuario.setEmailNuevo(nuevo);
        mandarCodigo(usuario, TipoCodigo.CAMBIAR_EMAIL);
        publicador.publishEvent(new MailPendiente(correos.avisoCambioDeEmail(usuario)));
    }

    private void anularCambioDeEmail(Usuario usuario) {
        usuario.setEmailNuevo(null);
        codigos.borrarDe(usuario.getId(), TipoCodigo.CAMBIAR_EMAIL);
    }

    private void controlarEmailLibre(String email) {
        if (usuarios.buscarPorEmail(email).isPresent()) {
            throw new DatoInvalidoException("Ya hay una cuenta con ese email.");
        }
    }

    private Token estrenarEmail(Usuario usuario) {
        controlarEmailLibre(usuario.getEmailNuevo()); // otro se pudo registrar con ese email mientras tanto
        usuario.setEmail(usuario.getEmailNuevo());
        usuario.setEmailNuevo(null);
        codigos.borrarDe(usuario.getId(), TipoCodigo.NUEVA_CLAVE); // los que fueron al email anterior
        return entrar(usuario);
    }

    /** Deja el email confirmado y crea su jugador de las tablas si no lo tiene. Devuelve la sesión. */
    Token confirmarYEntrar(Usuario usuario) {
        confirmarEmail(usuario);
        return entrar(usuario);
    }

    static String normalizarEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private void confirmarEmail(Usuario usuario) {
        if (!usuario.isEmailConfirmado()) {
            usuario.setEmailConfirmado(true);
            codigos.borrarDe(usuario.getId(), TipoCodigo.CONFIRMAR_EMAIL);
            codigos.borrarDe(usuario.getId(), TipoCodigo.TERMINAR_CUENTA);
        }
        if (usuario.getJugador() == null) {
            usuario.setJugador(jugadores.guardar(new Jugador(usuario.getNombre())));
        }
    }

    private Token entrar(Usuario usuario) {
        if (!usuario.puedeEntrar()) {
            throw new SinPermisoException("Tu usuario está desactivado. Pedile ayuda al admin.");
        }
        return tokens.emitir(usuario);
    }

    /** Busca el código y lo gasta (junto con los demás de ese tipo del usuario). */
    private Usuario usar(String codigo, TipoCodigo tipo) {
        Usuario usuario = buscarCodigo(codigo, tipo).getUsuario();
        codigos.borrarDe(usuario.getId(), tipo);
        return usuario;
    }

    private CodigoCuenta buscarCodigo(String codigo, TipoCodigo tipo) {
        Instant ahora = Instant.now();
        CodigoCuenta encontrado = codigo == null || codigo.isBlank() ? null
                : codigos.buscarPorHash(hash(codigo.trim()), tipo).orElse(null);
        if (encontrado == null || encontrado.vencido(ahora)) {
            throw new DatoInvalidoException(switch (tipo) {
                case CONFIRMAR_EMAIL -> "El link para confirmar no sirve: ya se usó, venció o pediste otro más nuevo. "
                        + "Si ya confirmaste, entrá con tu usuario; si no, pedí que te lo reenviemos.";
                case TERMINAR_CUENTA -> "El link para terminar tu cuenta no sirve: ya se usó, venció o te mandamos otro más nuevo. "
                        + "Si ya la terminaste, entrá; si no, usá \"Me olvidé la contraseña\" con tu email.";
                default -> "El link para cambiar la contraseña no sirve: ya se usó, venció o pediste otro más nuevo. "
                        + "Pedí uno nuevo.";
            });
        }
        return encontrado;
    }

    private void mandarCodigo(Usuario usuario, TipoCodigo tipo) {
        String codigo = nuevoCodigo(usuario, tipo);
        publicador.publishEvent(new MailPendiente(switch (tipo) {
            case CONFIRMAR_EMAIL -> correos.confirmacion(usuario, codigo);
            case NUEVA_CLAVE -> correos.nuevaClave(usuario, codigo);
            case CAMBIAR_EMAIL -> correos.cambioDeEmail(usuario, codigo);
            case TERMINAR_CUENTA -> throw new IllegalArgumentException("lleva a qué lo sumaron: ver mandarTerminar");
        }));
    }

    /** Guarda un código nuevo (anula el anterior de ese tipo) y lo devuelve. */
    private String nuevoCodigo(Usuario usuario, TipoCodigo tipo) {
        Instant ahora = Instant.now();
        codigos.borrarVencidos(ahora);
        codigos.borrarDe(usuario.getId(), tipo);
        byte[] bytes = new byte[BYTES_CODIGO];
        azar.nextBytes(bytes);
        String codigo = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        codigos.guardar(new CodigoCuenta(usuario, tipo, hash(codigo), ahora));
        return codigo;
    }

    private void limitarMails(String ip, String email) {
        if (!mailsPorIp.consumir(ip)) {
            throw new DemasiadosIntentosException("Pediste demasiados mails. Probá de nuevo en unos minutos.",
                    limites.mailsPorIp().ventana());
        }
        limitarMails(email);
    }

    static String hash(String codigo) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(codigo.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}

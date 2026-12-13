package com.lairen.torneo.service;

import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.google.DatosGoogle;
import com.lairen.torneo.google.GoogleProperties;
import com.lairen.torneo.google.PermisoRegistroGoogle;
import com.lairen.torneo.google.VerificadorGoogle;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.security.TokenService.Token;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Entrar con Google (S4). El front manda el token del botón de Google; si ya hay una cuenta con esa
 * cuenta de Google o con ese email, entra (y quedan unidas); si no, recibe un permiso temporal para
 * elegir nombre y usuario, y la cuenta se crea recién ahí.
 */
@Service
@RequiredArgsConstructor
public class GoogleService {

    private final GoogleProperties props;
    private final VerificadorGoogle verificador;
    private final PermisoRegistroGoogle permisos;
    private final UsuarioRepository usuarios;
    private final CuentaService cuentas;

    /**
     * Uno de los dos: la sesión, o el permiso para completar la cuenta nueva.
     *
     * @param nombreSugerido el nombre de la cuenta de Google, para precargar el formulario
     */
    public record Resultado(Token sesion, String permiso, String email, String nombreSugerido) {
    }

    @Transactional
    public Resultado entrar(String credencial) {
        if (!props.configurado()) {
            throw new ServicioNoDisponibleException("Entrar con Google todavía no está disponible.");
        }
        DatosGoogle google = verificador.verificar(credencial);
        if (!google.emailVerificado()) {
            throw new DatoInvalidoException("Google no tiene verificado tu email. Creá la cuenta con email y contraseña.");
        }
        Optional<Usuario> porGoogle = usuarios.buscarPorGoogleSub(google.sub());
        if (porGoogle.isPresent()) {
            return new Resultado(cuentas.confirmarYEntrar(porGoogle.get()), null, null, null);
        }
        Optional<Usuario> porEmail = usuarios.buscarPorEmail(google.email());
        if (porEmail.isPresent()) {
            return new Resultado(unir(porEmail.get(), google), null, null, null);
        }
        return new Resultado(null, permisos.emitir(google), google.email(), google.nombre());
    }

    /** Primera vez con Google: crea la cuenta (ya confirmada) con el nombre y el usuario elegidos. */
    @Transactional
    public Token completar(String permiso, String nombre, String username) {
        DatosGoogle google = permisos.leer(permiso);
        if (usuarios.buscarPorGoogleSub(google.sub()).isPresent() || usuarios.buscarPorEmail(google.email()).isPresent()) {
            throw new DatoInvalidoException("Ya tenés una cuenta con ese email. Volvé a tocar \"Entrar con Google\".");
        }
        String[] limpios = cuentas.validarNombreYUsuario(nombre, username);
        Usuario usuario = usuarios.guardar(Usuario.jugadorDeGoogle(limpios[1], limpios[0], google.email(), google.sub()));
        return cuentas.confirmarYEntrar(usuario);
    }

    /**
     * Une la cuenta de Google a la cuenta que ya tenía ese email (Google verificó que es suyo).
     * Si ese email nunca se había confirmado, la contraseña la pudo haber puesto cualquiera que lo
     * escribió al registrarse: se borra (y se cierran sus sesiones), así nadie más entra a la cuenta.
     */
    private Token unir(Usuario usuario, DatosGoogle google) {
        if (!usuario.esJugador()) {
            throw new SinPermisoException("Ese email es de un usuario del panel: entrá con tu usuario y contraseña.");
        }
        if (usuario.getGoogleSub() != null) {
            throw new DatoInvalidoException("Tu cuenta ya está unida a otra cuenta de Google. Entrá con esa.");
        }
        usuario.setGoogleSub(google.sub());
        if (!usuario.isEmailConfirmado()) {
            usuario.setPasswordHash(null);
            usuario.invalidarTokens();
        }
        return cuentas.confirmarYEntrar(usuario);
    }
}

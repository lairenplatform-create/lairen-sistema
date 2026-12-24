package com.lairen.torneo.security;

import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Al arrancar, crea las cuentas admin de la variable ADMINS (sus emails) y le saca el modo a las demás (RNF-05).
 * Es la única forma de ser admin: registrarse nunca alcanza. La cuenta nace sin contraseña y solo entra quien
 * abre ese email: la elige con "Me olvidé la contraseña". Si ya había una cuenta con ese email, se usa esa.
 * Si ADMINS no tiene ningún email no se toca nada: mejor no dejar el panel sin admins por un error de configuración.
 * Sacarle el modo no corta su sesión: desde su próximo pedido ya no entra al panel (SesionDelToken).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class InicializadorAdmins implements ApplicationRunner {

    private final SeguridadProperties props;
    private final UsuarioRepository usuarios;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Set<String> emails = props.admins().stream().filter(a -> a.contains("@"))
                .map(a -> a.toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
        if (emails.size() < props.admins().size()) {
            log.warn("ADMINS tiene valores que no son emails: se ignoran");
        }
        if (emails.isEmpty()) {
            log.warn("La variable ADMINS no tiene ningún email: no se cambia quién es admin");
            return;
        }
        emails.forEach(this::darModo);
        sacarModo(emails);
    }

    private void darModo(String email) {
        Usuario usuario = usuarios.buscarPorEmail(email)
                .orElseGet(() -> usuarios.guardar(Usuario.jugador(usernameLibre(), null, "Admin", email)));
        if (!usuario.isEmailConfirmado()) {
            usuario.setPasswordHash(null); // la pudo haber puesto cualquiera que escribió ese email al registrarse
        }
        if (!usuario.esAdmin()) {
            usuario.setAdmin(true);
            log.info("{} ahora tiene el modo admin", usuario.getUsername());
        }
    }

    private String usernameLibre() {
        return usuarios.buscarPorUsername("admin").isEmpty() ? "admin" : "admin-" + UUID.randomUUID().toString().substring(0, 8);
    }

    private void sacarModo(Set<String> emails) {
        usuarios.listarAdmins().stream()
                .filter(u -> u.getEmail() == null || !emails.contains(u.getEmail().toLowerCase(Locale.ROOT)))
                .forEach(u -> {
                    u.setAdmin(false);
                    log.info("{} ya no tiene el modo admin: no está en ADMINS", u.getUsername());
                });
    }
}

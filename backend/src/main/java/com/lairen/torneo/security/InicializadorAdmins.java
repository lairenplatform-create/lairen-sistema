package com.lairen.torneo.security;

import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Al arrancar, da el modo admin a las cuentas de la variable ADMINS y se lo saca a las demás (RNF-05).
 * El admin es una cuenta como cualquier otra (B1): se registra como jugador y además tiene este modo.
 * Si ADMINS está vacía no se toca nada: mejor no dejar el panel sin admins por un error de configuración.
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
        if (props.admins().isEmpty()) {
            log.warn("La variable ADMINS está vacía: no se cambia quién es admin");
            return;
        }
        Set<String> configurados = props.admins().stream()
                .map(a -> a.toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
        darModo(configurados);
        sacarModo(configurados);
    }

    private void darModo(Set<String> configurados) {
        List<Usuario> cuentas = usuarios.listarPorUsernames(configurados);
        Set<String> encontradas = cuentas.stream()
                .map(u -> u.getUsername().toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
        configurados.stream().filter(a -> !encontradas.contains(a))
                .forEach(a -> log.warn("ADMINS: no existe la cuenta {}; primero hay que registrarla", a));
        cuentas.stream().filter(u -> !u.esAdmin()).forEach(u -> {
            u.setAdmin(true);
            log.info("{} ahora tiene el modo admin", u.getUsername());
        });
    }

    private void sacarModo(Set<String> configurados) {
        usuarios.listarAdmins().stream()
                .filter(u -> !configurados.contains(u.getUsername().toLowerCase(Locale.ROOT)))
                .forEach(u -> {
                    u.setAdmin(false);
                    log.info("{} ya no tiene el modo admin: no está en ADMINS", u.getUsername());
                });
    }
}

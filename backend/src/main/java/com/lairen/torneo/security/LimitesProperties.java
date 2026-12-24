package com.lairen.torneo.security;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Límites contra la fuerza bruta y el abuso (prefijo "seguridad.limites" en application.yml).
 *
 * @param loginPorIp       intentos de login desde una misma IP
 * @param fallosPorUsuario logins fallidos contra un mismo usuario (desde cualquier IP)
 * @param loginGlobal      fusible: intentos de login en total, entre todos
 * @param apiPorIp         pedidos a /api/** sin sesión desde una misma IP
 * @param apiPorUsuario    pedidos a /api/** de una misma cuenta (con sesión)
 * @param mailsPorIp       mails de cuenta (registro, reenviar, olvidé la contraseña) pedidos desde una misma IP
 * @param mailsPorEmail    mails de cuenta mandados a un mismo email
 * @param vivoPorIp        las vidas en vivo sin sesión desde una misma IP: cada celular pregunta cada
 *                         10 a 30 segundos, y el wifi del lugar o los datos móviles pueden compartir la IP
 */
@ConfigurationProperties(prefix = "seguridad.limites")
public record LimitesProperties(Limite loginPorIp, Limite fallosPorUsuario, Limite loginGlobal, Limite apiPorIp,
                                Limite mailsPorIp, Limite mailsPorEmail, Limite vivoPorIp,
                                Limite apiPorUsuario) {

    /** A lo sumo {@code cantidad} cada {@code ventana}. */
    public record Limite(int cantidad, Duration ventana) {

        public LimitadorPorClave limitador() {
            return new LimitadorPorClave(cantidad, ventana);
        }
    }
}

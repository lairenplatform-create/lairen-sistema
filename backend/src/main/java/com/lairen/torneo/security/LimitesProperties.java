package com.lairen.torneo.security;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Límites contra la fuerza bruta y el abuso (prefijo "seguridad.limites" en application.yml).
 *
 * @param loginPorIp       intentos de login desde una misma IP
 * @param fallosPorUsuario logins fallidos contra un mismo usuario (desde cualquier IP)
 * @param loginGlobal      fusible: intentos de login en total, entre todos
 * @param apiPorIp         pedidos a /api/** desde una misma IP
 * @param mailsPorIp       mails de cuenta (registro, reenviar, olvidé la contraseña) pedidos desde una misma IP
 * @param mailsPorEmail    mails de cuenta mandados a un mismo email
 * @param vivoPorIp        pedidos de la mesa en vivo (vidas, reloj) desde una misma IP: cada celular
 *                         pregunta cada 3 segundos y el wifi de la tienda comparte la IP
 */
@ConfigurationProperties(prefix = "seguridad.limites")
public record LimitesProperties(Limite loginPorIp, Limite fallosPorUsuario, Limite loginGlobal, Limite apiPorIp,
                                Limite mailsPorIp, Limite mailsPorEmail, Limite vivoPorIp) {

    /** A lo sumo {@code cantidad} cada {@code ventana}. */
    public record Limite(int cantidad, Duration ventana) {

        public LimitadorPorClave limitador() {
            return new LimitadorPorClave(cantidad, ventana);
        }
    }
}

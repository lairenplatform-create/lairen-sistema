package com.lairen.torneo.security;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Límites contra la fuerza bruta y el abuso (prefijo "seguridad.limites" en application.yml).
 *
 * @param loginPorIp       intentos de login desde una misma IP
 * @param fallosPorUsuario contraseñas mal de un mismo usuario desde una misma IP
 * @param fallosPorUsuarioEnTotal lo mismo, sumando todas las IPs
 * @param loginGlobal      fusible: intentos de login en total, entre todos
 * @param apiPorIp         pedidos a /api/** sin sesión desde una misma IP
 * @param apiPorUsuario    pedidos a /api/** de una misma cuenta (con sesión)
 * @param perfiles         perfiles y buscador de jugadores, por cuenta o por IP: que nadie copie la lista de todos
 * @param mailsPorIp       mails de cuenta (registro, reenviar, olvidé la contraseña) pedidos desde una misma IP
 * @param mailsPorTienda   invitaciones y links para terminar la cuenta que hace mandar una tienda
 * @param mailsPorEmail    mails de cuenta mandados a un mismo email
 * @param vivoPorIp        las vidas en vivo sin sesión desde una misma IP: cada celular pregunta cada
 *                         10 a 30 segundos, y el wifi del lugar o los datos móviles pueden compartir la IP
 */
@ConfigurationProperties(prefix = "seguridad.limites")
public record LimitesProperties(Limite loginPorIp, Limite fallosPorUsuario, Limite fallosPorUsuarioEnTotal, Limite loginGlobal, Limite apiPorIp,
                                Limite mailsPorIp, Limite mailsPorEmail, Limite mailsPorTienda, Limite vivoPorIp,
                                Limite apiPorUsuario, Limite perfiles) {

    /** A lo sumo {@code cantidad} cada {@code ventana}. */
    public record Limite(int cantidad, Duration ventana) {

        public LimitadorPorClave limitador() {
            return new LimitadorPorClave(cantidad, ventana);
        }
    }
}

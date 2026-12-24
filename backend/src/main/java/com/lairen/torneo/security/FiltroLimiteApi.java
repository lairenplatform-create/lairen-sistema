package com.lairen.torneo.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpMethod;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Límite de pedidos a /api/** para que nadie sature el back pidiendo en loop.
 *
 * Con sesión (jugador, juez, tienda, admin) se cuenta por cuenta (api-por-usuario): en una tienda todos
 * comparten la IP del wifi, y así el juez y los jugadores no quedan cortados porque otros navegan mucho
 * cuando se publica una ronda. Sin sesión se cuenta por IP: api-por-ip, salvo las vidas en vivo, que
 * cada celular pide cada 10 a 30 segundos y tienen su propio límite (vivo-por-ip).
 *
 * Va después de leer el token (para saber de quién es) y después de CORS: así el 429 llega al front con
 * los headers de CORS y el front puede mostrar el mensaje (si no, lo vería como "sin conexión").
 */
class FiltroLimiteApi extends OncePerRequestFilter {

    /** Las vidas en vivo de un evento (pública, cada 10 a 30 segundos). */
    private static final java.util.regex.Pattern VIVO = java.util.regex.Pattern.compile("^/api/eventos/[0-9]+/vivo$");

    private final IpCliente ip;
    private final Limitador porUsuario;
    private final Limitador porIp;
    private final Limitador vivoPorIp;

    private record Limitador(LimitadorPorClave contador, long segundos) {
        Limitador(LimitesProperties.Limite limite) {
            this(limite.limitador(), Math.max(1, limite.ventana().toSeconds()));
        }
    }

    FiltroLimiteApi(IpCliente ip, LimitesProperties limites) {
        this.ip = ip;
        this.porUsuario = new Limitador(limites.apiPorUsuario());
        this.porIp = new Limitador(limites.apiPorIp());
        this.vivoPorIp = new Limitador(limites.vivoPorIp());
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/") || HttpMethod.OPTIONS.matches(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Long usuario = SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken jwt
                ? TokenService.usuarioId(jwt.getToken()) : null;
        Limitador limite;
        String clave;
        if (usuario != null) {
            limite = porUsuario;
            clave = "u" + usuario;
        } else {
            limite = VIVO.matcher(request.getRequestURI()).matches() ? vivoPorIp : porIp;
            clave = ip.de(request);
        }
        if (limite.contador().consumir(clave)) {
            chain.doFilter(request, response);
            return;
        }
        RespuestasSeguridad.demasiadosPedidos(request, response, limite.segundos());
    }
}

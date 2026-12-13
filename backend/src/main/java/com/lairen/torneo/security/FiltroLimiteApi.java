package com.lairen.torneo.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpMethod;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Límite de pedidos a /api/** por IP (seguridad.limites.api-por-ip), para que nadie sature el back
 * pidiendo tablas en loop. El límite es holgado: muchos jugadores mirando la fecha en vivo desde el
 * wifi de la tienda comparten la IP, y cada uno hace unos pocos pedidos por minuto.
 *
 * Va dentro de la cadena de Spring Security, después de CORS: así el 429 llega al front con los headers
 * de CORS y el front puede mostrar el mensaje (si no, lo vería como "sin conexión").
 */
class FiltroLimiteApi extends OncePerRequestFilter {

    /** La mesa en vivo y la vista de vidas: cada celular pregunta cada 3 segundos (límite aparte, más alto). */
    private static final java.util.regex.Pattern VIVO =
            java.util.regex.Pattern.compile("^/api/(fechas/[0-9]+/vivo|cuenta/mesa(/.*)?)$");

    private final LimitadorPorClave limitador;
    private final long segundos;
    private final LimitadorPorClave limitadorVivo;
    private final long segundosVivo;

    FiltroLimiteApi(LimitesProperties.Limite limite, LimitesProperties.Limite vivo) {
        this.limitador = limite.limitador();
        this.segundos = Math.max(1, limite.ventana().toSeconds());
        this.limitadorVivo = vivo.limitador();
        this.segundosVivo = Math.max(1, vivo.ventana().toSeconds());
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/") || HttpMethod.OPTIONS.matches(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        boolean vivo = VIVO.matcher(request.getRequestURI()).matches();
        if ((vivo ? limitadorVivo : limitador).consumir(IpCliente.de(request))) {
            chain.doFilter(request, response);
            return;
        }
        RespuestasSeguridad.demasiadosPedidos(request, response, vivo ? segundosVivo : segundos);
    }
}

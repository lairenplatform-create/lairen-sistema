package com.lairen.torneo.security;

import org.springframework.web.util.UriUtils;
import java.nio.charset.StandardCharsets;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpMethod;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.util.ContentCachingRequestWrapper;

/**
 * Límite de pedidos y de tamaño para que nadie sature el back pidiendo en loop o mandando cuerpos enormes.
 * Va para todas las direcciones: mirar si empieza con /api/ se saltea escribiendo una letra codificada (/%61pi/).
 *
 * Con sesión (jugador, juez, tienda, admin) se cuenta por cuenta (api-por-usuario): en una tienda todos
 * comparten la IP del wifi, y así el juez y los jugadores no quedan cortados porque otros navegan mucho
 * cuando se publica una ronda. Sin sesión se cuenta por IP: api-por-ip, salvo las vidas en vivo, que
 * cada celular pide cada 10 a 30 segundos y tienen su propio límite (vivo-por-ip). Los perfiles y el
 * buscador de jugadores tienen uno más bajo, con o sin sesión (perfiles).
 *
 * Va después de leer el token (para saber de quién es) y después de CORS: así el 429 llega al front con
 * los headers de CORS y el front puede mostrar el mensaje (si no, lo vería como "sin conexión").
 */
class FiltroLimiteApi extends OncePerRequestFilter {

    /** Las vidas en vivo de un evento (pública, cada 10 a 30 segundos). */
    private static final java.util.regex.Pattern VIVO = java.util.regex.Pattern.compile("^/api/eventos/[0-9]+/vivo$");

    /** Perfiles y buscador. Las fotos no: una tabla muestra muchas. */
    private static final java.util.regex.Pattern PERFILES = java.util.regex.Pattern.compile("^/api/jugadores(?!/[0-9]+/foto$)(/.*)?$");

    /** Lo más grande que manda la app es una imagen de 300 KB. */
    private static final int MAXIMO = 1024 * 1024;

    private final IpCliente ip;
    private final Limitador porUsuario;
    private final Limitador porIp;
    private final Limitador vivoPorIp;
    private final Limitador perfiles;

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
        this.perfiles = new Limitador(limites.perfiles());
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return HttpMethod.OPTIONS.matches(request.getMethod());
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
        // decodificada: con una letra codificada caería en el límite general, que es más alto
        if (PERFILES.matcher(UriUtils.decode(request.getRequestURI(), StandardCharsets.UTF_8)).matches()) {
            limite = perfiles;
        }
        if (limite.contador().consumir(clave)) {
            if (request.getContentLengthLong() > MAXIMO) {
                RespuestasSeguridad.demasiadoGrande(request, response);
                return;
            }
            // sin tamaño declarado se corta al leerlo
            chain.doFilter(request.getContentLengthLong() < 0 ? conTope(request) : request, response);
            return;
        }
        RespuestasSeguridad.demasiadosPedidos(request, response, limite.segundos());
    }

    private static HttpServletRequest conTope(HttpServletRequest request) {
        return new ContentCachingRequestWrapper(request, MAXIMO) {
            @Override
            protected void handleContentOverflow(int tope) {
                throw new MaxUploadSizeExceededException(tope);
            }
        };
    }
}

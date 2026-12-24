package com.lairen.torneo.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;

/**
 * Respuestas 401 y 403 de Spring Security con el mismo formato ProblemDetail que el resto de la API.
 * (Pasan antes de llegar a los controllers, así que no las ve el ManejadorErrores.)
 */
final class RespuestasSeguridad {

    private RespuestasSeguridad() {
    }

    /** 401: falta el token, o es inválido o está vencido. */
    static AuthenticationEntryPoint noAutenticado() {
        return (request, response, e) -> {
            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
            escribir(request, response, HttpStatus.UNAUTHORIZED, "No autorizado",
                    "Falta el token de admin o es inválido o está vencido. Hacé login de nuevo.");
        };
    }

    /** 403: el token es válido pero no alcanza para esta acción. */
    static AccessDeniedHandler sinPermiso() {
        return (request, response, e) -> escribir(request, response, HttpStatus.FORBIDDEN, "Sin permiso",
                "No tenés permiso para hacer esto.");
    }

    /** 429: la IP se pasó del límite de pedidos (FiltroLimiteApi). */
    static void demasiadosPedidos(HttpServletRequest request, HttpServletResponse response, long segundos)
            throws IOException {
        response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(segundos));
        escribir(request, response, HttpStatus.TOO_MANY_REQUESTS, "Demasiados pedidos",
                "Hiciste demasiados pedidos seguidos. Esperá un momento y probá de nuevo.");
    }

    /** 413: el cuerpo pasa el tope (FiltroLimiteApi). */
    static void demasiadoGrande(HttpServletRequest request, HttpServletResponse response) throws IOException {
        escribir(request, response, HttpStatus.CONTENT_TOO_LARGE, "Demasiado grande", "Lo que mandaste es demasiado grande: el máximo es 1 MB.");
    }

    private static void escribir(HttpServletRequest request, HttpServletResponse response, HttpStatus status,
                                 String titulo, String detalle) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        // título y detalle son textos fijos; de la URI se dejan solo caracteres seguros para el JSON
        String instancia = request.getRequestURI().replaceAll("[^A-Za-z0-9/_.~%-]", "");
        response.getWriter().write("""
                {"type":"about:blank","title":"%s","status":%d,"detail":"%s","instance":"%s"}"""
                .formatted(titulo, status.value(), detalle, instancia));
    }
}

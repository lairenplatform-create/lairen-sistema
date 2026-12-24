package com.lairen.torneo.controller;

import jakarta.servlet.http.HttpServletRequest;
import com.lairen.torneo.security.RespuestasSeguridad;
import com.lairen.torneo.service.CredencialesInvalidasException;
import com.lairen.torneo.service.DatoInvalidoException;
import com.lairen.torneo.service.DemasiadosIntentosException;
import com.lairen.torneo.service.NoEncontradoException;
import com.lairen.torneo.service.EmailSinConfirmarException;
import com.lairen.torneo.service.ServicioNoDisponibleException;
import com.lairen.torneo.service.SinPermisoException;
import com.lairen.torneo.google.TokenGoogleInvalidoException;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Traduce las excepciones a respuestas HTTP con formato ProblemDetail (RFC 9457):
 * {"type", "title", "status", "detail", "instance"}, Content-Type application/problem+json.
 *
 * Los errores propios de Spring MVC (JSON mal formado, método no permitido, etc.) los resuelve
 * ResponseEntityExceptionHandler con el mismo formato. Los 401/403 de Spring Security los arma
 * RespuestasSeguridad.
 */
@Slf4j
@RestControllerAdvice
public class ManejadorErrores extends ResponseEntityExceptionHandler {

    @ExceptionHandler(NoEncontradoException.class)
    ProblemDetail noEncontrado(NoEncontradoException e) {
        return problema(HttpStatus.NOT_FOUND, "No encontrado", e.getMessage());
    }

    @ExceptionHandler(DatoInvalidoException.class)
    ProblemDetail datoInvalido(DatoInvalidoException e) {
        return problema(HttpStatus.BAD_REQUEST, "Dato inválido", e.getMessage());
    }

    @ExceptionHandler(SinPermisoException.class)
    ProblemDetail sinPermiso(SinPermisoException e, HttpServletRequest request) {
        RespuestasSeguridad.anotarSinPermiso(request);
        return problema(HttpStatus.FORBIDDEN, "Sin permiso", e.getMessage());
    }

    /** El front ve el código y ofrece reenviar el mail de confirmación. */
    @ExceptionHandler(EmailSinConfirmarException.class)
    ProblemDetail emailSinConfirmar(EmailSinConfirmarException e) {
        ProblemDetail problema = problema(HttpStatus.FORBIDDEN, "Email sin confirmar", e.getMessage());
        problema.setProperty("codigo", "EMAIL_SIN_CONFIRMAR");
        problema.setProperty("email", e.getEmail());
        return problema;
    }

    @ExceptionHandler(TokenGoogleInvalidoException.class)
    ProblemDetail tokenGoogle(TokenGoogleInvalidoException e) {
        return problema(HttpStatus.UNAUTHORIZED, "No autorizado", e.getMessage());
    }

    @ExceptionHandler(ServicioNoDisponibleException.class)
    ProblemDetail noDisponible(ServicioNoDisponibleException e) {
        return problema(HttpStatus.SERVICE_UNAVAILABLE, "No disponible", e.getMessage());
    }

    @ExceptionHandler(CredencialesInvalidasException.class)
    ProblemDetail credenciales(CredencialesInvalidasException e) {
        return problema(HttpStatus.UNAUTHORIZED, "No autorizado", e.getMessage());
    }

    @ExceptionHandler(DemasiadosIntentosException.class)
    ResponseEntity<ProblemDetail> demasiadosIntentos(DemasiadosIntentosException e) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(e.getSegundos()))
                .body(problema(HttpStatus.TOO_MANY_REQUESTS, "Demasiados intentos", e.getMessage()));
    }

    /** Dos pedidos chocaron (por ejemplo, el mismo evento cargado dos veces al mismo tiempo). */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail conflicto(DataIntegrityViolationException e) {
        log.warn("Conflicto de datos: {}", e.getMostSpecificCause().getMessage());
        return problema(HttpStatus.CONFLICT, "Conflicto",
                "Lo que se quiso guardar choca con datos existentes. Recargá y probá de nuevo.");
    }

    /** Cualquier otra cosa: 500 sin detalles internos (el detalle queda en el log). */
    @ExceptionHandler(Exception.class)
    ProblemDetail inesperado(Exception e) {
        log.error("Error inesperado", e);
        return problema(HttpStatus.INTERNAL_SERVER_ERROR, "Error interno", "Ocurrió un error inesperado.");
    }

    /** Una ruta que no existe: sin nombrar recursos internos ("No static resource ..."). */
    @Override
    protected ResponseEntity<Object> handleNoResourceFoundException(NoResourceFoundException e, HttpHeaders headers,
                                                                    HttpStatusCode status, WebRequest request) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(problema(HttpStatus.NOT_FOUND, "No encontrado", "No existe ese recurso."));
    }

    /** Validación de @Valid: agrega "errores" con el mensaje de cada campo. */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException e,
                                                                  HttpHeaders headers, HttpStatusCode status,
                                                                  WebRequest request) {
        Map<String, String> errores = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors()
                .forEach(f -> errores.putIfAbsent(f.getField(), f.getDefaultMessage()));
        ProblemDetail problema = problema(HttpStatus.BAD_REQUEST, "Dato inválido", "Hay campos con errores");
        problema.setProperty("errores", errores);
        return ResponseEntity.badRequest().body(problema);
    }

    static ProblemDetail problema(HttpStatus status, String titulo, String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(status, detalle);
        problema.setTitle(titulo);
        return problema;
    }
}

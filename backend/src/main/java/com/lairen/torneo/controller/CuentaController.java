package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.CambioClaveRequest;
import com.lairen.torneo.dto.CodigoRequest;
import com.lairen.torneo.dto.CuentaResponse;
import com.lairen.torneo.dto.EmailRequest;
import com.lairen.torneo.dto.LoginResponse;
import com.lairen.torneo.dto.NuevaClaveRequest;
import com.lairen.torneo.dto.RegistroRequest;
import com.lairen.torneo.dto.RegistroResponse;
import com.lairen.torneo.security.IpCliente;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.CuentaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Cuentas de jugador (S3). El login es el mismo de todos: POST /api/auth/login. */
@Tag(name = "Cuenta de jugador")
@RestController
@RequestMapping("/api/cuenta")
@RequiredArgsConstructor
public class CuentaController {

    private final CuentaService cuentas;
    private final IpCliente ip;

    @Operation(summary = "Crear una cuenta",
            description = "Queda sin confirmar: le llega un mail con un link (vence en 24 h). No puede entrar hasta confirmarla.")
    @PostMapping("/registro")
    public ResponseEntity<RegistroResponse> registrar(@Valid @RequestBody RegistroRequest pedido, HttpServletRequest request) {
        String email = cuentas.registrar(pedido.nombre(), pedido.username(), pedido.email(), pedido.password(),
                ip.de(request));
        return ResponseEntity.status(HttpStatus.CREATED).body(new RegistroResponse(email));
    }

    @Operation(summary = "Confirmar el email con el código del link",
            description = "Crea su jugador de las tablas y devuelve la sesión (queda logueado).")
    @PostMapping("/confirmar")
    public LoginResponse confirmar(@Valid @RequestBody CodigoRequest pedido) {
        return LoginResponse.de(cuentas.confirmar(pedido.codigo()));
    }

    @Operation(summary = "Reenviar el mail de confirmación",
            description = "Responde 202 siempre, tenga o no cuenta ese email.")
    @PostMapping("/reenviar-confirmacion")
    public ResponseEntity<Void> reenviar(@Valid @RequestBody EmailRequest pedido, HttpServletRequest request) {
        cuentas.reenviarConfirmacion(pedido.email(), ip.de(request));
        return ResponseEntity.accepted().build();
    }

    @Operation(summary = "Olvidé mi contraseña",
            description = "Si el email es de un jugador, le manda un link para elegir otra (vence en 1 h). "
                    + "Responde 202 siempre, tenga o no cuenta ese email.")
    @PostMapping("/olvide-clave")
    public ResponseEntity<Void> olvide(@Valid @RequestBody EmailRequest pedido, HttpServletRequest request) {
        cuentas.olvideClave(pedido.email(), ip.de(request));
        return ResponseEntity.accepted().build();
    }

    @Operation(summary = "Elegir una contraseña nueva con el código del link",
            description = "Cierra las otras sesiones y devuelve una nueva (queda logueado).")
    @PostMapping("/nueva-clave")
    public LoginResponse nuevaClave(@Valid @RequestBody NuevaClaveRequest pedido) {
        return LoginResponse.de(cuentas.nuevaClave(pedido.codigo(), pedido.password()));
    }

    @Operation(summary = "Mi cuenta")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @GetMapping
    public CuentaResponse cuenta(@AuthenticationPrincipal Jwt token) {
        return CuentaResponse.de(cuentas.cuenta(usuarioId(token)));
    }

    @Operation(summary = "Cambiar mi contraseña",
            description = "Con la actual. Cierra las otras sesiones y devuelve una nueva.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/clave")
    public LoginResponse cambiarClave(@AuthenticationPrincipal Jwt token, @Valid @RequestBody CambioClaveRequest pedido) {
        return LoginResponse.de(cuentas.cambiarClave(usuarioId(token), pedido.actual(), pedido.nueva()));
    }

    private static Long usuarioId(Jwt token) {
        Object uid = token == null ? null : token.getClaim(TokenService.CLAIM_USUARIO_ID);
        return uid instanceof Number n ? n.longValue() : null;
    }
}

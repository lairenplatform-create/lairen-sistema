package com.lairen.torneo.controller;

import com.lairen.torneo.dto.LoginRequest;
import com.lairen.torneo.dto.LoginResponse;
import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.security.IpCliente;
import com.lairen.torneo.security.TokenService.Token;
import com.lairen.torneo.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Autenticación")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService auth;

    @Operation(summary = "Login (admin, tienda, juez o jugador)",
            description = "Con el nombre de usuario o el email. Devuelve un JWT y el rol: un admin usa /api/admin/**; "
                    + "una tienda o su juez, /api/tienda/**; un jugador, /api/cuenta/**. "
                    + "401 si el usuario o la contraseña son incorrectos; 403 si está desactivado, si es un juez que "
                    + "no es el activo o si es un jugador sin el email confirmado (codigo EMAIL_SIN_CONFIRMAR); "
                    + "429 si hubo demasiados intentos (desde esa IP o contra ese usuario).")
    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest pedido, HttpServletRequest request) {
        Token token = auth.login(pedido.username(), pedido.password(), IpCliente.de(request));
        return LoginResponse.de(token);
    }

    @Operation(summary = "Cerrar la sesión (Salir)",
            description = "Anula este token: deja de valer en el momento, aunque no haya vencido. "
                    + "Las otras sesiones del mismo usuario siguen abiertas.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal Jwt token) {
        auth.logout(token.getId(), token.getExpiresAt());
        return ResponseEntity.noContent().build();
    }
}

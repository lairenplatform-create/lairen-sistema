package com.lairen.torneo.controller;

import com.lairen.torneo.dto.CompletarGoogleRequest;
import com.lairen.torneo.dto.GoogleRequest;
import com.lairen.torneo.dto.GoogleResponse;
import com.lairen.torneo.dto.LoginRequest;
import com.lairen.torneo.dto.LoginResponse;
import com.lairen.torneo.dto.SesionResponse;
import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.security.IpCliente;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.security.TokenService.Token;
import com.lairen.torneo.service.AuthService;
import com.lairen.torneo.service.GoogleService;
import org.springframework.http.HttpStatus;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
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
    private final GoogleService google;
    private final IpCliente ip;

    @Operation(summary = "Login (admin, tienda, juez o jugador)",
            description = "Con el nombre de usuario o el email. Devuelve un JWT y el rol: un admin usa /api/admin/**; "
                    + "una tienda o su juez, /api/tienda/**; un jugador, /api/cuenta/**. "
                    + "401 si el usuario o la contraseña son incorrectos; 403 si está desactivado, si es un juez que "
                    + "no es el activo o si es un jugador sin el email confirmado (codigo EMAIL_SIN_CONFIRMAR); "
                    + "429 si hubo demasiados intentos (desde esa IP o contra ese usuario).")
    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest pedido, HttpServletRequest request) {
        Token token = auth.login(pedido.username(), pedido.password(), ip.de(request));
        return LoginResponse.de(token);
    }

    @Operation(summary = "Entrar con Google",
            description = "Con el ID token del botón de Google. Si ya hay cuenta con esa cuenta de Google o con ese "
                    + "email, devuelve la sesión (y quedan unidas). Si no, devuelve un permiso de 15 minutos para "
                    + "/api/auth/google/completar. 401 si el token no es válido; 503 si Google no está configurado.")
    @PostMapping("/google")
    public GoogleResponse google(@Valid @RequestBody GoogleRequest pedido) {
        return GoogleResponse.de(google.entrar(pedido.credencial()));
    }

    @Operation(summary = "Primera vez con Google: elegir nombre y usuario",
            description = "Crea la cuenta (ya confirmada) y devuelve la sesión.")
    @PostMapping("/google/completar")
    public ResponseEntity<LoginResponse> completarGoogle(@Valid @RequestBody CompletarGoogleRequest pedido) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(LoginResponse.de(google.completar(pedido.permiso(), pedido.nombre(), pedido.username())));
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

    @Operation(summary = "Mi sesión y mis modos",
            description = "Quién está logueado y sus modos de ahora (jugador, tiendas con su rol, admin). "
                    + "Sirve para actualizarlos sin volver a entrar, por ejemplo después de sumarse a un equipo.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @GetMapping("/sesion")
    public SesionResponse sesion(@AuthenticationPrincipal Jwt token) {
        return auth.sesion(TokenService.usuarioId(token));
    }
}

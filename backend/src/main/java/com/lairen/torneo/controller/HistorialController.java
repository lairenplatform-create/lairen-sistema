package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.HistorialSinCuenta;
import com.lairen.torneo.dto.PedidoHistorialResponse;
import com.lairen.torneo.dto.PedirHistorialRequest;
import com.lairen.torneo.dto.RechazoRequest;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.HistorialService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Sumar a la cuenta lo que se jugó sin cuenta: lo pide la persona y lo resuelve el admin. */
@Tag(name = "Historiales")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequiredArgsConstructor
public class HistorialController {

    private final HistorialService historiales;

    @Operation(summary = "Buscar jugadores sin cuenta", description = "Los que anotó una tienda y ya jugaron algo.")
    @GetMapping("/api/cuenta/historial/buscar")
    public List<HistorialSinCuenta> buscar(@RequestParam String q) {
        return historiales.buscar(q);
    }

    @Operation(summary = "Mi pedido para sumar un historial", description = "204 si no hay ninguno esperando.")
    @GetMapping("/api/cuenta/historial")
    public ResponseEntity<HistorialSinCuenta> miPedido(@AuthenticationPrincipal Jwt usuario) {
        return historiales.miPedido(TokenService.usuarioId(usuario)).map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @Operation(summary = "Pedir que sumen un historial a mi cuenta")
    @PostMapping("/api/cuenta/historial")
    public HistorialSinCuenta pedir(@AuthenticationPrincipal Jwt usuario, @Valid @RequestBody PedirHistorialRequest pedido) {
        return historiales.pedir(TokenService.usuarioId(usuario), pedido.jugadorId());
    }

    @Operation(summary = "Cancelar mi pedido")
    @DeleteMapping("/api/cuenta/historial")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelar(@AuthenticationPrincipal Jwt usuario) {
        historiales.cancelar(TokenService.usuarioId(usuario));
    }

    @Operation(summary = "Historiales para sumar", description = "Los que esperan, el más viejo primero.")
    @GetMapping("/api/admin/historiales")
    public List<PedidoHistorialResponse> pendientes() {
        return historiales.pendientes();
    }

    @Operation(summary = "Sumar un historial", description = "400 si los dos jugaron el mismo evento.")
    @PostMapping("/api/admin/historiales/{id}/aprobar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void aprobar(@PathVariable long id) {
        historiales.aprobar(id);
    }

    @Operation(summary = "Rechazar un historial", description = "Con un motivo, que le llega por mail; lo puede pedir de nuevo.")
    @PostMapping("/api/admin/historiales/{id}/rechazar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void rechazar(@PathVariable long id, @Valid @RequestBody RechazoRequest rechazo) {
        historiales.rechazar(id, rechazo.motivo());
    }
}

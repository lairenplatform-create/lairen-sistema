package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.PedidoTiendaRequest;
import com.lairen.torneo.dto.PedidoTiendaResponse;
import com.lairen.torneo.dto.RechazoRequest;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.PedidoTiendaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Tiendas que se registran solas (B3): quien tiene cuenta pide su tienda desde Mi cuenta, y el admin la aprueba
 * o la rechaza con un motivo.
 */
@Tag(name = "Pedidos de tienda")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequiredArgsConstructor
public class PedidoTiendaController {

    private final PedidoTiendaService pedidos;

    @Operation(summary = "Mi pedido de tienda", description = "El abierto, o el último aprobado; 204 si nunca pidió.")
    @GetMapping("/api/cuenta/tienda")
    public ResponseEntity<PedidoTiendaResponse> miPedido(@AuthenticationPrincipal Jwt usuario) {
        return pedidos.miPedido(TokenService.usuarioId(usuario))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @Operation(summary = "Pedir una tienda", description = "Le llega un mail a los admins para que la revisen.")
    @PostMapping("/api/cuenta/tienda")
    public ResponseEntity<PedidoTiendaResponse> pedir(@AuthenticationPrincipal Jwt usuario,
                                                      @Valid @RequestBody PedidoTiendaRequest datos) {
        return ResponseEntity.created(URI.create("/api/cuenta/tienda"))
                .body(pedidos.pedir(TokenService.usuarioId(usuario), datos));
    }

    @Operation(summary = "Corregir mi pedido", description = "Mientras espera o después de un rechazo: vuelve a esperar.")
    @PutMapping("/api/cuenta/tienda")
    public PedidoTiendaResponse corregir(@AuthenticationPrincipal Jwt usuario,
                                         @Valid @RequestBody PedidoTiendaRequest datos) {
        return pedidos.corregir(TokenService.usuarioId(usuario), datos);
    }

    @Operation(summary = "Cancelar mi pedido")
    @DeleteMapping("/api/cuenta/tienda")
    public ResponseEntity<Void> cancelar(@AuthenticationPrincipal Jwt usuario) {
        pedidos.cancelar(TokenService.usuarioId(usuario));
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Pedidos de tienda sin aprobar", description = "Primero los que esperan; después los rechazados.")
    @GetMapping("/api/admin/pedidos-tienda")
    public List<PedidoTiendaResponse> abiertos() {
        return pedidos.abiertos();
    }

    @Operation(summary = "Aprobar una tienda",
            description = "Crea la tienda (fuera del torneo Entretienda) y deja a quien la pidió de dueño.")
    @PostMapping("/api/admin/pedidos-tienda/{id}/aprobar")
    public PedidoTiendaResponse aprobar(@PathVariable long id) {
        return pedidos.aprobar(id);
    }

    @Operation(summary = "Rechazar un pedido", description = "Con un motivo, que le llega por mail; lo puede corregir.")
    @PostMapping("/api/admin/pedidos-tienda/{id}/rechazar")
    public PedidoTiendaResponse rechazar(@PathVariable long id, @Valid @RequestBody RechazoRequest rechazo) {
        return pedidos.rechazar(id, rechazo.motivo());
    }

    @Operation(summary = "Todas las tiendas", description = "Las del torneo y las que se registraron solas.")
    @GetMapping("/api/admin/tiendas")
    public List<TiendaResponse> tiendas() {
        return pedidos.todasLasTiendas();
    }

    @Operation(summary = "Pausar una tienda", description = "Su equipo pierde el modo tienda hasta que se reactive. "
            + "Las del torneo Entretienda no se pausan.")
    @PostMapping("/api/admin/tiendas/{id}/pausar")
    public TiendaResponse pausar(@PathVariable long id) {
        return pedidos.pausar(id, true);
    }

    @Operation(summary = "Reactivar una tienda pausada")
    @PostMapping("/api/admin/tiendas/{id}/reactivar")
    public TiendaResponse reactivar(@PathVariable long id) {
        return pedidos.pausar(id, false);
    }
}

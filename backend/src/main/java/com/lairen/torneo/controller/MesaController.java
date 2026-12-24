package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.CambioRequest;
import com.lairen.torneo.dto.MesaResponse;
import com.lairen.torneo.dto.ReporteRequest;
import com.lairen.torneo.dto.publico.VivoResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.EventosGuardados;
import com.lairen.torneo.service.MesaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** S7: la mesa del jugador en el evento en curso (vidas, games, reportar, drop) y las vidas en vivo. */
@Tag(name = "Mi mesa")
@RestController
@RequiredArgsConstructor
public class MesaController {

    private final MesaService mesas;
    private final EventosGuardados guardados;

    @Operation(summary = "Mi mesa", description = "La mesa actual del jugador (o la última que jugó) en el evento en curso. 204 si no juega ninguna.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @GetMapping("/api/cuenta/mesa")
    public ResponseEntity<MesaResponse> miMesa(@AuthenticationPrincipal Jwt usuario) {
        return mesas.miMesa(TokenService.usuarioId(usuario))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @Operation(summary = "Sumar o restar vidas", description = "Al llegar a 0, el game es para el rival y las vidas vuelven a 20.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/api/cuenta/mesa/vidas")
    public MesaResponse vidas(@Valid @RequestBody CambioRequest pedido, @AuthenticationPrincipal Jwt usuario) {
        return mesas.vidas(TokenService.usuarioId(usuario), pedido.jugadorId(), pedido.cambio());
    }

    @Operation(summary = "Corregir los games a mano")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/api/cuenta/mesa/games")
    public MesaResponse games(@Valid @RequestBody CambioRequest pedido, @AuthenticationPrincipal Jwt usuario) {
        return mesas.games(TokenService.usuarioId(usuario), pedido.jugadorId(), pedido.cambio());
    }

    @Operation(summary = "Contar turnos del tiempo adicional", description = "De 0 a 6.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/api/cuenta/mesa/turno")
    public MesaResponse turno(@Valid @RequestBody CambioRequest pedido, @AuthenticationPrincipal Jwt usuario) {
        return mesas.turno(TokenService.usuarioId(usuario), pedido.cambio());
    }

    @Operation(summary = "Reportar el resultado", description = "Vale el primero que reporta; si hay un error, lo corrige el juez.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/api/cuenta/mesa/reporte")
    public MesaResponse reportar(@Valid @RequestBody ReporteRequest pedido, @AuthenticationPrincipal Jwt usuario) {
        return cambio(mesas.reportar(TokenService.usuarioId(usuario), pedido.gamesMios(), pedido.gamesRival()));
    }

    @Operation(summary = "Dejar el torneo (drop)", description = "Con la mesa ya reportada. Sigue en el standing con lo que jugó.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/api/cuenta/mesa/drop")
    public MesaResponse drop(@AuthenticationPrincipal Jwt usuario) {
        return cambio(mesas.drop(TokenService.usuarioId(usuario)));
    }

    @Tag(name = "Eventos")
    @Operation(summary = "Vidas en vivo", description = "La ronda en juego: vidas y games de cada mesa y el reloj. Pensado para preguntar cada 10 segundos.")
    @GetMapping("/api/eventos/{id}/vivo")
    public VivoResponse vivo(@PathVariable long id) {
        return guardados.vivo(id);
    }

    /** Cambió el evento: los demás lo ven en su próximo pedido. */
    private MesaResponse cambio(MesaResponse mesa) {
        guardados.borrar(mesa.eventoId());
        return mesa;
    }
}

package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.CantidadRondasRequest;
import com.lairen.torneo.dto.DropRequest;
import com.lairen.torneo.dto.IntercambioRequest;
import com.lairen.torneo.dto.RondasResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.RondaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** S6: rondas de una fecha en curso (suizo, top cut, drops y terminar). Tienda o su juez activo. */
@Tag(name = "Panel de tienda: rondas")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/tienda/fechas/{id}")
@RequiredArgsConstructor
public class RondaController {

    private final RondaService rondas;

    @Operation(summary = "Rondas, borrador, standing y qué sigue")
    @GetMapping("/rondas")
    public RondasResponse ver(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return rondas.ver(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Armar la ronda que sigue", description = "Queda en borrador hasta publicarla.")
    @PostMapping("/rondas/generar")
    public RondasResponse generar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return rondas.generar(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Intercambiar dos jugadores del borrador")
    @PostMapping("/rondas/borrador/intercambio")
    public RondasResponse intercambiar(@PathVariable long id, @Valid @RequestBody IntercambioRequest pedido,
                                       @AuthenticationPrincipal Jwt usuario) {
        return rondas.intercambiar(TokenService.usuarioId(usuario), id, pedido.jugadorA(), pedido.jugadorB());
    }

    @Operation(summary = "Descartar el borrador", description = "Para volver a armar la ronda.")
    @DeleteMapping("/rondas/borrador")
    public RondasResponse descartar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return rondas.descartar(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Publicar el borrador", description = "Pasa a partidos y la ven todos.")
    @PostMapping("/rondas/publicar")
    public RondasResponse publicar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return rondas.publicar(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Cuántas rondas suizas", description = "Antes de empezar el top cut.")
    @PutMapping("/rondas/cantidad")
    public RondasResponse cantidad(@PathVariable long id, @Valid @RequestBody CantidadRondasRequest pedido,
                                   @AuthenticationPrincipal Jwt usuario) {
        return rondas.cantidad(TokenService.usuarioId(usuario), id, pedido.rondas());
    }

    @Operation(summary = "Drop", description = "El jugador deja de jugar (o vuelve); sigue en el standing.")
    @PutMapping("/inscripciones/{inscripcionId}/drop")
    public RondasResponse drop(@PathVariable long id, @PathVariable long inscripcionId, @Valid @RequestBody DropRequest pedido,
                               @AuthenticationPrincipal Jwt usuario) {
        return rondas.drop(TokenService.usuarioId(usuario), id, inscripcionId, pedido.drop());
    }

    @Operation(summary = "Terminar la fecha", description = "Queda terminada y definitiva; suma en las tablas.")
    @PostMapping("/terminar")
    public RondasResponse terminar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return rondas.terminar(TokenService.usuarioId(usuario), id);
    }
}

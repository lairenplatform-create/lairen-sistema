package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.CantidadRondasRequest;
import com.lairen.torneo.dto.DropRequest;
import com.lairen.torneo.dto.SancionRequest;
import com.lairen.torneo.dto.IntercambioRequest;
import com.lairen.torneo.dto.ResultadoJuezRequest;
import com.lairen.torneo.dto.RondasResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.RondaService;
import com.lairen.torneo.service.SancionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** S6: rondas de un evento en curso (suizo, top cut, drops y terminar). Tienda o su juez activo. */
@Tag(name = "Panel de tienda: rondas")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/tienda/eventos/{id}")
@RequiredArgsConstructor
public class RondaController {

    private final RondaService rondas;
    private final SancionService sanciones;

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

    @Operation(summary = "Largar el tiempo de la ronda", description = "35 minutos de partida y después el tiempo adicional (10 minutos o 6 turnos).")
    @PostMapping("/rondas/reloj")
    public RondasResponse largarReloj(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return rondas.largarReloj(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Pausar el tiempo de la ronda")
    @PostMapping("/rondas/reloj/pausa")
    public RondasResponse pausar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return rondas.pausarReloj(TokenService.usuarioId(usuario), id, true);
    }

    @Operation(summary = "Seguir con el tiempo pausado", description = "Sigue desde donde estaba.")
    @DeleteMapping("/rondas/reloj/pausa")
    public RondasResponse seguir(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return rondas.pausarReloj(TokenService.usuarioId(usuario), id, false);
    }

    @Operation(summary = "No empezar todavía", description = "Descarta las mesas de la ronda 1 sin publicar y vuelve a la lista de anotados.")
    @DeleteMapping("/empezar")
    public ResponseEntity<Void> noEmpezar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        rondas.noEmpezar(TokenService.usuarioId(usuario), id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Cargar o corregir el resultado de una mesa")
    @PutMapping("/partidos/{partidoId}/resultado")
    public RondasResponse resultado(@PathVariable long id, @PathVariable long partidoId,
                                    @Valid @RequestBody ResultadoJuezRequest pedido, @AuthenticationPrincipal Jwt usuario) {
        return rondas.resultado(TokenService.usuarioId(usuario), id, partidoId, pedido.gamesA(), pedido.gamesB());
    }

    @Operation(summary = "Borrar el resultado de una mesa", description = "La mesa vuelve a estar en juego.")
    @DeleteMapping("/partidos/{partidoId}/resultado")
    public RondasResponse borrarResultado(@PathVariable long id, @PathVariable long partidoId, @AuthenticationPrincipal Jwt usuario) {
        return rondas.resultado(TokenService.usuarioId(usuario), id, partidoId, null, null);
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

    @Operation(summary = "Sancionar (B13)",
            description = "Advertencia, pierde la partida (el rival gana su mesa de la ronda en juego) o descalificación "
                    + "(además, drop y sin premios). Con motivo.")
    @PostMapping("/sanciones")
    public RondasResponse sancionar(@PathVariable long id, @Valid @RequestBody SancionRequest pedido, @AuthenticationPrincipal Jwt usuario) {
        return sanciones.sancionar(TokenService.usuarioId(usuario), id, pedido);
    }

    @Operation(summary = "Sacar una sanción (B13)", description = "La mesa vuelve a como estaba, mientras su ronda sea la última.")
    @DeleteMapping("/sanciones/{sancionId}")
    public RondasResponse sacarSancion(@PathVariable long id, @PathVariable long sancionId, @AuthenticationPrincipal Jwt usuario) {
        return sanciones.sacar(TokenService.usuarioId(usuario), id, sancionId);
    }

    @Operation(summary = "Terminar el evento", description = "Queda terminado y definitivo; suma en las tablas. Con sinCorte, termina con el suizo en lugar de jugar el corte.")
    @PostMapping("/terminar")
    public RondasResponse terminar(@PathVariable long id, @RequestParam(defaultValue = "false") boolean sinCorte,
                                   @AuthenticationPrincipal Jwt usuario) {
        return rondas.terminar(TokenService.usuarioId(usuario), id, sinCorte);
    }
}

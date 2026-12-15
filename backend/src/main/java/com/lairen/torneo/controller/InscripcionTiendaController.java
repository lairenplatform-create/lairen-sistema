package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.AgregarJugadorRequest;
import com.lairen.torneo.dto.CrearFechaRequest;
import com.lairen.torneo.dto.EditarFechaRequest;
import com.lairen.torneo.dto.FechaResponse;
import com.lairen.torneo.dto.InscripcionesTiendaResponse;
import com.lairen.torneo.dto.PresenteRequest;
import com.lairen.torneo.dto.SemanaTiendaResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.InscripcionService;
import com.lairen.torneo.service.PanelTiendaService;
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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** S5: la tienda (o su juez activo) crea su fecha y maneja la lista de anotados. */
@Tag(name = "Panel de tienda: fechas e inscripción")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/tienda")
@RequiredArgsConstructor
public class InscripcionTiendaController {

    private final InscripcionService inscripcion;

    @Operation(summary = "Semanas del torneo", description = "Las que creó el admin, con la fecha de la tienda en cada una.")
    @GetMapping("/semanas")
    public List<SemanaTiendaResponse> semanas(@AuthenticationPrincipal Jwt usuario, @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        return inscripcion.semanas(id(usuario), tienda);
    }

    @Operation(summary = "Crear la fecha", description = "Semana (de las del admin), día y hora de Argentina y cupo.")
    @PostMapping("/fechas")
    public ResponseEntity<FechaResponse> crear(@Valid @RequestBody CrearFechaRequest pedido, @AuthenticationPrincipal Jwt usuario,
                                               @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        FechaResponse fecha = inscripcion.crear(id(usuario), tienda, pedido);
        return ResponseEntity.created(URI.create("/api/tienda/fechas/" + fecha.id())).body(fecha);
    }

    @Operation(summary = "Cambiar día, hora o cupo", description = "Solo antes de empezar. Si sube el cupo, sube gente de la espera.")
    @PatchMapping("/fechas/{id}")
    public FechaResponse editar(@PathVariable long id, @Valid @RequestBody EditarFechaRequest pedido,
                                @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.editar(id(usuario), id, pedido);
    }

    @Operation(summary = "Empezar la fecha", description = "Cierra la inscripción; juegan solo los presentes (mínimo 2).")
    @PostMapping("/fechas/{id}/empezar")
    public FechaResponse empezar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.empezar(id(usuario), id);
    }

    @Operation(summary = "Lista de la fecha", description = "Anotados (con presentes) y lista de espera.")
    @GetMapping("/fechas/{id}/inscripciones")
    public InscripcionesTiendaResponse lista(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.lista(id(usuario), id);
    }

    @Operation(summary = "Anotar a alguien", description = "Un jugador que ya existe (jugadorId) o uno nuevo (nombre).")
    @PostMapping("/fechas/{id}/inscripciones")
    public InscripcionesTiendaResponse agregar(@PathVariable long id, @Valid @RequestBody AgregarJugadorRequest pedido,
                                               @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.agregar(id(usuario), id, pedido);
    }

    @Operation(summary = "Sacar de la lista", description = "Si tenía lugar, sube el primero de la espera.")
    @DeleteMapping("/fechas/{id}/inscripciones/{inscripcionId}")
    public InscripcionesTiendaResponse sacar(@PathVariable long id, @PathVariable long inscripcionId,
                                             @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.sacar(id(usuario), id, inscripcionId);
    }

    @Operation(summary = "Marcar presente o ausente")
    @PutMapping("/fechas/{id}/inscripciones/{inscripcionId}/presente")
    public InscripcionesTiendaResponse presente(@PathVariable long id, @PathVariable long inscripcionId,
                                                @Valid @RequestBody PresenteRequest pedido,
                                                @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.presente(id(usuario), id, inscripcionId, pedido.presente());
    }

    @Operation(summary = "Todos presentes", description = "Marca a todos los que tienen lugar.")
    @PostMapping("/fechas/{id}/presentes")
    public InscripcionesTiendaResponse todosPresentes(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.todosPresentes(id(usuario), id);
    }

    private static Long id(Jwt usuario) {
        return TokenService.usuarioId(usuario);
    }
}

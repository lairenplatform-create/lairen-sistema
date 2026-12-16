package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.AgregarJugadorRequest;
import com.lairen.torneo.dto.CrearEventoRequest;
import com.lairen.torneo.dto.CrearTorneoRequest;
import com.lairen.torneo.dto.EditarEventoRequest;
import com.lairen.torneo.dto.EventoResponse;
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

/** S5: la tienda (o su juez activo) crea su evento y maneja la lista de anotados. */
@Tag(name = "Panel de tienda: eventos e inscripción")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/tienda")
@RequiredArgsConstructor
public class InscripcionTiendaController {

    private final InscripcionService inscripcion;

    @Operation(summary = "Semanas del torneo", description = "Las que creó el admin, con el evento de la tienda en cada una.")
    @GetMapping("/semanas")
    public List<SemanaTiendaResponse> semanas(@AuthenticationPrincipal Jwt usuario, @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        return inscripcion.semanas(id(usuario), tienda);
    }

    @Operation(summary = "Crear el evento", description = "Semana (de las del admin), día y hora de Argentina y cupo.")
    @PostMapping("/eventos")
    public ResponseEntity<EventoResponse> crear(@Valid @RequestBody CrearEventoRequest pedido, @AuthenticationPrincipal Jwt usuario,
                                               @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        EventoResponse evento = inscripcion.crear(id(usuario), tienda, pedido);
        return ResponseEntity.created(URI.create("/api/tienda/eventos/" + evento.id())).body(evento);
    }

    @Operation(summary = "Crear un torneo", description = "Torneo propio de la tienda: sin semana, no suma en las tablas.")
    @PostMapping("/torneos")
    public ResponseEntity<EventoResponse> crearTorneo(@Valid @RequestBody CrearTorneoRequest pedido, @AuthenticationPrincipal Jwt usuario,
                                                      @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        EventoResponse evento = inscripcion.crearTorneo(id(usuario), tienda, pedido);
        return ResponseEntity.created(URI.create("/api/tienda/eventos/" + evento.id())).body(evento);
    }

    @Operation(summary = "Cambiar día, hora o cupo", description = "Solo antes de empezar. Si sube el cupo, sube gente de la espera.")
    @PatchMapping("/eventos/{id}")
    public EventoResponse editar(@PathVariable long id, @Valid @RequestBody EditarEventoRequest pedido,
                                @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.editar(id(usuario), id, pedido);
    }

    @Operation(summary = "Empezar el evento", description = "Cierra la inscripción; juegan solo los presentes (mínimo 2).")
    @PostMapping("/eventos/{id}/empezar")
    public EventoResponse empezar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.empezar(id(usuario), id);
    }

    @Operation(summary = "Lista del evento", description = "Anotados (con presentes) y lista de espera.")
    @GetMapping("/eventos/{id}/inscripciones")
    public InscripcionesTiendaResponse lista(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.lista(id(usuario), id);
    }

    @Operation(summary = "Anotar a alguien", description = "Un jugador que ya existe (jugadorId) o uno nuevo (nombre).")
    @PostMapping("/eventos/{id}/inscripciones")
    public InscripcionesTiendaResponse agregar(@PathVariable long id, @Valid @RequestBody AgregarJugadorRequest pedido,
                                               @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.agregar(id(usuario), id, pedido);
    }

    @Operation(summary = "Sacar de la lista", description = "Si tenía lugar, sube el primero de la espera.")
    @DeleteMapping("/eventos/{id}/inscripciones/{inscripcionId}")
    public InscripcionesTiendaResponse sacar(@PathVariable long id, @PathVariable long inscripcionId,
                                             @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.sacar(id(usuario), id, inscripcionId);
    }

    @Operation(summary = "Marcar presente o ausente")
    @PutMapping("/eventos/{id}/inscripciones/{inscripcionId}/presente")
    public InscripcionesTiendaResponse presente(@PathVariable long id, @PathVariable long inscripcionId,
                                                @Valid @RequestBody PresenteRequest pedido,
                                                @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.presente(id(usuario), id, inscripcionId, pedido.presente());
    }

    @Operation(summary = "Todos presentes", description = "Marca a todos los que tienen lugar.")
    @PostMapping("/eventos/{id}/presentes")
    public InscripcionesTiendaResponse todosPresentes(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return inscripcion.todosPresentes(id(usuario), id);
    }

    private static Long id(Jwt usuario) {
        return TokenService.usuarioId(usuario);
    }
}

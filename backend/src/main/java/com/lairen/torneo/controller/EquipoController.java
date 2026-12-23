package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.EmailRequest;
import com.lairen.torneo.dto.EquipoResponse;
import com.lairen.torneo.dto.InvitacionResponse;
import com.lairen.torneo.dto.InvitarRequest;
import com.lairen.torneo.dto.JuezEventoResponse;
import com.lairen.torneo.dto.MiembroResponse;
import com.lairen.torneo.dto.RolRequest;
import com.lairen.torneo.dto.SesionResponse;
import com.lairen.torneo.dto.UsuarioDelEmailResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.EquipoService;
import com.lairen.torneo.service.JuezEventoService;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * El equipo de una tienda (B2): el dueño invita, cambia roles y saca gente desde el panel; la persona
 * invitada acepta o rechaza desde Mi cuenta (modo jugador: toda cuenta invitada tiene mail).
 */
@Tag(name = "Equipo de la tienda")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequiredArgsConstructor
public class EquipoController {

    private final EquipoService equipos;
    private final JuezEventoService juecesDelEvento;

    @Operation(summary = "El equipo de la tienda y las invitaciones pendientes", description = "Lo ve todo el equipo.")
    @GetMapping("/api/tienda/equipo")
    public EquipoResponse equipo(@AuthenticationPrincipal Jwt usuario,
                                 @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        return equipos.equipo(TokenService.usuarioId(usuario), tienda);
    }

    @Operation(summary = "Invitar a alguien al equipo (solo el dueño)",
            description = "Por su email. Si no tiene cuenta, le llega un mail para terminarla y después aceptar.")
    @PostMapping("/api/tienda/equipo/invitaciones")
    public ResponseEntity<InvitacionResponse> invitar(@AuthenticationPrincipal Jwt usuario,
                                                      @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                                      @Valid @RequestBody InvitarRequest pedido) {
        InvitacionResponse invitacion = equipos.invitar(TokenService.usuarioId(usuario), tienda, pedido);
        return ResponseEntity.created(URI.create("/api/tienda/equipo/invitaciones/" + invitacion.id())).body(invitacion);
    }

    @Operation(summary = "¿Ese email ya tiene cuenta? (solo el dueño)", description = "Devuelve su usuario, o null.")
    @PostMapping("/api/tienda/equipo/cuenta")
    public UsuarioDelEmailResponse usuarioDe(@AuthenticationPrincipal Jwt usuario,
                                             @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                             @Valid @RequestBody EmailRequest pedido) {
        return equipos.usuarioDe(TokenService.usuarioId(usuario), tienda, pedido.email());
    }

    @Operation(summary = "Mandar otra vez el mail de una invitación (solo el dueño)")
    @PostMapping("/api/tienda/equipo/invitaciones/{id}/reenviar")
    public ResponseEntity<Void> reenviar(@AuthenticationPrincipal Jwt usuario,
                                         @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                         @PathVariable long id) {
        equipos.reenviarInvitacion(TokenService.usuarioId(usuario), tienda, id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Cambiar el rol de una invitación (solo el dueño)")
    @PutMapping("/api/tienda/equipo/invitaciones/{id}/rol")
    public InvitacionResponse cambiarRolInvitacion(@AuthenticationPrincipal Jwt usuario,
                                                   @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                                   @PathVariable long id, @Valid @RequestBody RolRequest pedido) {
        return equipos.cambiarRolInvitacion(TokenService.usuarioId(usuario), tienda, id, pedido.rol());
    }

    @Operation(summary = "Cancelar una invitación (solo el dueño)")
    @DeleteMapping("/api/tienda/equipo/invitaciones/{id}")
    public ResponseEntity<Void> cancelar(@AuthenticationPrincipal Jwt usuario,
                                         @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                         @PathVariable long id) {
        equipos.cancelarInvitacion(TokenService.usuarioId(usuario), tienda, id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Cambiar el rol de alguien del equipo (solo el dueño)",
            description = "400 si la tienda se quedaría sin dueño.")
    @PutMapping("/api/tienda/equipo/{id}/rol")
    public MiembroResponse cambiarRol(@AuthenticationPrincipal Jwt usuario,
                                      @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                      @PathVariable long id, @Valid @RequestBody RolRequest pedido) {
        return equipos.cambiarRol(TokenService.usuarioId(usuario), tienda, id, pedido.rol());
    }

    @Operation(summary = "Sacar a alguien del equipo, o dejarlo",
            description = "El dueño saca a cualquiera; cada uno puede sacarse a sí mismo. 400 si la tienda se quedaría sin dueño.")
    @DeleteMapping("/api/tienda/equipo/{id}")
    public ResponseEntity<Void> sacar(@AuthenticationPrincipal Jwt usuario,
                                      @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                      @PathVariable long id) {
        equipos.sacar(TokenService.usuarioId(usuario), tienda, id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Mis invitaciones a equipos de tiendas")
    @GetMapping("/api/cuenta/invitaciones")
    public List<InvitacionResponse> misInvitaciones(@AuthenticationPrincipal Jwt usuario) {
        return equipos.misInvitaciones(TokenService.usuarioId(usuario));
    }

    @Operation(summary = "Aceptar una invitación", description = "Devuelve la sesión con los modos nuevos.")
    @PostMapping("/api/cuenta/invitaciones/{id}/aceptar")
    public SesionResponse aceptar(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        return equipos.aceptar(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Los eventos a los que me asignó el admin como juez (B15)")
    @GetMapping("/api/cuenta/jueces")
    public List<JuezEventoResponse> misAsignaciones(@AuthenticationPrincipal Jwt usuario) {
        return juecesDelEvento.mias(TokenService.usuarioId(usuario));
    }

    @Operation(summary = "Aceptar ser juez de un evento (B15)")
    @PostMapping("/api/cuenta/jueces/{id}/aceptar")
    public List<JuezEventoResponse> aceptarJuez(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        return juecesDelEvento.aceptar(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Rechazar ser juez de un evento (B15)")
    @DeleteMapping("/api/cuenta/jueces/{id}")
    public List<JuezEventoResponse> rechazarJuez(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        return juecesDelEvento.rechazar(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Rechazar una invitación")
    @DeleteMapping("/api/cuenta/invitaciones/{id}")
    public ResponseEntity<Void> rechazar(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        equipos.rechazar(TokenService.usuarioId(usuario), id);
        return ResponseEntity.noContent().build();
    }
}

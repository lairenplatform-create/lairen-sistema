package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.EstadisticasTiendaResponse;
import com.lairen.torneo.dto.EventoDeTiendaResponse;
import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.dto.PremioJuezRequest;
import com.lairen.torneo.dto.PremiosRequest;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.EstadisticasTiendaService;
import com.lairen.torneo.service.EventoService;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Panel del equipo de una tienda: lo mismo que el admin con los eventos, pero solo las de su tienda.
 * Todos necesitan el modo tienda o juez. Quien está en varios equipos manda la tienda en el header X-Tienda.
 */
@Tag(name = "Panel de tienda (equipo de la tienda)")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/tienda")
@RequiredArgsConstructor
public class TiendaPanelController {

    private final PanelTiendaService panel;
    private final EventoService eventos;
    private final InscripcionService inscripciones;
    private final EstadisticasTiendaService estadisticas;

    @Operation(summary = "La tienda del usuario logueado")
    @GetMapping
    public TiendaResponse tienda(@AuthenticationPrincipal Jwt usuario, @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        return panel.miTienda(usuarioId(usuario), tienda);
    }

    @Operation(summary = "Eventos de la tienda", description = "Del más reciente al más viejo. Con terminados, solo esos (true) o los que faltan (false).")
    @GetMapping("/eventos")
    public List<EventoDeTiendaResponse> eventos(@AuthenticationPrincipal Jwt usuario, @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                                @RequestParam(required = false) Boolean terminados) {
        return panel.eventos(usuarioId(usuario), tienda, terminados);
    }

    @Operation(summary = "Los premios de un evento de la tienda", description = "También si todavía no se publicó.")
    @GetMapping("/eventos/{id}/premios")
    public List<PremioResponse> premios(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return panel.premios(usuarioId(usuario), id);
    }

    @Operation(summary = "Cargar los premios de un evento de la tienda",
            description = "Uno por puesto, en texto libre. Reemplaza los que había; una lista vacía los borra. "
                    + "403 si es de otra tienda.")
    @PostMapping("/eventos/{id}/premios")
    public List<PremioResponse> premios(@PathVariable long id, @Valid @RequestBody PremiosRequest pedido,
                                        @AuthenticationPrincipal Jwt usuario) {
        return panel.guardarPremios(usuarioId(usuario), id, pedido.premios());
    }

    @Operation(summary = "El juez suma un premio propio (B12)",
            description = "Aparte de los de la tienda: por rango de puestos, o aparte (sin desde) con el jugador que lo ganó. "
                    + "Solo con el evento en curso.")
    @PostMapping("/eventos/{id}/premios/juez")
    public List<PremioResponse> premioJuez(@PathVariable long id, @Valid @RequestBody PremioJuezRequest pedido,
                                           @AuthenticationPrincipal Jwt usuario) {
        return panel.agregarPremioJuez(usuarioId(usuario), id, pedido);
    }

    @Operation(summary = "Sacar un premio del juez (B12)",
            description = "El juez saca solo los suyos y con el evento en curso; el dueño y los organizadores, cualquiera.")
    @DeleteMapping("/eventos/{id}/premios/juez/{premioId}")
    public List<PremioResponse> quitarPremioJuez(@PathVariable long id, @PathVariable long premioId,
                                                 @AuthenticationPrincipal Jwt usuario) {
        return panel.quitarPremioJuez(usuarioId(usuario), id, premioId);
    }

    @Operation(summary = "Cancelar un evento de la tienda",
            description = "Lo borra y les avisa por mail a los anotados si no se jugó. 403 si es de otra tienda.")
    @DeleteMapping("/eventos/{id}")
    public ResponseEntity<Void> borrar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        inscripciones.cancelar(usuarioId(usuario), id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Estadísticas de la tienda", description = "Asistencia por evento, jugadores nuevos y habituales.")
    @GetMapping("/estadisticas")
    public EstadisticasTiendaResponse estadisticas(@AuthenticationPrincipal Jwt usuario, @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        return estadisticas.de(panel.tiendaDe(usuarioId(usuario), tienda, Tarea.EL_DIA).getId());
    }

    private ResponseEntity<EventoResponse> creada(long id) {
        return ResponseEntity.created(URI.create("/api/eventos/" + id)).body(eventos.resumenParaTienda(id));
    }

    private static Long usuarioId(Jwt usuario) {
        Object uid = usuario == null ? null : usuario.getClaim(TokenService.CLAIM_USUARIO_ID);
        return uid instanceof Number n ? n.longValue() : null;
    }
}

package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.EstadisticasTiendaResponse;
import com.lairen.torneo.dto.FechaResponse;
import com.lairen.torneo.dto.JuecesResponse;
import com.lairen.torneo.dto.JuezRequest;
import com.lairen.torneo.dto.PremiosRequest;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.EstadisticasTiendaService;
import com.lairen.torneo.service.FechaService;
import com.lairen.torneo.service.PanelTiendaService;
import com.lairen.torneo.service.UsuarioService;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Panel de un usuario de tienda: lo mismo que el admin con las fechas, pero solo las de su tienda.
 * Todos necesitan el JWT de un usuario de tienda.
 */
@Tag(name = "Panel de tienda (tienda y juez activo)")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/tienda")
@RequiredArgsConstructor
public class TiendaPanelController {

    private final PanelTiendaService panel;
    private final FechaService fechas;
    private final EstadisticasTiendaService estadisticas;
    private final UsuarioService usuarios;

    @Operation(summary = "La tienda del usuario logueado")
    @GetMapping
    public TiendaResponse tienda(@AuthenticationPrincipal Jwt usuario) {
        return TiendaResponse.de(panel.tiendaDe(usuarioId(usuario)));
    }

    @Operation(summary = "Fechas de la tienda", description = "De la más reciente a la más vieja.")
    @GetMapping("/fechas")
    public List<FechaResponse> fechas(@AuthenticationPrincipal Jwt usuario) {
        return panel.fechas(usuarioId(usuario));
    }

    @Operation(summary = "Cargar los premios de una fecha de la tienda",
            description = "Uno por puesto, en texto libre. Reemplaza los que había; una lista vacía los borra. "
                    + "403 si es de otra tienda.")
    @PostMapping("/fechas/{id}/premios")
    public List<PremioResponse> premios(@PathVariable long id, @Valid @RequestBody PremiosRequest pedido,
                                        @AuthenticationPrincipal Jwt usuario) {
        return panel.guardarPremios(usuarioId(usuario), id, pedido.premios());
    }

    @Operation(summary = "Borrar una fecha de la tienda",
            description = "403 si es de otra tienda o si su semana ya cerró (eso lo hace el admin).")
    @DeleteMapping("/fechas/{id}")
    public ResponseEntity<Void> borrar(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        panel.borrar(usuarioId(usuario), id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Marcar que la tienda no hizo su fecha esa semana",
            description = "Vale 0 para todos en la general. Si se va a recuperar, no hay que marcarla.")
    @PostMapping("/semanas/{numero}/no-jugada")
    public ResponseEntity<FechaResponse> noJugada(@PathVariable int numero, @AuthenticationPrincipal Jwt usuario) {
        return creada(panel.marcarNoJugada(usuarioId(usuario), numero));
    }

    @Operation(summary = "Jueces de la tienda y cuál es el activo")
    @GetMapping("/jueces")
    public JuecesResponse jueces(@AuthenticationPrincipal Jwt usuario) {
        return usuarios.jueces(panel.tiendaDe(usuarioId(usuario)).getId());
    }

    @Operation(summary = "Elegir el juez activo de la tienda",
            description = "Solo el usuario de la tienda (no un juez). juezId de un juez activo de la tienda, o null "
                    + "para que arbitre la propia tienda. El juez anterior deja de poder entrar en el momento.")
    @PostMapping("/juez")
    public JuecesResponse elegirJuez(@RequestBody JuezRequest pedido, @AuthenticationPrincipal Jwt usuario) {
        return usuarios.elegirJuez(panel.tiendaDe(usuarioId(usuario)).getId(), pedido.juezId());
    }

    @Operation(summary = "Estadísticas de la tienda", description = "Asistencia por fecha, jugadores nuevos y habituales.")
    @GetMapping("/estadisticas")
    public EstadisticasTiendaResponse estadisticas(@AuthenticationPrincipal Jwt usuario) {
        return estadisticas.de(panel.tiendaDe(usuarioId(usuario)).getId());
    }

    private ResponseEntity<FechaResponse> creada(long id) {
        return ResponseEntity.created(URI.create("/api/fechas/" + id)).body(fechas.resumenParaTienda(id));
    }

    private static Long usuarioId(Jwt usuario) {
        Object uid = usuario == null ? null : usuario.getClaim(TokenService.CLAIM_USUARIO_ID);
        return uid instanceof Number n ? n.longValue() : null;
    }
}

package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.EntretiendaRequest;
import com.lairen.torneo.dto.publico.EntretiendaResponse;
import com.lairen.torneo.dto.publico.TablaResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.EntretiendaService;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** B19: el Torneo Entretienda, la suma de las ligas que elige el admin. Las tablas son públicas. */
@Tag(name = "Tablas")
@RestController
@RequiredArgsConstructor
public class TablaController {

    private final EntretiendaService entretiendas;

    @Operation(summary = "Tabla general", description = "La del último Entretienda: suma sus ligas por semana de calendario "
            + "con el descarte semanal. Incluye el evento en curso (provisorio). Con primeros, solo esos puestos y el de jugador.")
    @GetMapping("/api/tablas/general")
    public TablaResponse general(@RequestParam(required = false) Integer primeros, @RequestParam(required = false) Long jugador) {
        return entretiendas.tablaActual().resumida(primeros, jugador);
    }

    @Operation(summary = "Los Entretienda", description = "Del más nuevo al más viejo, con sus ligas.")
    @GetMapping("/api/entretiendas")
    public List<EntretiendaResponse> listar() {
        return entretiendas.listar();
    }

    @Operation(summary = "Tabla de un Entretienda")
    @GetMapping("/api/entretiendas/{id}/tabla")
    public TablaResponse tabla(@PathVariable long id) {
        return entretiendas.tabla(id);
    }

    @Operation(summary = "Crear un Entretienda (admin)", description = "Nombre y las ligas aprobadas que suma.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/api/admin/entretiendas")
    public ResponseEntity<EntretiendaResponse> crear(@AuthenticationPrincipal Jwt usuario, @Valid @RequestBody EntretiendaRequest pedido) {
        return ResponseEntity.status(HttpStatus.CREATED).body(entretiendas.crear(TokenService.usuarioId(usuario), pedido));
    }

    @Operation(summary = "Cambiar el nombre o las ligas de un Entretienda (admin)")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PutMapping("/api/admin/entretiendas/{id}")
    public EntretiendaResponse editar(@PathVariable long id, @Valid @RequestBody EntretiendaRequest pedido) {
        return entretiendas.editar(id, pedido);
    }

    @Operation(summary = "Borrar un Entretienda (admin)", description = "Las ligas y sus fechas no se tocan.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @DeleteMapping("/api/admin/entretiendas/{id}")
    public ResponseEntity<Void> borrar(@PathVariable long id) {
        entretiendas.borrar(id);
        return ResponseEntity.noContent().build();
    }
}

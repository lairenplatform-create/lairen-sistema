package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.DeckListRequest;
import com.lairen.torneo.dto.MiInscripcionResponse;
import com.lairen.torneo.dto.publico.InscriptosResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.DeckListService;
import com.lairen.torneo.service.InscripcionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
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
import org.springframework.web.bind.annotation.RestController;

/** S5: anotarse a un evento con la cuenta de jugador, y la lista pública de anotados. */
@Tag(name = "Inscripción a eventos")
@RestController
@RequiredArgsConstructor
public class InscripcionJugadorController {

    private final InscripcionService inscripcion;
    private final DeckListService deckList;

    @Operation(summary = "Quién va", description = "Anotados y lista de espera en orden (público).")
    @GetMapping("/api/eventos/{id}/inscriptos")
    public InscriptosResponse inscriptos(@PathVariable long id) {
        return inscripcion.inscriptos(id);
    }

    @Operation(summary = "Anotarme", description = "Con la cuenta de jugador. Si el cupo está lleno, queda en espera.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PostMapping("/api/eventos/{id}/inscripcion")
    public ResponseEntity<MiInscripcionResponse> anotarme(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return ResponseEntity.status(201).body(inscripcion.anotarme(TokenService.usuarioId(usuario), id));
    }

    @Operation(summary = "Bajarme", description = "Si tenía lugar, sube el primero de la espera.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @DeleteMapping("/api/eventos/{id}/inscripcion")
    public ResponseEntity<Void> bajarme(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        inscripcion.bajarme(TokenService.usuarioId(usuario), id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Mi deck list", description = "B8: la pego tal cual hasta el plazo del evento; vacía la borra. "
            + "La ven el juez y mi rival.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PutMapping("/api/eventos/{id}/inscripcion/lista")
    public ResponseEntity<Void> miLista(@PathVariable long id, @Valid @RequestBody DeckListRequest pedido,
                                        @AuthenticationPrincipal Jwt usuario) {
        deckList.cargar(TokenService.usuarioId(usuario), id, pedido.texto());
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Mis eventos", description = "Los eventos que vienen a los que estoy anotado.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @GetMapping("/api/cuenta/inscripciones")
    public List<MiInscripcionResponse> mias(@AuthenticationPrincipal Jwt usuario) {
        return inscripcion.misInscripciones(TokenService.usuarioId(usuario));
    }
}

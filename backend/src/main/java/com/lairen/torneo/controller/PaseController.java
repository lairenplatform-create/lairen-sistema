package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.PasesEventoResponse;
import com.lairen.torneo.dto.PasesExtraRequest;
import com.lairen.torneo.dto.publico.ClasificadoResponse;
import com.lairen.torneo.dto.publico.TemporadaResponse;
import com.lairen.torneo.entity.DestinoPase;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.PaseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** B21: los pases al Nacional de regionales y Winter/Summer Cup, que confirma el admin. */
@Tag(name = "Pases al Nacional")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequiredArgsConstructor
public class PaseController {

    private final PaseService pases;

    @Operation(summary = "Clasificados al Nacional o al Cónclave (B22, B24)", description = "Pública: cada pase de una temporada (por defecto la abierta, B23) "
            + "con su origen y motivo, el más reciente primero.")
    @GetMapping("/api/clasificados")
    public List<ClasificadoResponse> clasificados(@RequestParam(required = false) Integer temporada,
                                                  @RequestParam(defaultValue = "NACIONAL") DestinoPase destino) {
        return pases.clasificados(destino, temporada);
    }

    @Operation(summary = "Temporadas (B23)", description = "Pública: la más nueva primero; la abierta es la que suma pases ahora.")
    @GetMapping("/api/temporadas")
    public List<TemporadaResponse> temporadas() {
        return pases.temporadas();
    }

    @Operation(summary = "Cerrar la temporada (B23)", description = "Cierra la abierta y abre la siguiente; devuelve la nueva.")
    @PostMapping("/api/admin/temporadas/cerrar")
    public TemporadaResponse cerrarTemporada() {
        return pases.cerrarTemporada();
    }

    @Operation(summary = "Pases extra (B22)", description = "Suma pases a un evento terminado o a una liga cerrada; van en cascada "
            + "a los siguientes sin pase. Motivo opcional.")
    @PostMapping("/api/admin/pases/extra")
    public List<ClasificadoResponse> extra(@Valid @RequestBody PasesExtraRequest pedido) {
        return pases.extra(pedido);
    }

    @Operation(summary = "Pases para confirmar (B21)", description = "Regionales y Winter/Summer Cup terminados, con la propuesta.")
    @GetMapping("/api/admin/pases/para-confirmar")
    public List<PasesEventoResponse> paraConfirmar() {
        return pases.paraConfirmar();
    }

    @Operation(summary = "Los pases de un evento terminado", description = "Para la tienda: la propuesta o, si ya se confirmaron, los que se dieron.")
    @GetMapping("/api/tienda/eventos/{id}/pases")
    public PasesEventoResponse deEvento(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return pases.deEvento(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "La tienda confirma los pases de su evento", description = "Una sola vez.")
    @PostMapping("/api/tienda/eventos/{id}/pases")
    public PasesEventoResponse confirmarDeTienda(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return pases.confirmar(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Confirmar los pases de un evento (B21)", description = "Una sola vez; da los pases de la propuesta.")
    @PostMapping("/api/admin/eventos/{id}/pases")
    public PasesEventoResponse confirmar(@PathVariable long id) {
        return pases.confirmar(id);
    }
}

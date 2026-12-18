package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.PasesEventoResponse;
import com.lairen.torneo.service.PaseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/** B21: los pases al Nacional de regionales y Winter/Summer Cup, que confirma el admin. */
@Tag(name = "Pases al Nacional")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequiredArgsConstructor
public class PaseController {

    private final PaseService pases;

    @Operation(summary = "Pases para confirmar (B21)", description = "Regionales y Winter/Summer Cup terminados, con la propuesta.")
    @GetMapping("/api/admin/pases/para-confirmar")
    public List<PasesEventoResponse> paraConfirmar() {
        return pases.paraConfirmar();
    }

    @Operation(summary = "Confirmar los pases de un evento (B21)", description = "Una sola vez; da los pases de la propuesta.")
    @PostMapping("/api/admin/eventos/{id}/pases")
    public PasesEventoResponse confirmar(@PathVariable long id) {
        return pases.confirmar(id);
    }
}

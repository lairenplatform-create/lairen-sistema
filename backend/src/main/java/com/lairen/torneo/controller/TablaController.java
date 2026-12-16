package com.lairen.torneo.controller;

import com.lairen.torneo.dto.publico.TablaResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.service.ConsultaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Tablas")
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class TablaController {

    private final ConsultaService consultas;

    @Operation(summary = "Las tiendas del torneo")
    @GetMapping("/tiendas")
    public List<TiendaResponse> tiendas() {
        return consultas.tiendas();
    }

    @Operation(summary = "Tabla general",
            description = "Suma de todas las semanas con el descarte semanal y los desempates. "
                    + "Incluye el evento en curso (provisorio).")
    @GetMapping("/tablas/general")
    public TablaResponse general() {
        return consultas.tablaGeneral();
    }

    @Operation(summary = "Tabla de una tienda", description = "Suma todos los eventos terminados de la tienda, sin descarte.")
    @GetMapping("/tablas/tiendas/{tiendaId}")
    public TablaResponse tienda(@PathVariable long tiendaId) {
        return consultas.tablaTienda(tiendaId);
    }
}

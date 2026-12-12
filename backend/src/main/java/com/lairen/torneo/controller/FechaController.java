package com.lairen.torneo.controller;

import com.lairen.torneo.dto.publico.FechaDetalleResponse;
import com.lairen.torneo.dto.publico.FechaPublicaResponse;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.service.ConsultaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Fechas")
@RestController
@RequestMapping("/api/fechas")
@RequiredArgsConstructor
public class FechaController {

    private final ConsultaService consultas;

    @Operation(summary = "Listado de fechas",
            description = "De la más reciente a la más vieja. Filtros opcionales: tienda (id), semana (número) "
                    + "y estado (con estado=EN_CURSO, las fechas en vivo).")
    @GetMapping
    public List<FechaPublicaResponse> listar(@RequestParam(required = false) Long tienda,
                                             @RequestParam(required = false) Integer semana,
                                             @RequestParam(required = false) EstadoFecha estado) {
        return consultas.fechas(tienda, semana, estado);
    }

    @Operation(summary = "Standing y rondas de una fecha",
            description = "El standing de la fecha, con el récord de cada jugador, y los partidos de "
                    + "cada ronda. Si la fecha está en curso es la vista en vivo (provisoria).")
    @GetMapping("/{id}")
    public FechaDetalleResponse detalle(@PathVariable long id) {
        return consultas.fecha(id);
    }
}

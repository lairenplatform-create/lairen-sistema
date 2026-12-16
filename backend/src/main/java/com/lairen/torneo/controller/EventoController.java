package com.lairen.torneo.controller;

import com.lairen.torneo.dto.publico.EventoDetalleResponse;
import com.lairen.torneo.dto.publico.EventoPublicaResponse;
import com.lairen.torneo.entity.EstadoEvento;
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

@Tag(name = "Eventos")
@RestController
@RequestMapping("/api/eventos")
@RequiredArgsConstructor
public class EventoController {

    private final ConsultaService consultas;

    @Operation(summary = "Listado de eventos",
            description = "De la más reciente a la más vieja. Filtros opcionales: tienda (id), semana (número) "
                    + "y estado (con estado=EN_CURSO, los eventos en vivo).")
    @GetMapping
    public List<EventoPublicaResponse> listar(@RequestParam(required = false) Long tienda,
                                             @RequestParam(required = false) Integer semana,
                                             @RequestParam(required = false) EstadoEvento estado) {
        return consultas.eventos(tienda, semana, estado);
    }

    @Operation(summary = "Standing y rondas de un evento",
            description = "El standing del evento, con el récord de cada jugador, y los partidos de "
                    + "cada ronda. Si el evento está en curso es la vista en vivo (provisoria).")
    @GetMapping("/{id}")
    public EventoDetalleResponse detalle(@PathVariable long id) {
        return consultas.evento(id);
    }
}

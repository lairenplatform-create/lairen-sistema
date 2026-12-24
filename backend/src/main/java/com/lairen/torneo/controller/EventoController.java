package com.lairen.torneo.controller;

import com.lairen.torneo.dto.publico.EventoDetalleResponse;
import com.lairen.torneo.dto.publico.EventoPublicaResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.service.ConsultaService;
import com.lairen.torneo.service.EventosGuardados;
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
    private final EventosGuardados guardados;

    @Operation(summary = "Listado de eventos",
            description = "De la más reciente a la más vieja. Filtros opcionales: tienda (id) y estado "
                    + "(con estado=EN_CURSO, los eventos en vivo). Con buscar, los 50 más recientes que coinciden.")
    @GetMapping(params = "!primeros")
    public List<EventoPublicaResponse> listar(@RequestParam(required = false) Long tienda,
                                             @RequestParam(required = false) EstadoEvento estado,
                                             @RequestParam(required = false) String buscar) {
        return buscar == null || buscar.isBlank() ? consultas.eventos(tienda, estado) : consultas.buscarEventos(buscar);
    }

    @Operation(summary = "Los próximos eventos para el inicio",
            description = "Los que faltan jugar, del más cercano al más lejano y primero los de las tiendas seguidas. Hasta 50.")
    @GetMapping(params = "primeros")
    public List<EventoPublicaResponse> proximos(@RequestParam int primeros, @RequestParam(required = false) String provincia,
                                                @RequestParam(defaultValue = "") List<Long> seguidas) {
        return consultas.proximos(primeros, provincia, seguidas);
    }

    @Operation(summary = "Standing y rondas de un evento",
            description = "El standing del evento, con el récord de cada jugador, y los partidos de "
                    + "la última ronda y del top; las otras rondas vienen sin partidos y se piden en /rondas. "
                    + "Si el evento está en curso es la vista en vivo (provisoria).")
    @GetMapping("/{id}")
    public EventoDetalleResponse detalle(@PathVariable long id) {
        return guardados.detalle(id).sinRondasViejas();
    }

    @Operation(summary = "Los partidos de una ronda, o los de un jugador en cada ronda")
    @GetMapping("/{id}/rondas")
    public List<EventoDetalleResponse.Ronda> rondas(@PathVariable long id, @RequestParam(required = false) Integer ronda,
                                                    @RequestParam(required = false) Long jugador) {
        return guardados.detalle(id).rondasCon(ronda, jugador);
    }
}

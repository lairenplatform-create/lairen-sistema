package com.lairen.torneo.controller;

import com.lairen.torneo.dto.publico.CaraACaraResponse;
import com.lairen.torneo.dto.publico.JugadorBusquedaResponse;
import com.lairen.torneo.dto.publico.PartidoJugadorResponse;
import com.lairen.torneo.dto.publico.PerfilResponse;
import com.lairen.torneo.service.JugadorConsultaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Jugadores")
@RestController
@RequestMapping("/api/jugadores")
@RequiredArgsConstructor
public class JugadorController {

    private final JugadorConsultaService consultas;

    @Operation(summary = "Buscador de jugadores",
            description = "Por nombre, sin importar mayúsculas ni acentos (máximo 20). "
                    + "Sin texto, devuelve los primeros de la tabla general.")
    @GetMapping
    public List<JugadorBusquedaResponse> buscar(@RequestParam(required = false) String buscar) {
        return consultas.buscar(buscar);
    }

    @Operation(summary = "Perfil y estadísticas del jugador",
            description = "Si la cuenta fue unida a otra, devuelve el perfil del principal (mirar el id).")
    @GetMapping("/{id}")
    public PerfilResponse perfil(@PathVariable long id) {
        return consultas.perfil(id);
    }

    @Operation(summary = "Enfrentamientos del jugador", description = "Filtros opcionales: tienda (id) y evento (id).")
    @GetMapping("/{id}/partidos")
    public List<PartidoJugadorResponse> partidos(@PathVariable long id,
                                                 @RequestParam(required = false) Long tienda,
                                                 @RequestParam(required = false) Long evento) {
        return consultas.partidos(id, tienda, evento);
    }

    @Operation(summary = "Cara a cara entre dos jugadores")
    @GetMapping("/{id}/vs/{rivalId}")
    public CaraACaraResponse caraACara(@PathVariable long id, @PathVariable long rivalId) {
        return consultas.caraACara(id, rivalId);
    }
}

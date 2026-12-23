package com.lairen.torneo.controller;

import com.lairen.torneo.dto.publico.CaraACaraResponse;
import com.lairen.torneo.dto.publico.JugadorBusquedaResponse;
import com.lairen.torneo.dto.publico.PartidoJugadorResponse;
import com.lairen.torneo.dto.publico.PerfilResponse;
import com.lairen.torneo.entity.FotoDeUsuario;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.JugadorConsultaService;
import com.lairen.torneo.service.MisDatosService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Duration;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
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
    private final MisDatosService misDatos;

    @Operation(summary = "Buscador de jugadores",
            description = "Por nombre, sin importar mayúsculas ni acentos (máximo 20). "
                    + "Sin texto, devuelve los primeros de la tabla general.")
    @GetMapping
    public List<JugadorBusquedaResponse> buscar(@RequestParam(required = false) String buscar) {
        return consultas.buscar(buscar);
    }

    @Operation(summary = "Perfil y estadísticas del jugador",
            description = "Si la cuenta fue unida a otra, devuelve el perfil del principal (mirar el id). "
                    + "Con el token de su cuenta (o de un admin) trae también lo que eligió no mostrar.")
    @GetMapping("/{id}")
    public PerfilResponse perfil(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        return consultas.perfil(id, TokenService.usuarioId(usuario));
    }

    @Operation(summary = "La foto de un jugador", description = "La dirección cambia con cada foto (?v=), así se guarda en caché.")
    @GetMapping("/{id}/foto")
    public ResponseEntity<byte[]> foto(@PathVariable long id) {
        FotoDeUsuario foto = misDatos.foto(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(foto.getTipo()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic())
                .body(foto.getDatos());
    }

    @Operation(summary = "Enfrentamientos del jugador", description = "Filtros opcionales: tienda (id) y evento (id).")
    @GetMapping("/{id}/partidos")
    public List<PartidoJugadorResponse> partidos(@PathVariable long id,
                                                 @RequestParam(required = false) Long tienda,
                                                 @RequestParam(required = false) Long evento,
                                                 @AuthenticationPrincipal Jwt usuario) {
        return consultas.partidos(id, tienda, evento, TokenService.usuarioId(usuario));
    }

    @Operation(summary = "Cara a cara entre dos jugadores")
    @GetMapping("/{id}/vs/{rivalId}")
    public CaraACaraResponse caraACara(@PathVariable long id, @PathVariable long rivalId,
                                       @AuthenticationPrincipal Jwt usuario) {
        return consultas.caraACara(id, rivalId, TokenService.usuarioId(usuario));
    }
}

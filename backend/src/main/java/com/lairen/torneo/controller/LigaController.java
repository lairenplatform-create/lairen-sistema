package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.AjusteLigaRequest;
import com.lairen.torneo.dto.LigaRequest;
import com.lairen.torneo.dto.LigaResponse;
import com.lairen.torneo.dto.RechazoRequest;
import com.lairen.torneo.dto.CuandoRequest;
import com.lairen.torneo.dto.RepechajeResponse;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.LigaService;
import com.lairen.torneo.service.LigasAbiertas;
import com.lairen.torneo.service.PanelTiendaService;
import com.lairen.torneo.service.RepechajeService;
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
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** B16: la liga de una tienda. La tabla es pública; la arman el dueño, los organizadores o el admin. */
@Tag(name = "Ligas")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequiredArgsConstructor
public class LigaController {

    private final LigaService ligas;
    private final LigasAbiertas abiertas;
    private final RepechajeService repechajes;

    @Operation(summary = "Ligas en juego", description = "Las aprobadas que no cerraron, cada una con su tabla. Con primeros, solo esos puestos "
            + "y el de jugador. Pública; puede atrasarse unos segundos.")
    @GetMapping("/api/ligas")
    public List<LigaResponse.Tabla> abiertas(@RequestParam(required = false) Integer primeros, @RequestParam(required = false) Long jugador) {
        return abiertas.listar().stream().map(t -> t.resumida(primeros, jugador)).toList();
    }

    @Operation(summary = "Tabla de una liga", description = "Con sus reglas, fechas y ajustes. Con primeros, solo esos puestos y el de jugador, sin el detalle de cada fecha. Pública.")
    @GetMapping("/api/ligas/{id}")
    public LigaResponse.Tabla tabla(@PathVariable long id, @RequestParam(required = false) Integer primeros,
                                    @RequestParam(required = false) Long jugador) {
        return ligas.tabla(id).resumida(primeros, jugador);
    }

    @Operation(summary = "Ligas de una tienda", description = "Pública.")
    @GetMapping("/api/tiendas/{tiendaId}/ligas")
    public List<LigaResponse> deTienda(@PathVariable long tiendaId) {
        return ligas.deTienda(tiendaId);
    }

    @Operation(summary = "Ligas esperando aprobación (B17)", description = "Las oficiales y las que dan pase al Nacional.")
    @GetMapping("/api/admin/ligas/pendientes")
    public List<LigaResponse.Pedida> pendientes() {
        return ligas.pendientes();
    }

    @Operation(summary = "Ligas aprobadas (B19)", description = "Para elegir las que suma un Entretienda.")
    @GetMapping("/api/admin/ligas")
    public List<LigaResponse> aprobadas() {
        return ligas.aprobadas();
    }

    @Operation(summary = "Aprobar una liga (B17)", description = "Desde ahí se ve en público.")
    @PostMapping("/api/admin/ligas/{id}/aprobar")
    public LigaResponse aprobar(@PathVariable long id) {
        return ligas.aprobar(id);
    }

    @Operation(summary = "Rechazar una liga (B17)", description = "Vuelve a la tienda con el motivo; la corrige y la vuelve a mandar.")
    @PostMapping("/api/admin/ligas/{id}/rechazar")
    public LigaResponse rechazar(@PathVariable long id, @Valid @RequestBody RechazoRequest pedido) {
        return ligas.rechazar(id, pedido.motivo());
    }

    @Operation(summary = "Ligas de mi tienda")
    @GetMapping("/api/tienda/ligas")
    public List<LigaResponse.DeTienda> mias(@AuthenticationPrincipal Jwt usuario,
                                   @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        return ligas.mias(TokenService.usuarioId(usuario), tienda);
    }

    @Operation(summary = "Crear una liga", description = "Lo no mandado vale 3/1/0 por partida y 0 (sin usar) el resto.")
    @PostMapping("/api/tienda/ligas")
    public ResponseEntity<LigaResponse> crear(@AuthenticationPrincipal Jwt usuario,
                                              @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                              @Valid @RequestBody LigaRequest pedido) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ligas.crear(TokenService.usuarioId(usuario), tienda, pedido));
    }

    @Operation(summary = "Editar una liga", description = "Una vez arrancada no cambian las reglas ni los días.")
    @PutMapping("/api/tienda/ligas/{id}")
    public LigaResponse editar(@AuthenticationPrincipal Jwt usuario, @PathVariable long id, @Valid @RequestBody LigaRequest pedido) {
        return ligas.editar(TokenService.usuarioId(usuario), id, pedido);
    }

    @Operation(summary = "Borrar una liga", description = "Solo si no arrancó. Borra también sus fechas y les avisa por mail a los anotados.")
    @DeleteMapping("/api/tienda/ligas/{id}")
    public ResponseEntity<Void> borrar(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        ligas.borrar(TokenService.usuarioId(usuario), id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Cerrar una liga (B18)", description = "Guarda la tabla final, da el pase al campeón "
            + "si la liga da pase y cancela las fechas que faltan.")
    @PostMapping("/api/tienda/ligas/{id}/cerrar")
    public LigaResponse.Tabla cerrar(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        return ligas.cerrar(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Reabrir una liga", description = "Quita sus pases y cancela el repechaje, si no empezó.")
    @PostMapping("/api/tienda/ligas/{id}/reabrir")
    public LigaResponse.Tabla reabrir(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        return ligas.reabrir(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "La tabla de una liga de mi tienda", description = "También si todavía no se aprobó.")
    @GetMapping("/api/tienda/ligas/{id}")
    public LigaResponse.Tabla miTabla(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        return ligas.miTabla(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Quiénes juegan el repechaje", description = "De la tabla final, los que siguen sin pase.")
    @GetMapping("/api/tienda/ligas/{id}/repechaje")
    public List<LigaResponse.Final> quienesJuegan(@AuthenticationPrincipal Jwt usuario, @PathVariable long id) {
        return repechajes.quienes(TokenService.usuarioId(usuario), id);
    }

    @Operation(summary = "Agregar una fecha", description = "Se crea con los datos de la liga y la inscripción sin abrir.")
    @PostMapping("/api/tienda/ligas/{id}/fechas")
    public LigaResponse agregarFecha(@AuthenticationPrincipal Jwt usuario, @PathVariable long id,
                                     @Valid @RequestBody CuandoRequest pedido) {
        return ligas.agregarFecha(TokenService.usuarioId(usuario), id, pedido.inicio());
    }

    @Operation(summary = "Cambiar el día de una fecha", description = "Les avisa por mail a los anotados.")
    @PutMapping("/api/tienda/ligas/{id}/fechas/{eventoId}")
    public LigaResponse moverFecha(@AuthenticationPrincipal Jwt usuario, @PathVariable long id, @PathVariable long eventoId,
                                   @Valid @RequestBody CuandoRequest pedido) {
        return ligas.moverFecha(TokenService.usuarioId(usuario), id, eventoId, pedido.inicio());
    }

    @Operation(summary = "Abrir la inscripción de una fecha")
    @PostMapping("/api/tienda/ligas/{id}/fechas/{eventoId}/abrir")
    public LigaResponse abrirFecha(@AuthenticationPrincipal Jwt usuario, @PathVariable long id, @PathVariable long eventoId) {
        return ligas.abrirFecha(TokenService.usuarioId(usuario), id, eventoId);
    }

    @Operation(summary = "Armar el repechaje (B20)", description = "Después de cerrar una liga con pase, una sola vez. "
            + "Juegan los 4 mejores sin pase (8 si la jugaron 16 o más), con cruces y byes al azar; la tienda elige el día. "
            + "Si queda uno solo va directo al Nacional; si no queda nadie, no hay repechaje.")
    @PostMapping("/api/tienda/ligas/{id}/repechaje")
    public RepechajeResponse repechaje(@AuthenticationPrincipal Jwt usuario, @PathVariable long id,
                                       @Valid @RequestBody CuandoRequest pedido) {
        return repechajes.armar(TokenService.usuarioId(usuario), id, pedido);
    }

    @Operation(summary = "Sumar un torneo de la tienda como fecha")
    @PostMapping("/api/tienda/ligas/{id}/fechas/{eventoId}")
    public LigaResponse sumarFecha(@AuthenticationPrincipal Jwt usuario, @PathVariable long id, @PathVariable long eventoId) {
        return ligas.sumarFecha(TokenService.usuarioId(usuario), id, eventoId);
    }

    @Operation(summary = "Sacar una fecha", description = "Se borra el evento; solo si no hay anotados.")
    @DeleteMapping("/api/tienda/ligas/{id}/fechas/{eventoId}")
    public LigaResponse sacarFecha(@AuthenticationPrincipal Jwt usuario, @PathVariable long id, @PathVariable long eventoId) {
        return ligas.sacarFecha(TokenService.usuarioId(usuario), id, eventoId);
    }

    @Operation(summary = "Sumar o restar puntos a un jugador", description = "Con motivo; se ve en la tabla pública.")
    @PostMapping("/api/tienda/ligas/{id}/ajustes")
    public LigaResponse.Tabla ajustar(@AuthenticationPrincipal Jwt usuario, @PathVariable long id,
                                      @Valid @RequestBody AjusteLigaRequest pedido) {
        return ligas.ajustar(TokenService.usuarioId(usuario), id, pedido);
    }

    @Operation(summary = "Sacar un ajuste")
    @DeleteMapping("/api/tienda/ligas/{id}/ajustes/{ajusteId}")
    public LigaResponse.Tabla quitarAjuste(@AuthenticationPrincipal Jwt usuario, @PathVariable long id, @PathVariable long ajusteId) {
        return ligas.quitarAjuste(TokenService.usuarioId(usuario), id, ajusteId);
    }
}

package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.PaginaTiendaRequest;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.LogoDeTienda;
import com.lairen.torneo.security.TokenService;
import com.lairen.torneo.service.PaginaTiendaService;
import com.lairen.torneo.service.PanelTiendaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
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
import org.springframework.web.multipart.MultipartFile;

@Tag(name = "Página de la tienda")
@RestController
@RequiredArgsConstructor
public class PaginaTiendaController {

    private final PaginaTiendaService paginas;

    @Operation(summary = "Todas las tiendas que se ven", description = "Menos las pausadas.")
    @GetMapping("/api/tiendas/todas")
    public List<TiendaResponse> activas() {
        return paginas.activas();
    }

    @Operation(summary = "La página de una tienda", description = "404 si no existe o está pausada.")
    @GetMapping("/api/tiendas/{id}")
    public TiendaResponse publica(@PathVariable long id) {
        return paginas.publica(id);
    }

    @Operation(summary = "El logo de una tienda", description = "La dirección cambia con cada logo (?v=), así se guarda en caché.")
    @GetMapping("/api/tiendas/{id}/logo")
    public ResponseEntity<byte[]> logo(@PathVariable long id) {
        LogoDeTienda logo = paginas.logo(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(logo.getTipo()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic())
                .body(logo.getDatos());
    }

    @Operation(summary = "Las tiendas que sigo", description = "Sus ids. Con la cuenta de jugador.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @GetMapping("/api/cuenta/tiendas-seguidas")
    public List<Long> seguidas(@AuthenticationPrincipal Jwt usuario) {
        return paginas.seguidas(TokenService.usuarioId(usuario));
    }

    @Operation(summary = "Seguir una tienda", description = "Si ya la seguía, no cambia nada.")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @PutMapping("/api/cuenta/tiendas-seguidas/{id}")
    public ResponseEntity<Void> seguir(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        paginas.seguir(TokenService.usuarioId(usuario), id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Dejar de seguir una tienda")
    @SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
    @DeleteMapping("/api/cuenta/tiendas-seguidas/{id}")
    public ResponseEntity<Void> dejarDeSeguir(@PathVariable long id, @AuthenticationPrincipal Jwt usuario) {
        paginas.dejarDeSeguir(TokenService.usuarioId(usuario), id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Mi página (solo el dueño)")
    @GetMapping("/api/tienda/pagina")
    public TiendaResponse mia(@AuthenticationPrincipal Jwt usuario,
                              @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda) {
        return paginas.mia(TokenService.usuarioId(usuario), tienda);
    }

    @Operation(summary = "Guardar mi página (solo el dueño)", description = "Los cambios los ven todos enseguida.")
    @PutMapping("/api/tienda/pagina")
    public TiendaResponse guardar(@AuthenticationPrincipal Jwt usuario,
                                  @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                  @Valid @RequestBody PaginaTiendaRequest pagina) {
        return paginas.guardar(TokenService.usuarioId(usuario), tienda, pagina);
    }

    @Operation(summary = "Subir el logo de mi tienda (solo el dueño)", description = "PNG, JPG o WebP, hasta 300 KB. Reemplaza al anterior.")
    @PostMapping(value = "/api/tienda/pagina/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public TiendaResponse subirMiLogo(@AuthenticationPrincipal Jwt usuario,
                                      @RequestHeader(value = PanelTiendaService.HEADER_TIENDA, required = false) Long tienda,
                                      @RequestParam("logo") MultipartFile logo) throws IOException {
        return paginas.subirMiLogo(TokenService.usuarioId(usuario), tienda, logo.getBytes());
    }

    @Operation(summary = "Subir el logo de una tienda", description = "PNG, JPG o WebP, hasta 300 KB. Reemplaza al anterior.")
    @PostMapping(value = "/api/admin/tiendas/{id}/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public TiendaResponse subirLogo(@PathVariable long id, @RequestParam("logo") MultipartFile logo) throws IOException {
        return paginas.subirLogo(id, logo.getBytes());
    }
}

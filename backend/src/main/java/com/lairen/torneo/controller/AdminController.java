package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.FechaResponse;
import com.lairen.torneo.dto.JugadorResponse;
import com.lairen.torneo.dto.JugadorUnidoResponse;
import com.lairen.torneo.dto.MergeRequest;
import com.lairen.torneo.dto.NoJugadaRequest;
import com.lairen.torneo.dto.SemanaRequest;
import com.lairen.torneo.dto.ClaveRequest;
import com.lairen.torneo.dto.SemanaResponse;
import com.lairen.torneo.dto.UsuarioResponse;
import com.lairen.torneo.dto.UsuarioRequest;
import com.lairen.torneo.dto.JuecesResponse;
import com.lairen.torneo.dto.JuezRequest;
import com.lairen.torneo.dto.PremiosRequest;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.service.PremioService;
import com.lairen.torneo.service.FechaService;
import com.lairen.torneo.service.JugadorService;
import com.lairen.torneo.service.SemanaService;
import com.lairen.torneo.service.UsuarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints del panel de admin. Todos necesitan el JWT del login (Authorization: Bearer ...). */
@Tag(name = "Admin")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final SemanaService semanas;
    private final FechaService fechas;
    private final JugadorService jugadores;
    private final UsuarioService usuarios;
    private final PremioService premios;

    // ----------------------------------------------------------------- semanas

    @Operation(summary = "Crear una semana", description = "400 si ya existe. "
            + "(Al cargar una fecha, la semana también se crea sola si no existe.)")
    @PostMapping("/semanas")
    public ResponseEntity<SemanaResponse> crearSemana(@Valid @RequestBody SemanaRequest pedido) {
        SemanaResponse semana = semanas.crear(pedido.numero());
        return ResponseEntity.created(URI.create("/api/admin/semanas/" + semana.numero())).body(semana);
    }

    @Operation(summary = "Borrar una semana vacía", description = "400 si tiene fechas (primero hay que borrarlas).")
    @DeleteMapping("/semanas/{numero}")
    public ResponseEntity<Void> borrarSemana(@PathVariable int numero) {
        semanas.borrar(numero);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Marcar que una tienda no hizo su fecha esa semana (RF-09)",
            description = "La fecha vale 0 para todos en la tabla general. La semana se crea si no existe.")
    @PostMapping("/semanas/{numero}/no-jugada")
    public ResponseEntity<FechaResponse> noJugada(@Parameter(description = "Número de semana") @PathVariable int numero,
                                                  @Valid @RequestBody NoJugadaRequest pedido,
                                                  @AuthenticationPrincipal Jwt admin) {
        long id = fechas.marcarNoJugada(pedido.tiendaId(), numero, usuarioId(admin));
        return creada(id);
    }

    // ------------------------------------------------------------------ fechas

    @Operation(summary = "Cargar los premios de una fecha",
            description = "Uno por puesto, en texto libre. Reemplaza los que había; una lista vacía los borra.")
    @PostMapping("/fechas/{id}/premios")
    public List<PremioResponse> premios(@PathVariable long id, @Valid @RequestBody PremiosRequest pedido) {
        return premios.guardar(id, pedido.premios());
    }

    @Operation(summary = "Borrar una fecha con sus resultados y partidos (RF-07)")
    @DeleteMapping("/fechas/{id}")
    public ResponseEntity<Void> borrarFecha(@PathVariable long id) {
        fechas.borrar(id);
        return ResponseEntity.noContent().build();
    }

    // --------------------------------------------------------------- jugadores

    @Operation(summary = "Cuentas unidas a otra",
            description = "Las cuentas que hoy se cuentan como otro jugador, con su principal (para poder separarlas).")
    @GetMapping("/jugadores/unidos")
    public List<JugadorUnidoResponse> unidos() {
        return jugadores.unidos();
    }

    @Operation(summary = "Unir dos registros de jugador que son la misma persona (RF-06)",
            description = "El origen pasa a contarse como el destino en todas las tablas. Si el destino ya "
                    + "estaba unido a otro, se une al principal final. No borra nada: se deshace con /separar.")
    @PostMapping("/jugadores/merge")
    public JugadorResponse unir(@Valid @RequestBody MergeRequest pedido) {
        return jugadores.unir(pedido.origenId(), pedido.destinoId());
    }

    @Operation(summary = "Deshacer una unión de jugadores", description = "400 si el jugador no estaba unido a nadie.")
    @PostMapping("/jugadores/{id}/separar")
    public JugadorResponse separar(@PathVariable long id) {
        return jugadores.separar(id);
    }

    // ---------------------------------------------------------------- usuarios

    @Operation(summary = "Usuarios de tienda y jueces",
            description = "Por tienda. Los admins no aparecen: salen de las variables de entorno.")
    @GetMapping("/usuarios")
    public List<UsuarioResponse> usuariosDeTienda() {
        return usuarios.listar();
    }

    @Operation(summary = "Crear un usuario de tienda o un juez",
            description = "rol TIENDA (uno por tienda) o JUEZ (con nombre completo). El primer juez de una tienda "
                    + "queda como juez activo. 400 si el nombre de usuario ya existe.")
    @PostMapping("/usuarios")
    public ResponseEntity<UsuarioResponse> crearUsuario(@Valid @RequestBody UsuarioRequest pedido) {
        UsuarioResponse usuario = usuarios.crear(pedido.rol(), pedido.username(), pedido.password(), pedido.nombre(),
                pedido.tiendaId());
        return ResponseEntity.created(URI.create("/api/admin/usuarios/" + usuario.id())).body(usuario);
    }

    @Operation(summary = "Cambiar la contraseña de un usuario de tienda o de un juez",
            description = "Corta sus sesiones abiertas.")
    @PostMapping("/usuarios/{id}/clave")
    public UsuarioResponse cambiarClave(@PathVariable long id, @Valid @RequestBody ClaveRequest pedido) {
        return usuarios.cambiarClave(id, pedido.password());
    }

    @Operation(summary = "Activar un usuario de tienda o un juez")
    @PostMapping("/usuarios/{id}/activar")
    public UsuarioResponse activarUsuario(@PathVariable long id) {
        return usuarios.activar(id);
    }

    @Operation(summary = "Desactivar un usuario de tienda o un juez",
            description = "No puede entrar y se cortan sus sesiones; no se borra nada. Si es el juez activo, "
                    + "reemplazo = id de otro juez de la tienda o \"tienda\" (400 si falta).")
    @PostMapping("/usuarios/{id}/desactivar")
    public UsuarioResponse desactivarUsuario(@PathVariable long id, @RequestParam(required = false) String reemplazo) {
        return usuarios.desactivar(id, reemplazo);
    }

    @Operation(summary = "Borrar un usuario de tienda o un juez",
            description = "Las fechas que cargó quedan. Si es el juez activo, reemplazo = id de otro juez de la "
                    + "tienda o \"tienda\" (400 si falta).")
    @DeleteMapping("/usuarios/{id}")
    public ResponseEntity<Void> borrarUsuario(@PathVariable long id, @RequestParam(required = false) String reemplazo) {
        usuarios.borrar(id, reemplazo);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Jueces de una tienda y cuál es el activo")
    @GetMapping("/tiendas/{tiendaId}/jueces")
    public JuecesResponse jueces(@PathVariable long tiendaId) {
        return usuarios.jueces(tiendaId);
    }

    @Operation(summary = "Elegir el juez activo de una tienda",
            description = "juezId de un juez activo de esa tienda, o null para que arbitre la propia tienda. "
                    + "El juez anterior deja de poder entrar en el momento.")
    @PostMapping("/tiendas/{tiendaId}/juez")
    public JuecesResponse elegirJuez(@PathVariable long tiendaId, @RequestBody JuezRequest pedido) {
        return usuarios.elegirJuez(tiendaId, pedido.juezId());
    }

    // ----------------------------------------------------------------- helpers

    private ResponseEntity<FechaResponse> creada(long id) {
        return ResponseEntity.created(URI.create("/api/fechas/" + id)).body(fechas.resumen(id));
    }

    /** Id del admin logueado, del claim "uid" del token (para guardar quién cargó cada fecha). */
    private static Long usuarioId(Jwt admin) {
        Object uid = admin == null ? null : admin.getClaim("uid");
        return uid instanceof Number n ? n.longValue() : null;
    }
}

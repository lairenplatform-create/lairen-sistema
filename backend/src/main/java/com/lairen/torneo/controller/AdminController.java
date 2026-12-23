package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.EventoDelAdminRequest;
import com.lairen.torneo.dto.EventoDelAdminResponse;
import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.dto.AsignarJuezRequest;
import com.lairen.torneo.dto.CuentaJugadorResponse;
import com.lairen.torneo.dto.HistorialSinCuenta;
import com.lairen.torneo.dto.JuezEventoResponse;
import com.lairen.torneo.dto.JugadorResponse;
import com.lairen.torneo.dto.JugadorUnidoResponse;
import com.lairen.torneo.dto.MergeRequest;
import com.lairen.torneo.dto.ClaveRequest;
import com.lairen.torneo.dto.UsuarioResponse;
import com.lairen.torneo.dto.PremiosRequest;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.service.InscripcionService;
import com.lairen.torneo.service.PremioService;
import com.lairen.torneo.service.EventoAdminService;
import com.lairen.torneo.service.HistorialService;
import com.lairen.torneo.service.JuezEventoService;
import com.lairen.torneo.service.JugadorAdminService;
import com.lairen.torneo.service.EventoService;
import com.lairen.torneo.service.JugadorService;
import com.lairen.torneo.service.UsuarioService;
import io.swagger.v3.oas.annotations.Operation;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints del panel de admin. Todos necesitan el JWT del login (Authorization: Bearer ...). */
@Tag(name = "Admin")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final EventoService eventos;
    private final JugadorService jugadores;
    private final JugadorAdminService cuentasDeJugadores;
    private final EventoAdminService eventosDelAdmin;
    private final HistorialService historiales;
    private final UsuarioService usuarios;
    private final PremioService premios;
    private final JuezEventoService juecesDelEvento;
    private final InscripcionService inscripcion;

    // ------------------------------------------------------------------ eventos

    @Operation(summary = "Crear un especial", description = "Copa, Regional, Clasificatorio, Nacional, Winter o Summer Cup en "
            + "una tienda. Lo llevan el equipo de la tienda y el admin.")
    @PostMapping("/eventos")
    public ResponseEntity<EventoResponse> crearEvento(@Valid @RequestBody EventoDelAdminRequest pedido, @AuthenticationPrincipal Jwt admin) {
        EventoResponse evento = eventosDelAdmin.crear(usuarioId(admin), pedido);
        return ResponseEntity.created(URI.create("/api/eventos/" + evento.id())).body(evento);
    }

    @Operation(summary = "Eventos sin terminar", description = "De todas las tiendas, también los que no se publicaron, con sus jueces y sus pases.")
    @GetMapping("/eventos")
    public List<EventoDelAdminResponse> eventos() {
        return eventosDelAdmin.listar();
    }

    @Operation(summary = "Cambiar un evento que no empezó", description = "También la tienda que lo organiza, los jueces y los pases.")
    @PutMapping("/eventos/{id}")
    public EventoResponse editarEvento(@PathVariable long id, @Valid @RequestBody EventoDelAdminRequest pedido, @AuthenticationPrincipal Jwt admin) {
        return eventosDelAdmin.editar(usuarioId(admin), id, pedido);
    }

    @Operation(summary = "Los premios de un evento", description = "También si todavía no se publicó.")
    @GetMapping("/eventos/{id}/premios")
    public List<PremioResponse> premiosCargados(@PathVariable long id) {
        return premios.de(id);
    }

    @Operation(summary = "Cargar los premios de un evento",
            description = "Uno por puesto, en texto libre. Reemplaza los que había; una lista vacía los borra.")
    @PostMapping("/eventos/{id}/premios")
    public List<PremioResponse> premios(@PathVariable long id, @Valid @RequestBody PremiosRequest pedido) {
        return premios.guardar(id, pedido.premios());
    }

    @Operation(summary = "Borrar un evento con sus resultados y partidos (RF-07)")
    @DeleteMapping("/eventos/{id}")
    public ResponseEntity<Void> borrarEvento(@PathVariable long id) {
        eventosDelAdmin.cancelar(id);
        return ResponseEntity.noContent().build();
    }

    // --------------------------------------------------------------- jugadores

    @Operation(summary = "Cuentas de jugadores", description = "Por nombre, con cuántas sanciones tiene cada una.")
    @GetMapping("/jugadores")
    public List<CuentaJugadorResponse> cuentas() {
        return cuentasDeJugadores.cuentas();
    }

    @Operation(summary = "Una cuenta de jugador", description = "Sus sanciones, lo que jugó y los historiales sumados.")
    @GetMapping("/jugadores/{id}")
    public CuentaJugadorResponse.Detalle cuenta(@PathVariable long id) {
        return cuentasDeJugadores.detalle(id);
    }

    @Operation(summary = "Jugadores sin cuenta", description = "Los que anotó una tienda y ya jugaron algo.")
    @GetMapping("/jugadores/sin-cuenta")
    public List<HistorialSinCuenta> sinCuenta() {
        return historiales.sinCuenta();
    }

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

    @Operation(summary = "Equipos de las tiendas",
            description = "Una fila por persona y tienda, con su rol (DUENO, ORGANIZADOR o JUEZ).")
    @GetMapping("/usuarios")
    public List<UsuarioResponse> usuariosDeTienda() {
        return usuarios.listar();
    }

    @Operation(summary = "Jueces asignados a un evento (B15)")
    @GetMapping("/eventos/{id}/jueces")
    public List<JuezEventoResponse> jueces(@PathVariable long id) {
        return juecesDelEvento.deEvento(id);
    }

    @Operation(summary = "Asignar un juez a un evento (B15)",
            description = "Solo a quien ya es juez de alguna tienda. Le llega un mail y acepta o rechaza desde Mi cuenta.")
    @PostMapping("/eventos/{id}/jueces")
    public List<JuezEventoResponse> asignarJuez(@AuthenticationPrincipal Jwt admin, @PathVariable long id,
                                                @Valid @RequestBody AsignarJuezRequest pedido) {
        return juecesDelEvento.asignar(usuarioId(admin), id, pedido.usuario());
    }

    @Operation(summary = "Sacar un juez asignado (B15)")
    @DeleteMapping("/jueces/{asignacionId}")
    public List<JuezEventoResponse> quitarJuez(@PathVariable long asignacionId) {
        return juecesDelEvento.quitar(asignacionId);
    }

    @Operation(summary = "Cambiar la contraseña de una cuenta de equipo", description = "Corta sus sesiones abiertas.")
    @PostMapping("/usuarios/{id}/clave")
    public UsuarioResponse cambiarClave(@PathVariable long id, @Valid @RequestBody ClaveRequest pedido) {
        return usuarios.cambiarClave(id, pedido.password());
    }

    @Operation(summary = "Activar una cuenta de equipo")
    @PostMapping("/usuarios/{id}/activar")
    public UsuarioResponse activarUsuario(@PathVariable long id) {
        return usuarios.activar(id);
    }

    @Operation(summary = "Desactivar una cuenta de equipo",
            description = "No puede entrar y se cortan sus sesiones; no se borra nada.")
    @PostMapping("/usuarios/{id}/desactivar")
    public UsuarioResponse desactivarUsuario(@PathVariable long id) {
        return usuarios.desactivar(id);
    }

    @Operation(summary = "Borrar una cuenta de equipo", description = "Los eventos que cargó quedan.")
    @DeleteMapping("/usuarios/{id}")
    public ResponseEntity<Void> borrarUsuario(@PathVariable long id) {
        usuarios.borrar(id);
        return ResponseEntity.noContent().build();
    }

    // ----------------------------------------------------------------- helpers

    private ResponseEntity<EventoResponse> creada(long id) {
        return ResponseEntity.created(URI.create("/api/eventos/" + id)).body(eventos.resumen(id));
    }

    /** Id del admin logueado, del claim "uid" del token (para guardar quién cargó cada evento). */
    private static Long usuarioId(Jwt admin) {
        Object uid = admin == null ? null : admin.getClaim("uid");
        return uid instanceof Number n ? n.longValue() : null;
    }
}

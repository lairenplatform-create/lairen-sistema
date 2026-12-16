package com.lairen.torneo.controller;

import com.lairen.torneo.config.OpenApiConfig;
import com.lairen.torneo.dto.CrearEspecialRequest;
import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.dto.InvitacionResponse;
import com.lairen.torneo.dto.AsignarJuezRequest;
import com.lairen.torneo.dto.JuezEventoResponse;
import com.lairen.torneo.dto.InvitarRequest;
import com.lairen.torneo.dto.JugadorResponse;
import com.lairen.torneo.dto.JugadorUnidoResponse;
import com.lairen.torneo.dto.MergeRequest;
import com.lairen.torneo.dto.NoJugadaRequest;
import com.lairen.torneo.dto.SemanaRequest;
import com.lairen.torneo.dto.ClaveRequest;
import com.lairen.torneo.dto.SemanaResponse;
import com.lairen.torneo.dto.UsuarioResponse;
import com.lairen.torneo.dto.PremiosRequest;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.service.EquipoService;
import com.lairen.torneo.service.InscripcionService;
import com.lairen.torneo.service.PremioService;
import com.lairen.torneo.service.JuezEventoService;
import com.lairen.torneo.service.EventoService;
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
import org.springframework.web.bind.annotation.RestController;

/** Endpoints del panel de admin. Todos necesitan el JWT del login (Authorization: Bearer ...). */
@Tag(name = "Admin")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_JWT)
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final SemanaService semanas;
    private final EventoService eventos;
    private final JugadorService jugadores;
    private final UsuarioService usuarios;
    private final EquipoService equipos;
    private final PremioService premios;
    private final JuezEventoService juecesDelEvento;
    private final InscripcionService inscripcion;

    // ----------------------------------------------------------------- semanas

    @Operation(summary = "Crear una semana", description = "400 si ya existe. "
            + "(Al cargar un evento, la semana también se crea sola si no existe.)")
    @PostMapping("/semanas")
    public ResponseEntity<SemanaResponse> crearSemana(@Valid @RequestBody SemanaRequest pedido) {
        SemanaResponse semana = semanas.crear(pedido.numero());
        return ResponseEntity.created(URI.create("/api/admin/semanas/" + semana.numero())).body(semana);
    }

    @Operation(summary = "Borrar una semana vacía", description = "400 si tiene eventos (primero hay que borrarlos).")
    @DeleteMapping("/semanas/{numero}")
    public ResponseEntity<Void> borrarSemana(@PathVariable int numero) {
        semanas.borrar(numero);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Marcar que una tienda no hizo su evento esa semana (RF-09)",
            description = "El evento vale 0 para todos en la tabla general. La semana se crea si no existe.")
    @PostMapping("/semanas/{numero}/no-jugada")
    public ResponseEntity<EventoResponse> noJugada(@Parameter(description = "Número de semana") @PathVariable int numero,
                                                  @Valid @RequestBody NoJugadaRequest pedido,
                                                  @AuthenticationPrincipal Jwt admin) {
        long id = eventos.marcarNoJugada(pedido.tiendaId(), numero, usuarioId(admin));
        return creada(id);
    }

    // ------------------------------------------------------------------ eventos

    @Operation(summary = "Crear un especial", description = "Copa, Regional, Clasificatorio, Nacional, Winter o Summer Cup en "
            + "una tienda. Lo llevan el equipo de la tienda y el admin.")
    @PostMapping("/eventos")
    public ResponseEntity<EventoResponse> crearEspecial(@Valid @RequestBody CrearEspecialRequest pedido, @AuthenticationPrincipal Jwt admin) {
        EventoResponse evento = inscripcion.crearEspecial(usuarioId(admin), pedido);
        return ResponseEntity.created(URI.create("/api/eventos/" + evento.id())).body(evento);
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
        eventos.borrar(id);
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

    @Operation(summary = "Invitaciones pendientes a los equipos", description = "De todas las tiendas.")
    @GetMapping("/invitaciones")
    public List<InvitacionResponse> invitaciones() {
        return equipos.todasLasInvitaciones();
    }

    @Operation(summary = "Invitar a alguien al equipo de una tienda",
            description = "Por su mail o su usuario; tiene que tener cuenta con el mail confirmado. Le llega un mail "
                    + "y la acepta desde Mi cuenta.")
    @PostMapping("/tiendas/{tiendaId}/invitaciones")
    public ResponseEntity<InvitacionResponse> invitar(@AuthenticationPrincipal Jwt admin, @PathVariable long tiendaId,
                                                      @Valid @RequestBody InvitarRequest pedido) {
        InvitacionResponse invitacion = equipos.invitarComoAdmin(usuarioId(admin), tiendaId, pedido.usuario(), pedido.rol());
        return ResponseEntity.created(URI.create("/api/admin/invitaciones/" + invitacion.id())).body(invitacion);
    }

    @Operation(summary = "Cancelar una invitación")
    @DeleteMapping("/invitaciones/{id}")
    public ResponseEntity<Void> cancelarInvitacion(@PathVariable long id) {
        equipos.cancelarComoAdmin(id);
        return ResponseEntity.noContent().build();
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

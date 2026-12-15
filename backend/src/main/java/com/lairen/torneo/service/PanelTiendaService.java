package com.lairen.torneo.service;

import com.lairen.torneo.dto.FechaResponse;
import com.lairen.torneo.dto.PremiosRequest.Premio;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lo que puede hacer un usuario de tienda: lo mismo que el admin con las fechas, pero solo con las de
 * su tienda. Además, una vez que la semana cierra (las tres tiendas con su fecha definitiva), ya no
 * puede borrar su fecha: eso queda para el admin.
 *
 * La tienda sale siempre de la base (no del token), así si un admin borra al usuario, deja de poder
 * hacer cambios en el momento.
 */
@Service
@RequiredArgsConstructor
public class PanelTiendaService {

    private final UsuarioRepository usuarios;
    private final FechaRepository fechas;
    private final TiendaRepository tiendas;
    private final FechaService fechaService;
    private final PremioService premioService;

    /** La tienda del usuario logueado. */
    public Tienda tiendaDe(Long usuarioId) {
        Usuario usuario = usuarioId == null ? null : usuarios.buscarConTienda(usuarioId).orElse(null);
        if (usuario == null || usuario.getTienda() == null) {
            throw new SinPermisoException("Tu usuario ya no tiene una tienda asignada. Pedile ayuda al admin.");
        }
        return usuario.getTienda();
    }

    /** Los datos de la tienda del usuario logueado. */
    @Transactional(readOnly = true)
    public TiendaResponse miTienda(Long usuarioId) {
        return TiendaResponse.de(tiendaDe(usuarioId));
    }

    @Transactional(readOnly = true)
    public List<FechaResponse> fechas(Long usuarioId) {
        return fechas.listarDeTienda(tiendaDe(usuarioId).getId()).stream().map(FechaResponse::paraTienda).toList();
    }

    public void borrar(Long usuarioId, long fechaId) {
        Fecha fecha = propia(usuarioId, fechaId);
        if (semanaCerrada(fecha)) {
            throw new SinPermisoException("La semana " + fecha.getSemana().getNumero()
                    + " ya cerró: para borrar esta fecha hablá con el admin");
        }
        fechaService.borrar(fechaId);
    }

    /** Los premios se pueden cargar o corregir siempre, aun con la semana cerrada: no cambian ninguna tabla. */
    public List<PremioResponse> guardarPremios(Long usuarioId, long fechaId, List<Premio> premios) {
        propia(usuarioId, fechaId);
        return premioService.guardar(fechaId, premios);
    }

    /** @return id de la fecha no jugada */
    public long marcarNoJugada(Long usuarioId, int semana) {
        return fechaService.marcarNoJugada(tiendaDe(usuarioId).getId(), semana, usuarioId);
    }

    /** La fecha, si es de la tienda del usuario (con tienda, semana y quién la cargó). */
    public Fecha propia(Long usuarioId, long fechaId) {
        return deSuTienda(usuarioId, fechas.buscarConDetalle(fechaId), fechaId);
    }

    /**
     * La fecha bloqueada para escribir, si es de la tienda del usuario. Primero bloquea, así el estado que
     * se mira después es el último.
     */
    public Fecha propiaBloqueada(Long usuarioId, long fechaId) {
        return deSuTienda(usuarioId, fechas.bloquear(fechaId), fechaId);
    }

    private Fecha deSuTienda(Long usuarioId, Optional<Fecha> buscada, long fechaId) {
        long tiendaId = tiendaDe(usuarioId).getId();
        Fecha fecha = buscada.orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        if (!fecha.getTienda().getId().equals(tiendaId)) {
            throw new SinPermisoException("Esa fecha es de " + fecha.getTienda().getNombre() + ", no de tu tienda");
        }
        return fecha;
    }

    /** Igual que en las tablas: una fecha por tienda y todas definitivas. */
    private boolean semanaCerrada(Fecha fecha) {
        List<Fecha> deLaSemana = fechas.listarPorSemana(fecha.getSemana().getId());
        return deLaSemana.size() == tiendas.contar() && deLaSemana.stream().allMatch(Fecha::isDefinitiva);
    }
}

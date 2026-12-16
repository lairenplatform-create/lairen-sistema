package com.lairen.torneo.service;

import com.lairen.torneo.dto.FechaResponse;
import com.lairen.torneo.dto.PremiosRequest.Premio;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lo que puede hacer el equipo de una tienda (dueños, organizadores y jueces): lo mismo que el admin con
 * las fechas, pero solo con las de su tienda. Además, una vez que la semana cierra (las tres tiendas con
 * su fecha definitiva), ya no puede borrar su fecha: eso queda para el admin.
 *
 * Una persona puede estar en varios equipos (B1). En los pedidos de una fecha manda la tienda de la fecha;
 * en los demás, la que eligió en el front (header X-Tienda), o la única si está en un solo equipo.
 * El equipo sale siempre de la base (no del token): sacar a alguien corta sus permisos en el momento.
 *
 * Cada pedido dice qué tarea es (B2): el día de la fecha lo lleva todo el equipo; las fechas, el dueño y los
 * organizadores; el equipo, solo el dueño.
 */
@Service
@RequiredArgsConstructor
public class PanelTiendaService {

    /** La tienda en la que trabaja la persona, cuando está en varios equipos. */
    public static final String HEADER_TIENDA = "X-Tienda";

    private final MiembroTiendaRepository miembros;
    private final FechaRepository fechas;
    private final TiendaRepository tiendas;
    private final FechaService fechaService;
    private final PremioService premioService;

    /**
     * La tienda en la que trabaja la persona logueada, si su rol puede hacer esa tarea.
     *
     * @param tiendaId la que eligió (header X-Tienda); null si está en un solo equipo
     */
    public Tienda tiendaDe(Long usuarioId, Long tiendaId, Tarea tarea) {
        return miembroDe(usuarioId, tiendaId, tarea).getTienda();
    }

    /** Su lugar en el equipo de la tienda en la que trabaja, si su rol puede hacer esa tarea. */
    public MiembroTienda miembroDe(Long usuarioId, Long tiendaId, Tarea tarea) {
        List<MiembroTienda> equipos = usuarioId == null ? List.of()
                : miembros.listarDe(usuarioId).stream().filter(MiembroTienda::activo).toList();
        if (equipos.isEmpty()) {
            throw new SinPermisoException("No estás en el equipo de ninguna tienda. Pedile ayuda al admin.");
        }
        if (tiendaId == null && equipos.size() > 1) {
            throw new DatoInvalidoException("Estás en el equipo de varias tiendas: elegí en cuál trabajar.");
        }
        MiembroTienda miembro = tiendaId == null ? equipos.getFirst() : equipos.stream()
                .filter(m -> m.getTienda().getId().equals(tiendaId)).findFirst()
                .orElseThrow(() -> new SinPermisoException("No estás en el equipo de esa tienda."));
        return controlar(miembro, tarea);
    }

    /** Los datos de la tienda en la que trabaja. */
    @Transactional(readOnly = true)
    public TiendaResponse miTienda(Long usuarioId, Long tiendaId) {
        return TiendaResponse.de(tiendaDe(usuarioId, tiendaId, Tarea.EL_DIA));
    }

    @Transactional(readOnly = true)
    public List<FechaResponse> fechas(Long usuarioId, Long tiendaId) {
        return fechas.listarDeTienda(tiendaDe(usuarioId, tiendaId, Tarea.EL_DIA).getId()).stream()
                .map(FechaResponse::paraTienda).toList();
    }

    public void borrar(Long usuarioId, long fechaId) {
        Fecha fecha = propia(usuarioId, fechaId, Tarea.FECHAS);
        if (semanaCerrada(fecha)) {
            throw new SinPermisoException("La semana " + fecha.getSemana().getNumero()
                    + " ya cerró: para borrar esta fecha hablá con el admin");
        }
        fechaService.borrar(fechaId);
    }

    /** Los premios se pueden cargar o corregir siempre, aun con la semana cerrada: no cambian ninguna tabla. */
    public List<PremioResponse> guardarPremios(Long usuarioId, long fechaId, List<Premio> premios) {
        propia(usuarioId, fechaId, Tarea.FECHAS);
        return premioService.guardar(fechaId, premios);
    }

    /** @return id de la fecha no jugada */
    public long marcarNoJugada(Long usuarioId, Long tiendaId, int semana) {
        return fechaService.marcarNoJugada(delTorneo(usuarioId, tiendaId, Tarea.FECHAS).getId(), semana, usuarioId);
    }

    /** Su tienda, si juega el torneo Entretienda: las fechas y las semanas son del torneo (B3). */
    public Tienda delTorneo(Long usuarioId, Long tiendaId, Tarea tarea) {
        return FechaService.delTorneo(tiendaDe(usuarioId, tiendaId, tarea));
    }

    /** La fecha, si es de una tienda en cuyo equipo está y su rol puede esa tarea (con tienda, semana y quién la cargó). */
    public Fecha propia(Long usuarioId, long fechaId, Tarea tarea) {
        return deSuTienda(usuarioId, fechas.buscarConDetalle(fechaId), fechaId, tarea);
    }

    /**
     * La fecha bloqueada para escribir, si es de una tienda en cuyo equipo está y su rol puede esa tarea. Primero
     * bloquea, así el estado que se mira después es el último.
     */
    public Fecha propiaBloqueada(Long usuarioId, long fechaId, Tarea tarea) {
        return deSuTienda(usuarioId, fechas.bloquear(fechaId), fechaId, tarea);
    }

    private Fecha deSuTienda(Long usuarioId, Optional<Fecha> buscada, long fechaId, Tarea tarea) {
        Fecha fecha = buscada.orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        MiembroTienda miembro = (usuarioId == null ? Optional.<MiembroTienda>empty()
                : miembros.buscar(usuarioId, fecha.getTienda().getId()))
                .orElseThrow(() -> new SinPermisoException(
                        "Esa fecha es de " + fecha.getTienda().getNombre() + " y no estás en su equipo"));
        controlar(miembro, tarea);
        return fecha;
    }

    /** Que su rol pueda hacer la tarea. */
    private static MiembroTienda controlar(MiembroTienda miembro, Tarea tarea) {
        if (!miembro.activo()) {
            throw new SinPermisoException(miembro.getTienda().getNombre() + " está pausada: hablá con el admin.");
        }
        if (!miembro.getRol().puede(tarea)) {
            String tienda = miembro.getTienda().getNombre();
            throw new SinPermisoException(switch (tarea) {
                case EQUIPO -> "El equipo de " + tienda + " lo arma su dueño.";
                case FECHAS -> "Las fechas de " + tienda + " las manejan su dueño y los organizadores.";
                case EL_DIA -> "No podés llevar las fechas de " + tienda + ".";
                case PAGINA -> "La página de " + tienda + " la edita su dueño.";
            });
        }
        return miembro;
    }

    /** Igual que en las tablas: una fecha por tienda y todas definitivas. */
    private boolean semanaCerrada(Fecha fecha) {
        List<Fecha> deLaSemana = fechas.listarPorSemana(fecha.getSemana().getId());
        return deLaSemana.size() == tiendas.contarDelTorneo() && deLaSemana.stream().allMatch(Fecha::isDefinitiva);
    }
}

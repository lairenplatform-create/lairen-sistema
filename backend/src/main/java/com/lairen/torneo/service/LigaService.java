package com.lairen.torneo.service;

import com.lairen.torneo.dto.AjusteLigaRequest;
import com.lairen.torneo.dto.LigaRequest;
import com.lairen.torneo.dto.LigaResponse;
import com.lairen.torneo.entity.AjusteLiga;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.repository.AjusteLigaRepository;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * B16: la liga de una tienda. La arman el dueño, los organizadores o el admin: reglas, fechas (torneos de la tienda)
 * y ajustes. Las reglas no se cambian una vez arrancada. La tabla es pública y se calcula en cada consulta.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class LigaService {

    private final LigaRepository ligas;
    private final AjusteLigaRepository ajustes;
    private final EventoRepository eventos;
    private final JugadorRepository jugadores;
    private final UsuarioRepository usuarios;
    private final PanelTiendaService panel;
    private final TablaService tablas;

    // ------------------------------------------------------------------ público

    @Transactional(readOnly = true)
    public List<LigaResponse> deTienda(long tiendaId) {
        return ligas.listarDeTienda(tiendaId).stream().map(this::respuesta).toList();
    }

    @Transactional(readOnly = true)
    public LigaResponse.Tabla tabla(long ligaId) {
        Liga liga = liga(ligaId);
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        List<AjusteLiga> suyos = ajustes.listarDeLiga(ligaId);
        List<Evento> terminadas = fechas.stream().filter(f -> f.getEstado() == EstadoEvento.TERMINADA).toList();
        return new LigaResponse.Tabla(LigaResponse.de(liga, fechas),
                tablas.tablaLiga(liga.reglas(), terminadas,
                        suyos.stream().map(a -> Map.entry(a.getJugador().getId(), a.getPuntos())).toList()),
                suyos.stream().map(LigaResponse.Ajuste::de).toList());
    }

    // ------------------------------------------------------------------ la tienda

    @Transactional(readOnly = true)
    public List<LigaResponse> mias(Long usuarioId, Long tiendaId) {
        return deTienda(panel.tiendaDe(usuarioId, tiendaId, Tarea.EVENTOS).getId());
    }

    public LigaResponse crear(Long usuarioId, Long tiendaId, LigaRequest pedido) {
        Liga liga = ligas.guardar(new Liga(panel.tiendaDe(usuarioId, tiendaId, Tarea.EVENTOS), pedido.nombre().strip(),
                pedido.reglas(), usuarios.referencia(usuarioId)));
        log.info("Liga {} creada en {}", liga.getNombre(), liga.getTienda().getNombre());
        return respuesta(liga);
    }

    public LigaResponse editar(Long usuarioId, long ligaId, LigaRequest pedido) {
        Liga liga = propia(usuarioId, ligaId);
        if (!pedido.reglas().equals(liga.reglas())) {
            if (LigaResponse.arrancada(eventos.listarFechasDe(ligaId))) {
                throw new DatoInvalidoException("La liga ya arrancó: las reglas no se cambian.");
            }
            liga.cambiarReglas(pedido.reglas());
        }
        liga.setNombre(pedido.nombre().strip());
        return respuesta(liga);
    }

    public void borrar(Long usuarioId, long ligaId) {
        Liga liga = propia(usuarioId, ligaId);
        List<Evento> fechas = eventos.listarFechasDe(ligaId);
        if (LigaResponse.arrancada(fechas)) {
            throw new DatoInvalidoException("La liga ya arrancó: no se puede borrar.");
        }
        fechas.forEach(f -> f.setLiga(null));
        ligas.borrar(liga);
    }

    /** Suma un torneo de la tienda como fecha de la liga. */
    public LigaResponse sumarFecha(Long usuarioId, long ligaId, long eventoId) {
        Liga liga = propia(usuarioId, ligaId);
        Evento evento = eventos.buscarPorId(eventoId).orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        if (!evento.getTienda().equals(liga.getTienda())
                || (evento.getTipo() != TipoEvento.TORNEO && evento.getTipo() != TipoEvento.FECHA_LIGA)) {
            throw new DatoInvalidoException("Solo los torneos de " + liga.getTienda().getNombre() + " pueden ser fechas de su liga.");
        }
        if (evento.getLiga() != null && !evento.getLiga().equals(liga)) {
            throw new DatoInvalidoException("Ese evento ya es fecha de " + evento.getLiga().getNombre() + ".");
        }
        evento.setLiga(liga);
        eventos.flush();
        return respuesta(liga);
    }

    public LigaResponse sacarFecha(Long usuarioId, long ligaId, long eventoId) {
        Liga liga = propia(usuarioId, ligaId);
        Evento evento = eventos.listarFechasDe(ligaId).stream().filter(f -> f.getId() == eventoId).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Ese evento no es fecha de " + liga.getNombre()));
        if (evento.getEstado() == EstadoEvento.EN_CURSO || evento.getEstado() == EstadoEvento.TERMINADA) {
            throw new DatoInvalidoException("Esa fecha ya se jugó: no se puede sacar de la liga.");
        }
        evento.setLiga(null);
        eventos.flush();
        return respuesta(liga);
    }

    public LigaResponse.Tabla ajustar(Long usuarioId, long ligaId, AjusteLigaRequest pedido) {
        Liga liga = propia(usuarioId, ligaId);
        if (pedido.puntos() == 0) {
            throw new DatoInvalidoException("El ajuste tiene que sumar o restar algo.");
        }
        var jugador = jugadores.buscarPorId(pedido.jugadorId())
                .orElseThrow(() -> new NoEncontradoException("No existe el jugador " + pedido.jugadorId()));
        ajustes.guardar(new AjusteLiga(liga, jugador, pedido.puntos(), pedido.motivo().strip(), usuarios.referencia(usuarioId)));
        ajustes.flush();
        return tabla(ligaId);
    }

    public LigaResponse.Tabla quitarAjuste(Long usuarioId, long ligaId, long ajusteId) {
        propia(usuarioId, ligaId);
        AjusteLiga ajuste = ajustes.buscarPorId(ajusteId).filter(a -> a.getLiga().getId() == ligaId)
                .orElseThrow(() -> new NoEncontradoException("No existe ese ajuste en la liga"));
        ajustes.borrar(ajuste);
        ajustes.flush();
        return tabla(ligaId);
    }

    // ------------------------------------------------------------------ interno

    private Liga liga(long ligaId) {
        return ligas.buscarConTienda(ligaId).orElseThrow(() -> new NoEncontradoException("No existe la liga " + ligaId));
    }

    private Liga propia(Long usuarioId, long ligaId) {
        Liga liga = liga(ligaId);
        panel.controlarEnTienda(usuarioId, liga.getTienda(), Tarea.EVENTOS);
        return liga;
    }

    private LigaResponse respuesta(Liga liga) {
        return LigaResponse.de(liga, eventos.listarFechasDe(liga.getId()));
    }
}

package com.lairen.torneo.service;

import com.lairen.torneo.dto.EntretiendaRequest;
import com.lairen.torneo.dto.publico.EntretiendaResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.dto.publico.TablaResponse;
import com.lairen.torneo.entity.Entretienda;
import com.lairen.torneo.entity.EstadoPedido;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.repository.EntretiendaRepository;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.service.tabla.TablaGeneral;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** B19: los Entretienda. Los arma el admin eligiendo ligas; el inicio muestra el último. */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class EntretiendaService {

    private final EntretiendaRepository entretiendas;
    private final LigaRepository ligas;
    private final UsuarioRepository usuarios;
    private final TablaService tablas;

    @Transactional(readOnly = true)
    public List<EntretiendaResponse> listar() {
        return entretiendas.listarTodos().stream().map(EntretiendaResponse::de).toList();
    }

    /** La tabla del último creado; vacía si todavía no hay ninguno. */
    @Transactional(readOnly = true)
    public TablaResponse tablaActual() {
        return tabla(entretiendas.ultimo());
    }

    @Transactional(readOnly = true)
    public TablaResponse tabla(long id) {
        return tabla(Optional.of(buscar(id)));
    }

    private TablaResponse tabla(Optional<Entretienda> entretienda) {
        TablaGeneral tabla = tablas.tablaGeneral(entretienda.orElse(null));
        return new TablaResponse(entretienda.map(EntretiendaResponse::de).orElse(null), tabla.provisoria(),
                tabla.filas().stream().map(f -> new TablaResponse.Fila(f.posicion(), new JugadorRef(f.jugadorId(), f.nombre()),
                        f.eventosJugados(), f.total(), f.promedioOponente(), f.semanas())).toList());
    }

    public EntretiendaResponse crear(Long adminId, EntretiendaRequest pedido) {
        Entretienda e = new Entretienda(pedido.nombre().strip(), usuarios.referencia(adminId));
        e.cambiarLigas(aprobadas(pedido.ligas()));
        entretiendas.guardar(e);
        log.info("Entretienda {} creado con {} ligas", e.getNombre(), e.getLigas().size());
        return EntretiendaResponse.de(e);
    }

    public EntretiendaResponse editar(long id, EntretiendaRequest pedido) {
        Entretienda e = buscar(id);
        e.setNombre(pedido.nombre().strip());
        e.cambiarLigas(aprobadas(pedido.ligas()));
        return EntretiendaResponse.de(e);
    }

    public void borrar(long id) {
        entretiendas.borrar(buscar(id));
    }

    private List<Liga> aprobadas(List<Long> ids) {
        return ids.stream().distinct().map(id -> ligas.buscarPorId(id)
                .filter(l -> l.getEstado() == EstadoPedido.APROBADO)
                .orElseThrow(() -> new DatoInvalidoException("La liga " + id + " no existe o no está aprobada."))).toList();
    }

    private Entretienda buscar(long id) {
        return entretiendas.buscarPorId(id).orElseThrow(() -> new NoEncontradoException("No existe el Entretienda " + id));
    }
}

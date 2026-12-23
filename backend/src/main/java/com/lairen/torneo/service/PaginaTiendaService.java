package com.lairen.torneo.service;

import static com.lairen.torneo.service.PedidoTiendaService.dias;
import static com.lairen.torneo.service.PedidoTiendaService.vacioANull;

import com.lairen.torneo.dto.PaginaTiendaRequest;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.Horario;
import com.lairen.torneo.entity.LogoDeTienda;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.TiendaSeguida;
import com.lairen.torneo.repository.LogoDeTiendaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.TiendaSeguidaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** La página de cada tienda (B4): la ven todos y la edita su dueño; el logo lo suben el dueño o el admin. */
@Slf4j
@Service
@Transactional
@RequiredArgsConstructor
public class PaginaTiendaService {

    static final int MAX_LOGO = 300 * 1024;

    private final TiendaRepository tiendas;
    private final LogoDeTiendaRepository logos;
    private final PanelTiendaService panel;
    private final TiendaSeguidaRepository seguidas;
    private final UsuarioRepository usuarios;

    /** Las tiendas que se ven (todas menos las pausadas), por nombre. */
    @Transactional(readOnly = true)
    public List<TiendaResponse> activas() {
        return tiendas.listarPorNombre().stream().filter(t -> !t.isPausada()).map(TiendaResponse::de).toList();
    }

    @Transactional(readOnly = true)
    public TiendaResponse publica(long tiendaId) {
        return TiendaResponse.de(visible(tiendaId));
    }

    @Transactional(readOnly = true)
    public LogoDeTienda logo(long tiendaId) {
        visible(tiendaId);
        return logos.buscarDe(tiendaId).orElseThrow(() -> new NoEncontradoException("La tienda no tiene logo."));
    }

    /** La de su equipo, para editarla en "Mi página". */
    @Transactional(readOnly = true)
    public TiendaResponse mia(Long usuarioId, Long tiendaId) {
        return TiendaResponse.de(panel.tiendaDe(usuarioId, tiendaId, Tarea.PAGINA));
    }

    public TiendaResponse guardar(Long usuarioId, Long tiendaId, PaginaTiendaRequest p) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.PAGINA);
        String nombre = p.nombre().strip();
        if (!nombre.equalsIgnoreCase(tienda.getNombre()) && tiendas.existeConNombre(nombre)) {
            throw new DatoInvalidoException("Ya hay una tienda con ese nombre.");
        }
        tienda.editar(new Tienda.Pagina(nombre, vacioANull(p.presentacion()), horarios(p.horarios()), p.direccion().strip(),
                p.provincia().strip(), vacioANull(p.ciudad()), instagram(p.instagram()), vacioANull(p.whatsapp()),
                vacioANull(p.web())));
        log.info("Página de {} ({}) editada por el usuario {}", tienda.getNombre(), tienda.getId(), usuarioId);
        return TiendaResponse.de(tienda);
    }

    /** El dueño sube el logo de su tienda, desde Mi página. */
    public TiendaResponse subirMiLogo(Long usuarioId, Long tiendaId, byte[] datos) {
        return subirLogo(panel.tiendaDe(usuarioId, tiendaId, Tarea.PAGINA).getId(), datos);
    }

    /** El admin sube el logo (PNG, JPG o WebP, hasta 300 KB); reemplaza al anterior. */
    public TiendaResponse subirLogo(long tiendaId, byte[] datos) {
        String tipo = controlarLogo(datos);
        Tienda tienda = tiendas.buscarPorId(tiendaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId));
        LogoDeTienda logo = logos.buscarDe(tiendaId).orElseGet(() -> new LogoDeTienda(tienda));
        logo.cambiar(tipo, datos);
        logos.guardar(logo); // después de cargarle la imagen: el id lo da la base al insertar
        log.info("Logo nuevo para {} ({})", tienda.getNombre(), tiendaId);
        return TiendaResponse.de(tienda);
    }

    /** Los ids de las tiendas que sigue la cuenta. */
    @Transactional(readOnly = true)
    public List<Long> seguidas(Long usuarioId) {
        return seguidas.idsDeTiendas(usuarioId);
    }

    public void seguir(Long usuarioId, long tiendaId) {
        Tienda tienda = visible(tiendaId);
        if (seguidas.buscar(usuarioId, tiendaId).isEmpty()) {
            seguidas.guardar(new TiendaSeguida(usuarios.referencia(usuarioId), tienda));
        }
    }

    public void dejarDeSeguir(Long usuarioId, long tiendaId) {
        seguidas.buscar(usuarioId, tiendaId).ifPresent(seguidas::borrar);
    }

    // ------------------------------------------------------------------ piezas

    private Tienda visible(long tiendaId) {
        return tiendas.buscarPorId(tiendaId).filter(t -> !t.isPausada())
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + tiendaId));
    }

    /** Días válidos, sin repetir, en orden de la semana. */
    private static List<Horario> horarios(List<PaginaTiendaRequest.HorarioRequest> pedidos) {
        List<String> nombres = pedidos.stream().map(h -> h.dia().strip()).toList();
        dias(nombres); // valida que sean días de la semana
        if (Set.copyOf(nombres).size() != nombres.size()) {
            throw new DatoInvalidoException("Cada día va una sola vez.");
        }
        if (pedidos.stream().anyMatch(h -> h.desde().equals(h.hasta()))) {
            throw new DatoInvalidoException("La hora de cierre tiene que ser distinta a la de apertura.");
        }
        return pedidos.stream()
                .map(h -> new Horario(h.dia().strip(), h.desde(), h.hasta()))
                .sorted(Comparator.comparing(h -> PedidoTiendaService.DIAS.indexOf(h.dia())))
                .toList();
    }

    /** Que sea una imagen y no pese de más; devuelve el tipo. */
    static String controlarLogo(byte[] datos) {
        String tipo = tipoDeImagen(datos);
        if (datos.length > MAX_LOGO) {
            throw new DatoInvalidoException("El logo tiene que pesar menos de 300 KB.");
        }
        return tipo;
    }

    /** Por los primeros bytes, no por lo que dice el navegador: así nunca se sirve otra cosa como imagen. */
    static String tipoDeImagen(byte[] d) {
        if (d.length > 8 && (d[0] & 0xff) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G') {
            return "image/png";
        }
        if (d.length > 3 && (d[0] & 0xff) == 0xff && (d[1] & 0xff) == 0xd8 && (d[2] & 0xff) == 0xff) {
            return "image/jpeg";
        }
        if (d.length > 12 && new String(d, 0, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("RIFF")
                && new String(d, 8, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("WEBP")) {
            return "image/webp";
        }
        throw new DatoInvalidoException("La imagen tiene que ser PNG, JPG o WebP.");
    }

    private static String instagram(String usuario) {
        return usuario == null ? null : vacioANull(usuario.strip().replaceFirst("^@", ""));
    }
}

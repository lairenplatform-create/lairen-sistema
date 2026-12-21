package com.lairen.torneo;

import com.lairen.torneo.entity.Entretienda;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.service.tabla.ReglasLiga;
import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.EntretiendaRepository;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.LigaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Carga datos de prueba directo en la base: eventos con su standing y sus partidos (lo que en S7 va a
 * producir el cierre de un evento). Se usa con @Import(CargaDePrueba.class).
 *
 * <pre>
 * long id = carga.evento(dealers, 1, EstadoEvento.TERMINADA)
 *         .resultado(mateo, 1, 6).resultado(carlos, 2, 0)
 *         .ganada(1, 1, mateo, carlos, 2, 1)
 *         .guardar();
 * </pre>
 */
@TestComponent
public class CargaDePrueba {

    /** 28/11/2025 02:00 UTC = 27/11/2025 23:00 en Buenos Aires. */
    public static final Instant INICIO = Instant.ofEpochSecond(1764295200L);
    public static final LocalDate DIA = LocalDate.of(2025, 11, 27);
    public static final BigDecimal DATO_OPONENTE = new BigDecimal("0.5");

    private final TransactionTemplate tx;
    private final JdbcTemplate jdbc;
    private final TiendaRepository tiendas;
    private final LigaRepository ligas;
    private final EntretiendaRepository entretiendas;
    private final EventoRepository eventos;
    private final JugadorRepository jugadores;
    private final ResultadoEventoRepository resultados;
    private final PartidoRepository partidos;
    private final UsuarioRepository usuarios;
    private final MiembroTiendaRepository miembros;

    public CargaDePrueba(PlatformTransactionManager tm, JdbcTemplate jdbc, TiendaRepository tiendas,
                         LigaRepository ligas, EntretiendaRepository entretiendas, EventoRepository eventos, JugadorRepository jugadores,
                         ResultadoEventoRepository resultados, PartidoRepository partidos,
                         UsuarioRepository usuarios, MiembroTiendaRepository miembros) {
        this.tx = new TransactionTemplate(tm);
        this.jdbc = jdbc;
        this.tiendas = tiendas;
        this.ligas = ligas;
        this.entretiendas = entretiendas;
        this.eventos = eventos;
        this.jugadores = jugadores;
        this.resultados = resultados;
        this.partidos = partidos;
        this.usuarios = usuarios;
        this.miembros = miembros;
    }

    /** El admin de los tests: tiene que estar en seguridad.admins y existir en la base (B1). */
    public static final String ADMIN = "admin";
    public static final String CLAVE_ADMIN = "clave-del-admin-123";
    private static final String HASH_ADMIN = new BCryptPasswordEncoder().encode(CLAVE_ADMIN);

    /** Deja la cuenta del admin (sin email, con el modo admin y su clave), como si la hubiera registrado. */
    public void asegurarAdmin() {
        jdbc.update("""
                insert into usuario (username, password_hash, admin) values (?, ?, true)
                on conflict (username) do update set admin = true, activo = true, password_hash = excluded.password_hash""",
                ADMIN, HASH_ADMIN);
    }

    /**
     * Borra los equipos de las tiendas, las invitaciones, los pedidos de tienda y las tiendas que se registraron
     * solas, y las cuentas sin email que no son del admin.
     */
    public void limpiarEquipos() {
        jdbc.update("delete from pedido_tienda");
        jdbc.update("delete from invitacion_tienda");
        jdbc.update("delete from miembro_tienda");
        jdbc.update("delete from tienda where regla is null");
        jdbc.update("delete from usuario where email is null and username <> ?", ADMIN);
    }

    /**
     * Una cuenta con usuario y clave (sin email) en el equipo de una tienda, como las que creaba el admin antes
     * de las invitaciones (B2). Devuelve su id.
     */
    public long cuentaDeEquipo(String username, String clave, long tiendaId, RolTienda rol) {
        return tx.execute(s -> {
            Usuario usuario = usuarios.guardar(new Usuario(username, new BCryptPasswordEncoder().encode(clave)));
            miembros.guardar(new MiembroTienda(usuario, tiendas.referencia(tiendaId), rol));
            return usuario.getId();
        });
    }

    /** Suma una cuenta que ya existe al equipo de una tienda. */
    public void sumarAlEquipo(long usuarioId, long tiendaId, RolTienda rol) {
        tx.executeWithoutResult(s ->
                miembros.guardar(new MiembroTienda(usuarios.referencia(usuarioId), tiendas.referencia(tiendaId), rol)));
    }

    /** Saca a la cuenta de todos sus equipos. */
    public void sacarDeLosEquipos(long usuarioId) {
        tx.executeWithoutResult(s -> miembros.listarDe(usuarioId).forEach(miembros::borrar));
    }

    /** Le da el modo admin a una cuenta (con mail, para que le lleguen los avisos). */
    public void hacerAdmin(String username) {
        tx.executeWithoutResult(s -> usuarios.buscarPorUsername(username).orElseThrow().setAdmin(true));
    }

    /** El id de una cuenta, por su usuario. */
    public long usuarioId(String username) {
        return tx.execute(s -> usuarios.buscarPorUsername(username).orElseThrow().getId());
    }

    /** Borra eventos, ligas, Entretienda, jugadores y sus cuentas (quedan las tiendas y las cuentas sin email), y deja al admin. */
    public void limpiar() {
        jdbc.update("delete from partido");
        jdbc.update("delete from resultado_evento");
        jdbc.update("delete from premio_evento");
        jdbc.update("delete from evento");
        jdbc.update("delete from liga"); // B16: sus ajustes se van en cascada
        jdbc.update("delete from entretienda");
        jdbc.update("delete from tienda where convencion");
        jdbc.update("delete from miembro_tienda m using usuario u where m.usuario_id = u.id and u.email is not null");
        jdbc.update("delete from usuario where email is not null"); // cuentas de jugador (S3)
        jdbc.update("delete from jugador");
        asegurarAdmin();
    }

    public long tienda(ReglaEnum regla) {
        return tiendas.buscarPorRegla(regla).orElseThrow().getId();
    }

    public long jugador(String nombre) {
        return tx.execute(s -> jugadores.guardar(new Jugador(nombre)).getId());
    }

    /**
     * Un torneo de esa tienda en esa semana (la 1 es la de {@link #DIA}), como fecha de la "Liga de prueba" de la
     * tienda, que va al Entretienda "Temporada de prueba" (B19). Los dos se crean si no existen.
     */
    public EventoDePrueba evento(long tiendaId, int semana, EstadoEvento estado) {
        return new EventoDePrueba(tiendaId, semana, estado);
    }

    public class EventoDePrueba {

        private final long tiendaId;
        private final int numeroSemana;
        private final EstadoEvento estado;
        private final List<Consumer<Evento>> pasos = new ArrayList<>();
        private String cargadaPor;

        private EventoDePrueba(long tiendaId, int numeroSemana, EstadoEvento estado) {
            this.tiendaId = tiendaId;
            this.numeroSemana = numeroSemana;
            this.estado = estado;
        }

        /** Usuario que la cargó (por username). */
        public EventoDePrueba cargadaPor(String username) {
            this.cargadaPor = username;
            return this;
        }

        private boolean provisorio() {
            return estado != EstadoEvento.TERMINADA;
        }

        public EventoDePrueba resultado(long jugadorId, int posicion, int puntos) {
            return resultado(jugadorId, posicion, puntos, DATO_OPONENTE);
        }

        public EventoDePrueba resultado(long jugadorId, int posicion, int puntos, BigDecimal datoOponente) {
            pasos.add(f -> resultados.guardar(new ResultadoEvento(f, jugadores.referencia(jugadorId), posicion, puntos,
                    datoOponente, provisorio())));
            return this;
        }

        /** Partido terminado con ganador (games opcionales). */
        public EventoDePrueba ganada(int ronda, Integer mesa, long ganador, long perdedor,
                                    Integer gamesGanador, Integer gamesPerdedor) {
            return partido(ronda, String.valueOf(ronda), mesa, ganador, perdedor, ganador, gamesGanador,
                    gamesPerdedor, false);
        }

        public EventoDePrueba empate(int ronda, Integer mesa, long a, long b) {
            return partido(ronda, String.valueOf(ronda), mesa, a, b, null, null, null, false);
        }

        public EventoDePrueba enJuego(int ronda, Integer mesa, long a, long b) {
            return partido(ronda, String.valueOf(ronda), mesa, a, b, null, null, null, true);
        }

        /** Bye: cuenta como victoria del jugador que lo tuvo. */
        public EventoDePrueba bye(int ronda, long jugadorId) {
            return partido(ronda, String.valueOf(ronda), null, jugadorId, null, jugadorId, null, null, false);
        }

        /** Partido con etiqueta propia (por ejemplo, la final de un top cut). */
        public EventoDePrueba partido(int ronda, String etiqueta, Integer mesa, long a, Long b, Long ganador,
                                     Integer gamesGanador, Integer gamesPerdedor, boolean enJuego) {
            pasos.add(f -> {
                Partido p = new Partido(f, ronda, etiqueta, jugadores.referencia(a),
                        b == null ? null : jugadores.referencia(b),
                        ganador == null ? null : jugadores.referencia(ganador), provisorio());
                p.setMesa(mesa);
                p.setGamesGanador(gamesGanador);
                p.setGamesPerdedor(gamesPerdedor);
                p.setEnJuego(enJuego);
                partidos.guardar(p);
            });
            return this;
        }

        /** @return id del evento */
        public long guardar() {
            return tx.execute(s -> {
                Evento evento = new Evento(tiendas.referencia(tiendaId), TipoEvento.TORNEO, "Semana " + numeroSemana,
                        cargadaPor == null ? null : usuarios.buscarPorUsername(cargadaPor).orElseThrow());
                evento.setEstado(estado);
                evento.setInicio(INICIO.plus(Duration.ofDays(7L * (numeroSemana - 1))));
                evento.setDia(DIA.plusWeeks(numeroSemana - 1));
                evento.setLiga(ligaDePrueba(tiendaId));
                evento.setDefinitiva(estado == EstadoEvento.TERMINADA);
                eventos.guardar(evento);
                pasos.forEach(paso -> paso.accept(evento));
                return evento.getId();
            });
        }
    }

    private Liga ligaDePrueba(long tiendaId) {
        Liga liga = ligas.listarDeTienda(tiendaId).stream().filter(l -> l.getNombre().equals("Liga de prueba")).findFirst()
                .orElseGet(() -> ligas.guardar(new Liga(tiendas.referencia(tiendaId), "Liga de prueba",
                        new ReglasLiga(3, 1, 0, 0, 0, 0), false, false, null)));
        Entretienda temporada = entretiendas.ultimo().orElseGet(() -> entretiendas.guardar(new Entretienda("Temporada de prueba", null)));
        if (!temporada.getLigas().contains(liga)) {
            List<Liga> nuevas = new ArrayList<>(temporada.getLigas());
            nuevas.add(liga);
            temporada.cambiarLigas(nuevas);
        }
        return liga;
    }
}

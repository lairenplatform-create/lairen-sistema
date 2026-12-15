package com.lairen.torneo;

import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.ResultadoFecha;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Semana;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.MiembroTiendaRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoFechaRepository;
import com.lairen.torneo.repository.SemanaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.math.BigDecimal;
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
 * Carga datos de prueba directo en la base: fechas con su standing y sus partidos (lo que en S7 va a
 * producir el cierre de una fecha). Se usa con @Import(CargaDePrueba.class).
 *
 * <pre>
 * long id = carga.fecha(dealers, 1, EstadoFecha.TERMINADA)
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
    private final SemanaRepository semanas;
    private final FechaRepository fechas;
    private final JugadorRepository jugadores;
    private final ResultadoFechaRepository resultados;
    private final PartidoRepository partidos;
    private final UsuarioRepository usuarios;
    private final MiembroTiendaRepository miembros;

    public CargaDePrueba(PlatformTransactionManager tm, JdbcTemplate jdbc, TiendaRepository tiendas,
                         SemanaRepository semanas, FechaRepository fechas, JugadorRepository jugadores,
                         ResultadoFechaRepository resultados, PartidoRepository partidos,
                         UsuarioRepository usuarios, MiembroTiendaRepository miembros) {
        this.tx = new TransactionTemplate(tm);
        this.jdbc = jdbc;
        this.tiendas = tiendas;
        this.semanas = semanas;
        this.fechas = fechas;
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
     * Borra los equipos de las tiendas, las invitaciones, los pedidos de tienda y las tiendas que no son del
     * torneo, y las cuentas sin email que no son del admin.
     */
    public void limpiarEquipos() {
        jdbc.update("delete from pedido_tienda");
        jdbc.update("delete from invitacion_tienda");
        jdbc.update("delete from miembro_tienda");
        jdbc.update("delete from tienda where not en_torneo");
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

    /** Borra fechas, semanas, jugadores y sus cuentas (quedan las tiendas y las cuentas sin email), y deja al admin. */
    public void limpiar() {
        jdbc.update("delete from partido");
        jdbc.update("delete from resultado_fecha");
        jdbc.update("delete from premio_fecha");
        jdbc.update("delete from fecha");
        jdbc.update("delete from semana");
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

    /** Una fecha nueva de esa tienda y semana (la semana se crea si no existe). */
    public FechaDePrueba fecha(long tiendaId, int semana, EstadoFecha estado) {
        return new FechaDePrueba(tiendaId, semana, estado);
    }

    public class FechaDePrueba {

        private final long tiendaId;
        private final int numeroSemana;
        private final EstadoFecha estado;
        private final List<Consumer<Fecha>> pasos = new ArrayList<>();
        private String cargadaPor;

        private FechaDePrueba(long tiendaId, int numeroSemana, EstadoFecha estado) {
            this.tiendaId = tiendaId;
            this.numeroSemana = numeroSemana;
            this.estado = estado;
        }

        /** Usuario que la cargó (por username). */
        public FechaDePrueba cargadaPor(String username) {
            this.cargadaPor = username;
            return this;
        }

        private boolean provisorio() {
            return estado != EstadoFecha.TERMINADA;
        }

        public FechaDePrueba resultado(long jugadorId, int posicion, int puntos) {
            return resultado(jugadorId, posicion, puntos, DATO_OPONENTE);
        }

        public FechaDePrueba resultado(long jugadorId, int posicion, int puntos, BigDecimal datoOponente) {
            pasos.add(f -> resultados.guardar(new ResultadoFecha(f, jugadores.referencia(jugadorId), posicion, puntos,
                    datoOponente, provisorio())));
            return this;
        }

        /** Partido terminado con ganador (games opcionales). */
        public FechaDePrueba ganada(int ronda, Integer mesa, long ganador, long perdedor,
                                    Integer gamesGanador, Integer gamesPerdedor) {
            return partido(ronda, String.valueOf(ronda), mesa, ganador, perdedor, ganador, gamesGanador,
                    gamesPerdedor, false);
        }

        public FechaDePrueba empate(int ronda, Integer mesa, long a, long b) {
            return partido(ronda, String.valueOf(ronda), mesa, a, b, null, null, null, false);
        }

        public FechaDePrueba enJuego(int ronda, Integer mesa, long a, long b) {
            return partido(ronda, String.valueOf(ronda), mesa, a, b, null, null, null, true);
        }

        /** Bye: cuenta como victoria del jugador que lo tuvo. */
        public FechaDePrueba bye(int ronda, long jugadorId) {
            return partido(ronda, String.valueOf(ronda), null, jugadorId, null, jugadorId, null, null, false);
        }

        /** Partido con etiqueta propia (por ejemplo, la final de un top cut). */
        public FechaDePrueba partido(int ronda, String etiqueta, Integer mesa, long a, Long b, Long ganador,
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

        /** @return id de la fecha */
        public long guardar() {
            return tx.execute(s -> {
                Semana semana = semanas.buscarPorNumero(numeroSemana)
                        .orElseGet(() -> semanas.guardar(new Semana(numeroSemana)));
                Fecha fecha = new Fecha(tiendas.referencia(tiendaId), semana, estado,
                        cargadaPor == null ? null : usuarios.buscarPorUsername(cargadaPor).orElseThrow());
                fecha.setInicio(INICIO);
                fecha.setDia(DIA);
                fecha.setDefinitiva(estado == EstadoFecha.TERMINADA || estado == EstadoFecha.NO_JUGADA);
                fechas.guardar(fecha);
                pasos.forEach(paso -> paso.accept(fecha));
                return fecha.getId();
            });
        }
    }
}

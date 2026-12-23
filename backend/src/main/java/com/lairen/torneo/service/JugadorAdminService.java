package com.lairen.torneo.service;

import com.lairen.torneo.dto.CuentaJugadorResponse;
import com.lairen.torneo.dto.CuentaJugadorResponse.SuSancion;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Sancion;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.SancionRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Las cuentas de los jugadores, para el admin: sus sanciones, lo que jugaron y lo que se les sumó. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class JugadorAdminService {

    private final UsuarioRepository usuarios;
    private final JugadorRepository jugadores;
    private final SancionRepository sanciones;
    private final HistorialService historiales;

    // shortcut: manda todas las cuentas y busca la pantalla, paginar cuando sean miles
    public List<CuentaJugadorResponse> cuentas() {
        Unidos unidos = Unidos.de(jugadores.listarTodos());
        Map<Long, Long> porJugador = sanciones.contarPorJugador();
        return usuarios.listarQueJuegan().stream().map(u -> {
            Jugador suyo = u.getJugador();
            long cuantas = unidos.cuentasDe(unidos.principalDe(suyo.getId())).stream().mapToLong(id -> porJugador.getOrDefault(id, 0L)).sum();
            return new CuentaJugadorResponse(suyo.getId(), u.nombreParaMostrar(), u.getUsername(), u.getEmail(), cuantas);
        }).toList();
    }

    public CuentaJugadorResponse.Detalle detalle(long jugadorId) {
        Usuario u = usuarios.buscarPorJugador(jugadorId)
                .orElseThrow(() -> new NoEncontradoException("No hay ninguna cuenta de ese jugador."));
        Jugador principal = u.getJugador().principal();
        Set<Long> suyas = Unidos.de(jugadores.listarTodos()).cuentasDe(principal);
        List<Jugador> sumados = jugadores.listarUnidosA(principal.getId()).stream().filter(j -> !j.equals(u.getJugador())).toList();
        return new CuentaJugadorResponse.Detalle(jugadorId, u.nombreParaMostrar(), u.getUsername(), u.getEmail(), u.getCreadoEn(),
                sanciones.listarDeJugadores(suyas).stream().map(JugadorAdminService::sancion).toList(),
                historiales.jugados(suyas), historiales.conResultados(sumados));
    }

    private static SuSancion sancion(Sancion s) {
        Evento e = s.getEvento();
        return new SuSancion(s.getId(), s.getTipo().texto(), s.getMotivo(), e.getNombre(), s.getRonda(), e.getDia());
    }
}

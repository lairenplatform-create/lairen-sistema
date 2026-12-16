package com.lairen.torneo.service;

import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.time.Instant;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * B8: el jugador anotado pega su deck list hasta el plazo del evento. No se valida: otras aplicaciones ya
 * arman y controlan el mazo. La ven el juez y el rival, nunca el público.
 */
@Service
@Transactional
@RequiredArgsConstructor
public class DeckListService {

    private static final Pattern SUBTIPOS = Pattern.compile("(?im)^\\s*subtipos\\s*:\\s*(.+?)\\s*$");
    private static final int LARGO_SUBTIPOS = 120;

    private final EventoRepository eventos;
    private final InscripcionRepository inscripciones;
    private final UsuarioRepository usuarios;

    public void cargar(Long usuarioId, long eventoId, String texto) {
        Evento evento = eventos.buscarPorId(eventoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        if (!evento.isPideLista()) {
            throw new DatoInvalidoException("Este evento no pide deck list.");
        }
        if (!evento.listaAbierta(Instant.now())) {
            throw new DatoInvalidoException("Ya cerró la carga de listas: si hace falta cambiarla, hablá con el juez.");
        }
        Inscripcion inscripcion = inscripciones.buscar(eventoId, jugador(usuarioId).getId())
                .orElseThrow(() -> new DatoInvalidoException("Anotate al evento antes de cargar tu lista."));
        String lista = texto == null || texto.isBlank() ? null : texto.strip();
        inscripcion.setDeckList(lista);
        inscripcion.setSubtipos(subtipos(lista));
    }

    /** La línea "Subtipos: DEMONIO INSECTO" de la lista, o null. */
    static String subtipos(String lista) {
        if (lista == null) {
            return null;
        }
        Matcher m = SUBTIPOS.matcher(lista);
        return m.find() ? m.group(1).substring(0, Math.min(LARGO_SUBTIPOS, m.group(1).length())) : null;
    }

    private Jugador jugador(Long usuarioId) {
        Usuario u = usuarios.buscarConJugador(usuarioId).orElse(null);
        if (u == null || u.getJugador() == null) {
            throw new SinPermisoException("Necesitás una cuenta de jugador confirmada.");
        }
        return u.getJugador().principal();
    }
}

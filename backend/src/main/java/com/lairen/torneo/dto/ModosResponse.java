package com.lairen.torneo.dto;

import com.lairen.torneo.entity.MiembroTienda;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.entity.Usuario;
import java.util.Comparator;
import java.util.List;

/**
 * Los modos de una cuenta (B1): el front muestra para elegir en cuál está.
 *
 * @param jugador true si tiene su cuenta de jugador (tiene email)
 * @param admin   true si tiene el modo admin
 * @param tiendas los equipos de tienda en los que está, con su rol en cada uno (por nombre de tienda)
 */
public record ModosResponse(boolean jugador, boolean admin, List<Equipo> tiendas) {

    /** Los equipos tienen que venir cargados (UsuarioRepository.buscarConEquipos). */
    public static ModosResponse de(Usuario u) {
        return new ModosResponse(u.esJugador(), u.esAdmin(), u.getEquipos().stream()
                .filter(MiembroTienda::activo)
                .sorted(Comparator.comparing((MiembroTienda m) -> m.getTienda().getNombre()))
                .map(m -> new Equipo(m.getTienda().getId(), m.getTienda().getNombre(), m.getRol(), m.getTienda().isEnTorneo()))
                .toList());
    }

    /**
     * Su lugar en el equipo de una tienda: DUENO u ORGANIZADOR entran en modo tienda, JUEZ en modo juez.
     *
     * @param enTorneo si la tienda juega el torneo Entretienda (las que se registraron solas, no: B3)
     */
    public record Equipo(long tiendaId, String tienda, RolTienda rol, boolean enTorneo) {
    }
}

package com.lairen.torneo.service.tabla;

import com.lairen.torneo.entity.ReglaEnum;
import java.util.List;

/**
 * La tabla de una tienda ya calculada.
 *
 * @param provisoria true si la tienda tiene un evento en curso (que todavía no entra en la tabla)
 */
public record TablaTienda(long tiendaId, String tienda, ReglaEnum regla, boolean provisoria, List<FilaTabla> filas) {
}

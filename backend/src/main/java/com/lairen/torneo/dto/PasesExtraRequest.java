package com.lairen.torneo.dto;

import com.lairen.torneo.entity.DestinoPase;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/** B22: pases de más a un evento terminado o a una liga cerrada (uno de los dos); motivo opcional. B24: sin destino, al Nacional. */
public record PasesExtraRequest(Long eventoId, Long ligaId, @Min(1) @Max(16) int cantidad, @Size(max = 150) String motivo,
                                DestinoPase destino) {
}

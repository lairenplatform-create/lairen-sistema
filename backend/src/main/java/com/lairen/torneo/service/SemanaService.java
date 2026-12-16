package com.lairen.torneo.service;

import com.lairen.torneo.dto.SemanaResponse;
import com.lairen.torneo.entity.Semana;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.SemanaRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Alta y baja de semanas. (Al cargar un evento, la semana también se crea sola si no existe.) */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class SemanaService {

    private final SemanaRepository semanas;
    private final EventoRepository eventos;

    public SemanaResponse crear(int numero) {
        if (semanas.buscarPorNumero(numero).isPresent()) {
            throw new DatoInvalidoException("La semana " + numero + " ya existe");
        }
        Semana semana = semanas.guardar(new Semana(numero));
        log.info("Semana {} creada", numero);
        return new SemanaResponse(semana.getId(), semana.getNumero());
    }

    /** Solo se puede borrar una semana vacía (por ejemplo, una creada por error). */
    public void borrar(int numero) {
        Semana semana = semanas.buscarPorNumero(numero)
                .orElseThrow(() -> new NoEncontradoException("No existe la semana " + numero));
        if (!eventos.listarPorSemana(semana.getId()).isEmpty()) {
            throw new DatoInvalidoException("La semana " + numero + " tiene eventos: primero hay que borrarlos");
        }
        semanas.borrar(semana);
        log.info("Semana {} borrada", numero);
    }
}

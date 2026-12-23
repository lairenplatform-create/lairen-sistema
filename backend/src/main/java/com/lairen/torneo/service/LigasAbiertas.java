package com.lairen.torneo.service;

import com.lairen.torneo.dto.LigaResponse;
import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * La lista pública de ligas en juego, guardada unos segundos: arma la tabla de cada una y es de lo que más se pide.
 * Está fuera de LigaService para que los que esperan no ocupen una conexión a la base.
 */
@Service
public class LigasAbiertas {

    private final LigaService ligas;
    private final long duracion;
    private List<LigaResponse.Tabla> guardadas;
    private long calculadas;

    LigasAbiertas(LigaService ligas, @Value("${torneo.ligas-guardadas}") Duration duracion) {
        this.ligas = ligas;
        this.duracion = duracion.toNanos();
    }

    // shortcut: en memoria y con una sola instancia del back, guardar la tabla en la base si hay cientos de ligas
    public synchronized List<LigaResponse.Tabla> listar() {
        if (guardadas == null || System.nanoTime() - calculadas >= duracion) {
            guardadas = ligas.abiertas();
            calculadas = System.nanoTime();
        }
        return guardadas;
    }
}

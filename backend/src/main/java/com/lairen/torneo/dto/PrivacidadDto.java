package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Usuario;
import jakarta.validation.constraints.NotNull;

/** Qué ven los demás en su perfil: sus resultados, sus rivales y dónde juega. */
public record PrivacidadDto(@NotNull Boolean resultados, @NotNull Boolean rivales, @NotNull Boolean lugar) {

    public static PrivacidadDto de(Usuario u) {
        return new PrivacidadDto(u.isVerResultados(), u.isVerRivales(), u.isVerLugar());
    }
}

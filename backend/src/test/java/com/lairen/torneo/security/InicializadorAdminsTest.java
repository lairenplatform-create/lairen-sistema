package com.lairen.torneo.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.UsuarioRepository;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({TestcontainersConfiguration.class, UsuarioRepository.class})
class InicializadorAdminsTest {

    @Autowired UsuarioRepository usuarios;

    void arrancarCon(String... admins) {
        SeguridadProperties props = new SeguridadProperties(
                new SeguridadProperties.Jwt("x".repeat(32), Duration.ofHours(12)), List.of(admins));
        new InicializadorAdmins(props, usuarios).run(null);
        usuarios.flush();
    }

    void cuenta(String username) {
        usuarios.guardar(Usuario.jugador(username, "hash", username + " Pérez", username + "@mail.com"));
    }

    boolean esAdmin(String username) {
        return usuarios.buscarPorUsername(username).orElseThrow().esAdmin();
    }

    @Test
    void creaLaCuentaSinContraseniaYSoloEntraQuienAbreEseEmail() {
        cuenta("admin"); // alguien se registró con ese usuario: no gana nada

        arrancarCon(" Jefe@Mail.com ");

        Usuario jefe = usuarios.buscarPorEmail("jefe@mail.com").orElseThrow();
        assertThat(jefe.esAdmin()).isTrue();
        assertThat(jefe.tieneClave()).isFalse();
        assertThat(jefe.puedeEntrar()).isFalse();
        assertThat(esAdmin("admin")).isFalse();
    }

    @Test
    void siOtroSeRegistroConEseEmailSinConfirmarloPierdeSuContrasenia() {
        cuenta("intruso");

        arrancarCon("intruso@mail.com");

        assertThat(usuarios.buscarPorUsername("intruso").orElseThrow().tieneClave()).isFalse();
    }

    @Test
    void unaCuentaConfirmadaSigueConSuContrasenia() {
        cuenta("ana");
        usuarios.buscarPorUsername("ana").orElseThrow().setEmailConfirmado(true);

        arrancarCon("ana@mail.com");

        assertThat(esAdmin("ana")).isTrue();
        assertThat(usuarios.buscarPorUsername("ana").orElseThrow().tieneClave()).isTrue();
    }

    @Test
    void siUnaCuentaSaleDeLaVariablePierdeElModoPeroNoSeBorra() {
        cuenta("ana");
        cuenta("beto");
        arrancarCon("ana@mail.com", "beto@mail.com");

        arrancarCon("ana@mail.com");

        assertThat(esAdmin("ana")).isTrue();
        assertThat(esAdmin("beto")).isFalse();
    }

    @Test
    void sinNingunEmailNoSeCambiaNada() {
        cuenta("ana");
        cuenta("beto");
        arrancarCon("ana@mail.com");

        arrancarCon("", "beto");

        assertThat(esAdmin("ana")).isTrue();
        assertThat(esAdmin("beto")).isFalse();
    }

    @Test
    void sinJwtSecretOConUnoCortoLaAppNoArranca() {
        assertThatThrownBy(() -> JwtConfig.clave(null)).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");
        assertThatThrownBy(() -> JwtConfig.clave("corto")).isInstanceOf(IllegalStateException.class);
        assertThat(JwtConfig.clave("x".repeat(32))).isNotNull();
    }
}

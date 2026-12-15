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
    void lesDaElModoAdminALasCuentasDeLaVariable() {
        cuenta("ana");
        cuenta("beto");
        cuenta("carla");

        arrancarCon("ana", " Beto ");

        assertThat(esAdmin("ana")).isTrue();
        assertThat(esAdmin("beto")).isTrue();
        assertThat(esAdmin("carla")).isFalse();
    }

    @Test
    void siUnaCuentaSaleDeLaVariablePierdeElModoPeroNoSeBorra() {
        cuenta("ana");
        cuenta("beto");
        arrancarCon("ana", "beto");

        arrancarCon("ana");

        assertThat(esAdmin("beto")).isFalse();
        assertThat(usuarios.buscarPorUsername("beto")).isPresent();
    }

    @Test
    void unaCuentaQueNoExisteSeSalteaYNoSeCrea() {
        cuenta("ana");

        arrancarCon("ana", "fantasma");

        assertThat(esAdmin("ana")).isTrue();
        assertThat(usuarios.buscarPorUsername("fantasma")).isEmpty();
    }

    @Test
    void conLaVariableVaciaNoSeCambiaNada() {
        cuenta("ana");
        arrancarCon("ana");

        arrancarCon("", " ");

        assertThat(esAdmin("ana")).isTrue();
    }

    @Test
    void sinJwtSecretOConUnoCortoLaAppNoArranca() {
        assertThatThrownBy(() -> JwtConfig.clave(null)).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");
        assertThatThrownBy(() -> JwtConfig.clave("corto")).isInstanceOf(IllegalStateException.class);
        assertThat(JwtConfig.clave("x".repeat(32))).isNotNull();
    }
}

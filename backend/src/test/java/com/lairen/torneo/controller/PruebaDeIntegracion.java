package com.lairen.torneo.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.RolTienda;
import com.lairen.torneo.mail.BuzonDePrueba;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Base de los tests de integración del torneo (inscripción, jueces, rondas, mesa): la app real contra
 * Postgres, con un admin, la base limpia antes de cada test y las ayudas para pedir con token, crear
 * tiendas y jugadores con cuenta confirmada. Todas usan la misma configuración, así Spring arranca
 * una sola vez para las cuatro.
 */
@SpringBootTest(properties = {
        "seguridad.admins=admin",
        "seguridad.limites.mails-por-ip.cantidad=1000",
        "seguridad.limites.mails-por-email.cantidad=1000",
        "seguridad.limites.login-por-ip.cantidad=1000"
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class, BuzonDePrueba.Config.class})
abstract class PruebaDeIntegracion {

    static final String CLAVE_ADMIN = "clave-del-admin-123";
    /** Clave de las cuentas de tienda y juez. */
    static final String CLAVE_TIENDA = "clave-segura-123";
    /** Clave de las cuentas de jugador. */
    static final String CLAVE = "clave-segura-1";
    static final String MANANA = LocalDateTime.now().plusDays(1).withHour(19).withMinute(0).withSecond(0).withNano(0).toString();

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;
    @Autowired BuzonDePrueba buzon;

    /** Token del admin. */
    String admin;

    @BeforeEach
    void limpiarYEntrarComoAdmin() throws Exception {
        carga.limpiar();
        buzon.vaciar();
        carga.limpiarEquipos();
        admin = token("admin", CLAVE_ADMIN);
    }

    /** Pide con el token (o sin sesión si es null), mandando JSON. */
    ResultActions pedir(String token, MockHttpServletRequestBuilder pedido) throws Exception {
        if (token != null) {
            pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return mvc.perform(pedido.contentType(MediaType.APPLICATION_JSON));
    }

    ResultActions login(String usuario, String clave) throws Exception {
        return pedir(null, post("/api/auth/login")
                .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(usuario, clave)));
    }

    String token(String usuario, String clave) throws Exception {
        return JsonPath.read(login(usuario, clave).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "$.token");
    }

    /** Crea la cuenta de la tienda y devuelve su token. */
    String crearTienda(String usuario, long tiendaId) throws Exception {
        carga.cuentaDeEquipo(usuario, CLAVE_TIENDA, tiendaId, RolTienda.DUENO);
        return token(usuario, CLAVE_TIENDA);
    }


    /** El pedido para sumar a alguien a un evento por su email; su nombre en las tablas es el usuario. */
    static String quien(String usuario) {
        return "{\"email\":\"%s@mail.com\",\"username\":\"%s\"}".formatted(usuario.toLowerCase(), usuario);
    }

    /** Lo mismo con un jugador que ya se sumó antes. */
    String quien(Object jugadorId) {
        return jdbc.queryForObject("select email from usuario where jugador_id = ?", (r, i) -> "{\"email\":\"%s\",\"username\":\"nadie\"}".formatted(r.getString(1)),
                ((Number) jugadorId).longValue());
    }

    /** Una cuenta de jugador confirmada con el código del mail; devuelve su token. */
    String jugador(String usuario) throws Exception {
        pedir(null, post("/api/cuenta/registro").content("""
                {"nombre":"%s Pérez","username":"%s","email":"%s@mail.com","password":"%s"}""".formatted(usuario, usuario, usuario, CLAVE)))
                .andExpect(status().isCreated());
        com.lairen.torneo.mail.Mail mail = buzon.esperar();
        while (!mail.para().equals(usuario + "@mail.com")) { // puede haber quedado el de alguien que sumó la tienda
            mail = buzon.esperar();
        }
        String codigo = BuzonDePrueba.codigoDe(mail);
        return JsonPath.read(pedir(null, post("/api/cuenta/confirmar").content("{\"codigo\":\"" + codigo + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }
}

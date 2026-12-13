package com.lairen.torneo.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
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
        "seguridad.admins[0].usuario=admin",
        "seguridad.admins[0].clave=" + PruebaDeIntegracion.CLAVE_ADMIN,
        "seguridad.admins[1].usuario=",
        "seguridad.admins[1].clave=",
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
        jdbc.update("update tienda set juez_activo_id = null");
        jdbc.update("delete from usuario where rol in ('TIENDA', 'JUEZ')");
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
        pedir(admin, post("/api/admin/usuarios").content("""
                {"rol":"TIENDA","username":"%s","password":"%s","tiendaId":%d}""".formatted(usuario, CLAVE_TIENDA, tiendaId)))
                .andExpect(status().isCreated());
        return token(usuario, CLAVE_TIENDA);
    }

    void crearSemana(int numero) throws Exception {
        pedir(admin, post("/api/admin/semanas").content("{\"numero\":" + numero + "}")).andExpect(status().isCreated());
    }

    /** Una cuenta de jugador confirmada con el código del mail; devuelve su token. */
    String jugador(String usuario) throws Exception {
        pedir(null, post("/api/cuenta/registro").content("""
                {"nombre":"%s Pérez","username":"%s","email":"%s@mail.com","password":"%s"}""".formatted(usuario, usuario, usuario, CLAVE)))
                .andExpect(status().isCreated());
        String codigo = BuzonDePrueba.codigoDe(buzon.esperar());
        return JsonPath.read(pedir(null, post("/api/cuenta/confirmar").content("{\"codigo\":\"" + codigo + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }
}

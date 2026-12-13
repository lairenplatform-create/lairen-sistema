package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.mail.BuzonDePrueba;
import com.lairen.torneo.mail.Mail;
import com.lairen.torneo.repository.JugadorRepository;
import java.time.Duration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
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
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Cuentas de jugador (S3): registro, confirmación por mail, login con usuario o email, recuperar y
 * cambiar la contraseña. Los mails los atrapa BuzonDePrueba.
 */
@SpringBootTest(properties = {
        "seguridad.admins[0].usuario=",
        "seguridad.admins[0].clave=",
        "seguridad.admins[1].usuario=",
        "seguridad.admins[1].clave=",
        "seguridad.limites.mails-por-ip.cantidad=1000",   // los límites se prueban en LimiteMailsTest
        "seguridad.limites.mails-por-email.cantidad=1000",
        "torneo.front-url=https://torneo.ejemplo.com/,http://localhost:5173"
})
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, CargaDePrueba.class, BuzonDePrueba.Config.class})
class CuentaTest {

    static final String CLAVE = "clave-segura-1";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired CargaDePrueba carga;
    @Autowired BuzonDePrueba buzon;
    @Autowired JugadorRepository jugadores;
    @Autowired TransactionTemplate transaccion;

    @BeforeEach
    void setUp() {
        carga.limpiar();
        buzon.vaciar();
    }

    ResultActions enviar(String ruta, String json) throws Exception {
        return mvc.perform(post(ruta).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    ResultActions registrar(String nombre, String usuario, String email, String clave) throws Exception {
        return enviar("/api/cuenta/registro", """
                {"nombre":"%s","username":"%s","email":"%s","password":"%s"}""".formatted(nombre, usuario, email, clave));
    }

    ResultActions login(String usuario, String clave) throws Exception {
        return enviar("/api/auth/login", "{\"username\":\"%s\",\"password\":\"%s\"}".formatted(usuario, clave));
    }

    ResultActions pedir(String token, MockHttpServletRequestBuilder pedido) throws Exception {
        return mvc.perform(pedido.header(HttpHeaders.AUTHORIZATION, "Bearer " + token).contentType(MediaType.APPLICATION_JSON));
    }

    static String token(ResultActions r) throws Exception {
        return JsonPath.read(r.andReturn().getResponse().getContentAsString(), "$.token");
    }

    /** Registra y confirma: devuelve el token de la sesión. */
    String cuentaConfirmada(String usuario, String email) throws Exception {
        registrar("Juan Pérez", usuario, email, CLAVE).andExpect(status().isCreated());
        String codigo = BuzonDePrueba.codigoDe(buzon.esperar());
        return token(enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + codigo + "\"}").andExpect(status().isOk()));
    }

    @Test
    void seRegistraConfirmaElEmailYQuedaConSuJugador() throws Exception {
        registrar("  Juan   Pérez ", "juanp", "Juan.Perez@Mail.com", CLAVE).andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("juan.perez@mail.com"));

        Mail mail = buzon.esperar();
        assertThat(mail.para()).isEqualTo("juan.perez@mail.com");
        assertThat(mail.asunto()).contains("Confirmá tu cuenta");
        assertThat(mail.texto()).contains("Hola Juan Pérez", "https://torneo.ejemplo.com/cuenta/confirmar?codigo=");
        String codigo = BuzonDePrueba.codigoDe(mail);
        assertThat(codigo).hasSizeGreaterThanOrEqualTo(43); // 256 bits
        assertThat(jdbc.queryForObject("select count(*) from codigo_cuenta where hash = ?", Long.class, codigo))
                .as("en la base queda solo el hash").isZero();

        // sin confirmar no entra, aunque la clave esté bien
        login("juanp", CLAVE).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("EMAIL_SIN_CONFIRMAR"))
                .andExpect(jsonPath("$.email").value("juan.perez@mail.com"));
        login("juanp", "otra-clave-9").andExpect(status().isUnauthorized()); // con la clave mala no dice nada más

        String sesion = token(enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + codigo + "\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.rol").value("JUGADOR"))
                .andExpect(jsonPath("$.usuario").value("juanp"))
                .andExpect(jsonPath("$.nombre").value("Juan Pérez"))
                .andExpect(jsonPath("$.tienda").doesNotExist()));
        pedir(sesion, get("/api/cuenta")).andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("juanp"))
                .andExpect(jsonPath("$.email").value("juan.perez@mail.com"))
                .andExpect(jsonPath("$.jugadorId").isNumber());
        assertThat(jdbc.queryForObject("select nombre from jugador", String.class)).isEqualTo("Juan Pérez");

        // el link sirve una sola vez
        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + codigo + "\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("ya se usó")));

        // entra con el usuario o con el email, sin importar mayúsculas
        login("JuanP", CLAVE).andExpect(status().isOk()).andExpect(jsonPath("$.rol").value("JUGADOR"));
        login("JUAN.PEREZ@mail.com", CLAVE).andExpect(status().isOk());
    }

    @Test
    void validaLosDatosDelRegistro() throws Exception {
        cuentaConfirmada("juanp", "juan@mail.com");

        registrar("Otro Juan", "JUANP", "otro@mail.com", CLAVE).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("El usuario JUANP ya está en uso. Probá con otro."));
        registrar("Otro Juan", "otro", "JUAN@mail.com", CLAVE).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Ya hay una cuenta con ese email")));
        registrar("Otro Juan", "otro", "otro@mail.com", "soloLetras").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores.password").value("tiene que tener letras y números"));
        registrar("Otro Juan", "otro", "otro@mail.com", "corta1").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores.password").value("entre 8 y 72 caracteres"));
        registrar("Otro Juan", "con espacio", "no-es-mail", CLAVE).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores.username").exists())
                .andExpect(jsonPath("$.errores.email").value("no es un email válido"));
        registrar("", "otro", "otro@mail.com", CLAVE).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores.nombre").value("poné tu nombre y apellido"));
        assertThat(buzon.recibir(Duration.ofMillis(300))).as("ningún mail por registros fallidos").isNull();
    }

    @Test
    void elNombreDelJugadorNoSeMeteComoHtmlEnElMail() throws Exception {
        registrar("<b>Juan</b> Pérez", "juanp", "juan@mail.com", CLAVE).andExpect(status().isCreated());
        Mail mail = buzon.esperar();
        assertThat(mail.html()).contains("&lt;b&gt;Juan&lt;/b&gt; Pérez").doesNotContain("<b>Juan");
    }

    @Test
    void reenviarLaConfirmacionAnulaElLinkAnterior() throws Exception {
        registrar("Juan Pérez", "juanp", "juan@mail.com", CLAVE).andExpect(status().isCreated());
        String viejo = BuzonDePrueba.codigoDe(buzon.esperar());

        enviar("/api/cuenta/reenviar-confirmacion", "{\"email\":\"juan@mail.com\"}").andExpect(status().isAccepted());
        String nuevo = BuzonDePrueba.codigoDe(buzon.esperar());

        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + viejo + "\"}").andExpect(status().isBadRequest());
        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + nuevo + "\"}").andExpect(status().isOk());

        // ya confirmada (o un email sin cuenta): responde igual, sin mandar nada
        enviar("/api/cuenta/reenviar-confirmacion", "{\"email\":\"juan@mail.com\"}").andExpect(status().isAccepted());
        enviar("/api/cuenta/reenviar-confirmacion", "{\"email\":\"nadie@mail.com\"}").andExpect(status().isAccepted());
        assertThat(buzon.recibir(Duration.ofMillis(300))).isNull();
    }

    @Test
    void unLinkVencidoNoSirve() throws Exception {
        registrar("Juan Pérez", "juanp", "juan@mail.com", CLAVE).andExpect(status().isCreated());
        String codigo = BuzonDePrueba.codigoDe(buzon.esperar());
        jdbc.update("update codigo_cuenta set vence_en = now() - interval '1 minute'");

        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + codigo + "\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("venció")));
    }

    @Test
    void recuperaLaContrasenaPorMailYSeCierranLasOtrasSesiones() throws Exception {
        String sesionVieja = cuentaConfirmada("juanp", "juan@mail.com");

        // un email sin cuenta responde igual y no manda nada
        enviar("/api/cuenta/olvide-clave", "{\"email\":\"nadie@mail.com\"}").andExpect(status().isAccepted());
        assertThat(buzon.recibir(Duration.ofMillis(300))).isNull();

        enviar("/api/cuenta/olvide-clave", "{\"email\":\"Juan@Mail.com\"}").andExpect(status().isAccepted());
        Mail mail = buzon.esperar();
        assertThat(mail.texto()).contains("https://torneo.ejemplo.com/cuenta/nueva-clave?codigo=", "vence en 1 hora");
        String codigo = BuzonDePrueba.codigoDe(mail);

        enviar("/api/cuenta/nueva-clave", "{\"codigo\":\"" + codigo + "\",\"password\":\"sinnumeros\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("La contraseña tiene que tener letras y números"));
        String sesionNueva = token(enviar("/api/cuenta/nueva-clave", "{\"codigo\":\"" + codigo + "\",\"password\":\"nueva-clave-2\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.rol").value("JUGADOR")));

        pedir(sesionVieja, get("/api/cuenta")).andExpect(status().isUnauthorized());
        pedir(sesionNueva, get("/api/cuenta")).andExpect(status().isOk());
        login("juanp", CLAVE).andExpect(status().isUnauthorized());
        login("juanp", "nueva-clave-2").andExpect(status().isOk());
        enviar("/api/cuenta/nueva-clave", "{\"codigo\":\"" + codigo + "\",\"password\":\"otra-clave-3\"}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void recuperarLaClaveSinHaberConfirmadoTambienConfirmaElEmail() throws Exception {
        registrar("Juan Pérez", "juanp", "juan@mail.com", CLAVE).andExpect(status().isCreated());
        buzon.esperar(); // el de confirmación, que nunca abrió

        enviar("/api/cuenta/olvide-clave", "{\"email\":\"juan@mail.com\"}").andExpect(status().isAccepted());
        String codigo = BuzonDePrueba.codigoDe(buzon.esperar());
        String sesion = token(enviar("/api/cuenta/nueva-clave", "{\"codigo\":\"" + codigo + "\",\"password\":\"nueva-clave-2\"}")
                .andExpect(status().isOk()));
        pedir(sesion, get("/api/cuenta")).andExpect(jsonPath("$.jugadorId").isNumber());
    }

    @Test
    void cambiaSuContrasenaSabiendoLaActual() throws Exception {
        String sesion = cuentaConfirmada("juanp", "juan@mail.com");

        pedir(sesion, post("/api/cuenta/clave").content("{\"actual\":\"no-es-esta-1\",\"nueva\":\"nueva-clave-2\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("La contraseña actual no es correcta"));
        String nueva = token(pedir(sesion, post("/api/cuenta/clave")
                .content("{\"actual\":\"" + CLAVE + "\",\"nueva\":\"nueva-clave-2\"}")).andExpect(status().isOk()));

        pedir(sesion, get("/api/cuenta")).andExpect(status().isUnauthorized());
        pedir(nueva, get("/api/cuenta")).andExpect(status().isOk());
    }

    @Test
    void unJugadorSoloEntraASuCuenta() throws Exception {
        String sesion = cuentaConfirmada("juanp", "juan@mail.com");

        pedir(sesion, get("/api/tienda/fechas")).andExpect(status().isForbidden());
        pedir(sesion, get("/api/admin/usuarios")).andExpect(status().isForbidden());
        mvc.perform(get("/api/cuenta")).andExpect(status().isUnauthorized());
    }

    @Test
    void laLimpiezaDeJugadoresSinResultadosNoBorraLosDeUnaCuenta() throws Exception {
        cuentaConfirmada("juanp", "juan@mail.com");
        carga.jugador("Sin cuenta ni resultados");

        transaccion.executeWithoutResult(s -> jugadores.borrarSinResultados());

        assertThat(jdbc.queryForList("select nombre from jugador", String.class)).containsExactly("Juan Pérez");
    }
}

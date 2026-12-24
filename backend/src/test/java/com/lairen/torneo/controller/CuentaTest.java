package com.lairen.torneo.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.CargaDePrueba;
import com.lairen.torneo.TestcontainersConfiguration;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.RolTienda;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Cuentas de jugador (S3): registro, confirmación por mail, login con usuario o email, recuperar y
 * cambiar la contraseña. Los mails los atrapa BuzonDePrueba.
 */
@SpringBootTest(properties = {
        "seguridad.admins=",
        "seguridad.limites.mails-por-ip.cantidad=1000",   // los límites se prueban en LimiteMailsTest
        "seguridad.limites.mails-por-email.cantidad=1000",
        "seguridad.limites.fallos-por-usuario.cantidad=10",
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
                .andExpect(jsonPath("$.modos.jugador").value(true))
                .andExpect(jsonPath("$.usuario").value("juanp"))
                .andExpect(jsonPath("$.nombre").value("Juan Pérez"))
                .andExpect(jsonPath("$.modos.tiendas").isEmpty()));
        pedir(sesion, get("/api/cuenta")).andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("juanp"))
                .andExpect(jsonPath("$.email").value("juan.perez@mail.com"))
                .andExpect(jsonPath("$.jugadorId").isNumber());
        assertThat(jdbc.queryForObject("select nombre from jugador", String.class)).isEqualTo("Juan Pérez");

        // el link sirve una sola vez
        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + codigo + "\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("ya se usó")));

        // entra con el usuario o con el email, sin importar mayúsculas
        login("JuanP", CLAVE).andExpect(status().isOk()).andExpect(jsonPath("$.modos.jugador").value(true));
        login("JUAN.PEREZ@mail.com", CLAVE).andExpect(status().isOk());
    }

    @Test
    void siElEmailYaTieneCuentaSeLoDiceSoloAlDuenio() throws Exception {
        cuentaConfirmada("juanp", "juan@mail.com");
        buzon.vaciar();

        registrar("Otro Juan", "otro", "JUAN@mail.com", CLAVE).andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("juan@mail.com"));

        Mail mail = buzon.esperar();
        assertThat(mail.para()).isEqualTo("juan@mail.com");
        assertThat(mail.asunto()).startsWith("Ya tenés una cuenta");
        assertThat(jdbc.queryForObject("select count(*) from usuario where username = 'otro'", Integer.class)).isZero();
    }

    @Test
    void validaLosDatosDelRegistro() throws Exception {
        cuentaConfirmada("juanp", "juan@mail.com");

        registrar("Otro Juan", "JUANP", "otro@mail.com", CLAVE).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("El usuario JUANP ya está en uso. Probá con otro."));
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
                .andExpect(status().isOk()).andExpect(jsonPath("$.modos.jugador").value(true)));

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

        pedir(sesion, get("/api/tienda/eventos")).andExpect(status().isForbidden());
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

    // ------------------------------------------------------------------ mis datos, privacidad y borrar la cuenta

    static final String DATOS = """
            {"nombre":"%s","username":"%s","email":"%s","clave":"clave-segura-1","provincia":"Córdoba","tiendaId":%d}""";
    static final String BORRAR = "{\"clave\":\"clave-segura-1\"}";

    long jugadorDe(String username) {
        return jdbc.queryForObject("select jugador_id from usuario where username = ?", Long.class, username);
    }

    /** Juan (con cuenta) le ganó a Ana en un evento terminado. */
    long juanLeGanoAAna() {
        long ana = carga.jugador("Ana");
        long juan = jugadorDe("juanp");
        carga.evento(carga.tienda(ReglaEnum.ANTIGUA), 1, EstadoEvento.TERMINADA)
                .resultado(juan, 1, 3).resultado(ana, 2, 0).ganada(1, 1, juan, ana, 1, 0).guardar();
        return ana;
    }

    @Test
    void guardaSusDatosYElEmailNuevoValeAlConfirmarlo() throws Exception {
        String token = cuentaConfirmada("juanp", "juan@mail.com");
        cuentaConfirmada("ana", "ana@mail.com");
        long tienda = carga.tienda(ReglaEnum.ANTIGUA);

        pedir(token, put("/api/cuenta").content(DATOS.formatted("Juan Gómez", "ANA", "juan@mail.com", tienda)))
                .andExpect(status().isBadRequest());
        pedir(token, put("/api/cuenta").content(DATOS.formatted("Juan Gómez", "juango", "ana@mail.com", tienda)))
                .andExpect(status().isBadRequest());
        pedir(token, put("/api/cuenta").content(DATOS.formatted("Juan Gómez", "juango", "Nuevo@mail.com", tienda).replace(CLAVE, "otra-clave-1")))
                .andExpect(status().isBadRequest());
        pedir(token, put("/api/cuenta").content(DATOS.formatted("Juan Gómez", "juango", "Nuevo@mail.com", tienda)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("juango"))
                .andExpect(jsonPath("$.email").value("juan@mail.com"))
                .andExpect(jsonPath("$.emailNuevo").value("nuevo@mail.com"));
        mvc.perform(get("/api/jugadores/" + jugadorDe("juango")))
                .andExpect(jsonPath("$.nombre").value("Juan Gómez"))
                .andExpect(jsonPath("$.provincia").value("Córdoba"))
                .andExpect(jsonPath("$.tiendaId").value(tienda));

        Mail uno = buzon.esperar();
        Mail otro = buzon.esperar(); // el aviso al email de siempre: salen en otro hilo, en cualquier orden
        Mail mail = uno.para().equals("nuevo@mail.com") ? uno : otro;
        assertThat(java.util.List.of(uno.para(), otro.para())).containsExactlyInAnyOrder("nuevo@mail.com", "juan@mail.com");
        login("nuevo@mail.com", CLAVE).andExpect(status().isUnauthorized());
        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + BuzonDePrueba.codigoDe(mail) + "\"}").andExpect(status().isOk());
        login("nuevo@mail.com", CLAVE).andExpect(status().isOk());
        login("juan@mail.com", CLAVE).andExpect(status().isUnauthorized());
    }

    @Test
    void unAdminNoPuedeCambiarSuEmailNiBorrarse() throws Exception {
        String token = cuentaConfirmada("juanp", "juan@mail.com");
        carga.hacerAdmin("juanp");
        pedir(token, put("/api/cuenta").content(DATOS.formatted("Juan Pérez", "juanp", "otro@mail.com", carga.tienda(ReglaEnum.ANTIGUA))))
                .andExpect(status().isBadRequest());
        pedir(token, delete("/api/cuenta").content(BORRAR)).andExpect(status().isBadRequest());
    }

    @Test
    void cambiarLaClaveAnulaElCambioDeEmailPedido() throws Exception {
        String token = cuentaConfirmada("juanp", "juan@mail.com");
        pedir(token, put("/api/cuenta").content(DATOS.formatted("Juan Pérez", "juanp", "ladron@mail.com", carga.tienda(ReglaEnum.ANTIGUA))))
                .andExpect(status().isOk());
        Mail uno = buzon.esperar();
        Mail otro = buzon.esperar();
        pedir(token, post("/api/cuenta/clave").content("{\"actual\":\"" + CLAVE + "\",\"nueva\":\"clave-nueva-2\"}")).andExpect(status().isOk());
        enviar("/api/cuenta/confirmar", "{\"codigo\":\"" + BuzonDePrueba.codigoDe(uno.para().equals("ladron@mail.com") ? uno : otro) + "\"}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void conMuchasClavesMalHayQueEsperar() throws Exception {
        String token = cuentaConfirmada("juanp", "juan@mail.com");
        for (int i = 0; i < 10; i++) {
            pedir(token, delete("/api/cuenta").content("{\"clave\":\"adivinando-1\"}")).andExpect(status().isBadRequest());
        }
        pedir(token, delete("/api/cuenta").content(BORRAR)).andExpect(status().isTooManyRequests());
    }

    @Test
    void subeSuFotoYLaSaca() throws Exception {
        String token = cuentaConfirmada("juanp", "juan@mail.com");
        String foto = "/api/jugadores/" + jugadorDe("juanp") + "/foto";
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0};
        mvc.perform(multipart("/api/cuenta/foto").file(new MockMultipartFile("foto", "<html>".getBytes()))
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)).andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/cuenta/foto").file(new MockMultipartFile("foto", png))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.foto").value(foto + "?v=1"));
        mvc.perform(get(foto)).andExpect(status().isOk()).andExpect(content().contentType("image/png")).andExpect(content().bytes(png));
        pedir(token, delete("/api/cuenta/foto")).andExpect(jsonPath("$.foto").doesNotExist());
        mvc.perform(get(foto)).andExpect(status().isNotFound());
    }

    @Test
    void loQueEligeNoMostrarLoVeSoloEl() throws Exception {
        String token = cuentaConfirmada("juanp", "juan@mail.com");
        long ana = juanLeGanoAAna();
        String perfil = "/api/jugadores/" + jugadorDe("juanp");
        pedir(token, put("/api/cuenta").content(DATOS.formatted("Juan Pérez", "juanp", "juan@mail.com", carga.tienda(ReglaEnum.ANTIGUA))))
                .andExpect(status().isOk());
        mvc.perform(get(perfil)).andExpect(jsonPath("$.historial.length()").value(1));
        mvc.perform(get(perfil + "/partidos")).andExpect(jsonPath("$.length()").value(1));

        mvc.perform(get("/api/jugadores?buscar=juan")).andExpect(jsonPath("$[0].lugar").value(org.hamcrest.Matchers.startsWith("Córdoba, juega en ")));

        pedir(token, put("/api/cuenta/privacidad").content("{\"resultados\":false,\"rivales\":false,\"lugar\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.privacidad.rivales").value(false));

        mvc.perform(get("/api/jugadores?buscar=juan")).andExpect(jsonPath("$[0].lugar").doesNotExist());
        mvc.perform(get(perfil)).andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Juan Pérez"))
                .andExpect(jsonPath("$.verResultados").value(false))
                .andExpect(jsonPath("$.historial.length()").value(0))
                .andExpect(jsonPath("$.record.victorias").value(0))
                .andExpect(jsonPath("$.provincia").doesNotExist())
                .andExpect(jsonPath("$.tiendaId").doesNotExist());
        mvc.perform(get(perfil + "/partidos")).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/jugadores/" + ana + "/vs/" + jugadorDe("juanp"))).andExpect(status().isForbidden());

        String otra = cuentaConfirmada("otra", "otra@mail.com"); // otra persona con cuenta tampoco
        pedir(otra, get(perfil + "/partidos")).andExpect(jsonPath("$.length()").value(0));
        pedir(token, get(perfil)).andExpect(jsonPath("$.historial.length()").value(1)).andExpect(jsonPath("$.provincia").value("Córdoba"));
        pedir(token, get(perfil + "/partidos")).andExpect(jsonPath("$.length()").value(1));
        pedir(token, get(perfil + "/vs/" + ana)).andExpect(status().isOk());
    }

    @Test
    void borraSuCuentaYSusResultadosQuedanSinSuNombre() throws Exception {
        String token = cuentaConfirmada("juanp", "juan@mail.com");
        juanLeGanoAAna();
        long jugador = jugadorDe("juanp");

        long equipo = carga.usuarioId("juanp");
        carga.sumarAlEquipo(equipo, carga.tienda(ReglaEnum.ANTIGUA), RolTienda.JUEZ);
        pedir(token, delete("/api/cuenta").content(BORRAR)).andExpect(status().isBadRequest()); // primero sale del equipo
        carga.sacarDeLosEquipos(equipo);

        pedir(token, delete("/api/cuenta").content(BORRAR)).andExpect(status().isNoContent());
        pedir(token, get("/api/cuenta")).andExpect(status().isUnauthorized());
        login("juan@mail.com", CLAVE).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/jugadores/" + jugador)).andExpect(jsonPath("$.nombre").value("Jugador borrado"))
                .andExpect(jsonPath("$.historial.length()").value(1));
        assertThat(jdbc.queryForObject("select count(*) from usuario where email = 'juan@mail.com' or nombre = 'Juan Pérez'", Long.class)).isZero();
        cuentaConfirmada("juanp", "juan@mail.com"); // puede volver a registrarse
    }
}

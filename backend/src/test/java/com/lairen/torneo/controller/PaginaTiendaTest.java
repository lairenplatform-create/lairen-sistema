package com.lairen.torneo.controller;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.lairen.torneo.entity.ReglaEnum;
import com.lairen.torneo.entity.RolTienda;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.ResultActions;

/** La página de cada tienda (B4): la ven todos, la edita el dueño y el logo lo sube el admin. */
class PaginaTiendaTest extends PruebaDeIntegracion {

    static final String PAGINA = """
            {"nombre":"Magic Dealers Norte","presentacion":"  Magic todas las semanas.  ",
             "horarios":[{"dia":"Viernes","desde":"18:00","hasta":"22:30"},{"dia":"Martes","desde":"19:00","hasta":"23:00"}],
             "direccion":"Av. Rivadavia 5000","provincia":"CABA","ciudad":"Caballito",
             "instagram":"@magicdealers","whatsapp":"","web":"https://magicdealers.com.ar"}""";

    static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0};

    ResultActions subirLogo(String token, long tienda, byte[] datos) throws Exception {
        return mvc.perform(multipart("/api/admin/tiendas/" + tienda + "/logo").file("logo", datos)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    @Test
    void elDuenoEditaSuPaginaYLaVenTodos() throws Exception {
        long dealers = carga.tienda(ReglaEnum.DEALERS);
        String dueno = crearTienda("dealers", dealers);

        pedir(dueno, put("/api/tienda/pagina").content(PAGINA)).andExpect(status().isOk())
                .andExpect(jsonPath("$.presentacion").value("Magic todas las semanas."))
                .andExpect(jsonPath("$.horarios[0].dia").value("Martes")) // en orden de la semana
                .andExpect(jsonPath("$.horarios[0].desde").value("19:00:00"))
                .andExpect(jsonPath("$.horarios[1].hasta").value("22:30:00"))
                .andExpect(jsonPath("$.diaJuego").value("Martes, Viernes"))
                .andExpect(jsonPath("$.instagram").value("magicdealers"))
                .andExpect(jsonPath("$.whatsapp").doesNotExist());

        pedir(null, get("/api/tiendas/" + dealers)).andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Magic Dealers Norte"))
                .andExpect(jsonPath("$.ciudad").value("Caballito"))
                .andExpect(jsonPath("$.web").value("https://magicdealers.com.ar"));
        pedir(dueno, get("/api/tienda/pagina")).andExpect(jsonPath("$.horarios.length()").value(2));
    }

    @Test
    void soloElDuenoEditaYLosDatosSeValidan() throws Exception {
        long antigua = carga.tienda(ReglaEnum.ANTIGUA);
        carga.cuentaDeEquipo("orga", CLAVE_TIENDA, antigua, RolTienda.ORGANIZADOR);
        String orga = token("orga", CLAVE_TIENDA);
        pedir(orga, put("/api/tienda/pagina").content(PAGINA)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(containsString("la edita su dueño")));

        String dueno = crearTienda("antigua", antigua);
        pedir(dueno, put("/api/tienda/pagina").content(PAGINA.replace("Martes", "Viernes")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("una sola vez")));
        pedir(dueno, put("/api/tienda/pagina").content(PAGINA.replace("Martes", "Feriado")))
                .andExpect(status().isBadRequest());
        pedir(dueno, put("/api/tienda/pagina").content(PAGINA.replace("https://", "")))
                .andExpect(status().isBadRequest());
        pedir(dueno, put("/api/tienda/pagina").content(PAGINA.replace("\"19:00\"", "null")))
                .andExpect(status().isBadRequest());
        pedir(dueno, put("/api/tienda/pagina").content(PAGINA.replace("23:00", "19:00"))).andExpect(status().isBadRequest());
        pedir(dueno, put("/api/tienda/pagina").content(PAGINA.replace("Magic Dealers Norte", "card citadel")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail").value(containsString("ese nombre")));
    }

    @Test
    void lasPausadasNoSeVen() throws Exception {
        String lucia = jugador("lucia");
        String aprobado = pedir(admin, post("/api/admin/pedidos-tienda/" + JsonPath.read(pedir(lucia,
                post("/api/cuenta/tienda").content(PedidosTiendaTest.DRAGON)).andReturn().getResponse()
                .getContentAsString(), "$.id") + "/aprobar")).andReturn().getResponse().getContentAsString();
        long dragon = ((Number) JsonPath.read(aprobado, "$.tiendaId")).longValue();

        pedir(null, get("/api/tiendas/todas")).andExpect(jsonPath("$.length()").value(4));

        pedir(admin, post("/api/admin/tiendas/" + dragon + "/pausar")).andExpect(status().isOk());
        pedir(null, get("/api/tiendas/todas")).andExpect(jsonPath("$.length()").value(3));
        pedir(null, get("/api/tiendas/" + dragon)).andExpect(status().isNotFound());
    }

    @Test
    void cadaCuentaSigueSusTiendas() throws Exception {
        long citadel = carga.tienda(ReglaEnum.CITADEL);
        String lucia = jugador("lucia");
        String seguida = "/api/cuenta/tiendas-seguidas/" + citadel;

        pedir(null, put(seguida)).andExpect(status().isUnauthorized());
        pedir(lucia, put(seguida)).andExpect(status().isNoContent());
        pedir(lucia, put(seguida)).andExpect(status().isNoContent()); // dos veces es lo mismo
        pedir(lucia, get("/api/cuenta/tiendas-seguidas")).andExpect(content().json("[" + citadel + "]", JsonCompareMode.STRICT));
        pedir(jugador("dani"), get("/api/cuenta/tiendas-seguidas")).andExpect(jsonPath("$.length()").value(0));
        pedir(lucia, put("/api/cuenta/tiendas-seguidas/999999")).andExpect(status().isNotFound());

        pedir(lucia, delete(seguida)).andExpect(status().isNoContent());
        pedir(lucia, get("/api/cuenta/tiendas-seguidas")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void elAdminSubeElLogo() throws Exception {
        long citadel = carga.tienda(ReglaEnum.CITADEL);
        String dueno = crearTienda("citadel", citadel);

        subirLogo(dueno, citadel, PNG).andExpect(status().isForbidden());
        subirLogo(admin, citadel, "<svg onload=alert(1)>".getBytes()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("PNG, JPG o WebP")));
        subirLogo(admin, citadel, new byte[300 * 1024 + 1]).andExpect(status().isBadRequest());
        pedir(null, get("/api/tiendas/" + citadel + "/logo")).andExpect(status().isNotFound());

        subirLogo(admin, citadel, PNG).andExpect(status().isOk()).andExpect(jsonPath("$.logo").value(1));
        subirLogo(admin, citadel, PNG).andExpect(jsonPath("$.logo").value(2)); // cambia la dirección
        mvc.perform(get("/api/tiendas/" + citadel + "/logo")).andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, "image/png"))
                .andExpect(content().bytes(PNG));
    }

    @Test
    void elDuenoSubeElLogoDeSuTienda() throws Exception {
        long citadel = carga.tienda(ReglaEnum.CITADEL);
        String dueno = crearTienda("citadel", citadel);
        mvc.perform(multipart("/api/tienda/pagina/logo").file("logo", PNG).header(HttpHeaders.AUTHORIZATION, "Bearer " + dueno))
                .andExpect(status().isOk()).andExpect(jsonPath("$.logo").isNumber());
        mvc.perform(multipart("/api/tienda/pagina/logo").file("logo", "<svg>".getBytes()).header(HttpHeaders.AUTHORIZATION, "Bearer " + dueno))
                .andExpect(status().isBadRequest());
    }
}

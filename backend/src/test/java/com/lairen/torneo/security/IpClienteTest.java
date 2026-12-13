package com.lairen.torneo.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

class IpClienteTest {

    static MockHttpServletRequest pedido(String reenviada) {
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setRemoteAddr("10.0.0.99"); // el proxy
        if (reenviada != null) {
            r.addHeader("X-Forwarded-For", reenviada);
        }
        return r;
    }

    @Test
    void conUnProxyEsLaUltimaEntradaYLoQueInventaElClienteSeIgnora() {
        IpCliente ip = new IpCliente(1);
        assertThat(ip.de(pedido("200.1.1.1"))).isEqualTo("200.1.1.1");
        assertThat(ip.de(pedido("1.2.3.4, 200.1.1.1"))).isEqualTo("200.1.1.1");
        assertThat(ip.de(pedido(null))).isEqualTo("10.0.0.99");
    }

    @Test
    void conDosProxiesEsLaAnteultima() {
        IpCliente ip = new IpCliente(2);
        assertThat(ip.de(pedido("1.2.3.4, 200.1.1.1, 172.16.0.1"))).isEqualTo("200.1.1.1");
        assertThat(ip.de(pedido("200.1.1.1"))).isEqualTo("10.0.0.99"); // no lo armaron los proxies
    }

    @Test
    void sinProxyNoSeLeeElHeader() {
        assertThat(new IpCliente(0).de(pedido("1.2.3.4"))).isEqualTo("10.0.0.99");
    }

    @Test
    void unaEntradaRaraNoSeUsa() {
        assertThat(new IpCliente(1).de(pedido("1.2.3.4, "))).isEqualTo("10.0.0.99");
        assertThat(new IpCliente(1).de(pedido("x".repeat(60)))).isEqualTo("10.0.0.99");
    }
}

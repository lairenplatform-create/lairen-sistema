package com.lairen.torneo.config;

import com.lairen.torneo.service.EventosGuardados;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Todo lo que la tienda, el juez o el admin cambian en un evento se ve al toque: borra lo que estaba guardado. */
@Configuration
@RequiredArgsConstructor
public class BorrarGuardadosConfig implements WebMvcConfigurer {

    private final EventosGuardados guardados;

    @Override
    public void addInterceptors(InterceptorRegistry registro) {
        registro.addInterceptor(new HandlerInterceptor() {
            @Override
            public void afterCompletion(HttpServletRequest pedido, HttpServletResponse respuesta, Object handler, Exception error) {
                if (!HttpMethod.GET.matches(pedido.getMethod())) {
                    guardados.borrar(Long.parseLong(pedido.getRequestURI().split("/")[4])); // /api/tienda/eventos/{id}/...
                }
            }
        }).addPathPatterns("/api/tienda/eventos/{id:[0-9]+}/**", "/api/admin/eventos/{id:[0-9]+}/**");
    }
}

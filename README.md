# Torneo Entretienda Lairen

Plataforma web pública para seguir el torneo de **Lairen: La Historia** que se juega entre tres tiendas: **Magic Dealers**, **Antigua** y **Card Citadel**. Cada tienda crea y corre sus fechas en la plataforma: inscripción por link, rondas suizas, resultados y standing. Con eso se arman la tabla general, las tablas de cada tienda y las estadísticas de cada jugador.

> **Principio rector:** los puntos de cada fecha salen de los partidos jugados (3 por victoria, 1 por empate). Las tablas solo les aplican las reglas del torneo.
>
> Hasta diciembre de 2026 los resultados venían de TopDeck.gg. Desde S1 ya no: el torneo corre entero acá (ver [Cómo se juega una fecha](#cómo-se-juega-una-fecha)).

## Índice

- [Stack](#stack)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Funcionalidades](#funcionalidades)
- [Reglas del torneo](#reglas-del-torneo)
- [Modelo de datos](#modelo-de-datos)
- [Cómo se juega una fecha](#cómo-se-juega-una-fecha)
- [Requerimientos funcionales](#requerimientos-funcionales)
- [Requerimientos no funcionales](#requerimientos-no-funcionales)
- [API propia](#api-propia)
- [Librerías clave del back](#librerías-clave-del-back)
- [Diseño (Stitch + Tailwind)](#diseño-stitch--tailwind)
- [Variables de entorno](#variables-de-entorno)
- [Deploy](#deploy)
- [Plan de desarrollo](#plan-de-desarrollo)
- [Pendientes](#pendientes)

---

## Stack

| Capa | Tecnología | Hosting |
|---|---|---|
| Back | Java 25, Spring Boot 4 (Web, Data JPA, Security, Validation, Actuator), Lombok, JWT, Flyway, springdoc-openapi | Render (Docker) |
| Front | React + Vite + Tailwind CSS | Vercel |
| Base de datos | PostgreSQL | Supabase |
| Keep-alive | cron-job.org pegándole a `/actuator/health` cada 10 min los días de fecha | — |

Desarrollo local: PostgreSQL en Docker (Docker Desktop) y tests de integración con Testcontainers.

## Estructura del repositorio

Monorepo:

```
backend/    API en Spring Boot
frontend/   App en React + Vite + TypeScript + Tailwind
design/     Exports de Stitch (una carpeta por pantalla, con code.html y screen.png) y DESIGN.md
```

### Correr el backend en local

Requisitos: Java 25 y Docker Desktop abierto. No hace falta instalar Maven (se usa el wrapper).

Antes de la primera vez: copiar `backend/.env.example` como `backend/.env` y completar al menos `JWT_SECRET` (sin él la app no arranca). Los admins son necesarios para entrar al panel.

```bash
cd backend
./mvnw spring-boot:run   # levanta Postgres (compose.yaml) y la API en :8080
./mvnw verify            # tests (Testcontainers crea un Postgres descartable)
```

- Health: http://localhost:8080/actuator/health
- Swagger: http://localhost:8080/swagger-ui.html, solo con `SWAGGER_HABILITADO=true` en `backend/.env` (está apagado por defecto para que no quede público en producción). Para los endpoints de admin: hacer login en `POST /api/auth/login`, copiar el `token` y pegarlo en **Authorize**.

### Correr el frontend en local

Requisitos: Node 24. El front le pega al back en `VITE_API_URL` (por defecto `http://localhost:8080`); para cambiarla, copiar `frontend/.env.example` como `frontend/.env.local`.

```bash
cd frontend
npm install
npm run dev     # http://localhost:5173 (el origen que el back permite por CORS)
npm run dev:mock  # igual, pero con datos de ejemplo (src/mocks) en lugar del back
npm test        # tests con Vitest; el back se simula con MSW
npm run lint    # oxlint
npm run build   # chequeo de tipos + build de producción en dist/
```

Estructura de `frontend/src`:

| Carpeta | Qué tiene |
|---|---|
| `api/` | `tipos.ts` (espejo de los DTO del back), `cliente.ts` (`fetch` + errores ProblemDetail), `endpoints.ts` (una función por endpoint), `consultas.ts` (hooks de TanStack Query) y la sesión del admin |
| `layout/` | Header, barra inferior mobile, footer, layout del panel admin |
| `ui/` | Piezas comunes: íconos, chips de tienda, estados de carga/error/vacío |
| `paginas/` | Una pantalla por ruta (ver `rutas.tsx`) |

---

## Funcionalidades

### Público (sin login)

- **Tabla general:** suma de todas las semanas, aplicando el descarte semanal.
- **Tabla de cada tienda:** con las reglas propias de cada tienda.
- **Tabla de cada fecha:** el standing de la fecha. Si está en curso, se ve en vivo y se marca como provisoria.
- **Perfil de jugador:**
  - Puntos totales y puntos repartidos por tienda.
  - Promedio de puntos de oponente.
  - Historial de fechas, con las descartadas marcadas.
  - Enfrentamientos, filtrables por tienda y/o por fecha.
- **Cara a cara:** historial entre dos jugadores.

### Admin (con login)

Hay hasta 2 usuarios admin, uno por tienda y jueces (ver [usuarios](#usuarios)).

- Crear y correr las fechas de una tienda (S5 a S7).
- Cargar premios, marcar fechas no jugadas y borrar fechas.
- Unir dos registros de jugador que son la misma persona.

---

## Reglas del torneo

### Conceptos

- **Fecha:** un torneo suizo jugado en una tienda.
- **Semana:** grupo de 3 fechas, una por tienda (por ejemplo: lunes Dealers, martes Antigua, viernes Citadel). El admin asigna la semana al cargar la fecha.
- **Puntos de una fecha:** los del standing de la fecha: 3 por victoria, 1 por empate, 0 por derrota (el bye vale una victoria).
- **Ausencia:** si un jugador no aparece en el standing de una fecha, cuenta como ausencia y vale 0 puntos.
- **Fecha no jugada:** si una tienda no hace su fecha en una semana, esa fecha vale 0 para todos en la tabla general. En la tabla de esa tienda no cuenta: solo entran las fechas que se jugaron.

### Tabla general

- Mientras la semana está abierta, se suman las fechas cargadas sin descarte. Es provisorio.
- La fecha en curso también entra en la general, con sus resultados provisorios: la general se mueve en vivo. (Las tablas por tienda, en cambio, solo usan fechas terminadas.)
- La semana se cierra cuando sus 3 fechas están terminadas (con su sincronización final), o marcadas como no jugadas.
- Al cerrar la semana, a cada jugador se le descarta su fecha con menos puntos. Si faltó a alguna, la ausencia (0) es la que se descarta.
- El total del jugador es la suma de todas sus semanas, con sus descartes.

Ejemplo, semana 1:

| Jugador | Antigua | Dealers | Citadel | Se descarta | Total semana |
|---|---|---|---|---|---|
| Mateo | 10 | 15 | 15 | Antigua (10) | 30 |
| Carlos | 12 | 10 | 9 | Citadel (9) | 22 |

Desempate de la tabla general, en este orden:

1. **Promedio de oponente:** el promedio del % de victorias de los oponentes (OMW%) de cada fecha, calculado solo sobre las fechas que cuentan para ese jugador. Las ausencias no tienen dato, y la fecha descartada se excluye por completo. Quien no tiene ningún dato queda último entre los empatados.
2. **Cara a cara:** gana el que más veces le ganó al otro. Si hay 3 o más empatados, es una mini-liga: gana el que más victorias tiene contra los otros empatados. Los empates y los byes no suman.
3. **Mejor puesto:** gana quien tenga el mejor puesto individual en una fecha que cuente; si coincide, se compara el segundo mejor, y así.
4. **Si sigue igual:** comparten la posición (1, 2, 2, 4) y se listan en orden alfabético.

Las tablas de cada tienda usan los mismos desempates, con los partidos de esa tienda.

### Tablas por tienda

Cada tienda tiene su propia regla, implementada con el patrón **Strategy**: una interfaz `ReglaTienda` con una implementación por tienda. En todas, las ausencias valen 0. Cada tabla acumula todas las fechas terminadas de esa tienda (no se agrupa por semana); si hay una fecha en curso de esa tienda, la tabla se muestra con un aviso de "provisorio".

| Tienda | Regla |
|---|---|
| Magic Dealers | Puntos de cada fecha +1 por asistencia. Se descarta la peor fecha (la de menos puntos, contando el +1). |
| Antigua | Se descartan las 2 peores fechas. |
| Card Citadel | Se suman todas las fechas, sin descarte. |

- El descarte de Dealers y de Antigua es dinámico: la tabla siempre muestra el resultado como si el torneo terminara hoy.
- **Siempre cuenta al menos una fecha:** se descartan como máximo `fechas de la tienda − 1`. Antigua con 1 fecha cuenta esa; con 2 o 3 cuenta la mejor; con 4 las 2 mejores. Así los totales nunca bajan cuando se juega una fecha nueva.
- El +1 de asistencia de Dealers aplica solo a la tabla de Dealers, no a la general.
- Si dos fechas empatan como la peor, se tacha la **más antigua**. A igual puntaje, una ausencia se descarta antes que una fecha jugada.

#### Algoritmo (igual para las tres)

Para cada jugador que jugó al menos una fecha en esa tienda:

1. Se arma su lista de puntos con todas las fechas terminadas de la tienda, en orden. Si no aparece en el standing de una fecha, vale 0 (ausencia).
2. Si la tienda da punto por asistencia, se suma +1 a cada fecha jugada. Las ausencias quedan en 0.
3. Se ordena la lista de menor a mayor y se sacan las N peores según la tienda (Dealers 1, Antigua 2, Citadel 0), sin dejar nunca menos de una fecha. Las ausencias (0) siempre salen primero.
4. El total es la suma de lo que queda.
5. Se ordena la tabla por total, de mayor a menor, con los desempates de la tabla general.

Columnas de la tabla: posición, jugador, fechas jugadas y puntos totales. En el perfil del jugador, las fechas descartadas de cada tienda se muestran tachadas.

#### Ejemplos (4 fechas por tienda)

**Magic Dealers** (+1 por asistencia, se descarta 1):

| Jugador | F1 | F2 | F3 | F4 | Con +1 | Se descarta | Total |
|---|---|---|---|---|---|---|---|
| Mateo | 15 | 12 | ausente | 9 | 16, 13, 0, 10 | 0 (ausencia) | 39 |
| Carlos | 10 | 8 | 14 | 11 | 11, 9, 15, 12 | 9 | 38 |

**Antigua** (se descartan 2):

| Jugador | F1 | F2 | F3 | F4 | Se descartan | Total |
|---|---|---|---|---|---|---|
| Mateo | 10 | 14 | 6 | 12 | 6 y 10 | 26 |
| Carlos | 12 | ausente | 9 | 15 | 0 (ausencia) y 9 | 27 |

**Card Citadel** (sin descarte):

| Jugador | F1 | F2 | F3 | F4 | Total |
|---|---|---|---|---|---|
| Mateo | 15 | 9 | 12 | ausente | 36 |
| Carlos | 9 | 13 | 10 | 11 | 43 |

Estos ejemplos se usan como tests unitarios de cada regla.

#### Implementación: patrón Strategy

```java
public interface ReglaTienda {
    int puntosPorAsistencia();   // Dealers: 1, el resto: 0
    int fechasADescartar();      // Dealers: 1, Antigua: 2, Citadel: 0

    // puntos: una posición por fecha terminada de la tienda; null = ausencia
    default int calcularTotal(List<Integer> puntos) {
        return puntos.stream()
            .map(p -> p == null ? 0 : p + puntosPorAsistencia())
            .sorted()
            .skip(fechasADescartar())
            .mapToInt(Integer::intValue)
            .sum();
    }
}
```

- Una clase por tienda: `DealersRegla`, `AntiguaRegla` y `CitadelRegla`.
- `Tienda.regla` (enum) indica qué estrategia usar. Un `Map<ReglaEnum, ReglaTienda>` inyectado por Spring devuelve la implementación correcta.
- Agregar una tienda nueva es agregar una clase, sin tocar el resto.
- La tabla general usa la misma idea, pero por semana y descartando 1 por semana.

### Cálculo

Las tablas no se guardan: se calculan a partir de los resultados guardados cada vez que se consultan. Así, si se re-sincroniza o se borra una fecha, todo se recalcula solo.

---

## Modelo de datos

```
Tienda          id, nombre, regla (DEALERS | ANTIGUA | CITADEL), diaJuego, direccion
Semana          id, numero
Fecha           id, tienda, semana, dia, inicio, estado (PROXIMA | EN_CURSO | TERMINADA | NO_JUGADA),
                definitiva, cargadaPor
Jugador         id, nombre, unidoA (nullable, para el merge)
ResultadoFecha  id, fecha, jugador, posicion, puntos, datoOponente (OMW%), provisorio
Partido         id, fecha, ronda, etiquetaRonda, mesa, jugadorA, jugadorB (null = bye),
                ganador (null = empate), gamesGanador, gamesPerdedor, enJuego, provisorio
PremioFecha     id, fecha, posicion, descripcion
Usuario         id, username, passwordHash, rol (ADMIN | TIENDA | JUEZ | JUGADOR), nombre, tienda, activo, versionToken
Tienda.juezActivo  el juez que arbitra; null = arbitra la tienda
```

- `ResultadoFecha` es el standing de cada fecha y la base de todas las tablas.
- `Partido` alimenta el historial y los cara a cara.
- Un jugador con `unidoA` se trata como el jugador destino en todos los cálculos.
- En S2 a S7 se suman las cuentas de jugador, los jueces, la inscripción y las rondas.

---

## Cómo se juega una fecha

Acordado en diciembre de 2026, al dejar TopDeck. Se implementa en las tareas S2 a S8.

### Usuarios

- Una sola tabla `usuario` con un tipo: `JUGADOR`, `ADMIN`, `TIENDA` o `JUEZ`.
- **Tiendas:** un usuario por tienda (`dealers`, `antigua`, `citadel`). Se crean con un script SQL que no está en el repo (el repo es público).
- **Jueces:** los crea solo un admin (usuario, contraseña y nombre completo). Una tienda puede tener varios, pero solo el activo puede entrar; si no hay ninguno arbitra la propia tienda ("juez de tienda"). El primer juez de una tienda queda activo solo. La tienda o el admin eligen al activo, y al cambiarlo el anterior queda afuera en el momento. Para desactivar o borrar al juez activo hay que elegir quién lo reemplaza (otro juez o la tienda).
- **Activar / desactivar:** el admin puede desactivar cualquier usuario de tienda o juez; no entra hasta que lo reactive y no se borra nada.
- **Script de las tiendas:** `privado/usuarios_tienda.sql` (carpeta ignorada por git), se corre una vez en el SQL Editor de Supabase después de la migración V10.
- **Tienda y juez** pueden hacer todo sobre las fechas de su tienda.
- **Jugadores:** se registran con nombre y apellido, usuario, email y contraseña (mínimo 8, con letras y números), o con Google. No entran hasta confirmar el email con el link del mail (vence en 24 h; se puede pedir otro). Entran con el usuario o el email, sin importar mayúsculas. "Olvidé mi contraseña" manda un link que vence en 1 h. Al confirmar se crea su jugador de las tablas.
- **Links de los mails:** código al azar de 256 bits; en la base queda solo su SHA-256 (`codigo_cuenta`). Sirve una vez y pedir otro anula el anterior. "Olvidé mi contraseña" y "reenviar" responden igual tenga o no cuenta el email, y los mails salen en otro hilo (no se puede averiguar qué emails tienen cuenta). Límites: 30 pedidos de mail cada 15 min por IP y 5 por hora a un mismo email.
- **Con Google:** botón oficial de Google en el front; el back verifica el ID token con las claves públicas de Google (firma RS256, emisor `accounts.google.com`, audiencia = nuestro ID de cliente, vencimiento) y que el email esté verificado. Si ya hay una cuenta con esa cuenta de Google o con ese email, entra y quedan unidas (si ese email no estaba confirmado, la contraseña anterior se borra: la pudo haber puesto otro). La primera vez recibe un permiso de 15 minutos y la cuenta se crea recién al elegir nombre (precargado con el de Google) y usuario. Una cuenta creada con Google no tiene contraseña hasta que pide una con "Me olvidé la contraseña".
- **Mails:** API HTTP de Resend (`RESEND_API_KEY`, `MAIL_REMITENTE`). Sin la clave, los mails se escriben en el log del back (desarrollo). Sin un dominio verificado en Resend, solo le llegan al dueño de la cuenta de Resend.

### Una fecha

- La crea la tienda (o su juez) en una de las semanas que creó el admin: día y hora (de Argentina), cupo (obligatorio), top cut (sin top, top 4, 8, 16 o 32) y premios.
- **Inscripción:** el link es la página pública de la fecha (`/fechas/{id}`), con el botón "Anotarme" (con cuenta de jugador) y la lista de quién va y de la espera, en orden. Si el cupo está lleno se queda en espera; cuando se libera un lugar (alguien se baja, la tienda saca a alguien o sube el cupo) sube el primero de la espera y le llega un mail. La tienda o el juez también anotan a alguien sin cuenta: lo buscan por nombre (si ya jugó, suma en el mismo jugador) o lo crean. Dos que se anotan a la vez en el último lugar no quedan los dos adentro (se bloquea la fecha).
- **Presentes y empezar:** antes de empezar, la tienda tilda quiénes vinieron (o "todos presentes"). Al tocar "Empezar fecha" (mínimo 2 presentes) se cierra la inscripción y juegan solo los presentes.
- **Rondas:** suizo automático. Al empezar se proponen las rondas según los presentes (hasta 8: 3, hasta 16: 4, hasta 32: 5, hasta 64: 6, más: 7) y el juez las puede cambiar hasta que empieza el top cut. La ronda 1 es al azar; las demás, en orden de standing, cada uno contra el más cercano con el que no jugó. Si son impares, el bye va al último que todavía no tuvo (vale una victoria 2-0). Si no hay forma de no repetir rivales, repite lo mínimo y avisa cuáles. Cada ronda queda en **borrador**: el juez la revisa, puede intercambiar a dos jugadores o volver a armarla, y la publica (recién ahí la ven todos).
- **Drops:** el juez marca que alguien deja de jugar (o vuelve), y el jugador mismo puede tocar "Dejar el torneo" en "Mi mesa" una vez que su mesa tiene resultado. No se empareja más y sigue en el standing con lo que jugó. Llegadas tarde no.
- **Top cut:** al terminar el suizo, los mejores (sin contar drops) juegan una llave 1 contra el último, armada para que el 1 y el 2 recién se crucen en la final. Si quedaron menos jugadores que el top elegido, se achica al más grande que entre (y se avisa). En el corte no puede haber empates.
- **Terminar:** la tienda o el juez tocan "Terminar fecha" cuando se jugó todo: queda terminada y definitiva y suma en las tablas. Mientras tanto, el standing se recalcula con cada ronda y se ve en vivo (provisorio).
- **Reloj:** 35 minutos de partida y después tiempo adicional de 10 minutos o 6 turnos (lo que llegue primero). El juez publica la ronda y larga el tiempo cuando quiere; lo ven los jugadores, el juez y el público.
- **Mi mesa (vidas):** cada jugador con cuenta entra a "Mi mesa" (`/mesa`) desde el celular. Los dos mueven el mismo contador de vidas (arrancan en 20, se sincroniza cada 3 segundos); cuando alguien llega a 0, el game es para el rival y las vidas vuelven a 20. En el tiempo adicional cuentan los turnos. El público ve las vidas de cada mesa en vivo en la página de la fecha.
- **Resultados:** al mejor de 3. Cuando alguien gana 2 games aparece "Reportar resultado" ya cargado; también se reporta a mano (empates, concesiones). Vale el primero que reporta; si el rival no está de acuerdo, habla con el juez. Si ninguno de los dos tiene cuenta, el resultado lo carga el juez. El juez carga, corrige o borra cualquier resultado desde el panel (en el top cut, solo la última ronda; con una ronda en borrador, no). Cada resultado recalcula el standing.
- **Puntos y desempates de la fecha:** 3/1/0, el bye vale una victoria 2-0. Desempates: OMW% (mínimo 33 % por oponente), GW% y OGW%.
- **Top cut (opcional):** los puntos de la fecha son los del suizo; el corte define el puesto final, siempre con desempates.

---

### Prueba de punta a punta (E2E)

En `e2e/`, con Playwright: levanta el back real contra una base Postgres vacía (Docker, en memoria, aparte de la de desarrollo), el front de Vite y Chrome, y juega una fecha entera. El admin crea la semana y el usuario de la tienda. La tienda crea la fecha con top 4. Cuatro jugadores se registran, cada uno en su navegador, y confirman con el link del mail (sin `RESEND_API_KEY` el back lo escribe en `e2e/salida/back.log`); a otros cuatro los anota la tienda. Después presentes y empezar, tres rondas suizas con vidas y reportes desde "Mi mesa" mientras el público las ve en vivo, el juez corrige un resultado y carga los de las mesas sin cuenta, un drop, semifinal, final, terminar, y el campeón en la página de la fecha y en la tabla general.

Necesita Docker. Puertos: base 55432, back 8082, front 5174.

```powershell
cd e2e; npm ci; npx playwright install chromium
npm test            # corre la prueba (compila el back; con $env:E2E_SIN_BUILD=1 usa el jar que ya está)
npm run ui          # modo visual: paso a paso, con la pantalla de cada momento
npm run reporte     # el reporte de la última corrida, con la traza
```

En GitHub corre en cada push (workflow `E2E`) y deja el reporte, la traza y el log del back como artefacto.

## Requerimientos funcionales

- **RF-05 – Cierre de fecha.** Cuando la fecha termina, sus resultados quedan como definitivos. Si con eso se completan las 3 fechas de la semana, la semana se cierra y se aplica el descarte.
- **RF-06 – Identidad del jugador.** El admin puede unir manualmente dos registros que sean la misma persona.
- **RF-07 – Borrado.** El admin (o la tienda, mientras la semana no cerró) puede borrar una fecha con sus resultados.
- **RF-08 – Vistas.** Una vista "fecha en vivo" (provisoria, se actualiza por ronda), una tabla por tienda y una tabla general que suma las semanas.
- **RF-09 – Fecha no jugada.** El admin o la tienda pueden marcar que una tienda no hizo su fecha en una semana. Esa fecha vale 0 para todos.

Los requerimientos de alta, inscripción, rondas y resultados se escriben en S5 a S7.

## Requerimientos no funcionales

- **RNF-05 – Seguridad del panel.** Contraseñas hasheadas con BCrypt. Los admins se crean al arrancar, con las credenciales leídas de variables de entorno. Rutas `/api/admin/**` y `/api/tienda/**` protegidas con JWT (header `Authorization: Bearer ...`); el resto de los GET públicos se listan uno por uno. El login tiene límites por IP, por usuario y global (después responde 429).

---

## API propia

### Pública

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/tiendas` | Las tiendas, con el día en que juegan y su dirección |
| GET | `/api/tablas/general` | Tabla general con descartes y desempates (incluye la fecha en curso, marcada como provisoria) |
| GET | `/api/tablas/tiendas/{tiendaId}` | Tabla de una tienda con su regla |
| GET | `/api/fechas?tienda=&semana=&estado=` | Listado de fechas, la más reciente primero (`estado=EN_CURSO` para las fechas en vivo) |
| GET | `/api/fechas/{id}/inscriptos` | Quién va y la lista de espera en orden, el cupo y si la inscripción está abierta |
| GET | `/api/fechas/{id}` | Standing con el récord de cada jugador, las rondas con sus mesas (en vivo si está en curso) y los premios por puesto |
| GET | `/api/fechas/{id}/vivo` | La ronda en juego: vidas y games de cada mesa y el reloj (para preguntar cada 3 segundos) |
| GET | `/api/jugadores?buscar=` | Buscador por nombre, sin importar mayúsculas ni acentos (máximo 20) |
| GET | `/api/jugadores/{id}` | Perfil: posición y total general, promedio de oponente, récord y % de victorias, puntos por tienda (brutos y en cada tabla) e historial con las fechas descartadas |
| GET | `/api/jugadores/{id}/partidos?tienda=&fecha=` | Enfrentamientos filtrados, con rival, mesa y games |
| GET | `/api/jugadores/{id}/vs/{rivalId}` | Cara a cara |

- Las cuentas unidas (merge) se muestran siempre como su jugador principal. El perfil de una cuenta unida devuelve el del principal (con su `id`).
- El récord cuenta victorias, derrotas y empates; los byes van aparte y los partidos en juego no cuentan.

### Admin (JWT)

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/login` | Devuelve el JWT, el rol (`ADMIN`, `TIENDA` o `JUEZ`) y la tienda del usuario (`{username, password}`). 403 si el usuario está desactivado o es un juez que no es el activo. 429 si hubo demasiados intentos desde esa IP o contra ese usuario |
| POST | `/api/auth/logout` | Anula el token con el que se llama (botón "Salir"); las otras sesiones del mismo usuario siguen abiertas |
| POST | `/api/admin/semanas` | Crea una semana (`{numero}`) |
| DELETE | `/api/admin/semanas/{numero}` | Borra una semana, solo si está vacía |
| POST | `/api/admin/semanas/{numero}/no-jugada` | Marca la fecha de una tienda como no jugada (`{tiendaId}`) |
| DELETE | `/api/admin/fechas/{id}` | Borra una fecha y sus resultados |
| POST | `/api/admin/fechas/{id}/premios` | Premios por puesto, en texto libre (`{premios: [{posicion, descripcion}]}`); reemplaza los anteriores |
| POST | `/api/admin/jugadores/merge` | Une dos jugadores (`{origenId, destinoId}`); siempre al principal final |
| GET | `/api/admin/jugadores/unidos` | Cuentas unidas a otra, con su principal (para poder separarlas) |
| POST | `/api/admin/jugadores/{id}/separar` | Deshace una unión |
| GET | `/api/admin/usuarios` | Usuarios de tienda y jueces, por tienda |
| POST | `/api/admin/usuarios` | Crea un usuario de tienda (uno por tienda) o un juez (`{rol: TIENDA\|JUEZ, username, password, nombre, tiendaId}`; `nombre` obligatorio para el juez) |
| POST | `/api/admin/usuarios/{id}/clave` | Cambia su contraseña (`{password}`) |
| POST | `/api/admin/usuarios/{id}/activar` | Lo vuelve a dejar entrar |
| POST | `/api/admin/usuarios/{id}/desactivar?reemplazo=` | No puede entrar más. Si es el juez activo, `reemplazo` es el id de otro juez o `tienda` |
| DELETE | `/api/admin/usuarios/{id}?reemplazo=` | Lo borra (sus fechas quedan). Mismo `reemplazo` si es el juez activo |
| GET | `/api/admin/tiendas/{tiendaId}/jueces` | Jueces de la tienda y cuál está activo |
| POST | `/api/admin/tiendas/{tiendaId}/juez` | Elige el juez activo (`{juezId}`; `null` = arbitra la tienda) |

Las semanas se identifican por su **número** (el que ve el admin), no por id.

**Sesiones.** El token dura 30 días (`JWT_DURACION`) y el front lo guarda en `localStorage`, y en cada pedido se verifica contra la base: deja de valer si se hace "Salir", si se le cambia la contraseña al usuario (o al admin en sus variables), si se lo borra o desactiva, si deja de ser el juez activo, o si un admin sale de las variables de entorno. En esos casos el pedido da 401 y el front vuelve al login.

**Límites.** Login: 10 intentos por minuto por IP, 10 fallos cada 15 minutos por usuario (desde cualquier IP) y 100 por minuto en total. Resto de la API: con sesión, 300 pedidos por minuto por cuenta (desde cualquier IP), así en el wifi de una tienda el juez y los jugadores no quedan cortados porque otros navegan mucho al publicarse una ronda; sin sesión, 1000 por minuto por IP, salvo las vidas en vivo (`/api/fechas/{id}/vivo`, que cada celular pide cada 3 segundos): 3000 por minuto por IP. Pasado el límite, 429 con `Retry-After`. Se configuran en `seguridad.limites` de `application.yml`.

**IP del cliente.** Detrás del proxy de Render la IP viene en `X-Forwarded-For`, que el cliente también puede escribir. Se toma la que agregó el proxy, contando desde el final (`PROXIES_CONFIABLES`, 1 por defecto), y lo que el cliente inventó adelante se ignora. Cuando cambia la cantidad de entradas del header, el back lo escribe en el log (sin las IPs), para verificar cuántos proxies hay.

### Cuenta de jugador

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/cuenta/registro` | Crea la cuenta sin confirmar y manda el mail (`{nombre, username, email, password}`); 201 con `{email}` |
| POST | `/api/cuenta/confirmar` | Confirma con el código del link (`{codigo}`): crea su jugador y devuelve la sesión |
| POST | `/api/cuenta/reenviar-confirmacion` | Manda otro link de confirmación (`{email}`); 202 siempre |
| POST | `/api/cuenta/olvide-clave` | Manda un link para elegir otra contraseña (`{email}`); 202 siempre |
| POST | `/api/cuenta/nueva-clave` | Cambia la contraseña con el código del link (`{codigo, password}`); cierra las otras sesiones y devuelve una nueva |
| GET | `/api/cuenta` | Su cuenta (JWT de jugador) |
| POST | `/api/cuenta/clave` | Cambia su contraseña con la actual (`{actual, nueva}`); cierra las otras sesiones y devuelve una nueva |
| GET | `/api/cuenta/inscripciones` | Las fechas que vienen a las que está anotado (con su lugar en la espera) |
| POST | `/api/fechas/{id}/inscripcion` | Anotarse (201 con `lugarEspera`: null si entró, o su lugar en la espera) |
| DELETE | `/api/fechas/{id}/inscripcion` | Bajarse; si tenía lugar sube el primero de la espera |
| GET | `/api/cuenta/mesa` | Mi mesa en la fecha en curso: rival, vidas, games, reloj, resultado (204 si no juega ninguna) |
| POST | `/api/cuenta/mesa/vidas` | Suma o resta vidas (`{jugadorId, cambio}`); en 0, game para el rival y vuelven a 20 |
| POST | `/api/cuenta/mesa/games` | Corrige los games a mano (`{jugadorId, cambio}`) |
| POST | `/api/cuenta/mesa/turno` | Cuenta los turnos del tiempo adicional (`{cambio}`, de 0 a 6) |
| POST | `/api/cuenta/mesa/reporte` | Reporta el resultado (`{gamesMios, gamesRival}`); vale el primero |
| POST | `/api/cuenta/mesa/drop` | Deja el torneo (con la mesa ya reportada) |
| POST | `/api/auth/google` | Entrar con Google (`{credencial}`, el ID token del botón): `{sesion}` si ya tenía cuenta, o `{registro: {permiso, email, nombreSugerido}}` la primera vez |
| POST | `/api/auth/google/completar` | Primera vez con Google (`{permiso, nombre, username}`): crea la cuenta ya confirmada y devuelve la sesión |

El login es el mismo de todos (`/api/auth/login`). Un jugador sin el email confirmado recibe 403 con `codigo: EMAIL_SIN_CONFIRMAR`. En el front: `/entrar`, `/registro`, `/registro/google`, `/cuenta`, y los links de los mails `/cuenta/confirmar` y `/cuenta/nueva-clave`.

### Panel de tienda (JWT de una tienda o de su juez activo)

Lo mismo que el admin con las fechas, pero solo las de su tienda. El juez activo puede todo lo mismo menos elegir al juez. Con la semana cerrada ya no puede borrar su fecha (403): eso lo hace el admin.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/tienda` | Su tienda |
| GET | `/api/tienda/fechas` | Sus fechas, la más reciente primero |
| GET | `/api/tienda/semanas` | Las semanas del admin, con su fecha en cada una (si tiene) |
| POST | `/api/tienda/fechas` | Crea su fecha (`{semana, inicio, cupo, topCut}`; `inicio` en hora de Argentina, `2026-12-20T19:00`; `topCut` 4, 8, 16, 32 o null) |
| PATCH | `/api/tienda/fechas/{id}` | Cambia día, hora, cupo o top antes de empezar (`{inicio, cupo, topCut}`); el cupo no puede quedar menor que los anotados |
| GET | `/api/tienda/fechas/{id}/inscripciones` | Anotados (con presente) y espera |
| POST | `/api/tienda/fechas/{id}/inscripciones` | Anota a alguien: `{jugadorId}` (ya jugó) o `{nombre}` (nuevo) |
| DELETE | `/api/tienda/fechas/{id}/inscripciones/{inscripcionId}` | Lo saca de la lista |
| PUT | `/api/tienda/fechas/{id}/inscripciones/{inscripcionId}/presente` | Presente o ausente (`{presente}`) |
| POST | `/api/tienda/fechas/{id}/presentes` | Todos los que tienen lugar, presentes |
| POST | `/api/tienda/fechas/{id}/empezar` | Cierra la inscripción, la fecha queda en curso y se proponen las rondas suizas (mínimo 2 presentes) |
| GET | `/api/tienda/fechas/{id}/rondas` | Rondas publicadas, borrador (con cruces repetidos), standing con drops y qué sigue (`GENERAR`, `BORRADOR`, `ESPERANDO_RESULTADOS`, `TERMINAR`, `TERMINADA`) |
| POST | `/api/tienda/fechas/{id}/rondas/generar` | Arma la ronda que sigue (suiza o del corte) en borrador |
| POST | `/api/tienda/fechas/{id}/rondas/borrador/intercambio` | Cambia de lugar a dos jugadores del borrador (`{jugadorA, jugadorB}`) |
| DELETE | `/api/tienda/fechas/{id}/rondas/borrador` | Descarta el borrador (para volver a armarlo) |
| POST | `/api/tienda/fechas/{id}/rondas/publicar` | Publica el borrador: pasa a partidos y se recalcula el standing |
| PUT | `/api/tienda/fechas/{id}/rondas/cantidad` | Cuántas rondas suizas (`{rondas}`), antes del top cut |
| PUT | `/api/tienda/fechas/{id}/inscripciones/{inscripcionId}/drop` | Drop o vuelve a jugar (`{drop}`) |
| POST | `/api/tienda/fechas/{id}/terminar` | Termina la fecha: queda definitiva y suma en las tablas |
| POST | `/api/tienda/fechas/{id}/rondas/reloj` | Larga el tiempo de la última ronda publicada |
| PUT | `/api/tienda/fechas/{id}/partidos/{partidoId}/resultado` | Carga o corrige el resultado de una mesa (`{gamesA, gamesB}`) |
| DELETE | `/api/tienda/fechas/{id}/partidos/{partidoId}/resultado` | Borra el resultado: la mesa vuelve a estar en juego |
| DELETE | `/api/tienda/fechas/{id}` | Borra una de sus fechas, si su semana no cerró |
| POST | `/api/tienda/fechas/{id}/premios` | Premios por puesto de una de sus fechas (se pueden cambiar siempre) |
| POST | `/api/tienda/semanas/{numero}/no-jugada` | Marca su fecha de esa semana como no jugada |
| GET | `/api/tienda/estadisticas` | Asistencia por fecha, jugadores nuevos y habituales |
| GET | `/api/tienda/jueces` | Sus jueces y cuál está activo |
| POST | `/api/tienda/juez` | Solo la tienda: elige el juez activo (`{juezId}`; `null` = arbitra la tienda) |

### Errores

Todos los errores usan el formato estándar **ProblemDetail** (RFC 9457, `application/problem+json`):

```json
{ "type": "about:blank", "title": "Dato inválido", "status": 400, "detail": "La semana 3 ya existe", "instance": "/api/admin/semanas" }
```

| Código | Cuándo |
|---|---|
| 400 | Dato inválido (con `errores` por campo si falla la validación) |
| 401 | Falta el token, es inválido o venció; o usuario/contraseña incorrectos en el login |
| 403 | El token no tiene permiso |
| 404 | No existe lo pedido (fecha, semana, tienda, jugador) |
| 409 | Choque con datos existentes (por ejemplo, la misma fecha cargada dos veces a la vez) |
| 429 | Demasiados intentos de login |
| 500 | Error inesperado (sin detalles; el detalle queda en el log) |

## Librerías clave del back

| Librería | Para qué | Cómo se usa |
|---|---|---|
| Flyway | Versionar el esquema de la base | Scripts en `src/main/resources/db/migration` (`V1__init.sql`, `V2__...sql`). Nunca se edita una migración ya aplicada: cada cambio es un script nuevo. Hibernate queda en `spring.jpa.hibernate.ddl-auto=validate`. |
| springdoc-openapi | Documentación automática de la API | Swagger UI en `/swagger-ui.html`. Endpoints de admin marcados con el esquema de seguridad JWT. Apagado por defecto (`SWAGGER_HABILITADO`): en producción mostraría el mapa de los endpoints de admin. |

---

## Diseño (Stitch + Tailwind)

Los mockups se hacen en Google Stitch. Stitch exporta cada pantalla como HTML + Tailwind CSS, que se usa como referencia visual para armar los componentes de React. No se copia tal cual al proyecto.

### Estilo

Tema medieval minimalista:

- Fondo casi negro, acentos en naranja fuego y dorado.
- Fuego o brasas solo en el banner en vivo y en los títulos.
- Serif medieval en los títulos y sans-serif en el resto.
- Colores por tienda: Magic Dealers (azul acero), Antigua (verde musgo), Card Citadel (violeta oscuro).

### Pantallas

1. Inicio con tabla general y pestañas por tienda
2. Tabla de tienda
3. En vivo
4. Buscador de jugadores
5. Perfil de jugador
6. Cara a cara
7. Panel admin

En todas las pantallas públicas hay un header con buscador, una barra inferior (Inicio, En vivo, Fechas, Buscar) y el footer.

### Exportar desde Stitch

1. En el canvas de Stitch, seleccionar una pantalla y tocar el ícono de código (`< >`).
2. Descargar o copiar el HTML.
3. Guardarlo en `design/stitch/` con un nombre claro, por ejemplo `01-inicio.html` o `05-perfil.html`. Repetir con cada pantalla.
4. Guardar también una captura de cada pantalla en `design/stitch/` (`01-inicio.png`, etc.).
5. Si Stitch ofrece el `DESIGN.md`, guardarlo en `design/DESIGN.md`.

> El export en zip a veces trae solo el `DESIGN.md` y una captura, sin el HTML. Si pasa, usar el ícono de código de cada pantalla.

### Pasar el tema a Tailwind

En el `<head>` del HTML exportado, Stitch suele incluir la configuración de Tailwind (`tailwind.config = { ... }`) con los colores, las fuentes y los bordes del diseño.

- Copiar esos valores al tema del proyecto. Con Tailwind v4 van en `src/index.css`, dentro de `@theme`. Por ejemplo: `--color-fuego`, `--color-dorado`, `--color-dealers`, `--color-antigua` y `--color-citadel`.
- Las fuentes del `<link>` de Google Fonts van en `index.html`.
- No usar el CDN de Tailwind que trae el HTML exportado: el proyecto instala Tailwind con su plugin de Vite.

### Instrucción para Claude Code

> Usá los archivos de `design/stitch/` como referencia visual. Extraé el tema de Tailwind (colores, fuentes, bordes) al `@theme` de `src/index.css` y armá componentes de React reutilizables (`Header`, `Buscador`, `BarraInferior`, `TablaRanking`, `TarjetaEnVivo`, `Footer`). No copies el HTML tal cual.

---

## Variables de entorno

### Back

| Variable | Uso |
|---|---|
| `SPRING_DATASOURCE_URL` | URL JDBC del Session Pooler de Supabase (`jdbc:postgresql://...pooler.supabase.com:5432/postgres`). Obligatoria en producción: el jar no incluye el Postgres de Docker Compose de desarrollo. La app usa como máximo 5 conexiones |
| `SPRING_DATASOURCE_USERNAME` | Usuario de la base |
| `SPRING_DATASOURCE_PASSWORD` | Contraseña de la base |
| `JWT_SECRET` | Clave para firmar los tokens (HS256). Obligatoria, mínimo 32 caracteres: sin ella la app no arranca |
| `ADMIN1_USER` / `ADMIN1_PASS` | Primer admin. Se crea al arrancar; si cambia la contraseña, se actualiza en el próximo arranque (y se cortan sus sesiones abiertas). Conviene una contraseña de 12 caracteres o más: si es más corta, el arranque lo avisa en el log |
| `ADMIN2_USER` / `ADMIN2_PASS` | Segundo admin (opcional: si faltan las variables, se saltea) |
| `FRONT_URL` | Dominio(s) del front permitidos por CORS, separados por coma (por ejemplo `https://torneo-lairen.vercel.app`). Por defecto `http://localhost:5173` (Vite en desarrollo) |
| `JWT_DURACION` | Cuánto dura una sesión (opcional, por defecto `30d`) |
| `PROXIES_CONFIABLES` | Cuántos proxies de confianza hay delante de la app, para sacar la IP real de `X-Forwarded-For` (opcional, por defecto `1`, el de Render; `0` sin proxy) |
| `RESEND_API_KEY` | Clave de Resend para mandar los mails de la cuenta del jugador. Sin ella, los mails se escriben en el log |
| `GOOGLE_CLIENT_ID` | ID de cliente OAuth de Google para "Entrar con Google" (opcional: sin él, `/api/auth/google` responde 503 y el front no muestra el botón) |
| `MAIL_REMITENTE` | Remitente de los mails (opcional, por defecto `Torneo Entretienda <onboarding@resend.dev>`; con dominio propio, por ejemplo `torneo@dominio`) |
| `SWAGGER_HABILITADO` | `true` para tener Swagger (opcional, por defecto apagado; dejarlo apagado en producción) |
| `SPRING_FLYWAY_USER` / `SPRING_FLYWAY_PASSWORD` | Opcionales: usuario con permisos de crear tablas, solo para las migraciones (ver "Usuario de la base" en Deploy). Si faltan, Flyway usa el de la app |
| `PORT` | Lo asigna Render (`server.port=${PORT:8080}`) |
| `JAVA_TOOL_OPTIONS` | Por ejemplo `-Xmx300m`, para entrar en la RAM del free tier |

### Front

| Variable | Uso |
|---|---|
| `VITE_API_URL` | URL del back |

---

## Deploy

- **Base:** crear el proyecto en Supabase y copiar la cadena del **Session Pooler** (Connect → Session pooler), no la conexión directa: la directa usa IPv6 y Render necesita IPv4. Las tablas las crea Flyway al arrancar el back; Supabase se usa solo como Postgres (sin su Auth ni su API).
- **Back:** [`backend/Dockerfile`](backend/Dockerfile) multi-stage (build con Maven y runtime con `eclipse-temurin:25-jre`, usuario sin privilegios). Crear un Web Service en Render desde el repo, con raíz `backend/` y runtime Docker, health check en `/actuator/health`, y cargar las variables de entorno (ver arriba).
  - **Memoria:** Java usa hasta el 70 % del contenedor (`-XX:MaxRAMPercentage=70`; unos 360 MB en Render free). Se puede pisar con `JAVA_TOOL_OPTIONS`.
  - **Arranque en frío:** la imagen trae una caché AOT de Java 25, entrenada al construirla. Con 512 MB y medio CPU, el arranque baja de unos 70 s a unos 37 s. Requisitos (ya están en el `ENTRYPOINT`): SerialGC, igual que en el entrenamiento, y `-Xms64m`.
  - **Probar la imagen en local:**
    ```bash
    cd backend
    docker build -t torneo-backend .
    docker run -p 8080:8080 -e SPRING_DATASOURCE_URL=jdbc:postgresql://host.docker.internal:<puerto>/torneo \
      -e SPRING_DATASOURCE_USERNAME=torneo -e SPRING_DATASOURCE_PASSWORD=torneo -e JWT_SECRET=<32+ caracteres> torneo-backend
    ```
- **CI:** [GitHub Actions](.github/workflows/backend.yml) corre `./mvnw verify` (con Testcontainers) y construye la imagen en cada push y PR que toque `backend/`. No publica la imagen: Render la construye desde el repo.
- **Front:** importar el repo en Vercel (raíz `frontend/`) y cargar `VITE_API_URL`. [`frontend/vercel.json`](frontend/vercel.json) agrega los headers de seguridad (CSP, `X-Frame-Options`, etc.). **Si cambia la URL del back, hay que actualizarla también en el `connect-src` de la CSP**: si no, el navegador bloquea los pedidos a la API.
- **Usuario de la base:** la cadena del Session Pooler trae el rol `postgres`, dueño de todo. Es más seguro que la app use un rol que solo pueda leer y escribir datos, y que las migraciones usen otro. En el SQL Editor de Supabase (una vez):
  ```sql
  CREATE ROLE torneo_app LOGIN PASSWORD '<clave larga y aleatoria>';
  GRANT USAGE ON SCHEMA public TO torneo_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO torneo_app;
  GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO torneo_app;
  -- para las tablas que creen las migraciones futuras (las corre postgres)
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO torneo_app;
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      GRANT USAGE, SELECT ON SEQUENCES TO torneo_app;
  -- si las tablas tienen RLS activado (Supabase lo activa solo en proyectos nuevos), sin una política
  -- torneo_app no vería ninguna fila. Revisar con:
  --   SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r';
  -- y, para cada tabla con relrowsecurity = true:
  --   CREATE POLICY app_todo ON <tabla> TO torneo_app USING (true) WITH CHECK (true);
  ```
  Después, en Render: `SPRING_DATASOURCE_USERNAME=torneo_app.<ref del proyecto>` y su contraseña (el pooler pide el usuario con el ref del proyecto, igual que el de `postgres`), y `SPRING_FLYWAY_USER` / `SPRING_FLYWAY_PASSWORD` con el usuario `postgres.<ref>` de antes, para que las migraciones puedan crear tablas.
- **Keep-alive:** cron-job.org pegándole a `https://<back>.onrender.com/actuator/health` cada 10 minutos, activo solo los días de fecha.

> El free tier de Render apaga el servicio tras 15 minutos sin tráfico y tiene 750 horas por mes por workspace. Como los datos quedan en la base, si el back se duerme solo tarda un poco la primera carga.

---

## Plan de desarrollo

1. **Setup:** proyecto Spring, conexión a Postgres, migración inicial de Flyway (`V1__init.sql`), entidades, repositorios y Swagger.
2. ~~Cliente TopDeck~~ y ~~alta y sincronización de fechas~~ (T3 y T6): reemplazados en S1 por el torneo propio.
3. **Reglas:** Strategy por tienda, tabla general con descarte semanal y desempates. Con tests unitarios usando el ejemplo de este README.
4. **Seguridad:** admins, login y JWT.
5. **Endpoints públicos:** tablas, fechas, jugadores y cara a cara.
6. **Front:** React + Vite + Tailwind. Tema extraído de los exports de Stitch (`design/stitch/`): tablas, fecha en vivo, buscador, perfil de jugador, cara a cara, panel admin y footer.
7. **Deploy y CI:** Docker, Render, Vercel y GitHub Actions corriendo los tests en cada push.
8. **Sin TopDeck (S1 a S8):** S1 sacar TopDeck, S2 usuarios y jueces, S3 cuentas de jugador, S4 login con Google, S5 fechas de la tienda e inscripción, S6 motor suizo, S7 resultados y standing, S8 prueba completa.

---

## Pendientes

- [x] Confirmar con un torneo real qué campo de `/standings` trae los puntos y cuál el dato de oponente: `points` y `opponentWinRate` (0 a 1).
- [x] Confirmar que el endpoint `/info` existe con ese nombre (RF-02, RF-03): existe, `GET /v2/tournaments/{TID}/info`.
- [x] Definir el desempate de las tablas por tienda: los mismos que la tabla general.
- [x] Definir si el descarte de Dealers y Antigua aplica desde la primera fecha: se descartan como máximo `fechas − 1`, así siempre cuenta al menos una.

### Crear el ID de cliente de Google

1. En [Google Cloud Console](https://console.cloud.google.com/), crear un proyecto (o usar uno) y configurar la pantalla de consentimiento de OAuth (tipo externo, con el nombre del torneo).
2. En **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**, elegir **Aplicación web**.
3. En **Orígenes de JavaScript autorizados**, agregar `http://localhost:5173` (desarrollo) y el dominio de Vercel. No hacen falta URIs de redirección.
4. Copiar el ID (`….apps.googleusercontent.com`) en `GOOGLE_CLIENT_ID` (Render y `backend/.env`) y en `VITE_GOOGLE_CLIENT_ID` (Vercel y `frontend/.env.local`). No es secreto: el navegador lo ve igual.
5. La CSP de `frontend/vercel.json` ya permite `https://accounts.google.com/gsi/` (script, iframe, estilos y conexión).

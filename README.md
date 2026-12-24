# Lairen Sistema

Plataforma web pública para seguir el torneo de **Lairen: La Historia** que se juega entre tres tiendas: **Magic Dealers**, **Antigua** y **Card Citadel**. Cada tienda crea y corre sus eventos en la plataforma: inscripción por link, rondas suizas, resultados y standing. Con eso se arman la tabla general, las tablas de cada tienda y las estadísticas de cada jugador.

> **Principio rector:** los puntos de cada evento salen de los partidos jugados (3 por victoria, 1 por empate). Las tablas solo les aplican las reglas del torneo.
>
> Hasta diciembre de 2026 los resultados venían de TopDeck.gg. Desde S1 ya no: el torneo corre entero acá (ver [Cómo se juega un evento](#cómo-se-juega-un-evento)).

## Capturas

Con los datos de prueba del front. Se vuelven a sacar con `npm run capturas` en `e2e/`, con `npm run dev:mock` corriendo en `frontend/`.

| Eventos | Página de una tienda | Perfil de un jugador |
|---|---|---|
| ![Eventos](docs/capturas/eventos.png) | ![Página de una tienda](docs/capturas/tienda.png) | ![Perfil de un jugador](docs/capturas/perfil.png) |

## Índice

- [Capturas](#capturas)
- [Stack](#stack)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Funcionalidades](#funcionalidades)
- [Reglas del torneo](#reglas-del-torneo)
- [Modelo de datos](#modelo-de-datos)
- [Cómo se juega un evento](#cómo-se-juega-un-evento)
- [Requerimientos funcionales](#requerimientos-funcionales)
- [Requerimientos no funcionales](#requerimientos-no-funcionales)
- [API propia](#api-propia)
- [Librerías clave del back](#librerías-clave-del-back)
- [Diseño](#diseño)
- [Variables de entorno](#variables-de-entorno)
- [Deploy](#deploy)
- [Plan de desarrollo](#plan-de-desarrollo)
- [Pendientes](#pendientes)

---

## Stack

| Capa | Tecnología |
|---|---|
| Back | Java 25, Spring Boot 4 (Web, Data JPA, Security, Validation, Actuator), Lombok, JWT, Flyway, springdoc-openapi (imagen Docker) |
| Front | React + Vite + Tailwind CSS |
| Base de datos | PostgreSQL |

El hosting de producción está por definirse.

Desarrollo local: PostgreSQL en Docker (Docker Desktop) y tests de integración con Testcontainers.

## Estructura del repositorio

Monorepo:

```
backend/    API en Spring Boot
frontend/   App en React + Vite + TypeScript + Tailwind
design/     DESIGN.md: colores, fuentes y estilo
docs/       capturas/ para el README (e2e/capturas.mjs las saca)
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

- **Tabla general (Entretienda):** suma las fechas de las ligas que eligió el admin, por semana, con el descarte semanal. `/entretienda` muestra la del último (se llega desde Ligas); los anteriores tienen su página (`/entretienda/{id}`).
- **Tabla de cada liga:** la de cada liga de cada tienda, con sus reglas (`/ligas/{id}`).
- **Tabla de cada evento:** el standing del evento. Si está en curso, se ve en vivo y se marca como provisoria.
- **Perfil de jugador:**
  - Puntos totales y puntos repartidos por tienda.
  - Promedio de puntos de oponente.
  - Historial de eventos, con los descartados marcados.
  - Enfrentamientos, filtrables por tienda y/o por evento.
- **Cara a cara:** historial entre dos jugadores.

### Admin (con login)

Una cuenta es admin si su email está en `ADMINS`; las tiendas las manejan sus equipos (ver [usuarios](#usuarios)).

- Crear y correr los eventos de una tienda (S5 a S7).
- Cargar premios y borrar eventos.
- Armar el Entretienda: qué ligas suma la tabla general (B19).
- Unir dos registros de jugador que son la misma persona.

---

## Reglas del torneo

### Conceptos

- **Evento:** un torneo suizo jugado en una tienda.
- **Entretienda (B19):** la tabla general. El admin crea uno con un nombre y las ligas (aprobadas) que suma; sus fechas son las de esas ligas. El inicio muestra el último creado.
- **Semana:** de lunes a domingo (hora de Argentina), por el día de cada fecha. No se carga: sale del calendario.
- **Puntos de un evento:** los del standing del evento: 3 por victoria, 1 por empate, 0 por derrota (el bye vale una victoria).
- **Ausencia:** si un jugador no aparece en el standing de un evento, cuenta como ausencia y vale 0 puntos.

### Tabla general

- Mientras la semana está abierta, se suman las fechas jugadas sin descarte. Es provisorio.
- La fecha en curso también entra en la general, con sus resultados provisorios: la general se mueve en vivo.
- La semana se cierra cuando terminaron todas sus fechas (las de todas las ligas del Entretienda).
- Al cerrar la semana, a cada jugador se le descarta su evento con menos puntos. Si faltó a alguna, la ausencia (0) es la que se descarta.
- El total del jugador es la suma de todas sus semanas, con sus descartes.

Ejemplo, una semana con tres fechas:

| Jugador | Antigua | Dealers | Citadel | Se descarta | Total semana |
|---|---|---|---|---|---|
| Mateo | 10 | 15 | 15 | Antigua (10) | 30 |
| Carlos | 12 | 10 | 9 | Citadel (9) | 22 |

Desempate de la tabla general, en este orden:

1. **Promedio de oponente:** el promedio del % de victorias de los oponentes (OMW%) de cada evento, calculado solo sobre los eventos que cuentan para ese jugador. Las ausencias no tienen dato, y el evento descartado se excluye por completo. Quien no tiene ningún dato queda último entre los empatados.
2. **Cara a cara:** gana el que más veces le ganó al otro. Si hay 3 o más empatados, es una mini-liga: gana el que más victorias tiene contra los otros empatados. Los empates y los byes no suman.
3. **Mejor puesto:** gana quien tenga el mejor puesto individual en un evento que cuente; si coincide, se compara el segundo mejor, y así.
4. **Si sigue igual:** comparten la posición (1, 2, 2, 4) y se listan en orden alfabético.

Las tablas de las ligas usan los mismos desempates, con los partidos de sus fechas.

### Cálculo

Las tablas no se guardan: se calculan a partir de los resultados guardados cada vez que se consultan. Así, si se re-sincroniza o se borra un evento, todo se recalcula solo.

---

## Modelo de datos

```
Tienda          id, nombre, regla (DEALERS | ANTIGUA | CITADEL), diaJuego, direccion
Entretienda      id, nombre, ligas (las que suma), creadoPor, creadoEn (B19)
Evento           id, tienda, tipo, nombre, liga, dia, inicio, estado (PROXIMA | EN_CURSO | TERMINADA),
                definitiva, cargadaPor
Jugador         id, nombre, unidoA (nullable, para el merge)
ResultadoEvento  id, evento, jugador, posicion, puntos, datoOponente (OMW%), provisorio
Partido         id, evento, ronda, etiquetaRonda, mesa, jugadorA, jugadorB (null = bye),
                ganador (null = empate), gamesGanador, gamesPerdedor, enJuego, provisorio
PremioEvento     id, evento, desde, hasta, orden, descripcion, cargadoPor (juez), jugador (sorteo)
Sancion          id, evento, inscripcion, tipo, motivo, cargadaPor, partido y cómo estaba antes
JuezEvento       id, evento, usuario, aceptado, asignadoPor
Liga             id, tienda, nombre, reglas (victoria, empate, derrota, descartes, asistencia, extraGanador), oficial, paseNacional, estado, motivoRechazo, clasifican, cerradaEn; sus fechas son eventos con liga
PosicionLiga     id, liga, posicion, jugador, nombre, total, fechasJugadas, clasificado (la tabla final, B18)
PaseNacional     id, jugador, origen (LIGA, REPECHAJE, EVENTO, EXTRA, NACIONAL), liga, evento, motivo, destino (NACIONAL, CONCLAVE, CLASIFICATORIO), temporada, creadoEn (B20, B21, B23, B24)
Temporada        id, anio, cerradaEn (la abierta no tiene; B23)
AjusteLiga       id, liga, jugador, puntos, motivo, cargadoPor
Usuario         id, username, passwordHash, nombre, email (null = sin modo jugador), admin, activo, versionToken
MiembroTienda   id, usuario, tienda, rol (DUENO | ORGANIZADOR | JUEZ)
Tienda          (además) presentacion, whatsapp, web, logoVersion, horarios [{dia, desde, hasta}]
LogoDeTienda    id, tienda, tipo, datos (aparte, para no leerlo con cada tienda)
PedidoTienda    id, usuario, nombre, diasJuego, direccion, provincia, ciudad, whatsapp, instagram,
                estado (PENDIENTE | RECHAZADO | APROBADO), motivo, tienda (al aprobarse)
InvitacionTienda id, tienda, usuario, rol, invitadoPor (nullable), creadoEn  (una por tienda y persona)
```

- `ResultadoEvento` es el standing de cada evento y la base de todas las tablas.
- `Partido` alimenta el historial y los cara a cara.
- Un jugador con `unidoA` se trata como el jugador destino en todos los cálculos.
- En S2 a S7 se suman las cuentas de jugador, los jueces, la inscripción y las rondas.

---

## Cómo se juega un evento

Acordado en diciembre de 2026, al dejar TopDeck. Se implementa en las tareas S2 a S8.

### Usuarios

- **Una cuenta por persona, con modos.** La misma cuenta puede ser jugador, estar en el equipo de una o varias tiendas y ser admin. Si tiene más de un modo, elige en cuál trabaja con el selector de "Modo" (en Mi cuenta y en el panel); el front recuerda el último.
  - **Jugador:** si la cuenta tiene email (se registró como jugador).
  - **Tienda:** si está en el equipo de una tienda (`miembro_tienda`) como dueño u organizador. **Juez:** si está como juez. Una persona puede estar en el equipo de varias tiendas; el front manda la elegida en el encabezado `X-Tienda`.
  - **Admin:** si su email está en `ADMINS` (en el `.env`). Al arrancar, el back crea esas cuentas sin contraseña (se elige con "Me olvidé la contraseña") y les saca el modo admin a las demás; registrarse nunca da ese modo. Con `ADMINS` vacío no toca nada.
- **Los modos se leen de la base en cada pedido,** no del token: si a alguien lo suman o lo sacan de un equipo, lo nota al instante sin volver a entrar. Una cuenta sin ningún modo no puede entrar.
- **Roles en el equipo de una tienda:**
  - **Dueño:** todo, y es el único que arma el equipo (invita, cambia roles, saca gente). Una tienda nunca se queda sin dueño: para cambiarle el rol o sacar al último, primero hay que sumar a otro.
  - **Organizador:** todo lo de los eventos (crear, editar, borrar, premios, ligas) y el día de juego, pero no el equipo.
  - **Juez:** solo lleva el evento el día que se juega: lista, presentes, mesas, reloj, resultados, drops y terminar. No crea ni borra eventos, no carga premios y no ve Ligas.
  - Todos ven el equipo y cualquiera puede dejarlo. El back controla cada permiso (403 con el motivo); el front esconde lo que el rol no puede hacer.
- **Invitaciones:** al equipo se entra por invitación. El dueño (o el admin, a cualquier tienda) invita con el mail o el usuario de una cuenta que ya existe y tiene el mail confirmado; si no tiene cuenta, que se registre primero. Le llega un mail con un link a Mi cuenta, donde la acepta o la rechaza; al aceptar, la tienda aparece en su selector de modo. Las invitaciones no vencen: el dueño las cancela si se equivocó.
- **Tiendas nuevas (B3):** cualquiera con cuenta pide sumar su tienda desde "Registrar mi tienda" (`/tiendas/registrar`, también en Tiendas y en Mi cuenta): nombre, días de juego, dirección, provincia o país, ciudad, WhatsApp (lo ve solo el admin) e Instagram. A los admins con mail les llega un aviso. El admin la aprueba en Admin → Tiendas (se crea la tienda y quien la pidió queda de dueño) o la rechaza con un motivo que le llega por mail; un pedido rechazado se corrige y vuelve a esperar. Cada persona tiene a lo sumo un pedido sin aprobar. El logo lo sube después el dueño o el admin. El admin también puede pausar una tienda nueva: su equipo pierde el modo tienda (y el panel) hasta que la reactive; no se borra nada. Cualquier tienda se puede pausar.
- **Página de cada tienda (B4):** `/tiendas/:id` muestra dónde queda, los horarios de cada día, la presentación y el contacto (Instagram, WhatsApp público y web). También sus próximos eventos, sus ligas y los torneos que ya se jugaron, con su ganador. `/tiendas` las lista todas, con buscador y filtro por zona. La edita el dueño en su panel (Mi página); el logo lo sube el dueño en Mi página o el admin en Admin → Tiendas (PNG, JPG o WebP de hasta 300 KB, guardado en la base). Fotos del local no hay; Con la estrella al lado del nombre se sigue una tienda (con cuenta de jugador): sus eventos, sus ligas y ella misma aparecen primero en Inicio, Eventos, Ligas y Tiendas.
- **Todas las tiendas son iguales (B19):** ya no hay tiendas "del torneo": cualquiera arma sus torneos y ligas, y entra en la tabla general si el admin suma una de sus ligas a un Entretienda.
- **Cuentas de equipo viejas:** las que había creado el admin (sin mail) siguen andando y las sigue manejando el admin, pero ya no se crean nuevas. A una cuenta de jugador no la maneja el admin: es de esa persona.
- **Activar / desactivar:** el admin puede desactivar una cuenta de equipo; no entra hasta que la reactive y no se borra nada.
- **Jugadores:** se registran con nombre y apellido, usuario, email y contraseña (mínimo 8, con letras y números), o con Google. No entran hasta confirmar el email con el link del mail (vence en 24 h; se puede pedir otro). Entran con el usuario o el email, sin importar mayúsculas. "Olvidé mi contraseña" manda un link que vence en 1 h. Al confirmar se crea su jugador de las tablas.
- **Links de los mails:** código al azar de 256 bits; en la base queda solo su SHA-256 (`codigo_cuenta`). Sirve una vez y pedir otro anula el anterior. "Olvidé mi contraseña" y "reenviar" responden igual tenga o no cuenta el email, y los mails salen en otro hilo (no se puede averiguar qué emails tienen cuenta). Límites: 30 pedidos de mail cada 15 min por IP y 5 por hora a un mismo email.
- **Con Google:** botón oficial de Google en el front; el back verifica el ID token con las claves públicas de Google (firma RS256, emisor `accounts.google.com`, audiencia = nuestro ID de cliente, vencimiento) y que el email esté verificado. Si ya hay una cuenta con esa cuenta de Google o con ese email, entra y quedan unidas (si ese email no estaba confirmado, la contraseña anterior se borra: la pudo haber puesto otro). La primera vez recibe un permiso de 15 minutos y la cuenta se crea recién al elegir nombre (precargado con el de Google) y usuario. Una cuenta creada con Google no tiene contraseña hasta que pide una con "Me olvidé la contraseña".
- **Eventos del admin (V48):** el admin elige qué tienda organiza el evento y, si no se juega ahí, pone la dirección. También elige los jueces, a qué da pases y cuántos de más (con el motivo). A la tienda le llega un mail. Las convenciones cargadas antes (V40) siguen andando.
- **Desde 0 (V39):** la migración borra todo lo jugado: eventos, ligas, Entretiendas, pases y los jugadores sin cuenta. Quedan las cuentas, las tiendas, sus equipos y las temporadas.
- **Instalable como app:** la web tiene manifiesto e íconos (`frontend/public/manifest.webmanifest`). En Android, Chrome ofrece "Instalar app"; en iPhone, Safari → Compartir → "Agregar a inicio". Se abre a pantalla completa, sin la barra del navegador. Necesita HTTPS (Vercel ya lo tiene).
- **Clasificados para Excel:** en `/clasificados`, el admin baja las dos listas (Nacional y Cónclave) de la temporada elegida en un CSV con punto y coma, que Excel en español abre directo.
- **Buscador (B28):** `/buscar` encuentra jugadores (en el back), tiendas (por nombre, ciudad o provincia) y eventos (por nombre, tienda o tipo), sin importar mayúsculas, acentos ni el orden de las palabras. Las tiendas y los eventos se filtran en el front, con las listas que ya usan las páginas Tiendas y Eventos.
- **Avisos por mail (B27):** si cambia el día o la hora de un evento, a los anotados y a los que esperan lugar; cuando el admin aprueba o rechaza una liga, al dueño y a los organizadores de la tienda. Solo a las cuentas con mail. Si Resend frena por mandar muchos juntos (429), se espera y se reintenta hasta 5 veces.
- **Mails:** API HTTP de Resend (`RESEND_API_KEY`, `MAIL_REMITENTE`). Sin la clave, los mails se escriben en el log del back (desarrollo). Sin un dominio verificado en Resend, solo le llegan al dueño de la cuenta de Resend.

### Un evento

- Lo crea la tienda (dueño u organizador): día y hora (de Argentina), cupo (obligatorio), top cut (sin top, top 4, 8, 16 o 32) y premios.
- **Inscripción:** el link es la página pública del evento (`/eventos/{id}`), con el botón "Anotarme" (con cuenta de jugador) y la lista de quién va y de la espera, en orden. Si el cupo está lleno se queda en espera; cuando se libera un lugar (alguien se baja, la tienda saca a alguien o sube el cupo) sube el primero de la espera y le llega un mail. La tienda o el juez también anotan a alguien sin cuenta: lo buscan por nombre (si ya jugó, suma en el mismo jugador) o lo crean. Dos que se anotan a la vez en el último lugar no quedan los dos adentro (se bloquea el evento).
- **Presentes y empezar:** antes de empezar, la tienda tilda quiénes vinieron (o "todos presentes"). Al tocar "Empezar evento" (mínimo 2 presentes) se cierra la inscripción y juegan solo los presentes.
- **Rondas:** suizo automático. Al empezar se proponen las rondas según los presentes (hasta 8: 3, hasta 16: 4, hasta 32: 5, hasta 64: 6, hasta 128: 7, hasta 256: 8, hasta 512: 9) y el juez las puede cambiar hasta que empieza el top cut. La ronda 1 es al azar; las demás, en orden de standing, cada uno contra el más cercano con el que no jugó. Si son impares, el bye va al último que todavía no tuvo (vale una victoria 2-0). Si no hay forma de no repetir rivales, repite lo mínimo y avisa cuáles. Cada ronda queda en **borrador**: el juez la revisa, puede intercambiar a dos jugadores o volver a armarla, y la publica (recién ahí la ven todos).
- **Drops:** el juez marca que alguien deja de jugar (o vuelve), y el jugador mismo puede tocar "Dejar el torneo" en "Mi partida" una vez que su mesa tiene resultado. No se empareja más y sigue en el standing con lo que jugó. Llegadas tarde no.
- **Top cut:** al terminar el suizo, los mejores (sin contar drops) juegan una llave 1 contra el último, armada para que el 1 y el 2 recién se crucen en la final. Si quedaron menos jugadores que el top elegido, se achica al más grande que entre (y se avisa). En el corte no puede haber empates.
- **Terminar:** la tienda o el juez tocan "Terminar evento" cuando se jugó todo: queda terminada y definitiva y suma en las tablas. Mientras tanto, el standing se recalcula con cada ronda y se ve en vivo (provisorio).
- **Reloj:** 35 minutos de partida y después tiempo adicional de 10 minutos o 6 turnos (lo que llegue primero). El juez publica la ronda y larga el tiempo cuando quiere; lo ven los jugadores, el juez y el público.
- **Mi partida (vidas):** cada jugador con cuenta entra a "Mi partida" (`/mesa`) desde el celular. Los dos mueven el mismo contador de vidas (arrancan en 20, se sincroniza cada 3 segundos); cuando alguien llega a 0, el game es para el rival y las vidas vuelven a 20. En el tiempo adicional cuentan los turnos. El público ve las vidas de cada mesa en vivo en la página del evento: el que terminó su partida cada 10 segundos, el que mira de afuera cada 30.
- **Deck list (B8):** el evento puede pedirla (`pideLista`, `listaHasta`). El jugador la pega tal cual; la app no la revisa. La ve el juez siempre; el rival, solo durante los 5 minutos de ver el mazo (B9), y nunca el público. Los subtipos se hacen públicos al terminar. En un evento con lista no se puede anotar a nadie sin cuenta.
- **Ver el mazo rival (B9):** opcional por evento con lista (`verMazo`, lo deciden organizador, jueces y admin). Al largar el reloj corren primero 5 minutos para ver el mazo del rival y sidear, y después solos los 35 de partida.
- **Reloj del top (B9):** en el top cut no hay tiempo límite; el reloj cuenta para arriba desde que el juez lo larga.
- **Empate en el top (B10):** no se puede cargar; el juez toca "Empate: empezar de cero" y la mesa vuelve a 0-0 y 20 vidas (`DELETE .../partidos/{id}/resultado` sobre una mesa en juego).
- **Premios (B11):** cada premio va de un puesto a otro (1°, "5° a 8°", "Top 8" = 1 a 8) y la lista va de mejor a peor. Cada jugador se lleva solo el primero que le toca, y se ve en el standing cuando el evento termina. En el top, los que pierden en la misma ronda se ordenan por el suizo.
- **Premios del juez (B12):** con el evento en curso, el juez suma premios propios: por rango de puestos o aparte (un sorteo), con el jugador que lo ganó. Son otra lista y se suman a los de la tienda. El juez saca solo los suyos; el dueño y los organizadores, cualquiera y siempre.
- **Sanciones (B13):** el juez las pone con motivo: advertencia (queda anotada), pierde la partida (el rival gana su mesa de la ronda en juego) o descalificación (además, drop, "Descalificado" en el standing y sin premios). Al sacarla, la mesa vuelve a como estaba, mientras su ronda sea la última. Las ven el juez, la tienda, el admin y el jugador sancionado (en Mi partida).
- **El que juega también arbitra:** alguien del equipo de la tienda puede anotarse a jugar un evento y llevarlo igual (a veces faltan jugadores). Antes (B14) no podía.
- **Jueces asignados (B15):** el admin asigna a cualquier evento jueces que ya son juez de alguna tienda (puede ser otra). Les llega un mail y aceptan o rechazan desde Mi cuenta. Con alguno aceptado, los jueces de la tienda dejan de llevar ese evento; el dueño y los organizadores siguen pudiendo. Una asignación pendiente no cuenta.
- **Ligas (B16):** cada tienda arma sus ligas; las fechas son sus torneos. Al crearla se eligen los puntos por partida (3/1/0 por defecto) y, si se quiere, cuántas peores fechas no cuentan (faltar vale 0 y sale primero), puntos por jugar la fecha y extra al primero de cada fecha. Las reglas no se cambian desde que arranca una fecha. Los puntos salen de las partidas del suizo. El dueño, los organizadores y el admin cargan ajustes con motivo, que se ven en la tabla pública (`/ligas/{id}`). Desempata como las otras tablas.
- **Liga oficial o con pase (B17):** una liga es oficial (8 fechas, ni más ni menos) o de tienda, y puede dar pase al Nacional. Las oficiales y las que dan pase las aprueba el admin (Admin → Ligas); hasta entonces no se ven en público. Rechazada, vuelve a la tienda con el motivo: la corrige y se vuelve a mandar. Una de tienda sin pase arranca sola.
- **Entretienda (B19):** el admin arma la tabla general eligiendo ligas aprobadas (Admin → Entretienda): las fechas se agrupan por semana de lunes a domingo y, al cerrar la semana, a cada jugador se le descarta su peor fecha. Se puede cambiar el nombre y las ligas, o borrarlo; el inicio muestra el último creado. Arrancó vacío: se borraron las semanas viejas y sus fechas de prueba.
- **Cónclave de Campeones (B24):** cada Clasificatorio da un pase al Cónclave y cada Copa, una inscripción gratis a un Clasificatorio; los dos para el campeón, o en cascada para el siguiente si ya lo tiene. Los confirma el admin en Admin → Ligas, como los del Nacional, y valen para la temporada abierta. La inscripción gratis sirve para el primer Clasificatorio que el jugador juega después de ganarla: la tienda la ve en los anotados y el jugador en su perfil (la app no cobra). Los pases extra pueden ser al Nacional o al Cónclave. El Cónclave es un tipo de evento más que crea el admin; la app no controla que los anotados tengan pase.
- **Temporadas y Nacional (B23):** la temporada 2027 cuenta para el Nacional 2027. Cada pase guarda su temporada y la cascada mira solo la abierta. El admin la cierra en Admin → Ligas y se abre la siguiente; desde ahí todo cuenta para la nueva. Al terminar el Nacional, el admin confirma campeón y subcampeón: pase directo al Nacional de la temporada siguiente e inscripción gratis a sus Regionales (la tienda lo ve en los anotados del Regional; la app no cobra). La lista de clasificados muestra la abierta y deja elegir las anteriores; el perfil muestra el puesto en el último Nacional si quedó entre los 32 primeros.
- **Clasificados al Nacional (B22):** cascada en todo: al cerrar una liga con pase, el que ya tiene pase por otra vía no ocupa lugar y el lugar baja al siguiente (las ligas cerradas antes no cambian). El admin puede sumar pases de más a un evento terminado o a una liga cerrada (Admin → Ligas → Pases extra), con motivo opcional: van a los siguientes sin pase. La lista pública está en `/clasificados` (en el header de desktop) y el perfil muestra "Clasificado al Nacional" con el motivo.
- **Pases de regionales y Cups (B21):** un regional da pases según los que jugaron (hasta 8: 1; 9 a 16: 2; 17 a 50: 4; 51 a 100: 8; 101 o más: 16) y la Winter Cup y la Summer Cup dan 4. Al terminar, el admin ve la propuesta en Admin → Ligas: los primeros del orden final (top y después suizo), saltando a los que ya tienen pase por cualquier vía y a los descalificados (cascada). Los confirma una sola vez y quedan en la tabla de pases.
- **Repechaje (B20):** al cerrar una liga con pase, sus clasificados quedan en la tabla de pases al Nacional y la tienda arma el repechaje (en ese momento o más tarde, una sola vez) eligiendo solo el día. Juegan los 4 mejores de la tabla final que no tienen pase por ninguna vía (8 si la liga la jugaron 16 o más); no se anota nadie más. Es eliminación directa sin suizo, con cruces y byes al azar (la llave es la potencia de 2 que entra a todos los presentes). Al terminar, el pase va al campeón o, si ya sacó otro, al siguiente sin pase (cascada). Si queda uno solo sin pase va directo; si no queda nadie, no hay repechaje.
- **Cerrar la liga (B18):** la de tienda sin pase la cierra el dueño o un organizador, sin fechas sin jugar; la oficial o con pase, el admin, que la puede cerrar aunque quede alguna. Se guarda la tabla final (no cambia aunque después se unan jugadores o se corrija un evento) y, si da pase, quedan marcados los primeros N (la liga dice cuántos clasifican). Cerrada no se suman fechas ni ajustes, y no se reabre.
- **Drop en el top (B10):** si el juez marca el drop de alguien con la mesa del top en juego, la mesa queda ganada por el rival, que pasa. El jugador no puede irse con la mesa abierta.
- **Resultados:** a 1 o al mejor de 3, según el evento (B7): el suizo y el top se eligen por separado y arrancan a 1. Los eventos jugados antes de B7 quedaron al mejor de 3. A 1 el resultado es 1-0 o empate 0-0 (en el top no hay empate). Cuando alguien gana el match (1 game a 1, 2 al mejor de 3) aparece "Reportar resultado" ya cargado; también se reporta a mano (empates, concesiones). Vale el primero que reporta; si el rival no está de acuerdo, habla con el juez. Si ninguno de los dos tiene cuenta, el resultado lo carga el juez. El juez carga, corrige o borra cualquier resultado desde el panel (en el top cut, solo la última ronda; con una ronda en borrador, no). Cada resultado recalcula el standing.
- **Puntos y desempates del evento:** 3/1/0, el bye vale una victoria 2-0. Desempates: OMW% (mínimo 33 % por oponente), GW% y OGW%.
- **Top cut (opcional):** los puntos del evento son los del suizo; el corte define el puesto final, siempre con desempates.

---

### Prueba de punta a punta (E2E)

En `e2e/`, con Playwright: levanta el back real contra una base Postgres vacía (Docker, en memoria, aparte de la de desarrollo), el front de Vite y Chrome, y juega un evento entero. El admin crea la semana y la cuenta del dueño de la tienda (la cuenta del admin la inserta `e2e/global-setup.ts`). La tienda crea el evento con top 4. Cuatro jugadores se registran, cada uno en su navegador, y confirman con el link del mail (sin `RESEND_API_KEY` el back lo escribe en `e2e/salida/back.log`); a otros cuatro los anota la tienda. Después presentes y empezar, tres rondas suizas con vidas y reportes desde "Mi partida" mientras el público las ve en vivo, el juez corrige un resultado y carga los de las mesas sin cuenta, un drop, semifinal, final, terminar, y el campeón en la página del evento y en la tabla general.

Necesita Docker. Puertos: base 55432, back 8082, front 5174.

```powershell
cd e2e; npm ci; npx playwright install chromium
npm test            # corre la prueba (compila el back; con $env:E2E_SIN_BUILD=1 usa el jar que ya está)
npm run ui          # modo visual: paso a paso, con la pantalla de cada momento
npm run reporte     # el reporte de la última corrida, con la traza
```

En GitHub corre en cada push (workflow `E2E`) y deja el reporte, la traza y el log del back como artefacto.

## Requerimientos funcionales

- **RF-05 – Cierre de evento.** Cuando el evento termina, sus resultados quedan como definitivos. Si con eso terminaron todas las fechas de la semana, la semana se cierra y se aplica el descarte.
- **RF-06 – Identidad del jugador.** El admin puede unir manualmente dos registros que sean la misma persona.
- **RF-07 – Borrado.** El admin o la tienda pueden borrar un evento con sus resultados.
- **RF-08 – Vistas.** Una vista "evento en vivo" (provisoria, se actualiza por ronda), una tabla por liga y una tabla general que suma las ligas del Entretienda.

Los requerimientos de alta, inscripción, rondas y resultados se escriben en S5 a S7.

## Requerimientos no funcionales

- **RNF-05 – Seguridad del panel.** Contraseñas hasheadas con BCrypt. Los admins se crean al arrancar, con las credenciales leídas de variables de entorno. Rutas `/api/admin/**` y `/api/tienda/**` protegidas con JWT (header `Authorization: Bearer ...`); el resto de los GET públicos se listan uno por uno. El login tiene límites por IP, por usuario y global (después responde 429).

---

## API propia

### Pública

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/tiendas/todas` | Todas las tiendas, menos las pausadas |
| GET | `/api/tiendas/{id}` | La página de una tienda (horarios, presentación, contacto, `logo`); 404 si está pausada |
| GET | `/api/tiendas/{id}/ligas` | Las ligas de la tienda (B16) |
| GET | `/api/ligas` | Las ligas en juego (aprobadas y sin cerrar), cada una con su tabla; `?primeros=8&jugador=` manda solo esos puestos y el de ese jugador (también en `/api/ligas/{id}` y `/api/tablas/general`) |
| GET | `/api/ligas/{id}` | La tabla de una liga: reglas, fechas, filas (con descartes) y ajustes |
| GET | `/api/tiendas/{id}/logo` | El logo (la dirección lleva `?v=` con la versión, así se guarda en caché) |
| GET | `/api/tablas/general` | Tabla general del último Entretienda, con descartes y desempates (incluye la fecha en curso, provisoria); `entretienda` null si no hay ninguno |
| GET | `/api/clasificados` | Los pases de una temporada (`?temporada=2027`; por defecto la abierta) al Nacional o al Cónclave (`?destino=CONCLAVE`), con su origen y motivo, el más reciente primero (B22, B23, B24) |
| GET | `/api/temporadas` | Las temporadas, la más nueva primero, con cuál está abierta (B23) |
| GET | `/api/entretiendas` | Los Entretienda, el último primero, con sus ligas (B19) |
| GET | `/api/entretiendas/{id}/tabla` | La tabla general de uno |
| GET | `/api/eventos?tienda=&estado=&buscar=` | Listado de eventos, la más reciente primero (`estado=EN_CURSO` para los eventos en vivo). En los próximos, `anotados` dice cuántos tienen lugar |
| GET | `/api/eventos/{id}/inscriptos` | Quién va y la lista de espera en orden, el cupo y si la inscripción está abierta |
| GET | `/api/eventos/{id}` | Standing con el récord de cada jugador, las rondas (con las mesas de la última y del top; en vivo si está en curso), los premios y, al terminar, el premio de cada uno |
| GET | `/api/eventos/{id}/rondas?ronda=&jugador=` | Las mesas de una ronda, o las de un jugador en cada una |
| GET | `/api/eventos/{id}/vivo` | La ronda en juego: vidas y games de cada mesa y el reloj (para preguntar cada 10 segundos) |
| GET | `/api/jugadores?buscar=` | Buscador por nombre, sin importar mayúsculas ni acentos (máximo 20) |
| GET | `/api/jugadores/{id}` | Perfil: posición y total general, promedio de oponente, récord y % de victorias, puntos por tienda (brutos, en las fechas del Entretienda) e historial con los eventos descartados |
| GET | `/api/jugadores/{id}/partidos?tienda=&evento=` | Enfrentamientos filtrados, con rival, mesa y games |
| GET | `/api/jugadores/{id}/vs/{rivalId}` | Cara a cara |

- Las cuentas unidas (merge) se muestran siempre como su jugador principal. El perfil de una cuenta unida devuelve el del principal (con su `id`).
- El récord cuenta victorias, derrotas y empates; los byes van aparte y los partidos en juego no cuentan.

### Admin (JWT)

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/login` | Devuelve el JWT, el usuario, su nombre y sus modos (`{jugador, admin, tiendas: [{tiendaId, tienda, rol}]}`) (`{username, password}`). 403 si la cuenta está desactivada o no tiene ningún modo. 429 si hubo demasiados intentos desde esa IP o contra ese usuario |
| POST | `/api/auth/logout` | Anula el token con el que se llama (botón "Salir"); las otras sesiones del mismo usuario siguen abiertas |
| GET | `/api/auth/sesion` | Usuario, nombre y modos de hoy (el front los refresca para enterarse si lo sumaron o sacaron de un equipo) |
| POST | `/api/admin/entretiendas` | Crea un Entretienda (`{nombre, ligas: [ids]}`, solo ligas aprobadas) (B19) |
| PUT | `/api/admin/entretiendas/{id}` | Le cambia el nombre o las ligas |
| DELETE | `/api/admin/entretiendas/{id}` | Lo borra (las ligas y sus fechas quedan) |
| POST | `/api/admin/eventos` | Crea un especial en una tienda (`{tiendaId, tipo, nombre, inicio, cupo, topCut}`; `tipo` COPA, REGIONAL, CLASIFICATORIO, NACIONAL, WINTER_CUP, SUMMER_CUP o CONCLAVE). Lo llevan el admin y el equipo de la tienda |
| DELETE | `/api/admin/eventos/{id}` | Borra un evento y sus resultados |
| POST | `/api/admin/eventos/{id}/premios` | Premios por rango de puestos, de mejor a peor, en texto libre (`{premios: [{desde, hasta, descripcion}]}`, `hasta` vacío = solo `desde`); reemplaza los anteriores |
| POST | `/api/admin/jugadores/merge` | Une dos jugadores (`{origenId, destinoId}`); siempre al principal final. 400 si los dos (con sus cuentas ya unidas) jugaron o están anotados en el mismo evento: no pueden ser la misma persona |
| GET | `/api/admin/jugadores/unidos` | Cuentas unidas a otra, con su principal (para poder separarlas) |
| POST | `/api/admin/jugadores/{id}/separar` | Deshace una unión |
| GET | `/api/admin/usuarios` | Los equipos de todas las tiendas: cada cuenta con su tienda y su rol (`deEquipo` = la maneja el admin) |
| GET | `/api/admin/pedidos-tienda` | Los pedidos de tiendas sin aprobar: primero los que esperan, después los rechazados |
| POST | `/api/admin/pedidos-tienda/{id}/aprobar` | Crea la tienda (fuera del torneo) y deja de dueño a quien la pidió; le llega un mail |
| POST | `/api/admin/pedidos-tienda/{id}/rechazar` | Lo rechaza con un motivo (`{motivo}`), que le llega por mail |
| GET | `/api/admin/tiendas` | Todas las tiendas, también las pausadas (`pausada`) |
| POST | `/api/admin/tiendas/{id}/logo` | Sube el logo (multipart, campo `logo`): PNG, JPG o WebP de hasta 300 KB |
| POST | `/api/admin/tiendas/{id}/pausar` | Pausa una tienda nueva: su equipo pierde el modo tienda (las del torneo no se pausan: 400) |
| POST | `/api/admin/tiendas/{id}/reactivar` | La vuelve a activar |
| GET | `/api/admin/invitaciones` | Las invitaciones pendientes de todas las tiendas |
| POST | `/api/admin/tiendas/{tiendaId}/invitaciones` | Invita a alguien al equipo de esa tienda (`{usuario, rol: DUENO\|ORGANIZADOR\|JUEZ}`; `usuario` es el mail o el nombre de usuario) |
| DELETE | `/api/admin/invitaciones/{id}` | Cancela una invitación |
| GET | `/api/admin/eventos/{id}/jueces` | Los jueces asignados a un evento (B15) |
| POST | `/api/admin/eventos/{id}/jueces` | Asigna un juez por usuario o mail; tiene que ser juez de alguna tienda |
| DELETE | `/api/admin/jueces/{asignacionId}` | Saca un juez asignado |
| GET | `/api/admin/ligas/pendientes` | Las ligas oficiales o con pase que esperan aprobación (B17) |
| POST | `/api/admin/ligas/{id}/aprobar` | Aprueba: desde ahí se ve en público |
| POST | `/api/admin/ligas/{id}/rechazar` | Rechaza con `{motivo}`: vuelve a la tienda |
| GET | `/api/admin/ligas` | Las ligas aprobadas, para armar un Entretienda (B19) |
| POST | `/api/admin/temporadas/cerrar` | Cierra la temporada abierta y abre la siguiente (B23) |
| POST | `/api/admin/pases/extra` | Pases de más a un evento terminado o una liga cerrada (`{eventoId o ligaId, cantidad, motivo?, destino?}`; `destino` NACIONAL o CONCLAVE), en cascada (B22, B24) |
| GET | `/api/admin/pases/para-confirmar` | Regionales, Winter/Summer Cup, Nacional, Clasificatorios y Copas terminados con la propuesta de pases, su destino y su temporada (B21, B23, B24) |
| POST | `/api/admin/eventos/{id}/pases` | Confirma los pases de la propuesta, una sola vez (B21) |
| GET | `/api/admin/ligas/para-cerrar` | Las oficiales o con pase aprobadas y sin cerrar (B18) |
| POST | `/api/admin/usuarios/{id}/clave` | Cambia su contraseña (`{password}`) |
| POST | `/api/admin/usuarios/{id}/activar` | Lo vuelve a dejar entrar |
| POST | `/api/admin/usuarios/{id}/desactivar` | No puede entrar más |
| DELETE | `/api/admin/usuarios/{id}` | Lo borra (sus eventos quedan) |

**Sesiones.** El token dura 30 días (`JWT_DURACION`) y el front lo guarda en `localStorage`, y en cada pedido se verifica contra la base: deja de valer si se hace "Salir", si se le cambia la contraseña al usuario, si se lo borra o desactiva, o si se queda sin ningún modo. Los modos no van en el token: salen de la base en cada pedido. En esos casos el pedido da 401 y el front vuelve al login.

**Límites.** Login: 60 intentos por minuto por IP, 10 fallos cada 15 minutos por usuario desde una misma IP (100 sumando todas) y 600 por minuto en total. Perfiles y buscador de jugadores: 200 por minuto por cuenta o IP. Mails: cada tienda puede mandar 50 por día entre invitaciones y links para terminar la cuenta; pasado ese tope, a quien suma a un evento queda anotado igual, sin mail. Resto de la API: con sesión, 300 pedidos por minuto por cuenta (desde cualquier IP), así en el wifi de una tienda el juez y los jugadores no quedan cortados porque otros navegan mucho al publicarse una ronda; sin sesión, 3000 por minuto por IP, salvo las vidas en vivo (`/api/eventos/{id}/vivo`, que cada celular pide cada 10 a 30 segundos): 6000 por minuto por IP. Pasado el límite, 429 con `Retry-After`. Se configuran en `seguridad.limites` de `application.yml`.

**IP del cliente.** Detrás de un proxy la IP viene en `X-Forwarded-For`, que el cliente también puede escribir. Se toma la que agregó el proxy, contando desde el final (`PROXIES_CONFIABLES`, 1 por defecto), y lo que el cliente inventó adelante se ignora. Cuando cambia la cantidad de entradas del header, el back lo escribe en el log (sin las IPs), para verificar cuántos proxies hay.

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
| GET | `/api/cuenta/inscripciones` | Los eventos que vienen a las que está anotado (con su lugar en la espera) |
| GET | `/api/cuenta/tiendas-seguidas` | Los ids de las tiendas que sigo |
| PUT / DELETE | `/api/cuenta/tiendas-seguidas/{id}` | Seguir una tienda o dejar de seguirla |
| POST | `/api/eventos/{id}/inscripcion` | Anotarse (201 con `lugarEspera`: null si entró, o su lugar en la espera) |
| DELETE | `/api/eventos/{id}/inscripcion` | Bajarse; si tenía lugar sube el primero de la espera |
| PUT | `/api/eventos/{id}/inscripcion/lista` | Carga o cambia mi deck list (`{texto}`, tal cual, hasta 5000 letras; vacía la borra) hasta `listaHasta` o hasta que empieza. No se valida. La ven el juez (en la lista de presentes) y el rival (en su mesa, al publicarse la ronda); los subtipos (línea `Subtipos:`) salen en el standing cuando el evento termina |
| GET | `/api/cuenta/mesa` | Mi mesa en el evento en curso: rival, vidas, games, reloj, resultado (204 si no juega ninguna) |
| POST | `/api/cuenta/mesa/vidas` | Suma o resta vidas (`{jugadorId, cambio}`); en 0, game para el rival y vuelven a 20 |
| POST | `/api/cuenta/mesa/games` | Corrige los games a mano (`{jugadorId, cambio}`) |
| POST | `/api/cuenta/mesa/turno` | Cuenta los turnos del tiempo adicional (`{cambio}`, de 0 a 6) |
| POST | `/api/cuenta/mesa/reporte` | Reporta el resultado (`{gamesMios, gamesRival}`); vale el primero |
| POST | `/api/cuenta/mesa/drop` | Deja el torneo (con la mesa ya reportada) |
| GET | `/api/cuenta/tienda` | Su pedido de tienda (el abierto, o el último aprobado); 204 si nunca pidió |
| POST | `/api/cuenta/tienda` | Pide una tienda (`{nombre, diasJuego: ["Martes", ...], direccion, provincia, ciudad, whatsapp, instagram}`; `ciudad` e `instagram` opcionales); 201 |
| PUT | `/api/cuenta/tienda` | Corrige el pedido (esperando o rechazado): vuelve a esperar al admin |
| DELETE | `/api/cuenta/tienda` | Cancela el pedido |
| GET | `/api/cuenta/invitaciones` | Sus invitaciones a equipos de tiendas |
| POST | `/api/cuenta/invitaciones/{id}/aceptar` | Acepta: entra al equipo y devuelve la sesión con sus modos nuevos |
| DELETE | `/api/cuenta/invitaciones/{id}` | Rechaza la invitación |
| GET | `/api/cuenta/jueces` | Los eventos a los que lo asignó el admin como juez (B15) |
| POST | `/api/cuenta/jueces/{id}/aceptar` | Acepta arbitrar ese evento |
| DELETE | `/api/cuenta/jueces/{id}` | Rechaza arbitrar ese evento |
| POST | `/api/auth/google` | Entrar con Google (`{credencial}`, el ID token del botón): `{sesion}` si ya tenía cuenta, o `{registro: {permiso, email, nombreSugerido}}` la primera vez |
| POST | `/api/auth/google/completar` | Primera vez con Google (`{permiso, nombre, username}`): crea la cuenta ya confirmada y devuelve la sesión |

El login es el mismo de todos (`/api/auth/login`). Un jugador sin el email confirmado recibe 403 con `codigo: EMAIL_SIN_CONFIRMAR`. En el front: `/entrar`, `/registro`, `/registro/google`, `/cuenta`, y los links de los mails `/cuenta/confirmar` y `/cuenta/nueva-clave`.

### Panel de tienda (JWT de alguien del equipo de la tienda)

Lo mismo que el admin con los eventos, pero solo las de su tienda, y según su rol: crear, editar y borrar eventos, premios y ligas son del dueño y los organizadores; el resto (el día de juego y las estadísticas) es de todo el equipo, juez incluido. Los pedidos de un evento usan la tienda de ese evento; los demás, la del encabezado `X-Tienda` (obligatorio si la cuenta está en varios equipos). Con la semana cerrada ya no puede borrar su evento (403): eso lo hace el admin.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/tienda` | Su tienda |
| GET | `/api/tienda/eventos` | Sus eventos, el más reciente primero; `?terminados=false` solo los que faltan jugar |
| POST | `/api/tienda/torneos` | Crea un torneo propio (`{nombre, inicio, cupo, topCut, mejorDeSuizo, mejorDeTop, formato}`; sin nombre queda "Torneo de la tienda"). Cualquier tienda, también las nuevas. No suma a las tablas: va al perfil de cada jugador |
| PATCH | `/api/tienda/eventos/{id}` | Cambia día, hora, cupo o top antes de empezar (`{inicio, cupo, topCut}`); el cupo no puede quedar menor que los anotados |
| GET | `/api/tienda/eventos/{id}/inscripciones` | Anotados (con presente) y espera |
| POST | `/api/tienda/eventos/{id}/inscripciones` | Anota a alguien: `{jugadorId}` (ya jugó) o `{nombre}` (nuevo) |
| DELETE | `/api/tienda/eventos/{id}/inscripciones/{inscripcionId}` | Lo saca de la lista |
| PUT | `/api/tienda/eventos/{id}/inscripciones/{inscripcionId}/presente` | Presente o ausente (`{presente}`) |
| POST | `/api/tienda/eventos/{id}/presentes` | Todos los que tienen lugar, presentes |
| POST | `/api/tienda/eventos/{id}/empezar` | Cierra la inscripción, el evento queda en curso y se proponen las rondas suizas (mínimo 2 presentes) |
| GET | `/api/tienda/eventos/{id}/rondas` | Rondas publicadas, borrador (con cruces repetidos), standing con drops y qué sigue (`GENERAR`, `BORRADOR`, `ESPERANDO_RESULTADOS`, `TERMINAR`, `TERMINADA`) |
| POST | `/api/tienda/eventos/{id}/rondas/generar` | Arma la ronda que sigue (suiza o del corte) en borrador |
| POST | `/api/tienda/eventos/{id}/rondas/borrador/intercambio` | Cambia de lugar a dos jugadores del borrador (`{jugadorA, jugadorB}`) |
| DELETE | `/api/tienda/eventos/{id}/rondas/borrador` | Descarta el borrador (para volver a armarlo) |
| POST | `/api/tienda/eventos/{id}/rondas/publicar` | Publica el borrador: pasa a partidos y se recalcula el standing |
| PUT | `/api/tienda/eventos/{id}/rondas/cantidad` | Cuántas rondas suizas (`{rondas}`), antes del top cut |
| PUT | `/api/tienda/eventos/{id}/inscripciones/{inscripcionId}/drop` | Drop o vuelve a jugar (`{drop}`) |
| POST | `/api/tienda/eventos/{id}/terminar` | Termina el evento: queda definitivo y suma en las tablas |
| POST | `/api/tienda/eventos/{id}/rondas/reloj` | Larga el tiempo de la última ronda publicada |
| POST | `/api/tienda/eventos/{id}/sanciones` | Sanciona (`{inscripcionId, tipo, motivo}`; tipo ADVERTENCIA, PIERDE_PARTIDA o DESCALIFICACION) |
| DELETE | `/api/tienda/eventos/{id}/sanciones/{sancionId}` | Saca una sanción: la mesa vuelve a como estaba |
| PUT | `/api/tienda/eventos/{id}/partidos/{partidoId}/resultado` | Carga o corrige el resultado de una mesa (`{gamesA, gamesB}`) |
| DELETE | `/api/tienda/eventos/{id}/partidos/{partidoId}/resultado` | Borra el resultado: la mesa vuelve a estar en juego |
| DELETE | `/api/tienda/eventos/{id}` | Borra uno de sus eventos |
| POST | `/api/tienda/eventos/{id}/premios` | Premios por rango de puestos de uno de sus eventos (se pueden cambiar siempre; no toca los del juez) |
| POST | `/api/tienda/eventos/{id}/premios/juez` | El juez suma un premio (`{desde, hasta, jugadorId, descripcion}`; sin `desde` = aparte), con el evento en curso |
| DELETE | `/api/tienda/eventos/{id}/premios/juez/{premioId}` | Saca un premio del juez: el juez solo los suyos y en curso; dueño y organizadores, cualquiera |
| GET | `/api/tienda/estadisticas` | Asistencia por evento, jugadores nuevos y habituales |
| GET | `/api/tienda/pagina` | Mi página: la de la tienda en la que trabaja (solo el dueño) |
| PUT | `/api/tienda/pagina` | La guarda (`{presentacion, horarios: [{dia, desde, hasta}], direccion, provincia, ciudad, instagram, whatsapp, web}`); `diaJuego` sigue a los horarios |
| GET | `/api/tienda/ligas` | Las ligas de su tienda (B16) |
| POST | `/api/tienda/ligas` | Crea una liga; lo no mandado vale 3/1/0 por partida y 0 el resto |
| PUT | `/api/tienda/ligas/{id}` | Edita; arrancada, solo cambia el nombre |
| DELETE | `/api/tienda/ligas/{id}` | Borra una liga que no arrancó |
| POST | `/api/tienda/ligas/{id}/repechaje` | Arma el repechaje de una liga cerrada con pase (`{inicio}`); devuelve `{eventoId, mensaje}` (B20) |
| POST | `/api/tienda/ligas/{id}/cerrar` | Cierra: guarda la tabla final y marca a los que clasifican (B18). La tienda, sin pase; el admin, la oficial o con pase |
| POST / DELETE | `/api/tienda/ligas/{id}/fechas/{eventoId}` | Suma un torneo de la tienda como fecha / la saca si no se jugó |
| POST | `/api/tienda/ligas/{id}/ajustes` | Suma o resta puntos a un jugador, con motivo |
| DELETE | `/api/tienda/ligas/{id}/ajustes/{ajusteId}` | Saca un ajuste |
| GET | `/api/tienda/equipo` | Su equipo: cada uno con su rol (`yo` = quien pregunta), su propio rol y las invitaciones pendientes |
| POST | `/api/tienda/equipo/invitaciones` | Invita (solo el dueño): `{usuario, rol}`, con el mail o el nombre de usuario; 201 y le manda un mail |
| DELETE | `/api/tienda/equipo/invitaciones/{id}` | Cancela una invitación (solo el dueño) |
| PUT | `/api/tienda/equipo/{id}/rol` | Cambia el rol de alguien del equipo (solo el dueño; `{rol}`) |
| DELETE | `/api/tienda/equipo/{id}` | Saca a alguien (solo el dueño) o deja el equipo (cualquiera, a sí mismo) |

### Errores

Todos los errores usan el formato estándar **ProblemDetail** (RFC 9457, `application/problem+json`):

```json
{ "type": "about:blank", "title": "Dato inválido", "status": 400, "detail": "La liga 3 no existe o no está aprobada.", "instance": "/api/admin/entretiendas" }
```

| Código | Cuándo |
|---|---|
| 400 | Dato inválido (con `errores` por campo si falla la validación) |
| 401 | Falta el token, es inválido o venció; o usuario/contraseña incorrectos en el login |
| 403 | El token no tiene permiso |
| 404 | No existe lo pedido (evento, semana, tienda, jugador) |
| 409 | Choque con datos existentes (por ejemplo, el mismo evento cargado dos veces a la vez) |
| 429 | Demasiados intentos de login |
| 500 | Error inesperado (sin detalles; el detalle queda en el log) |

## Librerías clave del back

| Librería | Para qué | Cómo se usa |
|---|---|---|
| Flyway | Versionar el esquema de la base | Scripts en `src/main/resources/db/migration` (`V1__init.sql`, `V2__...sql`). Nunca se edita una migración ya aplicada: cada cambio es un script nuevo. Hibernate queda en `spring.jpa.hibernate.ddl-auto=validate`. |
| springdoc-openapi | Documentación automática de la API | Swagger UI en `/swagger-ui.html`. Endpoints de admin marcados con el esquema de seguridad JWT. Apagado por defecto (`SWAGGER_HABILITADO`): en producción mostraría el mapa de los endpoints de admin. |

---

## Diseño

La guía de colores, fuentes y estilo está en `design/DESIGN.md` y su tema de Tailwind en `frontend/src/index.css`.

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
4. Buscador de jugadores, tiendas y eventos
5. Perfil de jugador
6. Cara a cara
7. Panel admin

En todas las pantallas públicas hay un header con buscador, una barra inferior (Inicio, En vivo, Eventos, Buscar) y el footer.

---

## Variables de entorno

### Back

| Variable | Uso |
|---|---|
| `SPRING_DATASOURCE_URL` | URL JDBC de la base (`jdbc:postgresql://<host>:5432/<base>`). Obligatoria en producción: el jar no incluye el Postgres de Docker Compose de desarrollo. La app usa como máximo 5 conexiones |
| `SPRING_DATASOURCE_USERNAME` | Usuario de la base |
| `SPRING_DATASOURCE_PASSWORD` | Contraseña de la base |
| `JWT_SECRET` | Clave para firmar los tokens (HS256). Obligatoria, mínimo 32 caracteres: sin ella la app no arranca |
| `ADMINS` | Cuentas con modo admin: emails separados por coma. El back las crea al arrancar, sin contraseña (se elige con "Me olvidé la contraseña"), y les saca el modo a las demás; si está vacía no se cambia nada |
| `FRONT_URL` | Dominio(s) del front permitidos por CORS, separados por coma (por ejemplo `https://lairen-sistema.ejemplo.com`). Por defecto `http://localhost:5173` (Vite en desarrollo) |
| `JWT_DURACION` | Cuánto dura una sesión (opcional, por defecto `30d`) |
| `PROXIES_CONFIABLES` | Cuántos proxies de confianza hay delante de la app, para sacar la IP real de `X-Forwarded-For` (opcional, por defecto `1`; `0` sin proxy) |
| `RESEND_API_KEY` | Clave de Resend para mandar los mails de la cuenta del jugador. Sin ella, los mails se escriben en el log |
| `GOOGLE_CLIENT_ID` | ID de cliente OAuth de Google para "Entrar con Google" (opcional: sin él, `/api/auth/google` responde 503 y el front no muestra el botón) |
| `MAIL_REMITENTE` | Remitente de los mails (opcional, por defecto `Lairen La Historia <onboarding@resend.dev>`; con dominio propio, por ejemplo `torneo@dominio`) |
| `SWAGGER_HABILITADO` | `true` para tener Swagger (opcional, por defecto apagado; dejarlo apagado en producción) |
| `SPRING_FLYWAY_USER` / `SPRING_FLYWAY_PASSWORD` | Opcionales: usuario con permisos de crear tablas, solo para las migraciones (ver "Usuario de la base" en Deploy). Si faltan, Flyway usa el de la app |
| `PORT` | Puerto en el que escucha (`server.port=${PORT:8080}`); lo suele asignar el hosting |
| `JAVA_TOOL_OPTIONS` | Por ejemplo `-Xmx300m`, para entrar en un contenedor con poca RAM |

### Front

| Variable | Uso |
|---|---|
| `VITE_API_URL` | URL del back |

---

## Deploy

El hosting de producción está por definirse. Lo que sirve en cualquiera:

- **Base:** cualquier PostgreSQL 17. Las tablas las crea Flyway al arrancar el back.
- **Back:** [`backend/Dockerfile`](backend/Dockerfile) multi-stage (build con Maven y runtime con `eclipse-temurin:25-jre`, usuario sin privilegios). Health check en `/actuator/health`; cargar las variables de entorno (ver arriba).
  - **Memoria:** Java usa hasta el 70 % del contenedor (`-XX:MaxRAMPercentage=70`; unos 360 MB en 512 MB). Se puede pisar con `JAVA_TOOL_OPTIONS`.
  - **Arranque en frío:** la imagen trae una caché AOT de Java 25, entrenada al construirla. Con 512 MB y medio CPU, el arranque baja de unos 70 s a unos 37 s. Requisitos (ya están en el `ENTRYPOINT`): SerialGC, igual que en el entrenamiento, y `-Xms64m`.
  - **Una sola instancia:** los límites de intentos se guardan en memoria.
  - **Probar la imagen en local:**
    ```bash
    cd backend
    docker build -t lairen-sistema-backend .
    docker run -p 8080:8080 -e SPRING_DATASOURCE_URL=jdbc:postgresql://host.docker.internal:<puerto>/torneo \
      -e SPRING_DATASOURCE_USERNAME=torneo -e SPRING_DATASOURCE_PASSWORD=torneo -e JWT_SECRET=<32+ caracteres> lairen-sistema-backend
    ```
- **CI:** [GitHub Actions](.github/workflows/backend.yml) corre `./mvnw verify` (con Testcontainers) y construye la imagen en cada push y PR que toque `backend/`. No publica la imagen.
- **Front:** `npm run build` en `frontend/` genera `dist/`, que se sirve como sitio estático. Todas las rutas tienen que devolver `index.html` (la app maneja las rutas). Cargar `VITE_API_URL` al construir.
- **Encabezados de seguridad y rutas del front:** están en [`frontend/vercel.json`](frontend/vercel.json).
  - **Si cambia la URL del back, hay que actualizarla ahí en el `img-src` (logos de las tiendas) y en el `connect-src`**, además de `VITE_API_URL`: si no, el navegador bloquea los pedidos a la API.
- **Usuario de la base:** es más seguro que la app use un rol que solo pueda leer y escribir datos, y que las migraciones usen otro (el dueño). Una vez, con el usuario dueño:
  ```sql
  CREATE ROLE torneo_app LOGIN PASSWORD '<clave larga y aleatoria>';
  GRANT USAGE ON SCHEMA public TO torneo_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO torneo_app;
  GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO torneo_app;
  -- para las tablas que creen las migraciones futuras (las corre el dueño, acá "postgres")
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO torneo_app;
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
      GRANT USAGE, SELECT ON SEQUENCES TO torneo_app;
  -- si las tablas tienen RLS activado, sin una política torneo_app no vería ninguna fila. Revisar con:
  --   SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r';
  -- y, para cada tabla con relrowsecurity = true:
  --   CREATE POLICY app_todo ON <tabla> TO torneo_app USING (true) WITH CHECK (true);
  ```
  Después: `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD` con `torneo_app`, y `SPRING_FLYWAY_USER` / `SPRING_FLYWAY_PASSWORD` con el dueño, para que las migraciones puedan crear tablas.

---

## Plan de desarrollo

1. **Setup:** proyecto Spring, conexión a Postgres, migración inicial de Flyway (`V1__init.sql`), entidades, repositorios y Swagger.
2. ~~Cliente TopDeck~~ y ~~alta y sincronización de eventos~~ (T3 y T6): reemplazados en S1 por el torneo propio.
3. **Reglas:** tabla por tienda, tabla general con descarte semanal y desempates. Con tests unitarios usando el ejemplo de este README.
4. **Seguridad:** admins, login y JWT.
5. **Endpoints públicos:** tablas, eventos, jugadores y cara a cara.
6. **Front:** React + Vite + Tailwind. Tablas, evento en vivo, buscador, perfil de jugador, cara a cara, panel admin y footer.
7. **Deploy y CI:** Docker y GitHub Actions corriendo los tests en cada push.
8. **Sin TopDeck (S1 a S8):** S1 sacar TopDeck, S2 usuarios y jueces, S3 cuentas de jugador, S4 login con Google, S5 eventos de la tienda e inscripción, S6 motor suizo, S7 resultados y standing, S8 prueba completa.

---

## Pendientes

- [x] Confirmar con un torneo real qué campo de `/standings` trae los puntos y cuál el dato de oponente: `points` y `opponentWinRate` (0 a 1).
- [x] Confirmar que el endpoint `/info` existe con ese nombre (RF-02, RF-03): existe, `GET /v2/tournaments/{TID}/info`.
- [x] Definir el desempate de las tablas por tienda: los mismos que la tabla general.

### Crear el ID de cliente de Google

1. En [Google Cloud Console](https://console.cloud.google.com/), crear un proyecto (o usar uno) y configurar la pantalla de consentimiento de OAuth (tipo externo, con el nombre del torneo).
2. En **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**, elegir **Aplicación web**.
3. En **Orígenes de JavaScript autorizados**, agregar `http://localhost:5173` (desarrollo) y el dominio del front en producción. No hacen falta URIs de redirección.
4. Copiar el ID (`….apps.googleusercontent.com`) en `GOOGLE_CLIENT_ID` (entorno del back y `backend/.env`) y en `VITE_GOOGLE_CLIENT_ID` (entorno del front y `frontend/.env.local`). No es secreto: el navegador lo ve igual.
5. La CSP del front (ver Deploy) ya permite `https://accounts.google.com/gsi/` (script, iframe, estilos y conexión).

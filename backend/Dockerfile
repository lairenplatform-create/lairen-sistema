# syntax=docker/dockerfile:1

# =============================================================================
# Imagen del backend para Render (Web Service con Docker, raíz "backend/").
#
#   docker build -t lairen-sistema-backend .
#   docker run -p 8080:8080 -e SPRING_DATASOURCE_URL=... -e JWT_SECRET=... lairen-sistema-backend
#
# Etapas:
#   1. build:   compila con Maven (sin tests: el CI ya los corre) y separa el jar en capas.
#   2. runtime: solo el JRE + la app, con un usuario sin privilegios y una caché AOT de
#               Java 25 entrenada al construir, para que el arranque en frío sea más rápido
#               (Render free duerme el servicio tras 15 minutos sin tráfico).
# =============================================================================

# ---------------------------------------------------------------------- build
FROM eclipse-temurin:25-jdk AS build
WORKDIR /build

# Primero solo lo necesario para bajar dependencias: esta capa se reusa mientras no cambie el pom
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline

COPY src/ src/
RUN ./mvnw -B -q -DskipTests package \
 && java -Djarmode=tools -jar target/lairen-sistema.jar extract --destination /app

# -------------------------------------------------------------------- runtime
FROM eclipse-temurin:25-jre
RUN groupadd --system torneo && useradd --system --gid torneo --no-create-home torneo \
 && mkdir /app && chown torneo:torneo /app
WORKDIR /app
COPY --from=build --chown=torneo:torneo /app/ ./
USER torneo

# Entrenamiento de la caché AOT: arranca la app hasta tener el contexto listo y sale.
# No hay base durante el build, así que se apaga todo lo que se conectaría (Flyway, metadata
# de Hibernate, sincronizador). El secreto es de mentira: solo existe durante este paso.
#
# El recolector de basura tiene que ser el MISMO al entrenar y al correr: si no, la JVM no puede
# usar la caché y no arranca. Se fija SerialGC, que es el que Java elige solo en contenedores
# chicos como Render free (poca CPU, 512 MB) y el que menos memoria usa.
# Además se entrena con un heap chico (300 MB): la caché solo sirve si al correr hay al menos
# ese heap, y en 512 MB al 70 % hay unos 360 MB.
RUN java -XX:+UseSerialGC -Xmx300m -XX:AOTCacheOutput=app.aot \
    -Dspring.context.exit=onRefresh \
    -Dspring.datasource.url=jdbc:postgresql://localhost:5432/entrenamiento \
    -Dspring.flyway.enabled=false \
    -Dspring.jpa.hibernate.ddl-auto=none \
    -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect \
    -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
    -Dseguridad.jwt.secreto=solo-para-entrenar-la-cache-aot-no-es-real \
    -Dtorneo.sync.habilitada=false \
    -jar lairen-sistema.jar \
 && test -s app.aot   # si la caché no se generó, que falle el build (no en silencio)

# Java usa hasta el 70 % de la memoria del contenedor (unos 360 MB en los 512 MB de Render free).
# Se puede pisar con la variable JAVA_TOOL_OPTIONS en Render (el recolector queda fijo abajo).
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70"
EXPOSE 8080
# -Xms64m: en contenedores chicos el heap inicial arranca en 8 MB y ahí la caché AOT no entra
# (la JVM no arranca). Con 64 MB iniciales sí; probado con 512 MB, 1 GB y 2 GB.
ENTRYPOINT ["java", "-XX:+UseSerialGC", "-Xms64m", "-XX:AOTCache=app.aot", "-jar", "lairen-sistema.jar"]

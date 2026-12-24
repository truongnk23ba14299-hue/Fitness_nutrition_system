# syntax=docker/dockerfile:1

# ---------- Stage 1: build ----------
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /build

# Copy wrapper + pom trước để cache layer tải dependency (chỉ chạy lại khi pom.xml đổi)
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
# Tránh lỗi "bad interpreter" khi mvnw bị checkout với CRLF trên Windows
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -ntp dependency:go-offline

COPY src/ src/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -ntp -DskipTests package \
    && cp target/*.jar /build/app.jar

# ---------- Stage 2: runtime ----------
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Chạy bằng user thường; /app/uploads là nơi lưu ảnh upload (mount volume vào đây)
RUN addgroup -S fitlife && adduser -S fitlife -G fitlife \
    && mkdir -p /app/uploads && chown -R fitlife:fitlife /app
COPY --from=build --chown=fitlife:fitlife /build/app.jar app.jar

USER fitlife
VOLUME /app/uploads
EXPOSE 8080

# Container-aware heap; có thể ghi đè bằng JAVA_OPTS
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]

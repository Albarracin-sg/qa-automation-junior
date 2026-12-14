# QA Automation — Mobile (Android) + API

Automatización de pruebas para **SauceLabs My Demo App for Android** (Appium + WebdriverIO) y para una **API pública** (Playwright), construida para la prueba técnica de Ingeniero de Automatización QA Junior.

---

## 1. Stack y justificación

| Capa | Herramienta | Versión exacta |
|---|---|---|
| Mobile | Appium + WebdriverIO + TypeScript | `appium@4.1.0`, `appium-uiautomator2-driver@10.7.1`, `webdriverio@10.2.0` |
| API | Playwright Test + AJV (JSON Schema) | `@playwright/test@1.65.2`, `ajv@8.20.0` |
| Eventos (bonus) | Kafka en Docker + cliente oficial de Confluent | `apache/kafka:4.4.0`, `@confluentinc/kafka-javascript@1.11.1` |
| Reportes | Allure (las tres suites) y Playwright HTML | `allure-commandline@2.46.2` |
| Runtime | Node.js | **>= 24.22.1** (probado en 24.24.0) |

**¿Por qué Appium + WebdriverIO y no Maestro?**

El enunciado permite ambos y pide justificar la elección. Elegí Appium + WebdriverIO por tres razones concretas:

1. **El criterio de evaluación nombra "Page Object Model" y "esperas explícitas"**. Con Appium ambos son código visible y auditable (`class LoginPage extends BasePage`, `waitForDisplayed({ timeout })`). Con Maestro las esperas son implícitas y los page objects son subflujos en YAML: cumple, pero no lo demuestra en el código.
2. **Un solo stack para mobile y API**. WebdriverIO y Playwright corren sobre Node.js: un `package.json`, un `npm ci`, un runner de CI y un reporte Allure unificado. Eso impacta directo en el ítem "README y orden del repositorio".
3. **TypeScript** es soporte oficial de WebdriverIO y evita errores de tipeo en selectores antes de gastar minutos de emulador.

**Trade-off asumido:** Appium tiene más superficie de configuración que Maestro (servidor, driver, capabilities, `build-tools`). Todo eso queda encapsulado en `scripts/bootstrap-android.sh` y validado por `npm run doctor`, para que el costo se pague una sola vez y no en cada ejecución.

**¿Por qué DummyJSON y no Restful-Booker?**

Porque `POST /auth/login` con credenciales inválidas devuelve **400** con `{"message": "Invalid credentials"}`. Restful-Booker devuelve **200** con `{"reason": "Bad credentials"}`: un caso negativo que responde 200 es una trampa que obliga a explicar por qué el test "pasa" con un status de éxito. DummyJSON también expone un 404 limpio y un 201 real en la creación.

---

## 2. Requisitos previos

| Requisito | Versión | Verificación |
|---|---|---|
| Node.js | >= 24.22.1 | `node -v` |
| npm | >= 11 | `npm -v` |
| Java (JRE/JDK) | >= 17 | `java -version` |
| Android SDK | platform-tools, platform 31, build-tools 31.0.0, emulator, system-image `android-31;google_apis;x86_64` | `npm run doctor` |
| Variable `ANDROID_HOME` | ruta al SDK | `echo $ANDROID_HOME` |
| Docker + Compose | solo para el bonus de Kafka | `docker compose version` |

> **Importante:** Appium necesita `aapt2`, que vive en **build-tools**. Si falta, la sesión falla con `Could not find 'aapt2'`. El script de bootstrap lo instala.

### Instalación del entorno Android (una sola vez)

Si no tenés el SDK instalado, el repo incluye el bootstrap completo (no requiere `sudo`):

```bash
bash scripts/bootstrap-android.sh
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

Crea el SDK en `~/Android/Sdk` y un AVD llamado `qa_android_31`.

---

## 3. Instalación y ejecución

```bash
# 1. Dependencias
npm ci

# 2. Configuración (opcional: hay valores por defecto públicos)
cp .env.example .env

# 3. Descargar el APK del SUT (17 MB, queda en apps/ y está git-ignored)
npm run app:download

# 4. Verificar que la máquina está lista
npm run doctor
```

### API (no necesita emulador)

```bash
npm run test:api        # corre la suite
npm run report:api      # abre el reporte HTML de Playwright
```

### Mobile (necesita emulador o dispositivo)

```bash
# Terminal A — emulador
$ANDROID_HOME/emulator/emulator -avd qa_android_31

# Terminal B — suite
npm run test:mobile
```

Si tu equipo no soporta el emulador, conectá un dispositivo físico por USB, aceptá el diálogo de depuración y verificá con `adb devices`. El `deviceName` se toma de `ANDROID_DEVICE_NAME` (por defecto `emulator-5554`).

**Emulador headless** (CI o máquina sin escritorio):

```bash
$ANDROID_HOME/emulator/emulator -avd qa_android_31 -no-window -no-audio -gpu swiftshader_indirect
```

### Todo junto + reporte unificado

```bash
npm test                # limpia resultados viejos, corre API y luego mobile
npm run report:allure   # un solo reporte con todas las suites
```

**Qué reporte mirar:**

| Reporte | Comando | Qué contiene |
|---|---|---|
| Playwright HTML | `npm run report:api` | **Solo la suite de API** (4 tests) |
| Allure | `npm run report:allure` | Todas las suites ejecutadas: **11 tests** con `npm test`, **14** con `npm run test:full` |
| Allure single-file | `npm run report:single` | Un único HTML autocontenido, listo para adjuntar o imprimir a PDF |

> `npm test` y `npm run test:full` limpian `allure-results` antes de arrancar. Si corrés una suite suelta varias veces, los resultados se acumulan y el reporte muestra duplicados: `npm run clean:results` lo resuelve.

**Video por test (mobile):** cada test graba la pantalla del emulador con Appium (`startRecordingScreen`, 2 Mbps) y adjunta el `.mp4` a su resultado de Allure como `Video | <nombre del test>`. Se reproduce desde el detalle de cada test; con `npm run report:single` queda embebido en el único HTML. La grabación es best-effort: si el backend de `screenrecord` falla, el test corre igual y avisa por consola.

### Eventos / Kafka (bonus, opcional)

Necesita Docker corriendo. Levanta un Kafka 4.4.0 de un solo nodo en modo KRaft (sin ZooKeeper).

```bash
npm run kafka:up        # docker compose up -d
npm run test:events     # publica telemetría GPS y valida que llegue completa
npm run kafka:down      # baja y borra el volumen
```

La suite publica en el tópico `gps-raw-events` y valida con un consumidor real:

| Caso | Qué verifica |
|---|---|
| TC-11 | Un evento publicado llega **completo** (deep equal) y cumple el JSON Schema |
| TC-12 | Tres eventos del mismo vehículo conservan el **orden** y cada uno es válido |
| TC-13 | El contrato **rechaza** telemetría inválida (lat fuera de rango, campo faltante) |

> Si tu Docker CLI apunta a un contexto que no existe (por ejemplo Docker Desktop sin iniciar), usá `DOCKER_CONTEXT=default npm run kafka:up`.

Para correr todo (API + eventos + mobile):

```bash
npm run test:full
```

### Comandos útiles

```bash
npm run typecheck        # chequeo de tipos sin ejecutar tests (tsc --noEmit)

# Un solo archivo de tests (útil para depurar)
npx playwright test --config api-tests/playwright.config.ts api-tests/specs/auth.spec.ts
npx wdio run mobile-tests/config/wdio.conf.ts --spec mobile-tests/specs/login.spec.ts

# Un solo test por nombre
npx playwright test --config api-tests/playwright.config.ts -g "TC-09"
```

---

## 4. Estructura del repositorio

```
.
├── api-tests/
│   ├── schemas/                  # JSON Schemas (contratos HTTP)
│   ├── specs/                    # TC-07 .. TC-10
│   └── playwright.config.ts
├── mobile-tests/
│   ├── config/wdio.conf.ts       # capabilities, servicio Appium, reporters
│   ├── page-objects/             # una clase por pantalla + BasePage + header
│   ├── specs/                    # TC-01 .. TC-06
│   └── test-data/                # users.json / products.json (datos fuera del código)
├── event-tests/                  # bonus Kafka
│   ├── config/kafka.ts           # productor, consumidor y creación de tópico
│   ├── schemas/                  # contrato del evento de telemetría
│   ├── specs/                    # TC-11 .. TC-13
│   └── playwright.config.ts
├── shared/json-schema.ts         # validador AJV compartido por HTTP y eventos
├── scripts/
│   ├── bootstrap-android.sh      # instalación del SDK + AVD
│   ├── download-app.sh           # descarga del APK oficial
│   └── doctor.ts                 # preflight del entorno
├── apps/                         # APK (git-ignored)
├── docker-compose.yml            # Kafka 4.4.0 single-node (KRaft)
├── .env.example
├── TEST_CASES.md                 # casos y priorización
├── AI_USAGE.md                   # bitácora de uso de IA
└── README.md
```

> El enunciado sugiere una carpeta `api-tests/config/`. Ese rol lo cumple `shared/`: el validador de schemas lo usan tanto la suite HTTP como la de eventos, así que vive en un solo lugar en vez de duplicarse.

---

## 5. Decisiones de diseño

**Page Object Model real.** `BasePage` concentra esperas y gestos; cada pantalla es una clase (`LoginPage`, `CatalogPage`, `ProductDetailPage`, `CartPage`) y el chrome compartido (menú, badge del carrito) es un `HeaderComponent` reutilizado por todas.

**Selectores estables.** Se usan `accessibilityId` (`~View menu`, `~Tap to add product to cart`) y `resource-id` (`#nameET`, `#cartTV`, `#removeBt`). No hay un solo XPath absoluto.

**Esperas explícitas, cero `sleep`.** Todas las esperas son `waitForDisplayed`, `waitForExist` o `browser.waitUntil`. El único gesto "posicional" (`swipeUp`) se justifica abajo.

**Datos fuera del código.** Usuarios, contraseñas, títulos y precios viven en `mobile-tests/test-data/*.json`. Ningún spec hardcodea credenciales.

**Cada test es independiente.** `beforeEach` hace `browser.reloadSession()`, que recrea la sesión con `noReset: false`: la app arranca con datos limpios y ningún caso depende del anterior.

**Contratos estrictos pero no frágiles.** Los JSON Schema validan tipos y campos requeridos, pero **no** usan `additionalProperties: false`: un campo nuevo del proveedor es un cambio no-breaking y no debería romper la suite. Un tipo cambiado o un campo eliminado sí.

**Bonus Kafka: cliente oficial, no el histórico.** Usé `@confluentinc/kafka-javascript` (publicado esta semana) en lugar de `kafkajs`, cuyo último release es de 2022 y no está probado contra Kafka 4.x. El tópico se crea por código (`admin.createTopics`) en vez de depender de `auto.create.topics.enable=false`.

**Aislamiento en Kafka.** El tópico es append-only y compartido entre ejecuciones. En vez de borrarlo (destructivo sobre un broker que puede no ser tuyo), cada ejecución usa un `vehicleId` único y un consumer group nuevo con `fromBeginning`. Una corrida anterior no puede satisfacer la aserción de la actual.

---

## 6. Problemas reales encontrados y cómo se resolvieron

Estos no son teóricos: están documentados porque condicionaron el diseño.

| Problema | Síntoma | Solución aplicada |
|---|---|---|
| El login está **mockeado** | "Credenciales inválidas" nunca da error: cualquier usuario no vacío entra | Se rediseñaron los negativos a **campos vacíos** y **usuario bloqueado** (`alice@example.com`). Ver `TEST_CASES.md` |
| El botón **"Add to cart" está bajo el fold** | `tap` sobre el elemento es un no-op silencioso: bounds `[0,0][0,0]` | `swipeUp()` antes del click, con `isDisplayed()` como condición |
| El nodo clickeable del catálogo es la **imagen**, no el título | Tocar el texto no navega | `CatalogPage.openFirstProduct()` selecciona `#productIV` dentro de `#productRV` |
| El badge del carrito está **`View.GONE`** con carrito vacío | La aserción "badge vacío" fallaba por elemento inexistente | `getCartBadgeCount()` devuelve `null` cuando no está visible |
| Falta `aapt2` en el SDK | `Could not find 'aapt2'` al crear la sesión | `build-tools;31.0.0` en el bootstrap + chequeo en `doctor` |
| `SplashActivity` dura milisegundos | `SplashActivity never started` | `appActivity` + `appWaitActivity: MainActivity` en las capabilities |
| Tres workers contra un solo emulador | Sesiones concurrentes que se pisan | `maxInstances: 1` en el nivel raíz de la configuración de WebdriverIO |

---

## 7. Cobertura

| Caso | Descripción | Archivo |
|---|---|---|
| TC-01 | Login exitoso | `mobile-tests/specs/login.spec.ts` |
| TC-02 / TC-02b | Campos vacíos (ambas variantes) | `mobile-tests/specs/login.spec.ts` |
| TC-03 | Usuario bloqueado | `mobile-tests/specs/login.spec.ts` |
| TC-04 | Catálogo → detalle | `mobile-tests/specs/catalog.spec.ts` |
| TC-05 | Agregar al carrito / badge | `mobile-tests/specs/cart.spec.ts` |
| TC-06 | Carrito: contenido y remoción | `mobile-tests/specs/cart.spec.ts` |
| TC-07 | GET + header + schema + < 1.5s | `api-tests/specs/posts.spec.ts` |
| TC-08 | POST con datos dinámicos | `api-tests/specs/posts.spec.ts` |
| TC-09 | 404 estructurado | `api-tests/specs/posts.spec.ts` |
| TC-10 | Login inválido (400) | `api-tests/specs/auth.spec.ts` |
| TC-11 | Evento Kafka completo y válido | `event-tests/specs/telemetry.spec.ts` |
| TC-12 | Orden por vehículo preservado | `event-tests/specs/telemetry.spec.ts` |
| TC-13 | El contrato rechaza telemetría inválida | `event-tests/specs/telemetry.spec.ts` |

---

## 8. Limitaciones conocidas

- **DummyJSON no persiste escrituras.** `POST /posts/add` devuelve 201 con el objeto y un `id`, pero un GET posterior no lo recupera. Los tests validan **contrato y status**, no persistencia.
- **El login de la app es mockeado.** No hay backend de autenticación que probar; el alcance real es validación de formulario y regla de usuario bloqueado.
- **La capa mobile no corre en GitHub Actions en este repo.** El workflow cubre la suite de API (no requiere emulador). Levantar un emulador en CI es posible con `reactivecircus/android-emulator-runner`, pero excede el alcance de esta entrega y se documenta como mejora.
- **La suite de eventos requiere Docker.** No forma parte de `npm test` por eso: `npm test` corre con Node y (para mobile) el emulador; `npm run test:full` es el que suma Kafka.
- **El tópico de Kafka no se limpia entre corridas.** Es deliberado: borrar un tópico es destructivo y el broker podría no ser nuestro. El aislamiento se logra con `vehicleId` único por ejecución.
- **`swipeUp()` usa coordenadas relativas al tamaño de pantalla**, no absolutas. Funciona en cualquier resolución, pero si la UI del SUT cambia de layout, es lo primero a revisar.

---

## 9. Resultados esperados

```
API:     4 passed
Events:  3 passed   (requiere Docker)
Mobile:  7 passed   (requiere emulador)
```

Si `npm run doctor` está en verde y el emulador responde, las suites corren sin intervención manual. La suite de eventos necesita además el broker levantado con `npm run kafka:up`.
